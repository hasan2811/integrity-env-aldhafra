import { DEFAULT_COOLDOWN_DAYS } from '../../public/integrity-core.js';
import { json, errorJson } from '../_shared/http.js';

function mapRecord(row) {
  let payload = {};
  try {
    payload = JSON.parse(row.payload_json);
  } catch {
    payload = { raw: row.payload_json };
  }
  return {
    seqId: row.seq_id,
    recordId: row.record_id,
    inspectorId: row.inspector_id,
    zoneId: row.zone_id,
    payload,
    evidenceHash: row.evidence_hash,
    evidenceR2Key: row.evidence_r2_key,
    signOffStatus: row.sign_off_status,
    timestamp: row.timestamp,
    prevHash: row.prev_hash,
    hash: row.hash,
  };
}

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const mode = url.searchParams.get('mode') || 'feed';

    // Full-chain verification mode (ordered ASC by seq_id)
    if (mode === 'verify') {
      const allRes = await env.DB.prepare(
        `SELECT seq_id, record_id, inspector_id, zone_id, payload_json, evidence_hash,
                evidence_r2_key, sign_off_status, timestamp, prev_hash, hash
         FROM ledger_records ORDER BY seq_id ASC`
      ).all();
      return json({ records: (allRes.results || []).map(mapRecord) });
    }

    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    const q = (url.searchParams.get('q') || '').trim();
    const severity = (url.searchParams.get('severity') || 'ALL').trim();
    const zoneId = (url.searchParams.get('zoneId') || 'ALL').trim();
    const inspectorId = (url.searchParams.get('inspectorId') || 'ALL').trim();
    const signOffStatus = (url.searchParams.get('signOffStatus') || 'ALL').trim();

    const where = [];
    const params = [];

    if (zoneId && zoneId !== 'ALL') {
      where.push('zone_id = ?');
      params.push(zoneId);
    }
    if (inspectorId && inspectorId !== 'ALL') {
      where.push('inspector_id = ?');
      params.push(inspectorId);
    }
    if (signOffStatus && signOffStatus !== 'ALL') {
      where.push('sign_off_status = ?');
      params.push(signOffStatus);
    }
    if (severity === 'FAIL_MAJOR') {
      where.push("payload_json LIKE '%\"FAIL_MAJOR\"%'");
    } else if (severity === 'FAIL_MINOR') {
      where.push("payload_json LIKE '%\"FAIL_MINOR\"%' AND payload_json NOT LIKE '%\"FAIL_MAJOR\"%'");
    } else if (severity === 'PASS') {
      where.push("payload_json NOT LIKE '%\"FAIL_MAJOR\"%' AND payload_json NOT LIKE '%\"FAIL_MINOR\"%'");
    }
    if (q) {
      const like = `%${q}%`;
      where.push('(record_id LIKE ? OR zone_id LIKE ? OR inspector_id LIKE ? OR hash LIKE ? OR payload_json LIKE ?)');
      params.push(like, like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [countRes, recordsRes, latestRes, zoneTipsRes, inspectorsRes, zonesRes, configRes] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) AS total FROM ledger_records ${whereSql}`).bind(...params).first(),
      env.DB.prepare(
        `SELECT seq_id, record_id, inspector_id, zone_id, payload_json, evidence_hash,
                evidence_r2_key, sign_off_status, timestamp, prev_hash, hash
         FROM ledger_records ${whereSql} ORDER BY seq_id DESC LIMIT ? OFFSET ?`
      )
        .bind(...params, limit, offset)
        .all(),
      env.DB.prepare('SELECT hash FROM ledger_records ORDER BY seq_id DESC LIMIT 1').first(),
      env.DB.prepare(
        `SELECT lr.zone_id, lr.hash
         FROM ledger_records lr
         INNER JOIN (
           SELECT zone_id, MAX(seq_id) AS max_seq FROM ledger_records GROUP BY zone_id
         ) latest ON lr.zone_id = latest.zone_id AND lr.seq_id = latest.max_seq`
      ).all(),
      env.DB.prepare('SELECT id, name, agency, active FROM inspectors WHERE active = 1 ORDER BY id ASC').all(),
      env.DB.prepare('SELECT zone_id, name, sector, lat, lng, radius_meters FROM zones ORDER BY zone_id ASC').all(),
      env.DB.prepare("SELECT value FROM app_config WHERE key = 'cooldownDays'").first(),
    ]);

    const zoneTips = {};
    for (const row of zoneTipsRes.results || []) {
      zoneTips[row.zone_id] = row.hash;
    }

    const zones = (zonesRes.results || []).map((z) => ({
      zoneId: z.zone_id,
      name: z.name,
      sector: z.sector,
      lat: z.lat,
      lng: z.lng,
      radiusMeters: z.radius_meters,
    }));

    const cooldownDays = configRes?.value ? Number(configRes.value) : DEFAULT_COOLDOWN_DAYS;

    return json({
      records: (recordsRes.results || []).map(mapRecord),
      total: Number(countRes?.total || 0),
      limit,
      offset,
      latestHash: latestRes?.hash || null,
      zoneTips,
      inspectors: inspectorsRes.results || [],
      zones,
      cooldownDays: Number.isFinite(cooldownDays) ? cooldownDays : DEFAULT_COOLDOWN_DAYS,
    });
  } catch (err) {
    return errorJson(`Failed to load ledger: ${err.message}`, 500);
  }
}
