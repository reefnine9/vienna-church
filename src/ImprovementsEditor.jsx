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
    if (saving || loading || error || !value) return;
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
          disabled={loading || saving || !!error || !text.trim()}>
          {saving ? '저장 중...' : '개선사항 저장'}
        </button>
      </div>
    </form>
    <p className="admin-improvements-status" role="status">{message}</p>
    <div className="admin-improvements-history-heading">
      <h2>저장된 개선사항 {!loading && !error ? '(' + entries.length + '건)' : ''}</h2>
      <div className="admin-improvements-history-actions">
        <button type="button" className="admin-reset" disabled={loading || !!error || !entries.length}
          onClick={copyAll}>전체 복사</button>
        <button type="button" className="admin-reset" disabled={loading}
          onClick={() => setReload(value => value + 1)}>새로고침</button>
      </div>
    </div>
    {loading && <p role="status" className="admin-help">저장된 개선사항을 불러오는 중입니다.</p>}
    {error && <p role="alert" className="admin-improvements-error">{error}</p>}
    {!loading && !error && !entries.length && <p className="admin-help">아직 등록된 개선사항이 없습니다.</p>}
    {!loading && !!entries.length && <ol className="admin-improvements-list">
      {entries.map(entry => <li key={entry.id}>
        <time dateTime={entry.created_at}>{localDate(entry.created_at)}</time>
        <p>{entry.body}</p>
      </li>)}
    </ol>}
  </section>;
}
