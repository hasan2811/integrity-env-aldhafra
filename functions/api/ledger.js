import { DEFAULT_COOLDOWN_DAYS } from '../../public/integrity-core.js';
import { json, errorJson } from '../_shared/http.js';

export async function onRequestGet({ env }) {
  try {
    const [recordsRes, inspectorsRes, zonesRes, dispatchesRes, configRes] = await Promise.all([
      env.DB.prepare(
        `SELECT seq_id, record_id, inspector_id, zone_id, payload_json, evidence_hash,
                evidence_r2_key, sign_off_status, timestamp, prev_hash, hash
         FROM ledger_records ORDER BY seq_id ASC`
      ).all(),
      env.DB.prepare('SELECT id, name, agency, active FROM inspectors WHERE active = 1 ORDER BY id ASC').all(),
      env.DB.prepare('SELECT zone_id, name, sector, lat, lng, radius_meters FROM zones ORDER BY zone_id ASC').all(),
      env.DB.prepare(
        `SELECT id, date, zone_id, inspector_id, seed, last_hash, cooldown_days, fallback_used, created_at
         FROM dispatch_log ORDER BY id DESC LIMIT 50`
      ).all(),
      env.DB.prepare("SELECT value FROM app_config WHERE key = 'cooldownDays'").first(),
    ]);

    const records = (recordsRes.results || []).map((row) => {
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
    });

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
      records,
      inspectors: inspectorsRes.results || [],
      zones,
      dispatches: dispatchesRes.results || [],
      cooldownDays: Number.isFinite(cooldownDays) ? cooldownDays : DEFAULT_COOLDOWN_DAYS,
    });
  } catch (err) {
    return errorJson(`Failed to load ledger: ${err.message}`, 500);
  }
}
