import { GENESIS_HASH, DEFAULT_COOLDOWN_DAYS, assignInspector } from '../../public/integrity-core.js';
import { json, errorJson } from '../_shared/http.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const date = typeof body?.date === 'string' ? body.date.trim() : '';
    const zoneId = typeof body?.zoneId === 'string' ? body.zoneId.trim() : '';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return errorJson('Invalid date format. Expected YYYY-MM-DD.', 400);
    }
    if (!zoneId) {
      return errorJson('zoneId is required.', 400);
    }

    let cooldownDays = DEFAULT_COOLDOWN_DAYS;
    if (body?.cooldownDays !== undefined) {
      const parsed = Number(body.cooldownDays);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
        return errorJson('cooldownDays must be an integer between 1 and 365.', 400);
      }
      cooldownDays = parsed;
      await env.DB.prepare(
        "INSERT INTO app_config (key, value) VALUES ('cooldownDays', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      )
        .bind(String(cooldownDays))
        .run();
    } else {
      const cfg = await env.DB.prepare("SELECT value FROM app_config WHERE key = 'cooldownDays'").first();
      if (cfg?.value) cooldownDays = Number(cfg.value) || DEFAULT_COOLDOWN_DAYS;
    }

    const [latestRes, inspectorsRes, historyRes] = await Promise.all([
      env.DB.prepare('SELECT hash FROM ledger_records WHERE zone_id = ? ORDER BY seq_id DESC LIMIT 1').bind(zoneId).first(),
      env.DB.prepare('SELECT id, name, agency FROM inspectors WHERE active = 1 ORDER BY id ASC').all(),
      env.DB.prepare('SELECT inspector_id, zone_id, timestamp FROM ledger_records ORDER BY seq_id ASC').all(),
    ]);

    const lastHash = latestRes?.hash || GENESIS_HASH;
    const inspectors = inspectorsRes.results || [];
    const history = (historyRes.results || []).map((r) => ({
      inspectorId: r.inspector_id,
      zoneId: r.zone_id,
      timestamp: r.timestamp,
    }));

    const result = await assignInspector({
      date,
      lastHash,
      zoneId,
      inspectors,
      history,
      cooldownDays,
    });

    const createdAt = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO dispatch_log (date, zone_id, inspector_id, seed, last_hash, cooldown_days, fallback_used, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        date,
        zoneId,
        result.assignedInspectorId,
        result.seed,
        lastHash,
        cooldownDays,
        result.fallbackUsed ? 1 : 0,
        createdAt
      )
      .run();

    return json({ dispatch: { ...result, createdAt } }, 201);
  } catch (err) {
    return errorJson(`Dispatch failed: ${err.message}`, 500);
  }
}
