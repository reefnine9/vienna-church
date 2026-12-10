import React, { useEffect, useState } from 'react';

const MAX_LENGTH = 5000;

function localDate(value) {
  try {
    const iso = String(value).includes('T') ? value : String(value).replace(' ', 'T') + 'Z';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(value || '');
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(date);
  } catch {
    return String(value || '');
  }
}

export default function ImprovementsEditor() {
  const [text, setText] = useState('');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [pendingId, setPendingId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch('/api/admin/improvements', {
      credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.entries)) throw Error('load_failed');
      return result.entries;
    }).then(list => {
      if (!controller.signal.aborted) setEntries(list);
    }).catch(() => {
      if (!controller.signal.aborted) setError('저장된 개선사항을 불러오지 못했습니다.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [reload]);

  async function save(event) {
    event.preventDefault();
    const value = text.trim();
    if (saving || pendingId !== null || loading || error || !value) return;
    if (value.length > MAX_LENGTH) {
      setMessage('한 건당 5,000자 이내로 입력해 주세요.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/improvements', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: value }),
      });
      const result = await response.json();
      if (!response.ok || !result.entry?.id) throw Error('save_failed');
      setEntries(current => [result.entry, ...current]);
      setText(current => current === text ? '' : current);
      setMessage('개선사항을 저장했습니다. 목록에 누적되어 보관됩니다.');
    } catch {
      setMessage('저장에 실패했습니다. 입력 내용은 그대로 남아 있습니다. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(entry) {
    if (pendingId !== null || saving) return;
    if (editingId && editingId !== entry.id
        && editingText !== entries.find(item => item.id === editingId)?.body
        && !window.confirm('작성 중인 수정 내용을 취소하고 다른 항목을 수정할까요?')) return;
    setEditingId(entry.id);
    setEditingText(entry.body);
    setMessage('');
  }

  function cancelEdit() {
    if (pendingId !== null) return;
    setEditingId(null);
    setEditingText('');
    setMessage('');
  }

  async function updateEntry(entry) {
    if (pendingId !== null || saving || loading || error || editingId !== entry.id) return;
    const value = editingText.trim();
    if (!value || value.length > MAX_LENGTH) {
      setMessage('개선사항은 비워 둘 수 없으며, 5,000자 이내로 입력해 주세요.');
      return;
    }
    if (value === entry.body) {
      cancelEdit();
      return;
    }
    setPendingId(entry.id);
    setMessage('');
    try {
      const response = await fetch('/api/admin/improvements', {
        method: 'PUT', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: entry.id, text: value, expectedBody: entry.body }),
      });
      const result = await response.json();
      if (!response.ok || !result.entry?.id) {
        if (response.status === 409 || response.status === 404) throw Error('entry_changed');
        throw Error('update_failed');
      }
      setEntries(current => current.map(item => item.id === entry.id ? result.entry : item));
      setEditingId(null);
      setEditingText('');
      setMessage('개선사항을 수정했습니다. 원래 저장 날짜는 유지됩니다.');
    } catch (reason) {
      setMessage(reason.message === 'entry_changed'
        ? '다른 화면에서 해당 기록이 변경되었거나 삭제되었습니다. 목록을 새로고침해 확인해 주세요.'
        : '수정사항을 저장하지 못했습니다. 입력한 내용은 그대로 남아 있습니다.');
    } finally {
      setPendingId(null);
    }
  }

  async function deleteEntry(entry) {
    if (pendingId !== null || saving || loading || error) return;
    if (!window.confirm('이 개선사항을 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return;
    setPendingId(entry.id);
    setMessage('');
    try {
      const response = await fetch('/api/admin/improvements', {
        method: 'DELETE', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: entry.id, expectedBody: entry.body }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        if (response.status === 409 || response.status === 404) throw Error('entry_changed');
        throw Error('delete_failed');
      }
      setEntries(current => current.filter(item => item.id !== entry.id));
      if (editingId === entry.id) {
        setEditingId(null);
        setEditingText('');
      }
      setMessage('개선사항 1건을 삭제했습니다.');
    } catch (reason) {
      setMessage(reason.message === 'entry_changed'
        ? '다른 화면에서 해당 기록이 변경되었거나 삭제되었습니다. 목록을 새로고침해 확인해 주세요.'
        : '삭제에 실패했습니다. 기록은 그대로 유지됩니다.');
    } finally {
      setPendingId(null);
    }
  }

  async function copyAll() {
    if (!entries.length) return;
    const all = entries.slice().reverse().map((entry, index) =>
      `${index + 1}. [${localDate(entry.created_at)}]\n${entry.body}`
    ).join('\n\n');
    try {
      await navigator.clipboard.writeText(all);
      setMessage('저장된 개선사항 ' + entries.length + '건을 클립보드에 복사했습니다.');
    } catch {
      setMessage('복사하지 못했습니다. 브라우저의 클립보드 접근 권한을 확인해 주세요.');
    }
  }

  return <section className="admin-panel admin-improvements">
    <h1>개선사항</h1>
    <p className="admin-help">
      주보와 관리자 화면에서 개선하고 싶은 점을 자유롭게 적어 주세요.
      저장할 때마다 새로운 항목으로 추가되며, 기존 기록은 그대로 보관됩니다.
    </p>
    <form onSubmit={save} className="admin-improvements-form">
      <label htmlFor="admin-improvements-text">개선사항 입력</label>
      <textarea id="admin-improvements-text" rows={6} maxLength={MAX_LENGTH}
        value={text} disabled={saving}
        placeholder={"예: 교회 소식 입력칸을 더 넓게 만들기\n또는 주보 화면에서 개선할 기능을 적어 주세요."}
        onChange={event => { setText(event.target.value); setMessage(''); }} />
      <div className="admin-improvements-controls">
        <small>{text.length.toLocaleString('ko-KR')} / {MAX_LENGTH.toLocaleString('ko-KR')}자</small>
        <button type="submit" className="admin-save"
          disabled={loading || saving || pendingId !== null || !!error || !text.trim()}>
          {saving ? '저장 중...' : '개선사항 저장'}
        </button>
      </div>
    </form>
    <p className="admin-improvements-status" role="status">{message}</p>
    <div className="admin-improvements-history-heading">
      <h2>저장된 개선사항 {!loading && !error ? '(' + entries.length + '건)' : ''}</h2>
      <div className="admin-improvements-history-actions">
        <button type="button" className="admin-reset" disabled={loading || pendingId !== null || !!error || !entries.length}
          onClick={copyAll}>전체 복사</button>
        <button type="button" className="admin-reset" disabled={loading || pendingId !== null}
          onClick={() => setReload(value => value + 1)}>새로고침</button>
      </div>
    </div>
    {loading && <p role="status" className="admin-help">저장된 개선사항을 불러오는 중입니다.</p>}
    {error && <p role="alert" className="admin-improvements-error">{error}</p>}
    {!loading && !error && !entries.length && <p className="admin-help">아직 등록된 개선사항이 없습니다.</p>}
    {!loading && !!entries.length && <ol className="admin-improvements-list">
      {entries.map(entry => <li key={entry.id}>
        <time dateTime={entry.created_at}>{localDate(entry.created_at)}</time>
        {editingId === entry.id ? <div className="admin-improvements-edit">
          <label htmlFor={'improvement-edit-' + entry.id}>개선사항 수정</label>
          <textarea id={'improvement-edit-' + entry.id} rows={5} maxLength={MAX_LENGTH}
            value={editingText} disabled={pendingId !== null}
            onChange={event => { setEditingText(event.target.value); setMessage(''); }} />
          <div className="admin-improvements-item-actions">
            <small>{editingText.length.toLocaleString('ko-KR')} / {MAX_LENGTH.toLocaleString('ko-KR')}자</small>
            <button type="button" className="admin-reset" disabled={pendingId !== null}
              onClick={cancelEdit}>취소</button>
            <button type="button" className="admin-save"
              disabled={pendingId !== null || !editingText.trim()
                || editingText.trim() === entry.body}
              onClick={() => updateEntry(entry)}>
              {pendingId === entry.id ? '저장 중...' : '수정 저장'}
            </button>
          </div>
        </div> : <p>{entry.body}</p>}
        {editingId !== entry.id && <div className="admin-improvements-item-actions">
          <button type="button" className="admin-reset" disabled={pendingId !== null || saving}
            onClick={() => beginEdit(entry)}>수정</button>
          <button type="button" className="admin-reset admin-improvements-delete"
            disabled={pendingId !== null || saving} onClick={() => deleteEntry(entry)}>
            {pendingId === entry.id ? '삭제 중...' : '삭제'}
          </button>
        </div>}
      </li>)}
    </ol>}
  </section>;
}
