/**
 * Crop catalogue seed data for the crops module.
 *
 * The data itself lives in `lib/crop-seed.ts` so the mandi importer can resolve
 * AMIS commodity names without importing this module.
 */

export {
  CROP_SEED,
  validateCropSeed,
  type CropGradeSeed,
  type CropSeed,
} from '../lib/crop-seed.ts';
