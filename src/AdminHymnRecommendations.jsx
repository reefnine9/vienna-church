import React, { useEffect, useState } from 'react';

const keys = ['date_label','hymn_number','title','recommender'];
const draftFrom = entry => Object.fromEntries(keys.map(key => [key, entry[key] || '']));

export default function AdminHymnRecommendations() {
  const [entries,setEntries] = useState([]);
  const [loading,setLoading] = useState(true);
  const [loadError,setLoadError] = useState('');
  const [retry,setRetry] = useState(0);
  const [editingId,setEditingId] = useState(null);
  const [draft,setDraft] = useState(null);
  const [busyId,setBusyId] = useState(null);
  const [message,setMessage] = useState('');

  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setLoadError('');
    fetch('/api/admin/hymn-recommendations',{
      credentials:'same-origin',cache:'no-store',signal:controller.signal
    }).then(async response=>{
      const data=await response.json();
      if(!response.ok||!Array.isArray(data.entries))throw Error('load_failed');
      return data.entries;
    }).then(items=>{
      if(!controller.signal.aborted)setEntries(items);
    }).catch(()=>{
      if(!controller.signal.aborted)setLoadError('찬송가 추천 목록을 불러오지 못했습니다.');
    }).finally(()=>{
      if(!controller.signal.aborted)setLoading(false);
    });
    return ()=>controller.abort();
  },[retry]);

  function beginEdit(entry) {
    if(busyId)return;
    if(editingId && editingId!==entry.id && draft) {
      const current=entries.find(item=>item.id===editingId);
      const dirty=current&&keys.some(key=>draft[key]!==current[key]);
      if(dirty&&!window.confirm('작성 중인 수정을 취소하고 다른 찬송가를 수정할까요?'))return;
    }
    setEditingId(entry.id);setDraft(draftFrom(entry));setMessage('');
  }
  function cancelEdit(){if(busyId)return;setEditingId(null);setDraft(null);setMessage('');}
  async function saveEdit(entry) {
    if(busyId || !draft?.title.trim())return;
    setBusyId(entry.id);setMessage('');
    try {
      const response=await fetch('/api/admin/hymn-recommendations',{
        method:'PUT',credentials:'same-origin',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({id:entry.id,...draft,expected:draftFrom(entry)})
      });
      const result=await response.json();
      if(!response.ok||!result.entry) {
        throw Error(response.status===409||response.status===404?'changed':'failed');
      }
      setEntries(items=>items.map(item=>item.id===entry.id?result.entry:item));
      setEditingId(null);setDraft(null);
      setMessage('찬송가 추천을 수정했습니다. 교인용 목록에 반영됩니다.');
    }catch(error){
      setMessage(error.message==='changed'
        ? '다른 화면에서 이미 변경된 항목입니다. 새로고침 후 다시 수정해 주세요.'
        : '수정 저장에 실패했습니다. 편집 중인 내용은 유지됩니다.');
    }finally{setBusyId(null);}
  }
  async function removeEntry(entry) {
    if(busyId)return;
    if(!window.confirm('“'+entry.title+'” 추천 기록을 삭제할까요? 삭제 후에는 되돌릴 수 없습니다.'))return;
    setBusyId(entry.id);setMessage('');
    try {
      const response=await fetch('/api/admin/hymn-recommendations',{
        method:'DELETE',credentials:'same-origin',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({id:entry.id,expected:draftFrom(entry)})
      });
      const result=await response.json();
      if(!response.ok||!result.ok)throw Error(response.status===409||response.status===404?'changed':'failed');
      setEntries(items=>items.filter(item=>item.id!==entry.id));
      if(editingId===entry.id){setEditingId(null);setDraft(null);}
      setMessage('추천 기록을 삭제했습니다.');
    }catch(error){
      setMessage(error.message==='changed'
        ? '다른 화면에서 이미 변경된 항목입니다. 새로고침 후 다시 확인해 주세요.'
        : '삭제에 실패했습니다. 기존 기록은 유지됩니다.');
    }finally{setBusyId(null);}
  }

  return <section className="admin-panel admin-hymn-editor">
    <h2>찬송가 추천 관리</h2>
    <p className="admin-help">교인용 주보에 표시되는 추천 목록입니다. 날짜, 찬송가 번호, 제목, 추천자 이름을 수정하거나 항목을 삭제할 수 있습니다. 변경 사항은 각 항목의 '수정 저장'을 눌러야 반영됩니다.</p>
    <div className="admin-hymn-toolbar">
      <strong>추천 목록 {!loading&&!loadError?'('+entries.length+'건)':''}</strong>
      <button type="button" className="admin-reset" disabled={loading||!!busyId}
        onClick={()=>{
          if(editingId&&draft&&keys.some(k=>draft[k]!==entries.find(x=>x.id===editingId)?.[k])
            &&!window.confirm('작성 중인 수정 내용을 취소하고 목록을 다시 불러올까요?'))return;
          setEditingId(null);setDraft(null);setRetry(v=>v+1);
        }}>새로고침</button>
    </div>
    <p role="status" className="admin-hymn-status">{message}</p>
    {loading&&<p>목록을 불러오는 중입니다.</p>}
    {loadError&&<p role="alert">{loadError}</p>}
    {!loading&&!loadError&&entries.length===0&&<p>등록된 추천이 없습니다.</p>}
    {!loading&&!loadError&&<div className="admin-hymn-list">
      {entries.map((entry,index)=><article key={entry.id} className="admin-hymn-item">
        <div className="admin-hymn-item-heading">
          <strong>{index+1}. {entry.title}</strong>
          <small>{entry.source==='history'?'기존 추천':'새 추천'}</small>
        </div>
        {editingId===entry.id&&draft?<div className="admin-hymn-fields">
          <label>날짜<input type="text" maxLength={80}
            value={draft.date_label} disabled={!!busyId}
            onChange={event=>setDraft(v=>({...v,date_label:event.target.value}))}/></label>
          <label>찬송가 번호<input type="text" maxLength={20}
            value={draft.hymn_number} disabled={!!busyId}
            onChange={event=>setDraft(v=>({...v,hymn_number:event.target.value}))}/></label>
          <label className="admin-hymn-title-field">곡명<input type="text" maxLength={120} required
            value={draft.title} disabled={!!busyId}
            onChange={event=>setDraft(v=>({...v,title:event.target.value}))}/></label>
          <label>추천자<input type="text" maxLength={40}
            value={draft.recommender} disabled={!!busyId}
            onChange={event=>setDraft(v=>({...v,recommender:event.target.value}))}/></label>
        </div>:<p className="admin-hymn-summary">
          {entry.date_label||'날짜 없음'} · {entry.hymn_number||'번호 없음'} · {entry.recommender||'추천자 미기재'}
        </p>}
        <div className="admin-hymn-actions">
          {editingId===entry.id ? <>
            <button type="button" className="admin-reset" disabled={!!busyId}
              onClick={cancelEdit}>취소</button>
            <button type="button" className="admin-save" disabled={!!busyId||!draft?.title.trim()
              ||keys.every(k=>draft[k]===entry[k])} onClick={()=>saveEdit(entry)}>
              {busyId===entry.id?'저장 중…':'수정 저장'}
            </button>
          </>:<>
            <button type="button" className="admin-reset" disabled={!!busyId}
              onClick={()=>beginEdit(entry)}>수정</button>
            <button type="button" className="admin-reset admin-hymn-delete"
              disabled={!!busyId} onClick={()=>removeEntry(entry)}>삭제</button>
          </>}
        </div>
      </article>)}
    </div>}
  </section>;
}
