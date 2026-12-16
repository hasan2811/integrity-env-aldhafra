import assert from 'node:assert/strict';
import IntegrityCore, {
  GENESIS_HASH,
  EVIDENCE_MODE_RESTRICTED,
  canonicalStringify,
  assignInspector,
  verifyAssignment,
  computeRecordHash,
  sealRecord,
  verifyChain,
  isPointInPolygon,
  checkGeofence,
  computeDailyMerkleRoot,
} from '../integrity-core.js';

async function runTests() {
  // (a) Deterministic Dispatch & Assignment Verification
  const inspectors = [
    { id: 'INS-01', name: 'Tariq' },
    { id: 'INS-02', name: 'Noura' },
    { id: 'INS-03', name: 'Khalid' },
  ];
  const d1 = await assignInspector({
    date: '2026-12-16',
    lastHash: GENESIS_HASH,
    zoneId: 'ZONE-AD-01',
    inspectors,
    history: [],
    cooldownDays: 90,
  });
  const d2 = await assignInspector({
    date: '2026-12-16',
    lastHash: GENESIS_HASH,
    zoneId: 'ZONE-AD-01',
    inspectors: [...inspectors].reverse(),
    history: [],
    cooldownDays: 90,
  });
  assert.equal(d1.seed, d2.seed);
  assert.equal(d1.assignedInspectorId, d2.assignedInspectorId);
  const verifiedAssign = await verifyAssignment(d1, { inspectors, history: [] });
  assert.equal(verifiedAssign.valid, true);

  // (b) Fallback Oldest-Visit Subset When All Inspectors Are In Cooldown
  const fallbackRes = await assignInspector({
    date: '2026-12-16',
    lastHash: GENESIS_HASH,
    zoneId: 'ZONE-AD-01',
    inspectors,
    history: [
      { inspectorId: 'INS-01', zoneId: 'ZONE-AD-01', timestamp: '2026-12-15T10:00:00Z' }, // yesterday
      { inspectorId: 'INS-02', zoneId: 'ZONE-AD-01', timestamp: '2026-12-14T10:00:00Z' }, // 2 days ago
      { inspectorId: 'INS-03', zoneId: 'ZONE-AD-01', timestamp: '2026-12-01T10:00:00Z' }, // oldest (15 days ago)
    ],
    cooldownDays: 90,
  });
  assert.equal(fallbackRes.fallbackUsed, true);
  assert.equal(fallbackRes.eligibleCount, 1);
  assert.equal(fallbackRes.assignedInspectorId, 'INS-03');

  // (c) 1-Character Tamper Detection + CASCADING_LINK_MISMATCH
  const b1 = await sealRecord({
    prevHash: GENESIS_HASH,
    recordId: 'ENV-2026-0001',
    inspectorId: 'INS-01',
    zoneId: 'ZONE-AD-01',
    payload: { items: { 'ENV-06': { status: 'FAIL_MAJOR', remarks: 'Oil leak' } } },
    timestamp: '2026-12-16T08:00:00Z',
  });
  const b2 = await sealRecord({
    prevHash: b1.hash,
    recordId: 'ENV-2026-0002',
    inspectorId: 'INS-02',
    zoneId: 'ZONE-AD-01',
    payload: { items: { 'ENV-06': { status: 'PASS', remarks: '' } } },
    timestamp: '2026-12-16T09:00:00Z',
  });
  const cleanVerify = await verifyChain([b1, b2]);
  assert.equal(cleanVerify.valid, true);
  assert.equal(cleanVerify.status, 'VERIFIED');

  // Tamper 1 character in b1 without updating b1.hash
  b1.payload.items['ENV-06'].status = 'PASS';
  const tamperedVerify = await verifyChain([b1, b2]);
  assert.equal(tamperedVerify.valid, false);
  assert.equal(tamperedVerify.status, 'TAMPERED');
  assert.equal(tamperedVerify.issues.length, 2);
  assert.equal(tamperedVerify.issues[0].type, 'HASH_MISMATCH');
  assert.equal(tamperedVerify.issues[0].recordId, 'ENV-2026-0001');
  assert.equal(tamperedVerify.issues[1].type, 'CASCADING_LINK_MISMATCH');
  assert.equal(tamperedVerify.issues[1].recordId, 'ENV-2026-0002');

  // (d) Canonical JSON & Multi-Evidence + Dispatch Seed Binding
  const c1 = canonicalStringify({ b: 2, a: { z: 1, y: 2 }, u: undefined });
  const c2 = canonicalStringify({ a: { y: 2, z: 1 }, b: 2 });
  assert.equal(c1, c2);
  const hMulti = await computeRecordHash({
    prevHash: GENESIS_HASH,
    recordId: 'ENV-MULTI',
    inspectorId: 'INS-01',
    zoneId: 'ZONE-AD-02',
    payload: { ok: true },
    evidenceHashes: ['aaa', 'bbb'],
    dispatchSeed: d1.seed,
    timestamp: '2026-12-16T10:00:00Z',
  });
  assert.equal(hMulti.length, 64);

  // (e) RESTRICTED_ZONE_NO_PHOTO Mode
  await assert.rejects(
    () =>
      sealRecord({
        recordId: 'ENV-RESTRICTED-ERR',
        inspectorId: 'INS-01',
        zoneId: 'ZONE-AD-04',
        payload: { items: {} },
        evidenceMode: EVIDENCE_MODE_RESTRICTED,
      }),
    /permitNumber or witnessConfirmation/
  );
  const restrictedBlock = await sealRecord({
    recordId: 'ENV-RESTRICTED-OK',
    inspectorId: 'INS-01',
    zoneId: 'ZONE-AD-04',
    payload: { items: {} },
    evidenceMode: EVIDENCE_MODE_RESTRICTED,
    permitNumber: 'NGPD-2026-8841',
    timestamp: '2026-12-16T10:30:00Z',
  });
  assert.equal(restrictedBlock.evidenceHash, EVIDENCE_MODE_RESTRICTED);
  assert.equal(restrictedBlock.payload.permitNumber, 'NGPD-2026-8841');

  // (f) GeoJSON Polygon Geofence + Daily Merkle Root
  const poly = {
    type: 'Polygon',
    coordinates: [
      [
        [52.72, 24.10],
        [52.74, 24.10],
        [52.74, 24.12],
        [52.72, 24.12],
        [52.72, 24.10],
      ],
    ],
  };
  assert.equal(isPointInPolygon({ lat: 24.11, lng: 52.73 }, poly), true);
  assert.equal(isPointInPolygon({ lat: 24.20, lng: 52.73 }, poly), false);
  const geoCheck = checkGeofence({ lat: 24.11, lng: 52.73 }, { polygon: poly });
  assert.equal(geoCheck.allowed, true);
  assert.equal(geoCheck.mode, 'POLYGON');

  const merkle1 = await computeDailyMerkleRoot([b1.hash, b2.hash, restrictedBlock.hash]);
  const merkle2 = await computeDailyMerkleRoot([b1.hash, b2.hash, restrictedBlock.hash]);
  assert.equal(merkle1.length, 64);
  assert.equal(merkle1, merkle2);
  assert.equal(await computeDailyMerkleRoot([]), GENESIS_HASH);

  console.log('ALL 6 INTEGRITY-CORE v1.1 TEST SUITES PASSED');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
