import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  normaliseIsoDate,
  parseAmisCsv,
  parseCsv,
  parseRupees,
} from './parse.ts';
import { parseAmisHtml } from './html.ts';
import { computeSuggestedPrice } from './suggest.ts';
import {
  MandiService,
  todayInPakistan,
  type MandiRepository,
} from './service.ts';
import { parseImportArgs, runMandiImport } from './import.ts';
import { ModuleError } from '../lib/errors.ts';
import type { MandiPriceRecord } from './parse.ts';

const csvText = await readFile(
  new URL('./__fixtures__/amis-city-prices.csv', import.meta.url),
  'utf8',
);
const htmlText = await readFile(
  new URL('./__fixtures__/amis-city-prices.html', import.meta.url),
  'utf8',
);

function record(): MandiPriceRecord {
  return {
    cropSlug: 'tomato',
    mandi: 'Multan',
    district: 'Multan',
    date: '2026-12-12',
    minPaisaPerKg: 5500,
    maxPaisaPerKg: 5950,
    modalPaisaPerKg: 5725,
    source: 'amis_punjab',
  };
}

function repository(
  overrides: Partial<MandiRepository> = {},
): MandiRepository {
  return {
    async findLatestPrice() {
      return record();
    },
    async upsertPrices(records) {
      return records.length;
    },
    ...overrides,
  };
}

test('parseCsv handles quoted fields, escaped quotes and CRLF', () => {
  const parsed = parseCsv('a,b\r\n"x, y","he said ""hi"""\r\n\r\n');
  assert.deepEqual(parsed.header, ['a', 'b']);
  assert.equal(parsed.rows.length, 1);
  assert.deepEqual(parsed.rows[0]?.cells, ['x, y', 'he said "hi"']);
});

test('the AMIS fixture yields clean per-kg records', () => {
  const result = parseAmisCsv(csvText);

  assert.equal(result.records.length, 4);
  assert.equal(result.duplicates, 1);
  assert.equal(result.rejected.length, 3);
  assert.deepEqual(
    result.rejected.map((row) => row.reason).sort(),
    ['invalid_price', 'price_range_invalid', 'unknown_crop'],
  );

  const tomato = result.records.find((row) => row.cropSlug === 'tomato');
  assert.ok(tomato);
  assert.equal(tomato.modalPaisaPerKg, 5800, 'last duplicate row wins');
  assert.equal(tomato.date, '2026-12-12');

  const okra = result.records.find((row) => row.cropSlug === 'okra');
  assert.ok(okra);
  assert.equal(okra.maxPaisaPerKg, 23800);

  const potato = result.records.find((row) => row.cropSlug === 'potato');
  assert.ok(potato);
  assert.equal(potato.mandi, 'Shujabad');
});

test('options override row date, district and market', () => {
  const result = parseAmisCsv(csvText, {
    date: '2026-01-05',
    district: 'Lahore',
    market: 'Lahore Sabzi Mandi',
  });
  assert.ok(result.records.length > 0);
  for (const row of result.records) {
    assert.equal(row.date, '2026-01-05');
    assert.equal(row.district, 'Lahore');
    assert.equal(row.mandi, 'Lahore Sabzi Mandi');
  }
});

test('missing price columns fail loudly', () => {
  assert.throws(
    () => parseAmisCsv('commodity,min_price,max_price\nTomato,1,2\n'),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'invalid_import_file' &&
      error.details.length === 1,
  );
});

test('dates accept ISO and day-first, reject impossible dates', () => {
  assert.equal(normaliseIsoDate('2026-12-12'), '2026-12-12');
  assert.equal(normaliseIsoDate('12/12/2026'), '2026-12-12');
  assert.equal(normaliseIsoDate('2026-02-31'), null);
  assert.equal(normaliseIsoDate('tomorrow'), null);
});

test('rupee parsing strips separators and rejects placeholders', () => {
  assert.equal(parseRupees('5,500'), 5500);
  assert.equal(parseRupees('Rs 4300'), 4300);
  assert.equal(parseRupees('12.5'), 12.5);
  assert.equal(parseRupees('-'), null);
  assert.equal(parseRupees('0'), null);
});

test('HTML city page is read, Graph column dropped, per-dozen rows rejected', () => {
  const result = parseAmisHtml(htmlText, {
    date: '2026-12-12',
    district: 'Multan',
  });

  assert.equal(result.records.length, 2);
  assert.equal(result.rejected.length, 1);
  assert.equal(result.rejected[0]?.reason, 'unknown_crop');

  const tomato = result.records.find((row) => row.cropSlug === 'tomato');
  assert.ok(tomato);
  assert.equal(tomato.minPaisaPerKg, 5500);
  assert.equal(tomato.maxPaisaPerKg, 5950);
  assert.equal(tomato.modalPaisaPerKg, 5725);
  assert.equal(tomato.mandi, 'Multan');
});

test('HTML without a price table is an error, not an empty import', () => {
  assert.throws(
    () =>
      parseAmisHtml('<html><body>maintenance</body></html>', {
        date: '2026-12-12',
        district: 'Multan',
      }),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'invalid_import_file',
  );
});

test('suggested price is modal + uplift, rounded to Rs 5 and never below modal', () => {
  const suggestion = computeSuggestedPrice({
    minPaisaPerKg: 5500,
    maxPaisaPerKg: 5950,
    modalPaisaPerKg: 5725,
  });
  assert.equal(suggestion.suggestedPaisaPerKg, 6500);
  assert.equal(suggestion.upliftPct, 15);

  const fine = computeSuggestedPrice(
    { minPaisaPerKg: 5500, maxPaisaPerKg: 5950, modalPaisaPerKg: 5725 },
    { stepPaisaPerKg: 100 },
  );
  assert.equal(fine.suggestedPaisaPerKg, 6600);

  const roundedUp = computeSuggestedPrice(
    { minPaisaPerKg: 4300, maxPaisaPerKg: 4300, modalPaisaPerKg: 4300 },
    { upliftPct: 0 },
  );
  assert.equal(roundedUp.suggestedPaisaPerKg, 4500, 'nearest Rs 5 step');

  const clamped = computeSuggestedPrice(
    { minPaisaPerKg: 4100, maxPaisaPerKg: 4100, modalPaisaPerKg: 4100 },
    { upliftPct: 0 },
  );
  assert.equal(clamped.suggestedPaisaPerKg, 4100, 'never below the modal price');
});

test('suggested price rejects bad ranges and bad options', () => {
  assert.throws(
    () =>
      computeSuggestedPrice({
        minPaisaPerKg: 6000,
        maxPaisaPerKg: 5000,
        modalPaisaPerKg: 5500,
      }),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'invalid_mandi_price',
  );
  assert.throws(
    () =>
      computeSuggestedPrice(
        { minPaisaPerKg: 1, maxPaisaPerKg: 2, modalPaisaPerKg: 1 },
        { upliftPct: 101 },
      ),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'invalid_mandi_price',
  );
});

test('service returns the agent DTO with the suggestion', async () => {
  const service = new MandiService(repository(), {
    today: () => '2026-12-12',
  });
  const dto = await service.getPriceForAgent({
    cropId: 'tomato',
    district: 'Multan',
  });
  assert.equal(dto.modalPaisaPerKg, 5725);
  assert.equal(dto.suggestedPaisaPerKg, 6500);
  assert.equal(dto.date, '2026-12-12');
});

test('service fails soft when no price exists or the DB is down', async () => {
  const empty = new MandiService(
    repository({ async findLatestPrice() { return null; } }),
  );
  await assert.rejects(
    () =>
      empty.getPriceForAgent({ cropId: 'tomato', district: 'Multan' }),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'mandi_price_unavailable' &&
      error.statusCode === 404,
  );

  const broken = new MandiService(
    repository({
      async findLatestPrice() {
        throw new Error('connection reset');
      },
    }),
  );
  await assert.rejects(
    () =>
      broken.getPriceForAgent({ cropId: 'tomato', district: 'Multan' }),
    (error: unknown) =>
      error instanceof ModuleError && error.statusCode === 503,
  );
});

test('service import is idempotent at the repository boundary', async () => {
  let seen: readonly MandiPriceRecord[] = [];
  const service = new MandiService(
    repository({
      async upsertPrices(records) {
        seen = records;
        return records.length;
      },
    }),
  );
  const result = await service.importPrices([record(), record()]);
  assert.equal(result.upserted, 2);
  assert.equal(seen.length, 2);
});

test('todayInPakistan is an ISO date', () => {
  assert.match(todayInPakistan(), /^\d{4}-\d{2}-\d{2}$/);
});

test('CLI args: one source, known options, HTML needs a district', () => {
  const args = parseImportArgs(['--file', 'rates.csv']);
  assert.equal(args.kind, 'run');
  if (args.kind !== 'run') return;
  assert.equal(args.options.format, 'csv');
  assert.equal(args.options.apply, false);

  assert.throws(() => parseImportArgs([]), /exactly one/);
  assert.throws(
    () => parseImportArgs(['--file', 'a.csv', '--nope']),
    /Unknown option/,
  );
  assert.throws(
    () => parseImportArgs(['--url', 'http://amis.pk/x.aspx', '--format', 'html']),
    /pass --district/,
  );
});

test('CLI runs dry by default and reports the summary', async () => {
  const logs: string[] = [];
  const code = await runMandiImport(['--file', 'rates.csv'], {
    readText: async () => csvText,
    fetchText: async () => '',
    writeText: async () => {},
    log: (line) => logs.push(line),
  });

  assert.equal(code, 0);
  assert.ok(logs.some((line) => line.includes('records=4')));
  assert.ok(logs.some((line) => line.includes('rejected=3')));
  assert.ok(logs.some((line) => line.includes('dry run')));
});

test('CLI can parse an HTML page and export JSONL', async () => {
  const written: string[] = [];
  const logs: string[] = [];
  const code = await runMandiImport(
    [
      '--url',
      'http://www.amis.pk/ViewPrices.aspx?searchType=1&commodityId=21',
      '--format',
      'html',
      '--district',
      'Multan',
      '--date',
      '2026-12-12',
      '--out',
      'out.jsonl',
    ],
    {
      readText: async () => '',
      fetchText: async () => htmlText,
      writeText: async (_path, text) => {
        written.push(text);
      },
      log: (line) => logs.push(line),
    },
  );

  assert.equal(code, 0);
  assert.equal(written.length, 1);
  assert.equal(written[0]?.trim().split('\n').length, 2);
  assert.ok(logs.some((line) => line.includes('records=2')));
});

test('CLI --apply without a DB module fails with guidance', async () => {
  const logs: string[] = [];
  const code = await runMandiImport(['--file', 'rates.csv', '--apply'], {
    readText: async () => csvText,
    fetchText: async () => '',
    writeText: async () => {},
    log: (line) => logs.push(line),
  });
  assert.equal(code, 1);
  assert.ok(logs.some((line) => line.includes('KISANBOL_DB_MODULE')));
});
