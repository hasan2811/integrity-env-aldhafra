import { GENESIS_HASH, hashEvidence, sealRecord } from '../../public/integrity-core.js';
import { json, errorJson } from '../_shared/http.js';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VALID_SIGN_OFF = new Set(['DUAL_SIGNED', 'REFUSED_TO_SIGN', 'SINGLE_SIGNED']);

export async function onRequestPost({ request, env }) {
  try {
    const contentType = request.headers.get('content-type') || '';
    let rawRecord;
    let photoFile = null;
    let gpsCoords = '';
    let evidenceTimestamp = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const recordStr = formData.get('record');
      if (typeof recordStr !== 'string') {
        return errorJson('Missing record JSON in FormData.', 400);
      }
      rawRecord = JSON.parse(recordStr);
      const maybePhoto = formData.get('photo');
      if (maybePhoto && typeof maybePhoto === 'object' && typeof maybePhoto.arrayBuffer === 'function' && maybePhoto.size > 0) {
        photoFile = maybePhoto;
      }
      gpsCoords = String(formData.get('gpsCoords') || rawRecord?.payload?.gpsCoords || '0.000000,0.000000');
      evidenceTimestamp = String(formData.get('evidenceTimestamp') || rawRecord?.timestamp || new Date().toISOString());
    } else {
      rawRecord = await request.json();
    }

    const recordId = typeof rawRecord?.recordId === 'string' ? rawRecord.recordId.trim() : '';
    const inspectorId = typeof rawRecord?.inspectorId === 'string' ? rawRecord.inspectorId.trim() : '';
    const zoneId = typeof rawRecord?.zoneId === 'string' ? rawRecord.zoneId.trim() : '';
    const payload = rawRecord?.payload;
    const signOffStatus = VALID_SIGN_OFF.has(rawRecord?.signOffStatus) ? rawRecord.signOffStatus : 'DUAL_SIGNED';
    const timestamp = typeof rawRecord?.timestamp === 'string' && rawRecord.timestamp ? rawRecord.timestamp : new Date().toISOString();

    if (!recordId || !inspectorId || !zoneId || !payload || typeof payload !== 'object') {
      return errorJson('recordId, inspectorId, zoneId, and payload object are required.', 400);
    }

    let evidenceHash = typeof rawRecord?.evidenceHash === 'string' && rawRecord.evidenceHash ? rawRecord.evidenceHash : 'NONE';
    let evidenceR2Key = null;

    if (photoFile) {
      if (photoFile.size > MAX_PHOTO_BYTES) {
        return errorJson('Max file size is 10MB.', 413);
      }
      const mime = photoFile.type || 'image/jpeg';
      if (!ALLOWED_IMAGE_TYPES.has(mime)) {
        return errorJson('Unsupported image format. Allowed: JPEG, PNG, WebP.', 415);
      }

      const photoBuffer = await photoFile.arrayBuffer();
      const verifiedEvidence = await hashEvidence({
        media: photoBuffer,
        gpsCoords,
        timestamp: evidenceTimestamp,
      });

      if (evidenceHash !== 'NONE' && evidenceHash !== verifiedEvidence.evidenceHash) {
        return errorJson('Evidence photo hash (H_img) mismatch during edge verification.', 400);
      }
      evidenceHash = verifiedEvidence.evidenceHash;

      if (env.EVIDENCE_BUCKET) {
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const safeId = recordId.replace(/[^a-zA-Z0-9_-]/g, '_');
        evidenceR2Key = `${safeId}-${evidenceHash.slice(0, 12)}.${ext}`;

        await env.EVIDENCE_BUCKET.put(evidenceR2Key, photoBuffer, {
          httpMetadata: { contentType: mime },
          customMetadata: {
            recordId,
            evidenceHash,
            gpsCoords: verifiedEvidence.gpsCoords,
            timestamp: verifiedEvidence.timestamp,
          },
        });
      }
    }

    const latest = await env.DB.prepare('SELECT hash FROM ledger_records WHERE zone_id = ? ORDER BY seq_id DESC LIMIT 1')
      .bind(zoneId)
      .first();
    const expectedPrevHash = latest?.hash || GENESIS_HASH;

    if (rawRecord?.prevHash && rawRecord.prevHash !== expectedPrevHash) {
      return json(
        {
          error: `Chain tip changed for ${zoneId} (prevHash conflict). Please refresh ledger and retry.`,
          expectedPrevHash,
          zoneId,
        },
        409
      );
    }

    const sealed = await sealRecord({
      prevHash: expectedPrevHash,
      recordId,
      inspectorId,
      zoneId,
      payload,
      evidenceHash,
      evidenceHashes: rawRecord?.evidenceHashes,
      evidenceMode: rawRecord?.evidenceMode,
      permitNumber: rawRecord?.permitNumber,
      witnessConfirmation: rawRecord?.witnessConfirmation,
      dispatchSeed: rawRecord?.dispatchSeed,
      inspectorPoolHash: rawRecord?.inspectorPoolHash,
      signOffHashes: rawRecord?.signOffHashes,
      signOffStatus,
      timestamp,
    });

    if (rawRecord?.hash && rawRecord.hash !== sealed.hash) {
      return errorJson('Record hash verification failed at edge.', 400);
    }

    try {
      const insertRes = await env.DB.prepare(
        `INSERT INTO ledger_records
          (record_id, inspector_id, zone_id, payload_json, evidence_hash, evidence_r2_key, sign_off_status, timestamp, prev_hash, hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          sealed.recordId,
          sealed.inspectorId,
          sealed.zoneId,
          JSON.stringify(sealed.payload),
          sealed.evidenceHash,
          evidenceR2Key,
          sealed.signOffStatus,
          sealed.timestamp,
          sealed.prevHash,
          sealed.hash
        )
        .run();

      return json(
        {
          record: {
            seqId: insertRes.meta?.last_row_id ?? null,
            ...sealed,
            evidenceR2Key,
          },
        },
        201
      );
    } catch (dbErr) {
      const msg = String(dbErr?.message || dbErr);
      if (msg.includes('UNIQUE constraint failed')) {
        return json(
          {
            error: `Concurrent seal detected for ${zoneId} (UNIQUE zone_id, prev_hash). Refresh and retry.`,
            expectedPrevHash,
            zoneId,
          },
          409
        );
      }
      throw dbErr;
    }
  } catch (err) {
    return errorJson(`Seal failed: ${err.message}`, 500);
  }
}
