import { json, errorJson } from '../_shared/http.js';

const BACKUP_KEY = 'demo_tamper_backup';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const action = body?.action === 'restore' ? 'restore' : 'tamper';

    if (action === 'restore') {
      const backupRow = await env.DB.prepare('SELECT value FROM app_config WHERE key = ?')
        .bind(BACKUP_KEY)
        .first();
      if (!backupRow?.value) {
        return errorJson('No tampered record backup found to restore.', 404);
      }
      const backup = JSON.parse(backupRow.value);
      await env.DB.prepare('UPDATE ledger_records SET payload_json = ? WHERE record_id = ?')
        .bind(backup.originalPayloadJson, backup.recordId)
        .run();
      await env.DB.prepare('DELETE FROM app_config WHERE key = ?').bind(BACKUP_KEY).run();

      return json({
        status: 'RESTORED',
        recordId: backup.recordId,
        message: `Authentic payload restored for ${backup.recordId}.`,
      });
    }

    // Tamper action: prefer a record with ENV-06 = FAIL_MAJOR, otherwise latest record
    const allRows = await env.DB.prepare(
      'SELECT seq_id, record_id, payload_json FROM ledger_records ORDER BY seq_id DESC'
    ).all();
    const rows = allRows.results || [];
    if (rows.length === 0) {
      return errorJson('Ledger is empty. Seal at least one inspection record first.', 404);
    }

    let target = rows[0];
    for (const r of rows) {
      try {
        const p = JSON.parse(r.payload_json);
        if (p?.items?.['ENV-06']?.status === 'FAIL_MAJOR') {
          target = r;
          break;
        }
      } catch {
        // ignore malformed row
      }
    }

    // Avoid overwriting existing backup if already tampered
    const existingBackup = await env.DB.prepare('SELECT value FROM app_config WHERE key = ?')
      .bind(BACKUP_KEY)
      .first();
    if (!existingBackup) {
      await env.DB.prepare(
        'INSERT INTO app_config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
        .bind(
          BACKUP_KEY,
          JSON.stringify({ recordId: target.record_id, originalPayloadJson: target.payload_json })
        )
        .run();
    }

    const tamperedPayload = JSON.parse(target.payload_json);
    tamperedPayload.items = tamperedPayload.items || {};
    tamperedPayload.items['ENV-06'] = {
      status: 'PASS',
      remarks: '[DEMO TAMPER] Altered from FAIL_MAJOR to PASS without updating hash',
    };
    if (tamperedPayload.domainSummary) {
      tamperedPayload.domainSummary.failMajor = Math.max(0, (tamperedPayload.domainSummary.failMajor || 1) - 1);
      tamperedPayload.domainSummary.pass = (tamperedPayload.domainSummary.pass || 0) + 1;
    }

    await env.DB.prepare('UPDATE ledger_records SET payload_json = ? WHERE record_id = ?')
      .bind(JSON.stringify(tamperedPayload), target.record_id)
      .run();

    return json({
      status: 'TAMPERED',
      recordId: target.record_id,
      message: `Simulated unauthorized DB edit on ${target.record_id} (ENV-06 -> PASS, hash untouched).`,
    });
  } catch (err) {
    return errorJson(`Demo tamper failed: ${err.message}`, 500);
  }
}
