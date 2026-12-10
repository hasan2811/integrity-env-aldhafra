import { sha256 } from '../../public/integrity-core.js';

const COOKIE_NAME = 'ecoproof_session';
// shortcut: fallback secret for local wrangler dev; always set AUTH_SECRET via `wrangler pages secret put AUTH_SECRET` in production
const DEV_FALLBACK_SECRET = 'ecoproof-local-dev-secret-change-in-prod';

export async function hashPassword(password) {
  return sha256(`ecoproof-salt-v1:${password}`);
}

async function signPayload(payloadB64, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret || DEV_FALLBACK_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createSessionCookie(user, env, isHttps) {
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const payloadB64 = btoa(JSON.stringify({ email: user.email, name: user.name, role: user.role, inspectorId: user.inspector_id, exp }));
  const sig = await signPayload(payloadB64, env.AUTH_SECRET);
  const secureFlag = isHttps ? 'Secure; ' : '';
  return `${COOKIE_NAME}=${payloadB64}.${sig}; Path=/; HttpOnly; ${secureFlag}SameSite=Lax; Max-Age=86400`;
}

export function clearSessionCookie(isHttps) {
  const secureFlag = isHttps ? 'Secure; ' : '';
  return `${COOKIE_NAME}=; Path=/; HttpOnly; ${secureFlag}SameSite=Lax; Max-Age=0`;
}

export async function getSessionUser(request, env) {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return null;
  const [payloadB64, sig] = match[1].split('.');
  if (!payloadB64 || !sig) return null;
  const expectedSig = await signPayload(payloadB64, env.AUTH_SECRET);
  if (sig !== expectedSig) return null;
  try {
    const parsed = JSON.parse(atob(payloadB64));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
