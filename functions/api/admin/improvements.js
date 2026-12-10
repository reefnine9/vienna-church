import { authenticated, reply, sameOrigin } from '../../_lib/auth.js';

// This is deliberately separate from bulletin announcements and weekly data.
// Each entry is appended and retained until deliberately managed later.
async function ensureSuggestionsTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS improvement_suggestions (
    id TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_improvement_suggestions_created ON improvement_suggestions(created_at DESC)').run();
}

export async function onRequestGet({ request, env }) {
  if (!await authenticated(request, env)) return reply({ error: 'unauthorized' }, 401);
  if (!env.DB) return reply({ error: 'database_unavailable' }, 503);
  try {
    await ensureSuggestionsTable(env.DB);
    const result = await env.DB.prepare(
      'SELECT id, body, created_at FROM improvement_suggestions ORDER BY created_at DESC, id DESC'
    ).all();
    const entries = result.results || [];
    return reply({ entries, count: entries.length });
  } catch {
    return reply({ error: 'improvements_load_failed' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!await authenticated(request, env)) return reply({ error: 'unauthorized' }, 401);
  if (!sameOrigin(request)) return reply({ error: 'invalid_origin' }, 403);
  if (!env.DB) return reply({ error: 'database_unavailable' }, 503);
  let data;
  try { data = await request.json(); } catch { return reply({ error: 'invalid_json' }, 400); }
  if (typeof data?.text !== 'string') return reply({ error: 'invalid_text' }, 400);
  const body = data.text.trim();
  if (!body || body.length > 5000) return reply({ error: 'invalid_text', maxLength: 5000 }, 400);
  try {
    await ensureSuggestionsTable(env.DB);
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await env.DB.prepare(
      'INSERT INTO improvement_suggestions(id, body, created_at) VALUES(?, ?, ?)'
    ).bind(id, body, createdAt).run();
    return reply({ ok: true, entry: { id, body, created_at: createdAt } }, 201);
  } catch {
    return reply({ error: 'improvements_save_failed' }, 500);
  }
}

function validEntryId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 100;
}

export async function onRequestPut({ request, env }) {
  if (!await authenticated(request, env)) return reply({ error: 'unauthorized' }, 401);
  if (!sameOrigin(request)) return reply({ error: 'invalid_origin' }, 403);
  if (!env.DB) return reply({ error: 'database_unavailable' }, 503);
  let data;
  try { data = await request.json(); } catch { return reply({ error: 'invalid_json' }, 400); }
  if (!validEntryId(data?.id) || typeof data?.text !== 'string'
      || typeof data?.expectedBody !== 'string') {
    return reply({ error: 'invalid_entry' }, 400);
  }
  const body = data.text.trim();
  if (!body || body.length > 5000 || data.expectedBody.length > 5000) {
    return reply({ error: 'invalid_text', maxLength: 5000 }, 400);
  }
  try {
    await ensureSuggestionsTable(env.DB);
    // Compare the original value to avoid silently overwriting changes
    // made in another browser tab after this list was loaded.
    const updated = await env.DB.prepare(
      'UPDATE improvement_suggestions SET body=? WHERE id=? AND body=?'
    ).bind(body, data.id, data.expectedBody).run();
    if (!updated.meta?.changes) {
      const current = await env.DB.prepare(
        'SELECT id FROM improvement_suggestions WHERE id=?'
      ).bind(data.id).first();
      return reply({ error: current ? 'entry_changed' : 'entry_not_found' },
        current ? 409 : 404);
    }
    const entry = await env.DB.prepare(
      'SELECT id, body, created_at FROM improvement_suggestions WHERE id=?'
    ).bind(data.id).first();
    return reply({ ok: true, entry });
  } catch {
    return reply({ error: 'improvements_update_failed' }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!await authenticated(request, env)) return reply({ error: 'unauthorized' }, 401);
  if (!sameOrigin(request)) return reply({ error: 'invalid_origin' }, 403);
  if (!env.DB) return reply({ error: 'database_unavailable' }, 503);
  let data;
  try { data = await request.json(); } catch { return reply({ error: 'invalid_json' }, 400); }
  if (!validEntryId(data?.id) || typeof data?.expectedBody !== 'string'
      || data.expectedBody.length > 5000) {
    return reply({ error: 'invalid_entry' }, 400);
  }
  try {
    await ensureSuggestionsTable(env.DB);
    const deleted = await env.DB.prepare(
      'DELETE FROM improvement_suggestions WHERE id=? AND body=?'
    ).bind(data.id, data.expectedBody).run();
    if (!deleted.meta?.changes) {
      const current = await env.DB.prepare(
        'SELECT id FROM improvement_suggestions WHERE id=?'
      ).bind(data.id).first();
      return reply({ error: current ? 'entry_changed' : 'entry_not_found' },
        current ? 409 : 404);
    }
    return reply({ ok: true, id: data.id });
  } catch {
    return reply({ error: 'improvements_delete_failed' }, 500);
  }
}
