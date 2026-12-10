import { errorJson } from '../../_shared/http.js';

const SAFE_KEY_RE = /^[a-zA-Z0-9._-]+$/;

export async function onRequestGet({ params, env }) {
  const key = typeof params?.key === 'string' ? params.key : '';
  if (!key || !SAFE_KEY_RE.test(key) || key.includes('..')) {
    return errorJson('Invalid evidence key.', 400);
  }

  if (!env.EVIDENCE_BUCKET) {
    return errorJson('R2 bucket EVIDENCE_BUCKET is not configured.', 500);
  }

  const object = await env.EVIDENCE_BUCKET.get(key);
  if (!object) {
    return errorJson('Evidence photo not found.', 404);
  }

  const headers = new Headers();
  headers.set('Content-Type', object.httpMetadata?.contentType || 'image/jpeg');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (object.httpEtag) {
    headers.set('ETag', object.httpEtag);
  }

  return new Response(object.body, { status: 200, headers });
}
