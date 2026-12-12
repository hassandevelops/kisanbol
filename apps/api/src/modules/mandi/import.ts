#!/usr/bin/env node
/**
 * AMIS Punjab mandi price importer.
 *
 *   node apps/api/src/modules/mandi/import.ts --file rates.csv --dry-run
 *   node apps/api/src/modules/mandi/import.ts --url <city-page> --district Multan --date 2026-12-12
 *   KISANBOL_DB_MODULE=/abs/path/to/db.ts node .../import.ts --file rates.csv --apply
 *
 * Safe by default: parses, validates and prints a summary; writes nothing
 * unless `--out` or `--apply` is given. See DATA_SOURCE.md for the source and
 * unit conventions.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { ModuleError, isModuleError, toErrorBody } from '../lib/errors.ts';
import {
  normaliseIsoDate,
  parseAmisCsv,
  type AmisParseOptions,
  type ColumnMap,
  type ParseResult,
} from './parse.ts';
import { parseAmisHtml } from './html.ts';
import {
  MandiService,
  createPrismaMandiRepository,
  todayInPakistan,
  type PrismaMandiLike,
} from './service.ts';

export type ImportOptions = {
  file?: string;
  url?: string;
  format: 'csv' | 'html';
  date?: string;
  district?: string;
  market?: string;
  out?: string;
  apply: boolean;
  columnMap?: Partial<ColumnMap>;
};

export type ImportArgs = { kind: 'help' } | { kind: 'run'; options: ImportOptions };

export type ImportIo = {
  readText(path: string): Promise<string>;
  fetchText(url: string): Promise<string>;
  writeText(path: string, text: string): Promise<void>;
  log(line: string): void;
};

export const defaultImportIo: ImportIo = {
  readText: (path) => readFile(path, 'utf8'),
  fetchText: async (url) => {
    const response = await fetch(url, {
      headers: { 'user-agent': 'KisanBol mandi importer (ops@kisanbol.pk)' },
    });
    if (!response.ok) {
      throw new ModuleError(
        'invalid_import_file',
        400,
        `Could not download ${url}: HTTP ${response.status}.`,
      );
    }
    return response.text();
  },
  writeText: (path, text) => writeFile(path, text, 'utf8'),
  log: (line) => {
    process.stdout.write(`${line}\n`);
  },
};

const HELP = `KisanBol mandi price import

Usage:
  import.ts (--file <path> | --url <url>) [options]

Options:
  --format csv|html     Default: guessed from --file/--url extension
  --date YYYY-MM-DD     Override the row date (required for city HTML pages)
  --district <name>     Override/supply the district (required for HTML pages)
  --market <name>       Override the mandi name (defaults to the row or district)
  --out <path>          Write normalised records as JSONL
  --apply               Save to Postgres (needs KISANBOL_DB_MODULE=<module>)
  --column-map <json>   Map headers, e.g. '{"minPrice":"Min Rate"}'
  --help                Show this help

Prices in the source are rupees per 100 kg (AMIS Punjab); they are stored as
integer paisa per kg.`;

function parseColumnMap(raw: string | undefined): Partial<ColumnMap> | undefined {
  if (raw === undefined) return undefined;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ModuleError(
      'invalid_import_file',
      400,
      '--column-map must be valid JSON.',
    );
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      '--column-map must be a JSON object.',
    );
  }

  const allowed: Array<keyof ColumnMap> = [
    'date',
    'district',
    'market',
    'commodity',
    'minPrice',
    'maxPrice',
    'modalPrice',
  ];
  const map: Partial<ColumnMap> = {};

  for (const [key, value] of Object.entries(parsed)) {
    if (!allowed.includes(key as keyof ColumnMap)) {
      throw new ModuleError(
        'invalid_import_file',
        400,
        `Unknown column-map key "${key}".`,
      );
    }
    if (typeof value !== 'string') {
      throw new ModuleError(
        'invalid_import_file',
        400,
        `column-map value for "${key}" must be a header name.`,
      );
    }
    map[key as keyof ColumnMap] = value;
  }

  return map;
}

export function parseImportArgs(argv: readonly string[]): ImportArgs {
  const values = new Map<string, string>();
  const flags = new Set<string>();

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? '';

    if (argument === '--help' || argument === '-h') return { kind: 'help' };
    if (!argument.startsWith('--')) {
      throw new ModuleError(
        'invalid_import_file',
        400,
        `Unexpected argument "${argument}".`,
      );
    }

    const equals = argument.indexOf('=');
    if (equals > 2) {
      values.set(argument.slice(2, equals), argument.slice(equals + 1));
      continue;
    }

    const key = argument.slice(2);
    const next = argv[index + 1];
    if (next !== undefined && !next.startsWith('--')) {
      values.set(key, next);
      index += 1;
    } else {
      flags.add(key);
    }
  }

  const knownValues = new Set([
    'file',
    'url',
    'format',
    'date',
    'district',
    'market',
    'out',
    'column-map',
  ]);
  const knownFlags = new Set(['apply', 'dry-run']);

  for (const key of values.keys()) {
    if (!knownValues.has(key)) {
      throw new ModuleError(
        'invalid_import_file',
        400,
        `Unknown option "--${key}".`,
      );
    }
  }
  for (const flag of flags) {
    if (!knownFlags.has(flag)) {
      throw new ModuleError(
        'invalid_import_file',
        400,
        `Unknown option "--${flag}".`,
      );
    }
  }

  const file = values.get('file');
  const url = values.get('url');
  if ((file === undefined) === (url === undefined)) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      'Pass exactly one of --file or --url.',
    );
  }

  const formatValue = values.get('format');
  const guessedFormat =
    url !== undefined && /\.html?($|\?)/i.test(url) ? 'html' : 'csv';
  const format = formatValue ?? guessedFormat;
  if (format !== 'csv' && format !== 'html') {
    throw new ModuleError(
      'invalid_import_file',
      400,
      '--format must be csv or html.',
    );
  }

  const dateValue = values.get('date');
  const date =
    dateValue === undefined ? undefined : normaliseIsoDate(dateValue) ?? undefined;
  if (dateValue !== undefined && date === undefined) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      `Invalid --date "${dateValue}"; use YYYY-MM-DD.`,
    );
  }

  const district = values.get('district')?.trim();
  if (format === 'html' && district === undefined) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      'HTML city pages do not include the district; pass --district.',
    );
  }

  return {
    kind: 'run',
    options: {
      file,
      url,
      format,
      date: format === 'html' ? date ?? todayInPakistan() : date,
      district,
      market: values.get('market')?.trim(),
      out: values.get('out'),
      apply: flags.has('apply'),
      columnMap: parseColumnMap(values.get('column-map')),
    },
  };
}

function summarise(result: ParseResult): string[] {
  const lines = [
    `records=${result.records.length} rejected=${result.rejected.length} duplicates=${result.duplicates}`,
  ];

  if (result.rejected.length > 0) {
    const counts = new Map<string, number>();
    for (const row of result.rejected) {
      counts.set(row.reason, (counts.get(row.reason) ?? 0) + 1);
    }
    lines.push(
      `rejected reasons: ${[...counts.entries()]
        .map(([reason, count]) => `${reason}=${count}`)
        .join(' ')}`,
    );
    for (const row of result.rejected.slice(0, 3)) {
      lines.push(
        `  line ${row.line}: ${row.reason}${row.detail === undefined ? '' : ` (${row.detail})`}`,
      );
    }
  }

  return lines;
}

async function applyRecords(
  records: ParseResult['records'],
  io: ImportIo,
): Promise<void> {
  const dbModulePath = process.env.KISANBOL_DB_MODULE;
  if (dbModulePath === undefined || dbModulePath === '') {
    throw new ModuleError(
      'invalid_import_file',
      400,
      '--apply needs KISANBOL_DB_MODULE pointing at a module that exports a Prisma client as default.',
    );
  }

  const module = (await import(pathToFileURL(dbModulePath).href)) as {
    default?: PrismaMandiLike;
    prisma?: PrismaMandiLike;
  };
  const db = module.default ?? module.prisma;
  if (db === undefined) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      'The KISANBOL_DB_MODULE module does not export a Prisma client.',
    );
  }

  const service = new MandiService(createPrismaMandiRepository(db));
  const { upserted } = await service.importPrices(records);
  io.log(`upserted ${upserted} rows into mandi_prices`);
}

export async function runMandiImport(
  argv: readonly string[],
  io: ImportIo = defaultImportIo,
): Promise<number> {
  try {
    const args = parseImportArgs(argv);
    if (args.kind === 'help') {
      io.log(HELP);
      return 0;
    }

    const { options } = args;
    const text =
      options.file === undefined
        ? await io.fetchText(options.url as string)
        : await io.readText(options.file);

    const parseOptions: AmisParseOptions = {
      date: options.date,
      district: options.district,
      market: options.market,
      columnMap: options.columnMap,
    };

    const result =
      options.format === 'html'
        ? parseAmisHtml(text, parseOptions)
        : parseAmisCsv(text, parseOptions);

    for (const line of summarise(result)) io.log(line);

    if (options.out !== undefined) {
      const body = result.records.map((record) => JSON.stringify(record)).join('\n');
      await io.writeText(options.out, body === '' ? '' : `${body}\n`);
      io.log(`wrote ${result.records.length} records to ${options.out}`);
    }

    if (options.apply) {
      await applyRecords(result.records, io);
    } else {
      io.log('dry run: nothing written (pass --apply to save, --out to export)');
    }

    return result.records.length > 0 ? 0 : 1;
  } catch (error) {
    if (isModuleError(error)) {
      io.log(JSON.stringify(toErrorBody(error)));
    } else {
      io.log(`import failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    return 1;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  runMandiImport(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      process.stderr.write(`${String(error)}\n`);
      process.exitCode = 1;
    },
  );
}
