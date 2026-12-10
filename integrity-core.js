/**
 * IntegrityCore SDK (v1.0.0)
 * ---------------------------------------------------------------------------
 * Lightweight, zero-dependency Cryptographic Integrity Layer for field
 * inspections, compliance audits, and tamper-evident record keeping.
 *
 * Implements:
 *  1. Verifiable Random Inspector Assignment (Deterministic SHA-256 + Cooldown)
 *  2. Geo-Locked Media & Evidence Hashing (H_img)
 *  3. Sequential SHA-256 Hash Chaining (Tamper-Evident Audit Trail)
 *  4. Independent Chain & Assignment Verification Engine
 *
 * Standards: NIST FIPS PUB 180-4 (SHA-256), ISO 14001, ISO 37001
 * Environments: Browser (ES Modules / PWA), Next.js / React, Cloudflare Workers, Node.js 18+
 * License: MIT
 */

export const GENESIS_HASH = '0'.repeat(64);
export const DEFAULT_COOLDOWN_DAYS = 90;

/**
 * Deterministically serializes any JavaScript value by sorting object keys
 * recursively. Ensures identical payloads always produce identical SHA-256 hashes
 * regardless of database or JSON parser key ordering.
 *
 * @param {*} value - Any JSON-serializable value
 * @returns {string} Canonical JSON string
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

/**
 * Converts a string, ArrayBuffer, or Uint8Array into a Uint8Array.
 *
 * @param {string|ArrayBuffer|Uint8Array} input
 * @returns {Uint8Array}
 */
function toUint8Array(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (typeof input === 'string') return new TextEncoder().encode(input);
  throw new TypeError('IntegrityCore.sha256 expects a string, ArrayBuffer, or Uint8Array.');
}

/**
 * Computes a lowercase 64-character hexadecimal SHA-256 digest using the
 * standard Web Crypto API (supported in all modern browsers, Deno, Edge, and Node 18+).
 *
 * @param {string|ArrayBuffer|Uint8Array} input
 * @returns {Promise<string>} 64-char hex SHA-256 hash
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
 * @param {Blob|File|ArrayBuffer|Uint8Array|string} params.media - Captured file/blob, bytes, or base64/dataURL string
 * @param {string|{lat:number, lng:number}} params.gpsCoords - GPS coordinates at capture time
 * @param {string} [params.timestamp] - ISO-8601 UTC timestamp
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

/**
 * Computes the number of whole days between two ISO date strings.
 *
 * @param {string} earlierIso
 * @param {string} laterIso
 * @returns {number}
 */
function daysBetween(earlierIso, laterIso) {
  const t1 = Date.parse(earlierIso);
  const t2 = Date.parse(laterIso);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return Infinity;
  return (t2 - t1) / (1000 * 60 * 60 * 24);
}

/**
 * Verifiable Random Inspector Assignment with Automated Cooldown Rule.
 *
 * Formula:
 *   Seed_t = SHA-256(Date_t || H_(n-1) || Zone_ID)
 *   Assigned_Index = BigInt('0x' + Seed_t.slice(0, 16)) % BigInt(k)
 *
 * @param {Object} params
 * @param {string} params.date - Scheduled UTC date (e.g. '2026-12-01')
 * @param {string} [params.lastHash=GENESIS_HASH] - Hash of the latest sealed ledger record
 * @param {string} params.zoneId - Target site/zone identifier
 * @param {Array<string|Object>} params.inspectors - Active inspectors (string IDs or objects with `id`)
 * @param {Array<{inspectorId:string, zoneId:string, date?:string, timestamp?:string}>} [params.history=[]] - Past inspection history
 * @param {number} [params.cooldownDays=90] - Minimum rotation cooldown in days
 * @returns {Promise<Object>} Deterministic, auditable dispatch result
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

  // Build map of most recent audit date per inspector for this zoneId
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

  // Edge case: if all inspectors are inside the cooldown window, pick from those with the oldest visit
  if (activePool.length === 0) {
    fallbackUsed = true;
    activePool = [...inspectors].sort((a, b) => {
      const da = Date.parse(lastVisitByInspector.get(getId(a)) || '1970-01-01');
      const db = Date.parse(lastVisitByInspector.get(getId(b)) || '1970-01-01');
      return da - db;
    });
  }

  // Sort eligible pool by ID for deterministic ordering across runtimes
  const sortedPool = [...activePool].sort((a, b) => getId(a).localeCompare(getId(b)));

  const seedInput = `${date}||${lastHash}||${zoneId}`;
  const seed = await sha256(seedInput);

  // Use 64-bit unsigned integer slice via BigInt to avoid JS Number precision issues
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
 * Computes the canonical SHA-256 hash for a single ledger record:
 *   H_n = SHA-256(H_(n-1) || Record_ID_n || Inspector_ID || Zone_ID ||
 *                 Canonical_Payload || H_img || SignOff_Status || Timestamp)
 *
 * @param {Object} record
 * @returns {Promise<string>} 64-char hex SHA-256 hash
 */
export async function computeRecordHash({
  prevHash = GENESIS_HASH,
  recordId,
  inspectorId,
  zoneId,
  payload,
  evidenceHash = 'NONE',
  signOffStatus = 'DUAL_SIGNED',
  timestamp,
}) {
  const serializedPayload = canonicalStringify(payload ?? {});
  const preimage = [
    prevHash,
    String(recordId),
    String(inspectorId),
    String(zoneId),
    serializedPayload,
    String(evidenceHash),
    String(signOffStatus),
    String(timestamp),
  ].join('||');

  return sha256(preimage);
}

/**
 * Seals an inspection or audit record into an immutable hash-chained block.
 *
 * @param {Object} params
 * @param {string} [params.prevHash=GENESIS_HASH] - Hash of the previous record in the ledger
 * @param {string} params.recordId - Unique sequential or UUID record identifier
 * @param {string} params.inspectorId - Assigned inspector ID
 * @param {string} params.zoneId - Site/zone/facility ID
 * @param {Object} params.payload - Arbitrary domain payload (checklist items, scores, remarks, etc.)
 * @param {string} [params.evidenceHash='NONE'] - SHA-256 hash of captured field media
 * @param {string} [params.signOffStatus='DUAL_SIGNED'] - e.g. 'DUAL_SIGNED' | 'REFUSED_TO_SIGN' | 'SINGLE_SIGNED'
 * @param {string} [params.timestamp] - ISO-8601 UTC timestamp
 * @returns {Promise<Object>} Sealed ledger block ready for storage
 */
export async function sealRecord({
  prevHash = GENESIS_HASH,
  recordId,
  inspectorId,
  zoneId,
  payload,
  evidenceHash = 'NONE',
  signOffStatus = 'DUAL_SIGNED',
  timestamp = new Date().toISOString(),
}) {
  if (!recordId || !inspectorId || !zoneId) {
    throw new Error('recordId, inspectorId, and zoneId are required to seal a record.');
  }

  const hash = await computeRecordHash({
    prevHash,
    recordId,
    inspectorId,
    zoneId,
    payload,
    evidenceHash,
    signOffStatus,
    timestamp,
  });

  return {
    recordId,
    inspectorId,
    zoneId,
    payload,
    evidenceHash,
    signOffStatus,
    timestamp,
    prevHash,
    hash,
  };
}

/**
 * Independently verifies an entire sequential hash chain from record 0 to N-1.
 * Detects both direct payload tampering (HASH_MISMATCH) and broken chain links (LINK_MISMATCH).
 *
 * @param {Array<Object>} records - Ordered array of sealed ledger blocks
 * @param {string} [genesisHash=GENESIS_HASH] - Expected prevHash of record 0
 * @returns {Promise<Object>} Full cryptographic audit report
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

    // 1. Verify chain pointer continuity
    if (rec.prevHash !== expectedPrevHash) {
      issues.push({
        index: i,
        recordId: rec.recordId,
        type: 'LINK_MISMATCH',
        expectedPrevHash,
        actualPrevHash: rec.prevHash,
        message: `Chain link broken at Record ${rec.recordId} (index ${i}).`,
      });
    }

    // 2. Recompute cryptographic hash from current record fields
    const recomputedHash = await computeRecordHash({
      prevHash: rec.prevHash,
      recordId: rec.recordId,
      inspectorId: rec.inspectorId,
      zoneId: rec.zoneId,
      payload: rec.payload,
      evidenceHash: rec.evidenceHash,
      signOffStatus: rec.signOffStatus,
      timestamp: rec.timestamp,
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

    // Advance pointer using the recomputed hash so cascading breaks are surfaced clearly
    expectedPrevHash = rec.hash;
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
 * derived from the published seed and cooldown rules (anti-override check).
 *
 * @param {Object} claimedAssignment - Output previously produced by assignInspector()
 * @param {Object} context
 * @param {Array<string|Object>} context.inspectors - Active inspector pool at assignment time
 * @param {Array<Object>} [context.history=[]] - Historical inspection records prior to assignment
 * @returns {Promise<{valid: boolean, expectedInspectorId: string, claimedInspectorId: string, expectedSeed: string}>}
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
 * Default namespace export for convenient single-object importing:
 *   import IntegrityCore from './integrity-core.js';
 */
export const IntegrityCore = {
  GENESIS_HASH,
  DEFAULT_COOLDOWN_DAYS,
  canonicalStringify,
  sha256,
  hashEvidence,
  assignInspector,
  computeRecordHash,
  sealRecord,
  verifyChain,
  verifyAssignment,
};

export default IntegrityCore;
