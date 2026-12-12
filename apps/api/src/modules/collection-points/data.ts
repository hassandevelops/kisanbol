/**
 * Collection point seed.
 *
 * PLACEHOLDER: the pilot district and the operators of the collection points
 * are open questions in the PRD ("Who runs collection points"). Replace this
 * list when the team decides; the shape is the contract, not the names.
 *
 * No coordinates yet: TECH_SPEC only defines `collection_points.location`, and
 * the distance work is tracked in issue #6.
 */

export type CollectionPointSeed = {
  slug: string;
  name: string;
  district: string;
  tehsil: string;
  address: string;
  locationHint: string;
  openingHours: string;
};

export const COLLECTION_POINT_SEED: readonly CollectionPointSeed[] = [
  {
    slug: 'multan-city',
    name: 'Multan city collection point',
    district: 'Multan',
    tehsil: 'Multan City',
    address: 'Sabzi Mandi Road, Multan',
    locationHint: 'Opposite the main vegetable market gate',
    openingHours: '05:00-11:00, daily',
  },
  {
    slug: 'shujabad',
    name: 'Shujabad collection point',
    district: 'Multan',
    tehsil: 'Shujabad',
    address: 'Main Bazaar, Shujabad',
    locationHint: 'Beside the bus stand',
    openingHours: '05:30-10:30, daily',
  },
];
