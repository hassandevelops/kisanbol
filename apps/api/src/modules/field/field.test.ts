import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafePhotoKey,
  validatePhotoKeys,
  weighVerdict,
} from './rules.ts';
import {
  createFieldService,
  type FieldAssignment,
  type FieldCheckRecord,
  type FieldRepository,
} from './service.ts';
import { ModuleError } from '../lib/errors.ts';
import { requireActor } from '../lib/actor.ts';
import type {
  CoreFarmerActions,
  CoreOrderActions,
  PhotoSigner,
} from '../lib/core-services.ts';

const NOW = new Date('2026-12-12T06:00:00.000Z');
const now = () => NOW;

function assignment(overrides: Partial<FieldAssignment> = {}): FieldAssignment {
  return {
    orderId: 'order-1',
    farmerId: 'farmer-1',
    pointId: 'shujabad',
    expectedQtyG: 100_000,
    cropSlug: 'tomato',
    farmerName: 'Allah Ditta',
    farmerPhoneMasked: '+92*******567',
    ...overrides,
  };
}

function repository(overrides: Partial<FieldRepository> = {}) {
  const saved: FieldCheckRecord[] = [];
  const repo: FieldRepository & { saved: FieldCheckRecord[] } = {
    async findAssignment() {
      return assignment();
    },
    async listAssignments() {
      return [assignment()];
    },
    async saveCheck(check) {
      saved.push(check);
    },
    async findCheck() {
      return null;
    },
    ...overrides,
    saved,
  };
  return repo;
}

function coreOrders(overrides: Partial<CoreOrderActions> = {}) {
  const calls: Array<{ orderId: string; checkId: string; confirmedQtyG: number }> =
    [];
  const actions: CoreOrderActions = {
    async schedulePickup() {},
    async markPickedUp(input) {
      calls.push(input);
    },
    ...overrides,
  };
  return { actions, calls };
}

function coreFarmers(overrides: Partial<CoreFarmerActions> = {}) {
  const calls: Array<{ farmerId: string; method: string }> = [];
  const actions: CoreFarmerActions = {
    async verify(input) {
      calls.push({ farmerId: input.farmerId, method: input.method });
    },
    ...overrides,
  };
  return { actions, calls };
}

test('small weight differences pass without a reason', () => {
  const verdict = weighVerdict(100_000, 103_000);
  assert.equal(verdict.kind, 'ok');
  assert.equal(verdict.deltaG, 3_000);
  assert.equal(verdict.variancePct, 3);
});

test('the free allowance is at least 500 g', () => {
  assert.equal(weighVerdict(1_000, 1_400).kind, 'ok'); // 40%, but only 400 g
  assert.equal(weighVerdict(2_000, 2_600).kind, 'needs_reason'); // 30%, 600 g
});

test('a large variance needs a reason; an absurd one is rejected', () => {
  const needsReason = weighVerdict(100_000, 80_000);
  assert.equal(needsReason.kind, 'needs_reason');
  assert.match(
    needsReason.kind === 'needs_reason' ? needsReason.message : '',
    /20%/,
  );

  assert.equal(weighVerdict(100_000, 30_000).kind, 'rejected');
  assert.throws(() => weighVerdict(0, 1_000), ModuleError);
  assert.throws(() => weighVerdict(1_000, 0), ModuleError);
});

test('photo keys cannot escape their prefix', () => {
  assert.equal(isSafePhotoKey('checks/chk_1/abc.jpg'), true);
  assert.equal(isSafePhotoKey('../secrets/key.jpg'), false);
  assert.equal(isSafePhotoKey('/etc/passwd'), false);
  assert.throws(() => validatePhotoKeys([]), ModuleError);
  assert.throws(
    () => validatePhotoKeys(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg', 'f.jpg', 'g.jpg']),
    ModuleError,
  );
});

test('check-in confirms the pickup in core, then saves a check', async () => {
  const repo = repository();
  const core = coreOrders();
  const service = createFieldService({
    repo,
    orders: core.actions,
    farmers: coreFarmers().actions,
    now,
    newId: () => 'chk_1',
  });

  const check = await service.checkIn(
    {
      orderId: 'order-1',
      agentId: 'agent-1',
      confirmedQtyG: 101_000,
      photoKeys: ['checks/chk_1/a.jpg'],
      notes: 'Dry, clean crates',
    },
    'agent-1',
  );

  assert.equal(check.id, 'chk_1');
  assert.equal(check.status, 'confirmed');
  assert.equal(check.pointId, 'shujabad');
  assert.equal(check.variancePct, 1);
  assert.deepEqual(core.calls, [
    { orderId: 'order-1', checkId: 'chk_1', confirmedQtyG: 101_000 },
  ]);
  assert.equal(repo.saved.length, 1);
});

test('a variance outside the allowance needs a reason', async () => {
  const repo = repository();
  const core = coreOrders();
  const service = createFieldService({
    repo,
    orders: core.actions,
    farmers: coreFarmers().actions,
    now,
  });

  await assert.rejects(
    () =>
      service.checkIn(
        {
          orderId: 'order-1',
          agentId: 'agent-1',
          confirmedQtyG: 80_000,
          photoKeys: ['checks/chk_1/a.jpg'],
        },
        'agent-1',
      ),
    (error: unknown) =>
      error instanceof ModuleError && error.statusCode === 422,
  );
  assert.equal(core.calls.length, 0);

  const withReason = await service.checkIn(
    {
      orderId: 'order-1',
      agentId: 'agent-1',
      confirmedQtyG: 80_000,
      photoKeys: ['checks/chk_1/a.jpg'],
      varianceReason: 'Two crates were damaged on the way',
    },
    'agent-1',
  );
  assert.equal(withReason.varianceReason, 'Two crates were damaged on the way');
});

test('a core rejection leaves no check behind', async () => {
  const repo = repository();
  const service = createFieldService({
    repo,
    orders: coreOrders({
      async markPickedUp() {
        throw Object.assign(new Error('wrong status'), { statusCode: 409 });
      },
    }).actions,
    farmers: coreFarmers().actions,
    now,
  });

  await assert.rejects(
    () =>
      service.checkIn(
        {
          orderId: 'order-1',
          agentId: 'agent-1',
          confirmedQtyG: 100_000,
          photoKeys: ['checks/chk_1/a.jpg'],
        },
        'agent-1',
      ),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'core_rejected',
  );
  assert.equal(repo.saved.length, 0);
});

test('checking in with no assignment is a typed 404', async () => {
  const service = createFieldService({
    repo: repository({ async findAssignment() { return null; } }),
    orders: coreOrders().actions,
    farmers: coreFarmers().actions,
    now,
  });

  await assert.rejects(
    () =>
      service.checkIn(
        {
          orderId: 'order-9',
          agentId: 'agent-1',
          confirmedQtyG: 100_000,
          photoKeys: ['checks/chk_1/a.jpg'],
        },
        'agent-1',
      ),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'field_assignment_not_found',
  );
});

test('a check with no photo is refused before core is called', async () => {
  const core = coreOrders();
  const service = createFieldService({
    repo: repository(),
    orders: core.actions,
    farmers: coreFarmers().actions,
    now,
  });

  await assert.rejects(
    () =>
      service.checkIn(
        {
          orderId: 'order-1',
          agentId: 'agent-1',
          confirmedQtyG: 100_000,
          photoKeys: [],
        },
        'agent-1',
      ),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'field_check_invalid',
  );
  assert.equal(core.calls.length, 0);
});

test('verifying a farmer goes through core with the acting agent', async () => {
  const farmers = coreFarmers();
  const service = createFieldService({
    repo: repository(),
    orders: coreOrders().actions,
    farmers: farmers.actions,
    now,
  });

  await service.verifyFarmer({ farmerId: 'farmer-1', method: 'field_visit' }, 'agent-1');

  assert.deepEqual(farmers.calls, [
    { farmerId: 'farmer-1', method: 'field_visit' },
  ]);
});

test('verification reports core failures as typed errors', async () => {
  const service = createFieldService({
    repo: repository(),
    orders: coreOrders().actions,
    farmers: coreFarmers({
      async verify() {
        throw Object.assign(new Error('already verified'), { statusCode: 409 });
      },
    }).actions,
    now,
  });

  await assert.rejects(
    () => service.verifyFarmer({ farmerId: 'farmer-1', method: 'cnic_check' }, 'agent-1'),
    (error: unknown) =>
      error instanceof ModuleError && error.statusCode === 409,
  );
});

test('photo upload URLs are signed per check and typed', async () => {
  const signer: PhotoSigner = {
    async sign(key) {
      return `https://r2.example/${key}?sig=abc`;
    },
  };

  const service = createFieldService({
    repo: repository({
      async findCheck() {
        return {
          id: 'chk_1',
          orderId: 'order-1',
          pointId: 'shujabad',
          agentId: 'agent-1',
          expectedQtyG: 100_000,
          confirmedQtyG: 100_000,
          variancePct: 0,
          varianceReason: null,
          photoKeys: ['checks/chk_1/a.jpg'],
          notes: null,
          status: 'confirmed',
          checkedInAt: NOW.toISOString(),
        };
      },
    }),
    orders: coreOrders().actions,
    farmers: coreFarmers().actions,
    photos: signer,
    now,
  });

  const upload = await service.photoUploadUrl({
    checkId: 'chk_1',
    contentType: 'image/webp',
  });
  assert.match(upload.key, /^checks\/chk_1\/[a-z0-9]+\.webp$/);
  assert.match(upload.url, /^https:\/\/r2\.example\/checks\/chk_1\//);

  await assert.rejects(
    () => service.photoUploadUrl({ checkId: 'chk_1', contentType: 'image/svg+xml' }),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'field_check_invalid',
  );
});

test('without storage configured the agent is told to continue without a photo', async () => {
  const service = createFieldService({
    repo: repository(),
    orders: coreOrders().actions,
    farmers: coreFarmers().actions,
    now,
  });

  await assert.rejects(
    () => service.photoUploadUrl({ checkId: 'chk_1', contentType: 'image/jpeg' }),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'storage_unavailable',
  );
});

test('role checks: missing actor 401, wrong role 403', () => {
  assert.throws(
    () => requireActor({}, ['ops']),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'unauthenticated',
  );
  assert.throws(
    () => requireActor({ user: { id: 'u1', role: 'buyer' } }, ['ops']),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'forbidden',
  );
  assert.deepEqual(requireActor({ user: { id: 'u1', role: 'ops' } }, ['ops']), {
    id: 'u1',
    role: 'ops',
  });
});
