import { json, errorJson } from '../_shared/http.js';
import { hashPassword, createSessionCookie } from '../_shared/auth.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const isDemo = body?.demo === true;
    const email = isDemo
      ? 'tariq@ecoproof.ae'
      : typeof body?.email === 'string'
        ? body.email.trim().toLowerCase()
        : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!isDemo) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return errorJson('Please enter a valid corporate email address.', 400);
      }
      if (password.length < 6) {
        return errorJson('Password must be at least 6 characters.', 400);
      }
    }

    const user = await env.DB.prepare(
      'SELECT email, name, role, inspector_id, password_hash, active FROM users WHERE email = ?'
    )
      .bind(email)
      .first();

    if (!isDemo) {
      const candidateHash = await hashPassword(password);
      if (!user || user.active !== 1 || user.password_hash !== candidateHash) {
        return errorJson('Invalid email or password. Please check your credentials.', 401);
      }
    } else if (!user || user.active !== 1) {
      return errorJson('Demo user is unavailable.', 404);
    }

    const isHttps = new URL(request.url).protocol === 'https:';
    const cookie = await createSessionCookie(user, env, isHttps);

    return json(
      {
        user: {
          email: user.email,
          name: user.name,
          role: user.role,
          inspectorId: user.inspector_id,
        },
      },
      200,
      { 'Set-Cookie': cookie }
    );
  } catch (err) {
    return errorJson(`Authentication error: ${err.message}`, 500);
  }
}
