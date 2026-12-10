import { json } from '../_shared/http.js';
import { getSessionUser, clearSessionCookie } from '../_shared/auth.js';

export async function onRequestGet({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return json({ authenticated: false, user: null }, 200);
  }
  return json({ authenticated: true, user }, 200);
}

export async function onRequestPost({ request }) {
  const isHttps = new URL(request.url).protocol === 'https:';
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(isHttps) });
}
