/**
 * Maps what a farmer says ("tamatar", "بھنڈی", "aloo") to a crop slug.
 *
 * Shared by the crops module and the mandi importer, which is why it lives in
 * `lib/` rather than inside a module: modules never import each other.
 */

export type MatchableCrop = {
  slug: string;
  nameEn: string;
  aliases: readonly string[];
};

const PUNCTUATION = /[^\p{L}\p{N}\s]/gu;

export function normaliseForMatch(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(PUNCTUATION, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns the best crop match, or undefined when nothing plausible matches.
 * Matching is deliberately conservative: a false crop is worse than no crop,
 * because the voice agent would list the wrong produce.
 */
export function resolveCropByText<T extends MatchableCrop>(
  crops: readonly T[],
  text: string,
): T | undefined {
  const needle = ` ${normaliseForMatch(text)} `;
  if (needle.trim().length === 0) return undefined;

  let best: { crop: T; score: number } | undefined;

  for (const crop of crops) {
    const names = [crop.slug, crop.nameEn, ...crop.aliases]
      .map(normaliseForMatch)
      .filter((name) => name.length > 0);

    for (const name of names) {
      let score = 0;
      if (needle.trim() === name) {
        score = 1_000;
      } else if (needle.includes(` ${name} `)) {
        score = 100 + name.length;
      } else if (name.length >= 4 && needle.includes(name)) {
        // Handles AMIS strings such as "PotatoFresh" or "Tomato (Desi)".
        score = 10 + name.length;
      }

      if (score > 0 && (best === undefined || score > best.score)) {
        best = { crop, score };
      }
    }
  }

  return best?.crop;
}
