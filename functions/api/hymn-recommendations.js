import { reply, sameOrigin } from '../_lib/auth.js';
import { initializeHymnRecommendations } from '../_lib/hymn-recommendations.js';

const MAX_TITLE = 120;
const MAX_NAME = 40;

function viennaDate() {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',
  }).formatToParts(new Date());
  const parts=Object.fromEntries(format.map(item=>[item.type,item.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}

async function list(db) {
  const rows = await db.prepare(`SELECT id, sunday_date, date_label,
    hymn_number, title, recommender, created_at, source
    FROM hymn_recommendations
    ORDER BY CASE WHEN source='history' THEN 0 ELSE 1 END,
      CASE WHEN source='history' THEN id ELSE created_at END ASC,
      id ASC`).all();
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
      AND created_at>=datetime('now','-5 minutes') LIMIT 1`)
      .bind(title,number,recommender).first();
    if(duplicate) return reply({error:'duplicate_submission'},409);
    // One submission per 15-second window limits accidental rapid posting.
    const recent=await env.DB.prepare(`SELECT id FROM hymn_recommendations
      WHERE source='member' AND created_at>=datetime('now','-15 seconds') LIMIT 1`).first();
    if(recent) return reply({error:'try_again_shortly'},429);
    const id=crypto.randomUUID();
    const date=viennaDate();
    const dateLabel=Number(date.slice(5,7))+'월 '+Number(date.slice(8,10))+'일';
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
