import React, { useEffect, useMemo, useState } from 'react';

const columns = [
  ['date_label', '날짜', 80],
  ['hymn_number', '찬송가', 20],
  ['title', '곡명', 120],
  ['recommender', '추천', 40],
];
const keys = columns.map(([key]) => key);
const draftFrom = entry => Object.fromEntries(keys.map(key => [key, entry[key] || '']));

export default function AdminHymnRecommendations() {
  const [entries, setEntries] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState('');

  const dirtyIds = useMemo(() => new Set(entries.filter(entry =>
    keys.some(key => (drafts[entry.id]?.[key] ?? entry[key]) !== entry[key])
  ).map(entry => entry.id)), [entries, drafts]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    fetch('/api/admin/hymn-recommendations', {
      credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.entries)) throw Error('load_failed');
      return result.entries;
    }).then(items => {
      if (controller.signal.aborted) return;
      setEntries(items);
      setDrafts(Object.fromEntries(items.map(entry => [entry.id, draftFrom(entry)])));
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError('찬송가 추천 목록을 불러오지 못했습니다.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [reload]);

  function change(id, key, value) {
    setDrafts(current => ({
      ...current, [id]: { ...current[id], [key]: value },
    }));
    setMessage('');
  }

  function discard(entry) {
    if (busyId) return;
    setDrafts(current => ({ ...current, [entry.id]: draftFrom(entry) }));
    setMessage('이 행의 변경을 취소했습니다.');
  }

  async function save(entry) {
    if (busyId || !dirtyIds.has(entry.id)) return;
    const draft = drafts[entry.id];
    if (!draft?.title.trim()) {
      setMessage('곡명은 비워 둘 수 없습니다.');
      return;
    }
    setBusyId(entry.id);
    setMessage('');
    try {
      const response = await fetch('/api/admin/hymn-recommendations', {
        method: 'PUT', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: entry.id, ...draft, expected: draftFrom(entry) }),
      });
      const result = await response.json();
      if (!response.ok || !result.entry) {
        throw Error(response.status === 409 || response.status === 404 ? 'changed' : 'failed');
      }
      setEntries(current => current.map(item => item.id === entry.id ? result.entry : item));
      setDrafts(current => ({ ...current, [entry.id]: draftFrom(result.entry) }));
      setMessage('찬송가 추천을 저장했습니다. 교인용 목록에 반영됩니다.');
    } catch (error) {
      setMessage(error.message === 'changed'
        ? '다른 화면에서 먼저 변경한 항목입니다. 새로고침한 뒤 다시 수정해 주세요.'
        : '수정 저장에 실패했습니다. 입력한 내용은 그대로 남아 있습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(entry) {
    if (busyId) return;
    if (!window.confirm('“' + entry.title + '” 추천 기록을 삭제할까요? 삭제 후에는 되돌릴 수 없습니다.')) return;
    setBusyId(entry.id);
    setMessage('');
    try {
      const response = await fetch('/api/admin/hymn-recommendations', {
        method: 'DELETE', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: entry.id, expected: draftFrom(entry) }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        throw Error(response.status === 409 || response.status === 404 ? 'changed' : 'failed');
      }
      setEntries(current => current.filter(item => item.id !== entry.id));
      setDrafts(current => {
        const updated = { ...current };
        delete updated[entry.id];
        return updated;
      });
      setMessage('추천 기록을 삭제했습니다.');
    } catch (error) {
      setMessage(error.message === 'changed'
        ? '다른 화면에서 먼저 변경한 항목입니다. 새로고침한 뒤 다시 확인해 주세요.'
        : '삭제에 실패했습니다. 기존 기록은 유지됩니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function move(entry, direction) {
    if (busyId || loading || loadError) return;
    const index=entries.findIndex(item=>item.id===entry.id);
    const target=index+direction;
    if(index<0||target<0||target>=entries.length)return;
    const moved=[...entries];
    [moved[index],moved[target]]=[moved[target],moved[index]];
    setBusyId(entry.id);
    setMessage('');
    try {
      const response=await fetch('/api/admin/hymn-recommendations',{
        method:'PATCH',credentials:'same-origin',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({ids:moved.map(item=>item.id),previousIds:entries.map(item=>item.id)})
      });
      const result=await response.json();
      if(!response.ok||!result.ok)throw Error(response.status===409?'changed':'failed');
      setEntries(moved);
      setMessage('찬송가 추천 순서를 저장했습니다.');
    }catch(error){
      setMessage(error.message==='changed'
        ? '새로운 추천이 등록되었거나 목록이 변경되었습니다. 새로고침한 후 다시 이동해 주세요.'
        : '순서를 저장하지 못했습니다. 기존 순서를 유지합니다.');
    }finally{setBusyId(null);}
  }

  function refresh() {
    if (busyId || loading) return;
    if (dirtyIds.size && !window.confirm('저장하지 않은 변경사항을 버리고 목록을 새로고침할까요?')) return;
    setMessage('');
    setReload(current => current + 1);
  }

  return <section className="admin-panel admin-hymn-editor">
    <h2>찬송가 추천 관리</h2>
    <p className="admin-help">
      연간 일정처럼 표의 각 칸을 직접 수정할 수 있습니다.
      변경한 행의 ‘저장’을 누르면 교인용 목록에 반영됩니다. 날짜는 비워둘 수 있고, ▲·▼로 추천 순서를 바꿀 수 있습니다.
    </p>
    <div className="admin-hymn-toolbar">
      <strong>추천 목록 {!loading && !loadError ? '(' + entries.length + '건)' : ''}</strong>
      <button type="button" className="admin-reset" disabled={loading || !!busyId}
        onClick={refresh}>새로고침</button>
    </div>
    <p className="admin-hymn-status" role="status">{message || (dirtyIds.size ? dirtyIds.size + '개 행에 저장하지 않은 변경사항이 있습니다.' : '')}</p>
    {loading && <p>목록을 불러오는 중입니다.</p>}
    {loadError && <p role="alert">{loadError}</p>}
    {!loading && !loadError && entries.length === 0 && <p>등록된 추천이 없습니다.</p>}
    {!loading && !loadError && entries.length > 0 && <div className="admin-hymn-scroll">
      <table className="admin-hymn-table">
        <thead><tr>
          {columns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
          <th scope="col">순서</th>
          <th scope="col">관리</th>
        </tr></thead>
        <tbody>
          {entries.map((entry,index) => {
            const dirty = dirtyIds.has(entry.id);
            return <tr key={entry.id} className={dirty ? 'admin-hymn-row-changed' : undefined}>
              {columns.map(([key, label, max]) => <td key={key}>
                <input type="text" aria-label={entry.title + ' ' + label}
                  value={drafts[entry.id]?.[key] ?? entry[key] ?? ''}
                  disabled={!!busyId} maxLength={max}
                  placeholder="—"
                  onChange={event => change(entry.id, key, event.target.value)}/>
              </td>)}
              <td className="admin-hymn-move">
                <button type="button" className="admin-reset" aria-label={entry.title+' 위로 이동'}
                  disabled={!!busyId || index===0} onClick={()=>move(entry,-1)}>▲</button>
                <button type="button" className="admin-reset" aria-label={entry.title+' 아래로 이동'}
                  disabled={!!busyId || index===entries.length-1} onClick={()=>move(entry,1)}>▼</button>
              </td>
              <td className="admin-hymn-manage">
                <div className="admin-hymn-row-actions">
                  <button type="button" className="admin-save"
                    disabled={!!busyId || !dirty || !drafts[entry.id]?.title.trim()}
                    onClick={() => save(entry)}>{busyId === entry.id ? '저장 중…' : '저장'}</button>
                  {dirty && <button type="button" className="admin-reset"
                    disabled={!!busyId} onClick={() => discard(entry)}>취소</button>}
                  <button type="button" className="admin-reset admin-hymn-delete"
                    disabled={!!busyId} onClick={() => remove(entry)}>삭제</button>
                </div>
              </td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>}
  </section>;
}
