/**
 * IntegrityCore SDK (v1.1.0)
 * ---------------------------------------------------------------------------
 * Lightweight, zero-dependency Cryptographic Integrity Layer for field
 * inspections, compliance audits, and tamper-evident record keeping.
 *
 * Implements:
 *  1. Verifiable Random Inspector Assignment (Deterministic SHA-256 + Cooldown + Oldest-Visit Subset Fallback)
 *  2. Geo-Locked Media & Multi-Evidence Hashing (H_img) + Restricted Zone Mode
 *  3. Sequential SHA-256 Hash Chaining + Cascading Link Verification
 *  4. Haversine & GeoJSON Polygon Geofencing + Daily Merkle Root Aggregation
 *
 * Standards: NIST FIPS PUB 180-4 (SHA-256), ISO 14001:2015, ISO 37001:2025 (Clause 9.2.4), ADOSH-SF v4.0
 * Environments: Browser (ES Modules / PWA), Cloudflare Workers, Node.js 18+
 * License: MIT
 */

export const GENESIS_HASH = '0'.repeat(64);
export const DEFAULT_COOLDOWN_DAYS = 90;
export const EVIDENCE_MODE_RESTRICTED = 'RESTRICTED_ZONE_NO_PHOTO';

/**
 * Deterministically serializes any JavaScript value by sorting object keys
 * recursively.
 *
 * @param {*} value
 * @returns {string}
 */
export function canonicalStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalStringify(item)).join(',') + ']';
  }
  const keys = Object.keys(value).sort();
  const entries = keys
    .filter((k) => value[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalStringify(value[k])}`);
  return '{' + entries.join(',') + '}';
}

function toUint8Array(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (typeof input === 'string') return new TextEncoder().encode(input);
  throw new TypeError('IntegrityCore.sha256 expects a string, ArrayBuffer, or Uint8Array.');
}

/**
 * Computes a lowercase 64-character hexadecimal SHA-256 digest using Web Crypto API.
 *
 * @param {string|ArrayBuffer|Uint8Array} input
 * @returns {Promise<string>}
 */
export async function sha256(input) {
  const subtle = globalThis?.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      'Web Crypto API (crypto.subtle) is not available in this runtime. ' +
      'Ensure HTTPS/localhost in browsers or Node.js 18+.'
    );
  }
  const bytes = toUint8Array(input);
  const hashBuffer = await subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes a tamper-evident evidence hash binding raw media bytes with
 * spatial-temporal metadata:
 *   H_img = SHA-256(Image_Binary || GPS_Coords || Timestamp)
 *
 * @param {Object} params
 * @param {Blob|File|ArrayBuffer|Uint8Array|string} params.media
 * @param {string|{lat:number, lng:number}} params.gpsCoords
 * @param {string} [params.timestamp]
 * @returns {Promise<{evidenceHash: string, gpsCoords: string, timestamp: string}>}
 */
export async function hashEvidence({ media, gpsCoords, timestamp = new Date().toISOString() }) {
  if (!media) {
    throw new Error('media is required for hashEvidence.');
  }

  let mediaBytes;
  if (typeof Blob !== 'undefined' && media instanceof Blob) {
    mediaBytes = new Uint8Array(await media.arrayBuffer());
  } else {
    mediaBytes = toUint8Array(media);
  }

  const normalizedGps =
    typeof gpsCoords === 'string'
      ? gpsCoords.trim()
      : `${Number(gpsCoords.lat).toFixed(6)},${Number(gpsCoords.lng).toFixed(6)}`;

  const metaBytes = new TextEncoder().encode(`||${normalizedGps}||${timestamp}`);
  const combined = new Uint8Array(mediaBytes.length + metaBytes.length);
  combined.set(mediaBytes, 0);
  combined.set(metaBytes, mediaBytes.length);

  const evidenceHash = await sha256(combined);
  return {
    evidenceHash,
    gpsCoords: normalizedGps,
    timestamp,
  };
}

function daysBetween(earlierIso, laterIso) {
  const t1 = Date.parse(earlierIso);
  const t2 = Date.parse(laterIso);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return Infinity;
  return (t2 - t1) / (1000 * 60 * 60 * 24);
}

/**
 * Verifiable Random Inspector Assignment with Automated Cooldown Rule (ISO 37001:2025 Clause 9.2.4).
 * When all inspectors are inside the cooldown window, restricts the fallback pool
 * strictly to the subset of inspectors with the oldest visit date to the zone.
 *
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function assignInspector({
  date,
  lastHash = GENESIS_HASH,
  zoneId,
  inspectors,
  history = [],
  cooldownDays = DEFAULT_COOLDOWN_DAYS,
}) {
  if (!date || !zoneId) {
    throw new Error('Both date and zoneId are required for assignInspector.');
  }
  if (!Array.isArray(inspectors) || inspectors.length === 0) {
    throw new Error('inspectors must be a non-empty array.');
  }

  const getId = (insp) => (typeof insp === 'string' ? insp : insp.id);

  const lastVisitByInspector = new Map();
  for (const entry of history) {
    if (entry.zoneId !== zoneId) continue;
    const visitDate = entry.date || entry.timestamp;
    if (!visitDate) continue;
    const prev = lastVisitByInspector.get(entry.inspectorId);
    if (!prev || Date.parse(visitDate) > Date.parse(prev)) {
      lastVisitByInspector.set(entry.inspectorId, visitDate);
    }
  }

  const eligiblePool = [];
  const excludedInspectors = [];

  for (const insp of inspectors) {
    const id = getId(insp);
    const lastVisit = lastVisitByInspector.get(id);
    if (lastVisit) {
      const elapsed = daysBetween(lastVisit, date);
      if (elapsed >= 0 && elapsed < cooldownDays) {
        excludedInspectors.push({
          inspector: insp,
          inspectorId: id,
          lastVisit,
          daysSinceLastVisit: Math.floor(elapsed),
          cooldownRemainingDays: Math.ceil(cooldownDays - elapsed),
        });
        continue;
      }
    }
    eligiblePool.push(insp);
  }

  let activePool = eligiblePool;
  let fallbackUsed = false;

  // Fallback: take ONLY the subset of inspectors with the oldest visit timestamp
  if (activePool.length === 0) {
    fallbackUsed = true;
    const visitTimes = inspectors.map((insp) =>
      Date.parse(lastVisitByInspector.get(getId(insp)) || '1970-01-01T00:00:00Z')
    );
    const oldestTime = Math.min(...visitTimes);
    activePool = inspectors.filter((_, idx) => visitTimes[idx] === oldestTime);
  }

  const sortedPool = [...activePool].sort((a, b) => getId(a).localeCompare(getId(b)));

  const seedInput = `${date}||${lastHash}||${zoneId}`;
  const seed = await sha256(seedInput);

  const seedInt = BigInt('0x' + seed.slice(0, 16));
  const assignedIndex = Number(seedInt % BigInt(sortedPool.length));
  const assignedInspector = sortedPool[assignedIndex];

  return {
    assignedInspector,
    assignedInspectorId: getId(assignedInspector),
    assignedIndex,
    seed,
    seedInput,
    date,
    lastHash,
    zoneId,
    cooldownDays,
    eligibleCount: sortedPool.length,
    eligiblePool: sortedPool,
    excludedInspectors,
    fallbackUsed,
  };
}

/**
 * Computes the canonical SHA-256 hash for a single ledger record.
 * Supports single `evidenceHash` or `evidenceHashes[]`, plus optional
 * `dispatchSeed`, `inspectorPoolHash`, and `signOffHashes`.
 *
 * @param {Object} record
 * @returns {Promise<string>}
 */
export async function computeRecordHash({
  prevHash = GENESIS_HASH,
  recordId,
  inspectorId,
  zoneId,
  payload,
  evidenceHash = 'NONE',
  evidenceHashes,
  signOffStatus = 'DUAL_SIGNED',
  timestamp,
  dispatchSeed,
  inspectorPoolHash,
  signOffHashes,
}) {
  const serializedPayload = canonicalStringify(payload ?? {});
  const normalizedEvidence =
    Array.isArray(evidenceHashes) && evidenceHashes.length > 0
      ? canonicalStringify(evidenceHashes)
      : String(evidenceHash);

  const parts = [
    prevHash,
    String(recordId),
    String(inspectorId),
    String(zoneId),
    serializedPayload,
    normalizedEvidence,
    String(signOffStatus),
    String(timestamp),
  ];

  if (dispatchSeed !== undefined || inspectorPoolHash !== undefined || signOffHashes !== undefined) {
    parts.push(canonicalStringify({ dispatchSeed, inspectorPoolHash, signOffHashes }));
  }

  return sha256(parts.join('||'));
}

/**
 * Seals an inspection or audit record into an immutable hash-chained block.
 * Validates `RESTRICTED_ZONE_NO_PHOTO` requires `permitNumber` or `witnessConfirmation`.
 *
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function sealRecord({
  prevHash = GENESIS_HASH,
  recordId,
  inspectorId,
  zoneId,
  payload,
  evidenceHash = 'NONE',
  evidenceHashes,
  evidenceMode,
  permitNumber,
  witnessConfirmation,
  signOffStatus = 'DUAL_SIGNED',
  timestamp = new Date().toISOString(),
  dispatchSeed,
  inspectorPoolHash,
  signOffHashes,
}) {
  if (!recordId || !inspectorId || !zoneId) {
    throw new Error('recordId, inspectorId, and zoneId are required to seal a record.');
  }

  const effectiveMode =
    evidenceMode || (evidenceHash === EVIDENCE_MODE_RESTRICTED ? EVIDENCE_MODE_RESTRICTED : undefined);
  let effectivePayload = payload ?? {};
  let effectiveEvidenceHash = evidenceHash;

  if (effectiveMode === EVIDENCE_MODE_RESTRICTED) {
    const permit = String(permitNumber || effectivePayload.permitNumber || '').trim();
    const witness = String(witnessConfirmation || effectivePayload.witnessConfirmation || '').trim();
    if (!permit && !witness) {
      throw new Error(
        'RESTRICTED_ZONE_NO_PHOTO requires either permitNumber or witnessConfirmation.'
      );
    }
    effectiveEvidenceHash = EVIDENCE_MODE_RESTRICTED;
    effectivePayload = {
      ...effectivePayload,
      evidenceMode: EVIDENCE_MODE_RESTRICTED,
      ...(permit ? { permitNumber: permit } : {}),
      ...(witness ? { witnessConfirmation: witness } : {}),
    };
  }

  const hash = await computeRecordHash({
    prevHash,
    recordId,
    inspectorId,
    zoneId,
    payload: effectivePayload,
    evidenceHash: effectiveEvidenceHash,
    evidenceHashes,
    signOffStatus,
    timestamp,
    dispatchSeed,
    inspectorPoolHash,
    signOffHashes,
  });

  return {
    recordId,
    inspectorId,
    zoneId,
    payload: effectivePayload,
    evidenceHash: effectiveEvidenceHash,
    ...(Array.isArray(evidenceHashes) && evidenceHashes.length > 0 ? { evidenceHashes } : {}),
    ...(effectiveMode ? { evidenceMode: effectiveMode } : {}),
    ...(dispatchSeed !== undefined ? { dispatchSeed } : {}),
    ...(inspectorPoolHash !== undefined ? { inspectorPoolHash } : {}),
    ...(signOffHashes !== undefined ? { signOffHashes } : {}),
    signOffStatus,
    timestamp,
    prevHash,
    hash,
  };
}

/**
 * Independently verifies an entire sequential hash chain from record 0 to N-1.
 * Advances `expectedPrevHash` with the recomputed hash so post-sealing edits
 * surface both `HASH_MISMATCH` and `CASCADING_LINK_MISMATCH` on subsequent blocks.
 *
 * @param {Array<Object>} records
 * @param {string} [genesisHash=GENESIS_HASH]
 * @returns {Promise<Object>}
 */
export async function verifyChain(records, genesisHash = GENESIS_HASH) {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

  if (!Array.isArray(records)) {
    throw new TypeError('verifyChain expects an array of sealed records.');
  }

  const issues = [];
  let expectedPrevHash = genesisHash;

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];

    if (rec.prevHash !== expectedPrevHash) {
      const hasPriorHashMismatch = issues.some((iss) => iss.type === 'HASH_MISMATCH');
      issues.push({
        index: i,
        recordId: rec.recordId,
        type: hasPriorHashMismatch ? 'CASCADING_LINK_MISMATCH' : 'LINK_MISMATCH',
        expectedPrevHash,
        actualPrevHash: rec.prevHash,
        message: hasPriorHashMismatch
          ? `Cascading chain link break at Record ${rec.recordId} (index ${i}) due to upstream modification.`
          : `Chain link broken at Record ${rec.recordId} (index ${i}).`,
      });
    }

    const recomputedHash = await computeRecordHash({
      prevHash: rec.prevHash,
      recordId: rec.recordId,
      inspectorId: rec.inspectorId,
      zoneId: rec.zoneId,
      payload: rec.payload,
      evidenceHash: rec.evidenceHash,
      evidenceHashes: rec.evidenceHashes,
      signOffStatus: rec.signOffStatus,
      timestamp: rec.timestamp,
      dispatchSeed: rec.dispatchSeed,
      inspectorPoolHash: rec.inspectorPoolHash,
      signOffHashes: rec.signOffHashes,
    });

    if (recomputedHash !== rec.hash) {
      issues.push({
        index: i,
        recordId: rec.recordId,
        type: 'HASH_MISMATCH',
        expectedHash: rec.hash,
        recomputedHash,
        message: `TAMPER DETECTED at Record ${rec.recordId} (index ${i}): payload or metadata modified after sealing.`,
      });
    }

    expectedPrevHash = recomputedHash;
  }

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const firstIssue = issues[0] || null;

  return {
    valid: issues.length === 0,
    status: issues.length === 0 ? 'VERIFIED' : 'TAMPERED',
    totalRecords: records.length,
    issueCount: issues.length,
    firstTamperedIndex: firstIssue ? firstIssue.index : null,
    firstTamperedRecordId: firstIssue ? firstIssue.recordId : null,
    issues,
    durationMs: Number((end - start).toFixed(2)),
  };
}

/**
 * Independently verifies that a past inspector assignment was mathematically
 * derived from the published seed and cooldown rules.
 */
export async function verifyAssignment(claimedAssignment, { inspectors, history = [] }) {
  const recomputed = await assignInspector({
    date: claimedAssignment.date,
    lastHash: claimedAssignment.lastHash,
    zoneId: claimedAssignment.zoneId,
    inspectors,
    history,
    cooldownDays: claimedAssignment.cooldownDays ?? DEFAULT_COOLDOWN_DAYS,
  });

  const valid =
    recomputed.seed === claimedAssignment.seed &&
    recomputed.assignedInspectorId === claimedAssignment.assignedInspectorId;

  return {
    valid,
    expectedInspectorId: recomputed.assignedInspectorId,
    claimedInspectorId: claimedAssignment.assignedInspectorId,
    expectedSeed: recomputed.seed,
  };
}

/**
 * Computes Haversine distance in meters between two {lat, lng} points.
 */
export function haversineDistanceMeters(p1, p2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(p2.lat - p1.lat);
  const dLng = toRad(p2.lng - p1.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(p1.lat)) * Math.cos(toRad(p2.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Ray-casting Point-in-Polygon check for GeoJSON Polygon or ring of [lng, lat] / {lat, lng}.
 *
 * @param {{lat:number, lng:number}|[number,number]} point
 * @param {Object|Array} polygon - GeoJSON Polygon or array of coordinates
 * @returns {boolean}
 */
export function isPointInPolygon(point, polygon) {
  const ptLng = Array.isArray(point) ? point[0] : point.lng;
  const ptLat = Array.isArray(point) ? point[1] : point.lat;
  const ring = polygon?.type === 'Polygon' ? polygon.coordinates?.[0] : polygon;
  if (!Array.isArray(ring) || ring.length < 3) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = Array.isArray(ring[i]) ? ring[i][0] : ring[i].lng;
    const yi = Array.isArray(ring[i]) ? ring[i][1] : ring[i].lat;
    const xj = Array.isArray(ring[j]) ? ring[j][0] : ring[j].lng;
    const yj = Array.isArray(ring[j]) ? ring[j][1] : ring[j].lat;

    const intersect =
      yi > ptLat !== yj > ptLat &&
      ptLng < ((xj - xi) * (ptLat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Checks whether a point is within a zone (supports GeoJSON Polygon or Haversine radius).
 */
export function checkGeofence(point, zone) {
  if (zone?.polygon) {
    return { allowed: isPointInPolygon(point, zone.polygon), mode: 'POLYGON', distanceMeters: 0 };
  }
  const distanceMeters = haversineDistanceMeters(point, { lat: zone.lat, lng: zone.lng });
  const radius = zone.radiusMeters ?? 100;
  return { allowed: distanceMeters <= radius, mode: 'RADIUS', distanceMeters };
}

/**
 * Computes a deterministic SHA-256 Daily Merkle Root from an ordered list of zone tip/record hashes.
 *
 * @param {Array<string>} hashes
 * @returns {Promise<string>}
 */
export async function computeDailyMerkleRoot(hashes) {
  if (!Array.isArray(hashes) || hashes.length === 0) {
    return GENESIS_HASH;
  }
  let level = hashes.map((h) => String(h));
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : level[i];
      next.push(await sha256(`${left}||${right}`));
    }
    level = next;
  }
  return level[0];
}

export const IntegrityCore = {
  GENESIS_HASH,
  DEFAULT_COOLDOWN_DAYS,
  EVIDENCE_MODE_RESTRICTED,
  canonicalStringify,
  sha256,
  hashEvidence,
  assignInspector,
  computeRecordHash,
  sealRecord,
  verifyChain,
  verifyAssignment,
  haversineDistanceMeters,
  isPointInPolygon,
  checkGeofence,
  computeDailyMerkleRoot,
};

export default IntegrityCore;
