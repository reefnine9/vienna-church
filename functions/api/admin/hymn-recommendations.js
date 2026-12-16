import { authenticated, reply, sameOrigin } from '../../_lib/auth.js';
import { initializeHymnRecommendations } from '../../_lib/hymn-recommendations.js';

// Read is still admin-only even though public users can see the published list.
const acceptableId = value => typeof value === 'string' && value.length > 0 && value.length <= 100;
const stringField = (data, name, max) => typeof data?.[name] === 'string' && data[name].length <= max;
const fields = ['date_label','hymn_number','title','recommender'];
const rowSnapshot = row => JSON.stringify(fields.map(name => row[name]));

function validate(body) {
  if (!acceptableId(body?.id) || !fields.every(name =>
    stringField(body,name,name==='title'?120:name==='recommender'?40:80))) return null;
  const entry = Object.fromEntries(fields.map(name => [name,body[name].trim()]));
  if (!entry.title || entry.title.length>120 || entry.date_label.length>80 ||
    entry.recommender.length>40 || entry.hymn_number.length>20) return null;
  return entry;
}

async function currentRow(db,id) {
  return db.prepare(`SELECT id, sunday_date, date_label, hymn_number,
    title, recommender, created_at, source FROM hymn_recommendations WHERE id=?`)
    .bind(id).first();
}

async function authorize(request,env,write=false) {
  if (!await authenticated(request,env)) return reply({error:'unauthorized'},401);
  if (write && !sameOrigin(request)) return reply({error:'invalid_origin'},403);
  if (!env.DB) return reply({error:'database_unavailable'},503);
  return null;
}

export async function onRequestGet({request,env}) {
  const denied=await authorize(request,env); if(denied)return denied;
  try {
    await initializeHymnRecommendations(env.DB);
    const result=await env.DB.prepare(`SELECT id, sunday_date, date_label,
      hymn_number, title, recommender, created_at, source
      FROM hymn_recommendations
      ORDER BY CASE WHEN source='history' THEN 0 ELSE 1 END,
        CASE WHEN source='history' THEN id ELSE created_at END ASC, id ASC`).all();
    return reply({entries:result.results||[]});
  } catch {return reply({error:'hymn_load_failed'},500);}
}

export async function onRequestPut({request,env}) {
  const denied=await authorize(request,env,true); if(denied)return denied;
  let body;try{body=await request.json();}catch{return reply({error:'invalid_json'},400);}
  const entry=validate(body);
  if (!entry || !body.expected || typeof body.expected!=='object' ||
      !fields.every(name=>stringField(body.expected,name,120))) {
    return reply({error:'invalid_entry'},400);
  }
  try {
    await initializeHymnRecommendations(env.DB);
    const existing=await currentRow(env.DB,body.id);
    if (!existing) return reply({error:'not_found'},404);
    if (rowSnapshot(existing)!==rowSnapshot(body.expected))
      return reply({error:'changed_elsewhere'},409);
    const result=await env.DB.prepare(`UPDATE hymn_recommendations SET
      date_label=?, hymn_number=?, title=?, recommender=?
      WHERE id=? AND date_label=? AND hymn_number=? AND title=? AND recommender=?`)
      .bind(entry.date_label,entry.hymn_number,entry.title,entry.recommender,
        body.id,...fields.map(name=>body.expected[name])).run();
    if (!result.meta?.changes) return reply({error:'changed_elsewhere'},409);
    return reply({ok:true,entry:{...existing,...entry}});
  }catch{return reply({error:'hymn_update_failed'},500);}
}

export async function onRequestDelete({request,env}) {
  const denied=await authorize(request,env,true); if(denied)return denied;
  let body;try{body=await request.json();}catch{return reply({error:'invalid_json'},400);}
  if (!acceptableId(body?.id) || !body.expected || typeof body.expected!=='object' ||
    !fields.every(name=>stringField(body.expected,name,120)))return reply({error:'invalid_entry'},400);
  try {
    await initializeHymnRecommendations(env.DB);
    const existing=await currentRow(env.DB,body.id);
    if (!existing)return reply({error:'not_found'},404);
    if (rowSnapshot(existing)!==rowSnapshot(body.expected))
      return reply({error:'changed_elsewhere'},409);
    const result=await env.DB.prepare(`DELETE FROM hymn_recommendations
      WHERE id=? AND date_label=? AND hymn_number=? AND title=? AND recommender=?`)
      .bind(body.id,...fields.map(name=>body.expected[name])).run();
    if (!result.meta?.changes)return reply({error:'changed_elsewhere'},409);
    return reply({ok:true,id:body.id});
  }catch{return reply({error:'hymn_delete_failed'},500);}
}
