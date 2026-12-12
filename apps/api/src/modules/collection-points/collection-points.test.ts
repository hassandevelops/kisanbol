import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLLECTION_POINT_SEED } from './data.ts';
import {
  filterCollectionPoints,
  listCollectionPoints,
  requireCollectionPoint,
  toCollectionPointDto,
} from './service.ts';
import { ModuleError } from '../lib/errors.ts';

test('the seed lists every point with a stable id', () => {
  const points = listCollectionPoints();
  assert.equal(points.length, COLLECTION_POINT_SEED.length);
  assert.equal(new Set(points.map((point) => point.id)).size, points.length);
  for (const point of points) {
    assert.equal(point.id, point.slug);
    assert.ok(point.district.length > 0);
    assert.ok(point.openingHours.length > 0);
  }
});

test('filters match district and tehsil case-insensitively', () => {
  assert.equal(listCollectionPoints(undefined, { district: 'multan' }).length, 2);
  assert.equal(listCollectionPoints(undefined, { tehsil: 'SHUJABAD' }).length, 1);
  assert.equal(
    listCollectionPoints(undefined, { district: 'Lahore' }).length,
    0,
  );
});

test('filtering a fetched list works on DTOs, not only the seed', () => {
  const fetched = [
    toCollectionPointDto(COLLECTION_POINT_SEED[0]!),
    toCollectionPointDto(COLLECTION_POINT_SEED[1]!),
  ];
  assert.equal(filterCollectionPoints(fetched, { tehsil: 'Multan City' }).length, 1);
});

test('an unknown point is a typed 404', () => {
  assert.throws(
    () => requireCollectionPoint(COLLECTION_POINT_SEED, 'nowhere'),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'collection_point_not_found' &&
      error.statusCode === 404,
  );
});
