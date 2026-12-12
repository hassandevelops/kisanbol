/**
 * Mandi price service: find the latest price, compute the suggestion, import.
 *
 * The repository is injected so the module has no dependency on Hassan's
 * Prisma client or on the core app. When the DB is down or the crop has no
 * price yet, the caller gets a typed error and the voice agent lets the farmer
 * name his own price (CLAUDE.md rule 6).
 */
import { ModuleError } from '../lib/errors';
import { computeSuggestedPrice, type SuggestPriceOptions } from './suggest';
import type { MandiPriceRecord } from './parse';

export type MandiPriceQuery = {
  cropId: string;
  district: string;
  /** ISO date; defaults to today in Pakistan time. */
  date?: string;
};

export type MandiPriceDto = {
  cropId: string;
  mandi: string;
  district: string;
  date: string;
  minPaisaPerKg: number;
  maxPaisaPerKg: number;
  modalPaisaPerKg: number;
  suggestedPaisaPerKg: number;
  upliftPct: number;
  source: string;
};

export interface MandiRepository {
  findLatestPrice(input: {
    cropId: string;
    district: string;
    onOrBefore: string;
  }): Promise<MandiPriceRecord | null>;
  upsertPrices(records: readonly MandiPriceRecord[]): Promise<number>;
}

/** Asia/Karachi is UTC+5; the UTC date is wrong for four hours every night. */
export function todayInPakistan(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export class MandiService {
  private readonly repo: MandiRepository;
  private readonly options: {
    suggest?: SuggestPriceOptions;
    today?: () => string;
  };

  constructor(
    repo: MandiRepository,
    options: { suggest?: SuggestPriceOptions; today?: () => string } = {},
  ) {
    this.repo = repo;
    this.options = options;
  }

  async getPriceForAgent(query: MandiPriceQuery): Promise<MandiPriceDto> {
    const onOrBefore = query.date ?? (this.options.today ?? todayInPakistan)();

    let record: MandiPriceRecord | null;
    try {
      record = await this.repo.findLatestPrice({
        cropId: query.cropId,
        district: query.district,
        onOrBefore,
      });
    } catch {
      throw new ModuleError(
        'mandi_price_unavailable',
        503,
        'Mandi prices are temporarily unavailable.',
      );
    }

    if (record === null) {
      throw new ModuleError(
        'mandi_price_unavailable',
        404,
        `No mandi price for this crop in ${query.district} yet.`,
      );
    }

    const suggestion = computeSuggestedPrice(
      {
        minPaisaPerKg: record.minPaisaPerKg,
        maxPaisaPerKg: record.maxPaisaPerKg,
        modalPaisaPerKg: record.modalPaisaPerKg,
      },
      this.options.suggest,
    );

    return {
      cropId: record.cropId,
      mandi: record.mandi,
      district: record.district,
      date: record.date,
      minPaisaPerKg: record.minPaisaPerKg,
      maxPaisaPerKg: record.maxPaisaPerKg,
      modalPaisaPerKg: record.modalPaisaPerKg,
      suggestedPaisaPerKg: suggestion.suggestedPaisaPerKg,
      upliftPct: suggestion.upliftPct,
      source: record.source,
    };
  }

  async importPrices(
    records: readonly MandiPriceRecord[],
  ): Promise<{ upserted: number }> {
    if (records.length === 0) return { upserted: 0 };

    try {
      const upserted = await this.repo.upsertPrices(records);
      return { upserted };
    } catch {
      throw new ModuleError(
        'mandi_price_unavailable',
        503,
        'Could not save mandi prices.',
      );
    }
  }
}

/** Structural slice of Prisma used by the import CLI's `--apply` flag. */
export type PrismaMandiLike = {
  crop: {
    findUnique(args: {
      where: { id: string };
    }): Promise<{ id: string } | null>;
  };
  mandiPrice: {
    findFirst(args: unknown): Promise<PrismaMandiRow | null>;
    upsert(args: unknown): Promise<unknown>;
  };
};

type PrismaMandiRow = {
  mandi: string;
  district: string | null;
  date: string | Date;
  minPaisaPerKg: number;
  maxPaisaPerKg: number;
  modalPaisaPerKg: number;
};

/**
 * Adapter for the `mandi_prices` table in TECH_SPEC §4. Field names must match
 * Hassan's final Prisma model; see HANDOFF.md. Dates are stored as `@db.Date`,
 * which Prisma returns as a Date at UTC midnight.
 */
export function createPrismaMandiRepository(
  db: PrismaMandiLike,
): MandiRepository {
  const cropIds = new Map<string, string>();

  /** Crop.id is the slug in the core schema, so this is a cache, not a lookup. */
  async function cropIdFor(id: string): Promise<string> {
    const cached = cropIds.get(id);
    if (cached !== undefined) return cached;

    const crop = await db.crop.findUnique({ where: { id } });
    if (crop === null) {
      throw new ModuleError('crop_not_found', 404, `No crop "${id}".`);
    }
    cropIds.set(id, crop.id);
    return crop.id;
  }

  return {
    async findLatestPrice(input) {
      const cropId = await cropIdFor(input.cropId);
      const row = await db.mandiPrice.findFirst({
        where: {
          cropId,
          district: { equals: input.district, mode: 'insensitive' },
          date: { lte: new Date(`${input.onOrBefore}T00:00:00.000Z`) },
        },
        orderBy: [{ date: 'desc' }, { mandi: 'asc' }],
      });

      if (row === null) return null;

      const date =
        row.date instanceof Date
          ? row.date.toISOString().slice(0, 10)
          : String(row.date).slice(0, 10);

      return {
        cropId: input.cropId,
        mandi: row.mandi,
        district: row.district ?? input.district,
        date,
        minPaisaPerKg: row.minPaisaPerKg,
        maxPaisaPerKg: row.maxPaisaPerKg,
        modalPaisaPerKg: row.modalPaisaPerKg,
        source: 'amis_punjab',
      };
    },

    async upsertPrices(records) {
      let upserted = 0;
      for (const record of records) {
        const cropId = await cropIdFor(record.cropId);
        const date = new Date(`${record.date}T00:00:00.000Z`);
        await db.mandiPrice.upsert({
          where: {
            cropId_mandi_date: { cropId, mandi: record.mandi, date },
          },
          create: {
            cropId,
            mandi: record.mandi,
            district: record.district,
            date,
            minPaisaPerKg: record.minPaisaPerKg,
            maxPaisaPerKg: record.maxPaisaPerKg,
            modalPaisaPerKg: record.modalPaisaPerKg,
          },
          update: {
            district: record.district,
            minPaisaPerKg: record.minPaisaPerKg,
            maxPaisaPerKg: record.maxPaisaPerKg,
            modalPaisaPerKg: record.modalPaisaPerKg,
          },
        });
        upserted += 1;
      }
      return upserted;
    },
  };
}
