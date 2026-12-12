/**
 * Best-effort reader for AMIS Punjab city price pages.
 *
 * The site is ASP.NET; the daily "market changes" page needs a postback, but
 * per-city `ViewPrices.aspx?searchType=1&commodityId=<id>` pages contain a plain
 * table with Min/Max/Avg columns in Rs/100 kg. Prefer a CSV export when one is
 * available; this keeps the import unblocked until AMIS gives us a feed.
 *
 * These pages never say which city/district they are for in the table, so the
 * caller must pass `date` and `district`.
 */
import { ModuleError } from '../lib/errors.ts';
import {
  normaliseHeader,
  parseAmisRows,
  type AmisParseOptions,
  type CsvRow,
  type ParseResult,
} from './parse.ts';

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

export function decodeEntities(value: string): string {
  return value
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (entity) => {
      return ENTITIES[entity] ?? entity;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_match, decimal: string) =>
      String.fromCodePoint(Number.parseInt(decimal, 10)),
    );
}

function cellText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractTables(html: string): string[][][] {
  const tables: string[][][] = [];
  const tablePattern = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch: RegExpExecArray | null;

  while ((tableMatch = tablePattern.exec(html)) !== null) {
    const body = tableMatch[1] ?? '';
    const rows: string[][] = [];
    const rowPattern = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch: RegExpExecArray | null;

    while ((rowMatch = rowPattern.exec(body)) !== null) {
      const rowHtml = rowMatch[1] ?? '';
      const cells: string[] = [];
      const cellPattern = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi;
      let cellMatch: RegExpExecArray | null;

      while ((cellMatch = cellPattern.exec(rowHtml)) !== null) {
        cells.push(cellText(cellMatch[1] ?? ''));
      }

      if (cells.length > 0) rows.push(cells);
    }

    if (rows.length > 0) tables.push(rows);
  }

  return tables;
}

/** Drops the "Graph" link column AMIS renders between commodity and prices. */
function dropGraphColumn(rows: string[][]): string[][] {
  const headerIndex = rows.findIndex((cells) =>
    cells.some((cell) => normaliseHeader(cell) === 'commodity'),
  );
  if (headerIndex < 0) return rows;

  const header = rows[headerIndex] ?? [];
  const graphIndex = header.findIndex(
    (cell) => normaliseHeader(cell) === 'graph',
  );
  if (graphIndex < 0) return rows;

  return rows.map((cells) => {
    if (cells.length <= graphIndex) return cells;
    return [...cells.slice(0, graphIndex), ...cells.slice(graphIndex + 1)];
  });
}

export function findPriceTable(tables: readonly string[][][]): string[][] | null {
  for (const rows of tables) {
    const header = rows.find((cells) =>
      cells.some((cell) => normaliseHeader(cell) === 'commodity'),
    );
    if (header === undefined) continue;

    const numericRows = rows.filter(
      (cells) => cells.filter((cell) => /\d/.test(cell)).length >= 3,
    );
    if (numericRows.length > 0) return dropGraphColumn(rows);
  }
  return null;
}

export function parseAmisHtml(
  html: string,
  options: AmisParseOptions,
): ParseResult {
  const table = findPriceTable(extractTables(html));
  if (table === null) {
    throw new ModuleError(
      'invalid_import_file',
      400,
      'No AMIS price table found in the HTML.',
      ['Open the page in a browser, or export the rates as CSV.'],
    );
  }

  const headerIndex = table.findIndex((cells) =>
    cells.some((cell) => normaliseHeader(cell) === 'commodity'),
  );
  const header = table[headerIndex] ?? [];
  const rows: CsvRow[] = table
    .slice(headerIndex + 1)
    .map((cells, offset) => ({ line: headerIndex + offset + 2, cells }));

  return parseAmisRows(header, rows, options);
}
