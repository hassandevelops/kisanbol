/**
 * Parser for AMIS Punjab daily market prices.
 *
 * AMIS publishes vegetables in **rupees per 100 kg** ("All Prices are in
 * Rs/100Kg unless noted otherwise"), which is numerically the same as paisa per
 * kg. Commodities quoted per dozen or per 100 pieces (banana, kinnow, musambi)
 * must not be imported as per-kg prices: the crop seed only matches per-kg
 * vegetables, so those rows are rejected as `unknown_crop`.
 *
 * The parser is pure and works on CSV exports and on rows scraped from the
 * AMIS HTML tables (see `html.ts`). Every rejected row carries a reason so the
 * ops team can fix the source mapping instead of silently losing prices.
 */
import { pricePer100KgRupeesToPaisaPerKg } from '../lib/units.ts';
import { CROP_SEED } from '../lib/crop-seed.ts';
import {
  resolveCropByText,
  type MatchableCrop,
} from '../lib/crop-matching.ts';
import { ModuleError } from '../lib/errors.ts';

export type MandiPriceRecord = {
  cropSlug: string;
  mandi: string;
  district: string;
  date: string;
  minPaisaPerKg: number;
  maxPaisaPerKg: number;
  modalPaisaPerKg: number;
  source: 'amis_punjab';
};

export type RejectedReason =
  | 'missing_commodity'
  | 'unknown_crop'
  | 'invalid_date'
  | 'missing_district'
  | 'invalid_price'
  | 'price_range_invalid';

export type RejectedRow = {
  line: number;
  reason: RejectedReason;
  detail?: string;
};

export type ParseResult = {
  records: MandiPriceRecord[];
  rejected: RejectedRow[];
  duplicates: number;
};

export type CsvRow = {
  line: number;
  cells: string[];
};

export type ColumnMap = {
  date: string;
  district: string;
  market: string;
  commodity: string;
  minPrice: string;
  maxPrice: string;
  modalPrice: string;
};

/**
 * Header candidates, in priority order. AMIS headers vary between pages and
 * between the English and Urdu exports, so match on normalised names.
 */
export const DEFAULT_COLUMN_CANDIDATES: Record<
  keyof ColumnMap,
  readonly string[]
> = {
  date: ['date', 'price_date', 'date_of_price', 'date_of_arrival', 'تاریخ'],
  district: ['district', 'ضلع'],
  market: ['market', 'mandi', 'market_name', 'منڈی'],
  commodity: [
    'commodity',
    'commodity_name',
    'crop',
    'item',
    'اجناس',
    'کموڈٹی',
  ],
  minPrice: [
    'min_price',
    'min',
    'minimum',
    'minimum_price',
    'lowest_price',
    'کم_سے_کم_قیمت',
    'کم_قیمت',
  ],
  maxPrice: [
    'max_price',
    'max',
    'maximum',
    'maximum_price',
    'highest_price',
    'زیادہ_سے_زیادہ_قیمت',
    'زیادہ_قیمت',
  ],
  modalPrice: [
    'modal_price',
    'modal',
    'average_price',
    'avg_price',
    'avg',
    'اوسط_قیمت',
  ],
};

export function normaliseHeader(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '');
}

/** RFC 4180-ish CSV reader with quoted fields and Windows line endings. */
export function parseCsv(text: string): { header: string[]; rows: CsvRow[] } {
  const source = text.replace(/^\uFEFF/, '');
  const records: CsvRow[] = [];
  let cells: string[] = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;
  let sawContent = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!;

    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (char === '\n') line += 1;
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      sawContent = true;
      continue;
    }

    if (char === ',') {
      cells.push(field);
      field = '';
      sawContent = true;
      continue;
    }

    if (char === '\r' || char === '\n') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      cells.push(field);
      field = '';
      records.push({ line: recordLine, cells });
      cells = [];
      line += 1;
      recordLine = line;
      sawContent = false;
      continue;
    }

    field += char;
    sawContent = true;
  }

  if (sawContent || field !== '' || cells.length > 0) {
    cells.push(field);
    records.push({ line: recordLine, cells });
  }

  const nonEmpty = records.filter((record) =>
    record.cells.some((cell) => cell.trim() !== ''),
  );

  const [headerRecord, ...rows] = nonEmpty;
  if (headerRecord === undefined) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      'The file is empty; expected a header row and price rows.',
    );
  }

  return {
    header: headerRecord.cells.map((cell) => cell.trim()),
    rows,
  };
}

function resolveColumnIndex(
  header: string[],
  key: keyof ColumnMap,
  overrides: Partial<ColumnMap> | undefined,
): number | undefined {
  const normalised = header.map(normaliseHeader);
  const override = overrides?.[key];
  const candidates =
    override === undefined ? DEFAULT_COLUMN_CANDIDATES[key] : [override];

  for (const candidate of candidates) {
    const index = normalised.indexOf(normaliseHeader(candidate));
    if (index >= 0) return index;
  }
  return undefined;
}

/** Accepts 2026-12-12 and (day-first, Pakistan convention) 12/12/2026. */
export function normaliseIsoDate(value: string): string | null {
  const trimmed = value.trim();
  let year: number;
  let month: number;
  let day: number;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);

  if (iso !== null) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (dayFirst !== null) {
    day = Number(dayFirst[1]);
    month = Number(dayFirst[2]);
    year = Number(dayFirst[3]);
  } else {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  const pad = (part: number) => String(part).padStart(2, '0');
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
}

export function parseRupees(value: string): number | null {
  const cleaned = value
    .replace(/[,\s]/g, '')
    .replace(/(rs\.?|pkr)/gi, '');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export type AmisParseOptions = {
  /** Overrides the row date (e.g. the city page shows only today's prices). */
  date?: string;
  district?: string;
  market?: string;
  crops?: readonly MatchableCrop[];
  columnMap?: Partial<ColumnMap>;
};

/**
 * Shared core for CSV and HTML. `header` is the header row; each row's cells
 * line up with it. Returns valid records, rejected rows and a duplicate count.
 */
export function parseAmisRows(
  header: readonly string[],
  rows: readonly CsvRow[],
  options: AmisParseOptions = {},
): ParseResult {
  const crops = options.crops ?? CROP_SEED;
  const index: Record<string, number | undefined> = {
    date: resolveColumnIndex([...header], 'date', options.columnMap),
    district: resolveColumnIndex([...header], 'district', options.columnMap),
    market: resolveColumnIndex([...header], 'market', options.columnMap),
    commodity: resolveColumnIndex(
      [...header],
      'commodity',
      options.columnMap,
    ),
    minPrice: resolveColumnIndex([...header], 'minPrice', options.columnMap),
    maxPrice: resolveColumnIndex([...header], 'maxPrice', options.columnMap),
    modalPrice: resolveColumnIndex(
      [...header],
      'modalPrice',
      options.columnMap,
    ),
  };

  const missing = (['commodity', 'minPrice', 'maxPrice', 'modalPrice'] as const)
    .filter((key) => index[key] === undefined)
    .map((key) => DEFAULT_COLUMN_CANDIDATES[key][0]);

  if (missing.length > 0) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      `Missing required columns: ${missing.join(', ')}.`,
      ['Pass --column-map to map AMIS headers to commodity/min/max/modal.'],
    );
  }

  const records = new Map<string, MandiPriceRecord>();
  const rejected: RejectedRow[] = [];
  let accepted = 0;

  const cell = (cells: readonly string[], key: keyof ColumnMap): string => {
    const column = index[key];
    if (column === undefined) return '';
    return (cells[column] ?? '').trim();
  };

  for (const row of rows) {
    const commodity = cell(row.cells, 'commodity');
    if (commodity === '') {
      rejected.push({ line: row.line, reason: 'missing_commodity' });
      continue;
    }

    const crop = resolveCropByText(crops, commodity);
    if (crop === undefined) {
      rejected.push({
        line: row.line,
        reason: 'unknown_crop',
        detail: commodity,
      });
      continue;
    }

    const rawDate = options.date ?? cell(row.cells, 'date');
    const date = normaliseIsoDate(rawDate);
    if (date === null) {
      rejected.push({
        line: row.line,
        reason: 'invalid_date',
        detail: rawDate,
      });
      continue;
    }

    const district = (options.district ?? cell(row.cells, 'district')).trim();
    if (district === '') {
      rejected.push({ line: row.line, reason: 'missing_district' });
      continue;
    }

    const market =
      (options.market ?? cell(row.cells, 'market')).trim() || district;

    const minRupees = parseRupees(cell(row.cells, 'minPrice'));
    const maxRupees = parseRupees(cell(row.cells, 'maxPrice'));
    const modalRupees = parseRupees(cell(row.cells, 'modalPrice'));

    if (minRupees === null || maxRupees === null || modalRupees === null) {
      rejected.push({
        line: row.line,
        reason: 'invalid_price',
        detail: `min=${cell(row.cells, 'minPrice')} max=${cell(row.cells, 'maxPrice')} modal=${cell(row.cells, 'modalPrice')}`,
      });
      continue;
    }

    let minPaisaPerKg: number;
    let maxPaisaPerKg: number;
    let modalPaisaPerKg: number;
    try {
      minPaisaPerKg = pricePer100KgRupeesToPaisaPerKg(minRupees);
      maxPaisaPerKg = pricePer100KgRupeesToPaisaPerKg(maxRupees);
      modalPaisaPerKg = pricePer100KgRupeesToPaisaPerKg(modalRupees);
    } catch {
      rejected.push({ line: row.line, reason: 'invalid_price' });
      continue;
    }

    if (
      minPaisaPerKg > maxPaisaPerKg ||
      modalPaisaPerKg < minPaisaPerKg ||
      modalPaisaPerKg > maxPaisaPerKg
    ) {
      rejected.push({
        line: row.line,
        reason: 'price_range_invalid',
        detail: `${minPaisaPerKg}/${maxPaisaPerKg}/${modalPaisaPerKg}`,
      });
      continue;
    }

    accepted += 1;
    const key = `${crop.slug}|${market.toLowerCase()}|${date}`;
    // Last row for a key wins: AMIS repeats a commodity per market section.
    records.set(key, {
      cropSlug: crop.slug,
      mandi: market,
      district,
      date,
      minPaisaPerKg,
      maxPaisaPerKg,
      modalPaisaPerKg,
      source: 'amis_punjab',
    });
  }

  return {
    records: [...records.values()],
    rejected,
    duplicates: accepted - records.size,
  };
}

export function parseAmisCsv(
  text: string,
  options: AmisParseOptions = {},
): ParseResult {
  const { header, rows } = parseCsv(text);
  return parseAmisRows(header, rows, options);
}
