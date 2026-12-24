import React,{useState,useEffect,useRef} from 'react';import{ArrowLeft,ArrowUp,ArrowDown,Plus,Trash2,Save,RotateCcw}from'lucide-react';import './admin.css';import AnnualSchedule from './AnnualSchedule.jsx';import ResponsiveReadings from './ResponsiveReadings.jsx';import LikeChart from './LikeChart.jsx';import BibleImport from './BibleImport.jsx';import ScriptureSelector from './ScriptureSelector.jsx';import NewsReviewDialog from './NewsReviewDialog.jsx';
import { summarizeChurchNewsChanges } from './newsReviewDiff.js';
import IntercessionEditor from './IntercessionEditor.jsx';
import ImprovementsEditor from './ImprovementsEditor.jsx';
import AdminHymnRecommendations from './AdminHymnRecommendations.jsx';
import AdminFold from './AdminFold.jsx';
import { prayerLeaderDisplayName } from './prayerLeaderName.js';
import {adjacentServiceDate, SPECIAL_SERVICES, featuredBulletinDate} from '../functions/_lib/service-dates.js';
const base=[['경배와 찬양','다같이'],['조용한 기도','다같이 (인도자)'],['경배 찬송','19장'],['죄의 고백 / 용서의 말씀','인도자'],['교독','105번'],['대표 기도','양태중'],['찬송','382장'],['성경 봉독','요한복음 14장 9절'],['찬송','찬양대 · 은혜의 자리'],['말씀','박철학 선교사님'],['신앙 고백','사도신경'],['봉헌 찬송','516장']];
const initial=()=>({date:'2026-11-08',time:'12:00',sermon:'너를 보면 하나님이 살아 계신것을',scripture:'요한복음 14장 9절',preacher:'박철학 선교사님',news:'',extras:{sendingSong:'',closingPrayer:'',servants:'',intercession:'',choirPdfUrl:''},rows:base.map(([name,value],i)=>({id:i+1,name,value}))});
const leaders=["김기현","이승재","유준호"];
const rosterDates=date=>[date,adjacentServiceDate(date,1),adjacentServiceDate(adjacentServiceDate(date,1),1)];
const shortDate=date=>Number(date.slice(5,7))+"/"+Number(date.slice(8,10));
const upcomingSunday=()=>{const featured=featuredBulletinDate();if(featured)return featured;const now=new Date();const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());d.setDate(d.getDate()+(7-d.getDay())%7);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const key='vienna-church-admin-draft-v1';
function load(){let draft=initial();try{const x=JSON.parse(localStorage.getItem(key));if(x&&Array.isArray(x.rows))draft=x}catch{}return {...draft,date:upcomingSunday()}}
function AdminEditor({onLogout}){const [section,setSection]=useState('bulletin');
const [settingsTab,setSettingsTab]=useState('design');
const [annualView,setAnnualView]=useState('schedule');
const [expandedPanels,setExpandedPanels]=useState(['news']);
const togglePanel=id=>setExpandedPanels(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);const [likesChartVersion,setLikesChartVersion]=useState(0);const [resettingLikes,setResettingLikes]=useState(false);const [likesResetMessage,setLikesResetMessage]=useState('');async function resetTodayLikes(){if(!window.confirm('오늘(비엔나 시간)의 좋아요 기록을 모두 삭제하고 카운터를 0으로 초기화할까요? 이 작업은 되돌릴 수 없습니다.'))return;setResettingLikes(true);setLikesResetMessage('');try{const r=await fetch('/api/admin/reset-likes',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'}});const x=await r.json();if(!r.ok)throw Error(x.error||'초기화 실패');setLikesResetMessage(x.date+' 좋아요 '+x.deleted+'개를 초기화했습니다.');setLikesChartVersion(v=>v+1)}catch(e){setLikesResetMessage(e.message||'초기화에 실패했습니다.')}finally{setResettingLikes(false)}}const [draft,setDraft]=useState(load);
const [message,setMessage]=useState('');const [loading,setLoading]=useState(true);const [originalNews,setOriginalNews]=useState('');const [saving,setSaving]=useState(false);const [serverStatus,setServerStatus]=useState('');const [design,setDesign]=useState('basic');const [designMessage,setDesignMessage]=useState('');const [designSaving,setDesignSaving]=useState(false);const [sharedPdf,setSharedPdf]=useState('');const googlePdfUrl=value=>{const s=String(value||'').trim();const m=s.match(/^https:\/\/(?:drive|docs)\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=download&)?id=)([A-Za-z0-9_-]{15,})/);return m?'/api/scores/google/'+m[1]+'.pdf':s};const [scoreOptions,setScoreOptions]=useState([]);const [driveFiles,setDriveFiles]=useState({});const [sharedStatus,setSharedStatus]=useState('');const [sharedSaving,setSharedSaving]=useState(false);const [choirUploading,setChoirUploading]=useState(false);const [choirUploadStatus,setChoirUploadStatus]=useState('');const [choirScoreSaving,setChoirScoreSaving]=useState(false);const [choirScoreStatus,setChoirScoreStatus]=useState('');async function saveChoirScore(){setChoirScoreSaving(true);setChoirScoreStatus('');try{const url=googlePdfUrl(draft.extras?.choirPdfUrl||'');const r=await fetch('/api/admin/choir-score',{method:'PUT',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({date:draft.date,url})});const x=await r.json();if(!r.ok)throw Error(x.error||'저장 실패');editExtra('choirPdfUrl',url);setChoirScoreStatus('악보 주소 저장 완료 · '+draft.date+' 주보에 반영됩니다.')}catch(e){setChoirScoreStatus('악보 저장 실패: '+e.message)}finally{setChoirScoreSaving(false)}}async function uploadChoir(file){if(!file)return;if(!/\.pdf$/i.test(file.name)){setChoirUploadStatus('PDF 파일만 선택할 수 있습니다.');return}if(file.size>12*1024*1024){setChoirUploadStatus('12MB 이하의 PDF를 선택해 주세요.');return}setChoirUploading(true);setChoirUploadStatus('PDF 업로드 중...');try{const data=new FormData();data.append('file',file);data.append('date',draft.date);const response=await fetch('/api/admin/score-upload',{method:'POST',credentials:'same-origin',body:data});const result=await response.json();if(!response.ok)throw Error(result.error||'업로드 실패');editExtra('choirPdfUrl',result.url);setScoreOptions(prev=>[...new Set([result.url,...prev])]);setChoirUploadStatus('업로드 완료. 주보를 저장하거나 게시하면 이번 주 악보로 지정됩니다.')}catch(e){setChoirUploadStatus(e.message)}finally{setChoirUploading(false)}}useEffect(()=>{fetch('/api/admin/score-options',{credentials:'same-origin'}).then(r=>r.json()).then(x=>(setScoreOptions(x.options||[]),setDriveFiles(x.driveFiles||{}))).catch(()=>{})},[]);useEffect(()=>{fetch('/api/admin/praise-score',{credentials:'same-origin',cache:'no-store'}).then(r=>r.json()).then(x=>setSharedPdf(x.url||'')).catch(()=>setSharedStatus('공통 악보를 불러오지 못했습니다.'))},[]);async function saveSharedPdf(){setSharedSaving(true);setSharedStatus('');try{const r=await fetch('/api/admin/praise-score',{method:'PUT',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({url:sharedPdf})});if(!r.ok)throw Error();setSharedStatus('모든 주보의 공통 악보를 저장했습니다.')}catch{setSharedStatus('공통 악보 저장에 실패했습니다. PDF 주소를 확인하세요.')}finally{setSharedSaving(false)}}useEffect(()=>{fetch('/api/admin/design',{credentials:'same-origin',cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(x=>setDesign(['revision1','revision2','revision3'].includes(x.style)?x.style:'basic')).catch(()=>setDesignMessage('현재 디자인을 불러오지 못했습니다.'))},[]);async function saveDesign(style){setDesignSaving(true);setDesignMessage('');try{const r=await fetch('/api/admin/design',{method:'PUT',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({style})});if(!r.ok)throw Error();setDesign(style);setDesignMessage('저장 완료. 모든 방문자에게 선택한 디자인이 적용됩니다.')}catch{setDesignMessage('디자인 저장에 실패했습니다. 다시 시도해 주세요.')}finally{setDesignSaving(false)}}
async function fetchSunday(date) {
 setLoading(true);
 setMessage('');
 try {
  const response = await fetch('/api/admin/bulletin?date=' + encodeURIComponent(date), {
   credentials: 'same-origin', cache: 'no-store',
  });
  if (!response.ok) throw Error('load_failed');
  const data = await response.json();
  const news = data.bulletin?.news ?? data.previousNews ?? '';
  setOriginalNews(news);
  if (data.bulletin) {
   const bulletin = data.bulletin;
   setDraft({ ...bulletin, news, scripture: bulletin.rows.find(row=>/성경\s*봉독/.test(row.name))?.value ?? bulletin.scripture, rows: bulletin.rows.map((row, index) => ({ ...row, id: index + 1 })) });
   setServerStatus(bulletin.status);
   setMessage('저장된 주보를 불러왔습니다.');
  } else {
   const empty = initial();
   setDraft({
    ...empty, date, news,
    extras: { ...empty.extras, servants: data.annualServants || '', choirPdfUrl: data.annualChoirPdfUrl || '' },
   });
   setServerStatus('');
  }
 } catch {
  setMessage('서버에서 주보를 불러오지 못했습니다.');
 } finally {
  setLoading(false);
 }
}
useEffect(() => { fetchSunday(draft.date); }, []);
const update=(field,value)=>{setDraft(p=>({...p,[field]:value}));setMessage('저장되지 않은 변경사항이 있습니다.')};const editExtra=(field,value)=>{setDraft(p=>({...p,extras:{...p.extras,[field]:value}}));setMessage('저장되지 않은 변경사항이 있습니다.')};const edit=(id,field,value)=>{setDraft(p=>{const target=p.rows.find(x=>x.id===id);const updates={};if(field==='value'&&target&&/성경\s*봉독/.test(target.name.trim()))updates.scripture=value;if(field==='name'&&target&&/성경\s*봉독/.test(value.trim()))updates.scripture=target.value;return {...p,...updates,rows:p.rows.map(x=>x.id===id?{...x,[field]:value}:x)}});setMessage('저장되지 않은 변경사항이 있습니다.')};const move=(i,step)=>{const j=i+step;if(j<0||j>=draft.rows.length)return;setDraft(p=>{const rows=[...p.rows];[rows[i],rows[j]]=[rows[j],rows[i]];return {...p,rows}});setMessage('저장되지 않은 변경사항이 있습니다.')};const remove=id=>{if(!confirm('이 예배 순서를 삭제할까요?'))return;setDraft(p=>({...p,rows:p.rows.filter(x=>x.id!==id)}));setMessage('저장되지 않은 변경사항이 있습니다.')};
const [publishReview,setPublishReview] = useState(null);
const reviewRequest = useRef(null);
const latestDraft = useRef(draft);
latestDraft.current = draft;
useEffect(() => () => reviewRequest.current?.abort(), []);

async function submitBulletin(payload, signal) {
 const response = await fetch('/api/admin/bulletin', {
  method: 'PUT',
  headers: { 'content-type': 'application/json' },
  credentials: 'same-origin',
  body: JSON.stringify(payload),
  signal,
 });
 const result = await response.json();
 if (!response.ok) throw Error(result.error || '주보를 저장하지 못했습니다.');
 return result;
}

function completeSave(payload, result) {
 setServerStatus(result.status);
 if (result.status === 'published' && typeof result.news === 'string') setOriginalNews(result.news);
 let savedMessage = result.status === 'published'
  ? '게시 완료! 연간 일정의 담당자 정보도 D1에 반영되었습니다.'
  : '임시저장 완료! 연간 일정의 담당자 정보도 D1에 반영되었습니다.';
 if (typeof result.news === 'string' && result.news !== payload.news) {
  setDraft(current => current.date === payload.date && current.news === payload.news
   ? { ...current, news: result.news }
   : current);
  savedMessage += result.status === 'published'
   ? ' 검토한 교회 소식을 반영했습니다.'
   : ' 교회 소식의 문장을 교정했습니다.';
 }
 if (result.newsNeedsReview) savedMessage += ' 자동으로 교정하기 어려운 문장이 있습니다. 교회 소식 본문을 확인해 주세요.';
 setMessage(savedMessage);
}

async function save(action) {
 if (saving || loading || publishReview || reviewRequest.current) return;
 const payload = {
  ...draft,
  extras: { ...draft.extras, choirPdfUrl: googlePdfUrl(draft.extras?.choirPdfUrl) },
  action: action === 'publish' ? 'preview' : 'draft',
  rows: draft.rows.map(row => ({ ...row, kind: row.kind || 'text', standing: !!row.standing })),
 };
 if (action === 'publish') {
  await requestPublicationReview(payload, draft);
  return;
 }
 setSaving(true);
 setMessage(draft.news.trim() ? '교회 소식의 문장을 교정하는 중입니다.' : '주보를 처리하고 있습니다.');
 try {
  completeSave(payload, await submitBulletin(payload));
 } catch (error) {
  setMessage('저장 실패 · ' + error.message);
 } finally {
  setSaving(false);
 }
}

function isCurrentReview(sourceDraft) {
 if (latestDraft.current === sourceDraft) return true;
 setPublishReview(null);
 setMessage('교정하는 동안 주보 내용이 바뀌었습니다. 다시 게시하기를 눌러 주세요.');
 return false;
}

async function requestPublicationReview(payload, sourceDraft) {
 if (reviewRequest.current || !isCurrentReview(sourceDraft)) return;
 const controller = new AbortController();
 reviewRequest.current = controller;
 const pending = { payload, sourceDraft, originalNews, result: null, error: '' };
 setMessage('교회 소식 변경 사항을 확인하고 있습니다.');
 try {
  const result = await submitBulletin(payload, controller.signal);
  if (controller.signal.aborted || !isCurrentReview(sourceDraft)) return;
  const summary = summarizeChurchNewsChanges(originalNews, payload.news, result.news || '');
  // Deleted sentences are never presented in the popup. If nothing else
  // needs review (e.g. deletion only), publish without opening the popup.
  if (!summary.changes.length && !summary.needsFullCorrection && !result.newsNeedsReview) {
   setSaving(true);
   try {
    const published = await submitBulletin({
     ...payload,
     action: 'publish',
     news: result.news,
     confirmedNews: result.news,
     newsNeedsReview: result.newsNeedsReview,
     reviewToken: result.reviewToken,
    }, controller.signal);
    if (!controller.signal.aborted && isCurrentReview(sourceDraft)) completeSave(payload, published);
   } finally { setSaving(false); }
  } else {
   setMessage('');
   setPublishReview({ ...pending, result });
  }
 } catch (error) {
  if (!controller.signal.aborted) {
   setMessage('');
   setPublishReview({ ...pending, error: error.message });
  }
 } finally {
  if (reviewRequest.current === controller) reviewRequest.current = null;
 }
}

async function confirmPublication(confirmedNews) {
 if (!publishReview?.result || saving || !isCurrentReview(publishReview.sourceDraft)) return;
 const { payload, result } = publishReview;
 setSaving(true);
 setPublishReview({ ...publishReview, error: '' });
 try {
  const published = await submitBulletin({
   ...payload,
   action: 'publish',
   news: result.news,
   confirmedNews,
   newsNeedsReview: result.newsNeedsReview,
   reviewToken: result.reviewToken,
  });
  completeSave(payload, published);
  setPublishReview(null);
 } catch (error) {
  setPublishReview(current => ({ ...current, error: error.message }));
 } finally {
  setSaving(false);
 }
}

function cancelPublication() {
 reviewRequest.current?.abort();
 reviewRequest.current = null;
 setPublishReview(null);
 setMessage('게시를 취소했습니다.');
}

const reset=()=>{if(!confirm('현재 편집 내용을 지우고 예시 주보로 되돌릴까요?'))return;const x={...initial(),date:draft.date};setDraft(x);setMessage('화면을 예시로 초기화했습니다. 서버에 저장된 내용은 변경되지 않았습니다.')};return <main className="admin"><header className="admin-top"><a href="/"><ArrowLeft size={18}/> 교인용 주보</a><button className="admin-logout" onClick={onLogout}>로그아웃</button></header><nav className="admin-nav" aria-label="관리자 주요 메뉴">
<button type="button" className={section==='bulletin'?'active':''} aria-current={section==='bulletin'?'page':undefined} onClick={()=>setSection('bulletin')}>주보 작성</button>
<button type="button" className={section==='annual'?'active':''} aria-current={section==='annual'?'page':undefined} onClick={()=>setSection('annual')}>연간 일정</button>
<button type="button" className={section==='community'?'active':''} aria-current={section==='community'?'page':undefined} onClick={()=>setSection('community')}>공동체 관리</button>
<button type="button" className={section==='settings'?'active':''} aria-current={section==='settings'?'page':undefined} onClick={()=>setSection('settings')}>설정 · 자료</button>
<button type="button" className={section==='improvements'?'active':''} aria-current={section==='improvements'?'page':undefined} onClick={()=>setSection('improvements')}>개선사항</button>
</nav>
<div className="admin-community-page" style={{display:section==='community'?'block':'none'}}>
  <h1>공동체 관리</h1>
  <p className="admin-help">중보기도는 별도 저장하며 이번 주와 이후 교인용 주보에 적용됩니다.</p>
  <IntercessionEditor/>
</div>
<div className="admin-improvements-page" style={{display:section==='improvements'?'block':'none'}}>
  <ImprovementsEditor/>
</div>
{section==='annual' ? <>
  <h1>연간 일정</h1>
  <nav className="admin-subnav" aria-label="연간 일정 세부 메뉴">
    <button type="button" className={annualView==='schedule'?'active':''} onClick={()=>setAnnualView('schedule')}>연간 예배 일정</button>
    <button type="button" className={annualView==='calendar'?'active':''} onClick={()=>setAnnualView('calendar')}>주일별 교독문</button>
  </nav>
  {annualView==='schedule' ? <AnnualSchedule onBack={()=>setSection('bulletin')}/> : <ResponsiveReadings/>}
</> : section==='settings' ? <>
  <h1>설정 · 자료</h1>
  <nav className="admin-subnav" aria-label="설정 및 자료 세부 메뉴">
    <button type="button" className={settingsTab==='design'?'active':''} onClick={()=>setSettingsTab('design')}>주보 디자인</button>
    <button type="button" className={settingsTab==='reading'?'active':''} onClick={()=>setSettingsTab('reading')}>교독문 본문</button>
    <button type="button" className={settingsTab==='bible'?'active':''} onClick={()=>setSettingsTab('bible')}>성경 데이터</button>
    <button type="button" className={settingsTab==='praise'?'active':''} onClick={()=>setSettingsTab('praise')}>공통 악보</button>
    <button type="button" className={settingsTab==='likes'?'active':''} onClick={()=>setSettingsTab('likes')}>좋아요 통계</button>
    <button type="button" className={settingsTab==='hymns'?'active':''} onClick={()=>setSettingsTab('hymns')}>찬송가 추천</button>
  </nav>
  {settingsTab==='design' ? <section className="admin-design-panel"><strong>교인용 주보 디자인</strong><div className="admin-design-choices"><button type="button" className={design==='basic'?'selected':''} disabled={designSaving} onClick={()=>saveDesign('basic')}>기본</button><button type="button" className={design==='revision1'?'selected':''} disabled={designSaving} onClick={()=>saveDesign('revision1')}>수정 1</button><button type="button" className={design==='revision2'?'selected':''} disabled={designSaving} onClick={()=>saveDesign('revision2')}>수정 2</button><button type="button" className={design==='revision3'?'selected':''} disabled={designSaving} onClick={()=>saveDesign('revision3')}>수정 3</button><a href="/?date=2026-12-25" target="_blank" rel="noreferrer">성탄절 주보 미리보기 ↗</a></div><small>수정 3은 12월 25일 성탄절 주보에만 성탄 장식을 적용합니다. 다른 날짜는 기존 수정 1 형식으로 보입니다. 디자인 버튼을 누르면 선택값이 즉시 저장되므로, 현재 디자인을 유지하려면 변경하지 마세요.</small>{designMessage&&<p role="status">{designMessage}</p>}</section>
    : settingsTab==='reading' ? <ResponsiveReadings mode="body"/>
    : settingsTab==='bible' ? <BibleImport/>
    : settingsTab==='praise' ? <section className="admin-panel"><h2>조용한 기도 · 공통 악보</h2><label>매주 동일한 PDF 주소<input type="text" placeholder="/scores/praise.pdf" value={sharedPdf} onChange={e=>setSharedPdf(e.target.value)}/></label><p className="admin-help">모든 주일에 공통 적용됩니다. 아래의 별도 저장 버튼을 눌러야 반영됩니다.</p><button type="button" className="admin-save" disabled={sharedSaving} onClick={saveSharedPdf}>{sharedSaving?'저장 중...':'공통 악보 저장'}</button><p role="status">{sharedStatus}</p></section>
    : settingsTab==='hymns' ? <AdminHymnRecommendations/>
    : settingsTab==='likes' ? <section className="admin-panel"><h1>날짜별 좋아요 통계</h1><LikeChart key={likesChartVersion}/><div className="admin-likes-reset"><strong>오늘의 좋아요 초기화</strong><p>오늘(비엔나 현지 시간)의 좋아요만 0으로 초기화합니다. 이전 날짜의 기록은 유지됩니다.</p><button type="button" disabled={resettingLikes} onClick={resetTodayLikes}>{resettingLikes?'초기화 중...':'오늘 좋아요 0으로 초기화'}</button>{likesResetMessage&&<p role="status">{likesResetMessage}</p>}</div></section>
    : null}
</> : section==='bulletin' ? <>
  <h1>주보 편집</h1><div className="admin-publish-status"><span>현재 주보 게시 상태</span><strong>{loading?"확인 중":serverStatus==="published"?"● 게시 완료 · 교인 공개":serverStatus==="draft"?"● 임시저장 · 비공개":"● 미등록 · 비공개"}</strong>{serverStatus==="published"&&<a href={"/?date="+draft.date} target="_blank" rel="noreferrer">교인용 주보 확인 ↗</a>}</div><div className="admin-week-nav"><button type="button" disabled={loading||saving} onClick={()=>fetchSunday(adjacentServiceDate(draft.date,-1))}>← 이전 예배</button><strong>{draft.date}{SPECIAL_SERVICES[draft.date]?' · '+SPECIAL_SERVICES[draft.date]:''}</strong><button type="button" disabled={loading||saving} onClick={()=>fetchSunday(adjacentServiceDate(draft.date,1))}>다음 예배 →</button></div>
  <div className="admin-special-service-links"><span>특별 예배 주보:</span>
    {Object.entries(SPECIAL_SERVICES).map(([date,name])=><button type="button" key={date} className={draft.date===date?'active':''} disabled={loading||saving} onClick={()=>fetchSunday(date)}>{date.slice(5).replace('-','/')} {name}</button>)}
  </div>
  <p className="admin-help admin-bulletin-help">연간 일정에 등록한 담당자는 새 주보에 자동으로 불러옵니다. 점심 담당과 교독문 일정은 <button type="button" className="admin-text-link" onClick={()=>{setSection('annual');setAnnualView('schedule')}}>연간 일정</button>에서 관리하세요. 임시저장과 게시 버튼은 아래에 있습니다.</p>
  <AdminFold id="order" title="예배 순서" description="찬송 · 교독문 · 성경 봉독 · 설교" open={expandedPanels.includes('order')} onToggle={togglePanel}>{draft.rows.map((row,i)=><div className="admin-order" key={row.id}><span className="admin-number">{i+1}</span><div className="admin-row-fields"><label>순서 이름<input aria-label={'순서 '+(i+1)+' 이름'} value={row.name} onChange={e=>edit(row.id,'name',e.target.value)}/></label>{/성경\s*봉독/.test(row.name)?<><label>성경 봉독 장절<input aria-label={'순서 '+(i+1)+' 성경 장절'} value={row.value} onChange={e=>edit(row.id,'value',e.target.value)}/></label><ScriptureSelector reference={row.value} onChange={value=>edit(row.id,'value',value)}/></>:<label>내용 / 담당자<input aria-label={'순서 '+(i+1)+' 내용'} value={row.value} onChange={e=>edit(row.id,'value',e.target.value)}/></label>}{/^(?:설교\s*)?말씀$/.test(row.name.trim())&&<label className="admin-sermon-title">설교 제목<input aria-label="설교 제목" value={draft.sermon} onChange={e=>update('sermon',e.target.value)}/></label>}</div><div className="admin-row-actions"><button aria-label="위로 이동" disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={16}/></button><button aria-label="아래로 이동" disabled={i===draft.rows.length-1} onClick={()=>move(i,1)}><ArrowDown size={16}/></button><button aria-label="삭제" onClick={()=>remove(row.id)}><Trash2 size={16}/></button></div></div>)}<button className="admin-add" onClick={()=>{setDraft(p=>({...p,rows:[...p.rows,{id:Math.max(0,...p.rows.map(x=>x.id))+1,name:'새 순서',value:''}]}));setMessage('저장되지 않은 변경사항이 있습니다.')}}><Plus size={18}/> 예배 순서 추가</button>
    <div className="admin-order admin-order-fixed">
      <span className="admin-number">{draft.rows.length+1}</span>
      <div className="admin-row-fields">
        <label>순서 이름<input value="교회 소식" readOnly aria-label="교회 소식 순서 이름"/></label>
        <div className="admin-fixed-order-value">
          <span>내용 / 담당자</span>
          <button type="button" className="admin-reset" onClick={()=>{if(!expandedPanels.includes('news'))togglePanel('news');document.getElementById('admin-bulletin-news')?.scrollIntoView({behavior:'smooth',block:'start'});}}>
            교회 소식 편집 (아래 내용 참조)
          </button>
        </div>
      </div>
    </div>
    <div className="admin-order admin-order-fixed">
      <span className="admin-number">{draft.rows.length+2}</span>
      <div className="admin-row-fields">
        <label>순서 이름<input value="파송의 노래" readOnly aria-label="파송의 노래 순서 이름"/></label>
        <label>내용 / 담당자<input aria-label="파송의 노래 내용" value={draft.extras?.sendingSong||''} onChange={e=>editExtra('sendingSong',e.target.value)}/></label>
      </div>
    </div>
    <div className="admin-order admin-order-fixed">
      <span className="admin-number">{draft.rows.length+3}</span>
      <div className="admin-row-fields">
        <label>순서 이름<input value="공동기도/축도" readOnly aria-label="공동기도 축도 순서 이름"/></label>
        <label>내용 / 담당자<input aria-label="공동기도 축도 내용" value={draft.extras?.closingPrayer ?? ''} onChange={e=>editExtra('closingPrayer',e.target.value)}/></label>
      </div>
    </div>
  </AdminFold>
  <div id="admin-bulletin-news"><AdminFold id="news" title="교회 소식" description="광고 · 안내 · 문장 자동 교정" open={expandedPanels.includes('news')} onToggle={togglePanel}><label>광고 및 안내 내용<textarea rows="6" placeholder="교회 소식을 입력하세요." disabled={loading} value={draft.news} onChange={e=>update('news',e.target.value)}/></label><p className="admin-help">저장하거나 게시할 때 교회 소식의 맞춤법과 띄어쓰기를 자동으로 확인합니다.</p><p className="admin-help">점심 준비와 정리 담당자는 '연간 일정 관리'에서 입력합니다.</p></AdminFold></div>
  <AdminFold id="choir" title="찬양대 · 이번 주 악보" description="Google Drive 링크 · PDF 선택 및 업로드" open={expandedPanels.includes('choir')} onToggle={togglePanel}><label>선택한 주일의 PDF 주소<input type="text" placeholder="/scores/choir-2026-11-15.pdf" list="weekly-choir-score-options" value={draft.extras?.choirPdfUrl||''} onChange={e=>editExtra('choirPdfUrl',e.target.value)} onBlur={e=>{const converted=googlePdfUrl(e.target.value);if(converted!==e.target.value)editExtra("choirPdfUrl",converted)}}/></label><p className="admin-help">Google Drive에서 PDF를 열고 공유 → 링크 복사한 뒤 위 주소창에 붙여넣으세요. 다른 곳을 누르면 주보에서 읽을 수 있는 주소로 자동 변환됩니다. <a href="https://drive.google.com/drive/folders/1nqzbzyvLv-_qW4CGmAKZJpxU3mxYk6ep" target="_blank" rel="noopener noreferrer">Google Drive 악보 폴더 열기 ↗</a></p><div className="choir-file-picker"><label>등록된 PDF 선택<select value={scoreOptions.includes(draft.extras?.choirPdfUrl||'')?(draft.extras?.choirPdfUrl||''):''} onChange={e=>{if(e.target.value)editExtra('choirPdfUrl',e.target.value)}}><option value="">악보 파일을 선택하세요</option>{scoreOptions.map(url=><option key={url} value={url}>{driveFiles[url]||decodeURIComponent(url.split('/').pop())}</option>)}</select></label><label className="choir-upload-label">내 기기에서 PDF 업로드 (R2 연결 필요)<input type="file" accept=".pdf,application/pdf" disabled={choirUploading} onChange={e=>{const file=e.target.files?.[0];uploadChoir(file);e.target.value=''}}/></label></div><datalist id="weekly-choir-score-options">{scoreOptions.map(url=><option key={url} value={url}/>)}</datalist><div className="choir-score-save"><button type="button" className="admin-save" disabled={choirScoreSaving||loading} onClick={saveChoirScore}>{choirScoreSaving?"악보 저장 중...":"이번 주 악보 주소 저장"}</button><p className="admin-help" role="status">{choirScoreStatus||choirUploadStatus}</p></div><p className="admin-help">기존에 등록된 악보는 입력창의 목록에서 선택할 수 있습니다. 주일마다 다르게 설정됩니다. 주보를 게시하면 연간 일정의 찬양대 악보 항목에도 반영됩니다.</p></AdminFold>
  <AdminFold id="servants" title="예배 섬김위원" description="인도 · 대표기도 · 봉헌 · 주일별 담당자" open={expandedPanels.includes('servants')} onToggle={togglePanel}>{[["servants","⛪ 예배 섬김 위원","날짜 | 인도 | 대표기도 | 봉헌 형식으로 한 줄씩 입력"]].map(([key,title,placeholder])=><label key={key} style={{display:"block",marginBottom:18}}>{title}{key==="servants"?<div className="admin-servants-wrap"><table className="admin-servants-table"><tbody>{Array.from({length:4},(_,i)=>{const rows=(draft.extras?.servants||"").split("\n").filter(Boolean).map(line=>line.split("|").map(v=>v.trim()));const dates=rosterDates(draft.date);const defaults=["구분","인도","대표기도","봉헌"];return <tr key={i}>{Array.from({length:4},(_,j)=><td key={j}>{i===0&&j>0?<strong>{shortDate(dates[j-1])}</strong>:i===1&&j>0?<select aria-label={"인도 "+shortDate(dates[j-1])} value={rows[i]?.[j]||""} onChange={e=>{const next=Array.from({length:4},(_,r)=>Array.from({length:4},(_,c)=>r===0&&c>0?shortDate(dates[c-1]):rows[r]?.[c]||(c===0?defaults[r]:"")));next[i][j]=e.target.value;editExtra("servants",next.map(row=>row.join(" | ")).join("\n"))}}><option value="">선택</option>{leaders.map(n=><option key={n} value={n}>{n}</option>)}</select>:<input aria-label={"예배 섬김 위원 "+(i+1)+"행 "+(j+1)+"열"} readOnly={j===0} placeholder={j===0?defaults[i]:""} value={j===0?defaults[i]:(i===2&&j>0?prayerLeaderDisplayName(rows[i]?.[j]||""):rows[i]?.[j]||"")} onChange={e=>{const next=Array.from({length:4},(_,r)=>Array.from({length:4},(_,c)=>r===0&&c>0?shortDate(dates[c-1]):rows[r]?.[c]||(c===0?defaults[r]:"")));next[i][j]=i===2&&j>0?prayerLeaderDisplayName(e.target.value):e.target.value;editExtra("servants",next.map(row=>row.join(" | ")).join("\n"))}}/>}</td>)}</tr>})}</tbody></table><small>첫 줄에 주일 날짜, 아래 줄에 담당자를 입력하세요.</small></div>:<textarea rows={key==="intercession"?5:2} placeholder={placeholder} value={draft.extras?.[key]||""} onChange={e=>editExtra(key,e.target.value)}/>}</label>)}</AdminFold>
  <div className="admin-save-bar"><div className="admin-bottom"><button className="admin-reset" onClick={reset}><RotateCcw size={16}/> 예시로 초기화</button><button className="admin-reset" disabled={saving||loading||serverStatus==='published'} onClick={()=>save('draft')}><Save size={17}/> D1 임시저장</button><button className="admin-save" disabled={saving||loading} onClick={()=>save('publish')}>게시하기</button></div><p className="admin-status" role="status">{message}</p></div>
</> : null}

 {publishReview&&<NewsReviewDialog review={publishReview} publishing={saving}
  onConfirm={confirmPublication} onCancel={cancelPublication}
  onRetry={() => requestPublicationReview(publishReview.payload, publishReview.sourceDraft)}/>}
 </main>}

export default function Admin(){
 const [status,setStatus]=useState('checking');
 const [password,setPassword]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{fetch('/api/auth/login',{credentials:'same-origin',cache:'no-store'}).then(async r=>{const x=await r.json();setStatus(x.authenticated?'ready':x.configured===false?'unconfigured':'login')}).catch(()=>setStatus('unavailable'))},[]);
 async function login(e){e.preventDefault();setBusy(true);setError('');try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify({password})});const x=await r.json();if(r.ok&&x.authenticated){setPassword('');setStatus('ready')}else setError(r.status===503?'서버 인증 설정이 아직 완료되지 않았습니다.':'비밀번호를 확인해 주세요.')}catch{setError('네트워크 오류가 발생했습니다.')}finally{setBusy(false)}}
 async function logout(){await fetch('/api/auth/login',{method:'DELETE',credentials:'same-origin'});setStatus('login')}
 if(status==='ready')return <AdminEditor onLogout={logout}/>;
 return <main className="admin"><header className="admin-top"><a href="/">← 교인용 주보</a><strong>관리자</strong></header><section className="admin-login"><h1>비엔나 감리교회</h1><p>주보 관리자 로그인</p>{status==='checking'?<p>로그인 상태 확인 중...</p>:status==='unconfigured'?<p role="alert">Cloudflare Secret 및 로그인 제한용 D1 테이블 설정이 필요합니다.</p>:status==='unavailable'?<p role="alert">서버에 연결할 수 없습니다. 잠시 후 새로고침해 주세요.</p>:<form onSubmit={login}><label>관리자 비밀번호<input type="password" autoComplete="current-password" required minLength="4" value={password} onChange={e=>setPassword(e.target.value)} placeholder="관리자 비밀번호"/></label><button className="admin-save" disabled={busy}>{busy?'확인 중...':'로그인'}</button>{error&&<p role="alert">{error}</p>}</form>}</section></main>
}
