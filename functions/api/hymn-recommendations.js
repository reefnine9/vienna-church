import { reply, sameOrigin } from '../_lib/auth.js';
import { initializeHymnRecommendations } from '../_lib/hymn-recommendations.js';

const MAX_TITLE = 120;
const MAX_NAME = 40;

async function list(db) {
  const rows = await db.prepare(`SELECT h.id, h.sunday_date, h.date_label,
    h.hymn_number, h.title, h.recommender, h.created_at, h.source
    FROM hymn_recommendations AS h
    LEFT JOIN hymn_recommendation_order AS o ON o.id=h.id
    ORDER BY CASE WHEN o.sort_order IS NULL THEN 1 ELSE 0 END,
      o.sort_order ASC,
      CASE WHEN h.source='history' THEN 0 ELSE 1 END,
      CASE WHEN h.source='history' THEN h.id ELSE h.created_at END ASC,
      h.id ASC`).all();
  return rows.results || [];
}

export async function onRequestGet({ env }) {
  if (!env.DB) return reply({ error:'database_unavailable' },503);
  try {
    await initializeHymnRecommendations(env.DB);
    return reply({ entries:await list(env.DB) });
  } catch {
    return reply({ error:'hymn_recommendations_load_failed' },500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return reply({ error:'invalid_origin' },403);
  if (!env.DB) return reply({ error:'database_unavailable' },503);
  let body;
  try { body=await request.json(); } catch { return reply({ error:'invalid_json' },400); }
  if (!body || typeof body.title!=='string' || typeof body.number!=='string'
    || typeof body.recommender!=='string' || (body.website && body.website!==''))
    return reply({ error:'invalid_fields' },400);
  const title=body.title.trim().replace(/\s+/g,' ');
  const number=body.number.trim();
  const recommender=body.recommender.trim().replace(/\s+/g,' ');
  if (!title || title.length>MAX_TITLE || recommender.length>MAX_NAME
    || (number && !/^(?:[1-9]\d{0,2})(?:\s*장)?$/.test(number))) {
    return reply({error:'invalid_fields'},400);
  }
  try {
    await initializeHymnRecommendations(env.DB);
    // Identical submissions within five minutes are ignored to protect against
    // repeated taps, network retries and basic anonymous-form spam.
    const duplicate=await env.DB.prepare(`SELECT id FROM hymn_recommendations
      WHERE source='member' AND title=? AND hymn_number=? AND recommender=?
      AND julianday(created_at)>=julianday('now','-5 minutes') LIMIT 1`)
      .bind(title,number,recommender).first();
    if(duplicate) return reply({error:'duplicate_submission'},409);
    const id=crypto.randomUUID();
    // The administrator will assign both the date and the displayed order later.
    const date='';
    const dateLabel='';
    const createdAt=new Date().toISOString();
    await env.DB.prepare(`INSERT INTO hymn_recommendations
      (id,sunday_date,date_label,hymn_number,title,recommender,created_at,source)
      VALUES(?,?,?,?,?,?,?,'member')`)
      .bind(id,date,dateLabel,number,title,recommender,createdAt).run();
    return reply({ok:true,entry:{id,sunday_date:date,date_label:dateLabel,
      hymn_number:number,title,recommender,created_at:createdAt,source:'member'}},201);
  } catch {
    return reply({error:'hymn_recommendations_save_failed'},500);
  }
}
