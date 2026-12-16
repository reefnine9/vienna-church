import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function HymnRecommendations() {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [number, setNumber] = useState('');
  const [title, setTitle] = useState('');
  const [recommender, setRecommender] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');

  useEffect(() => {
    if (!open || loaded) return;
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    fetch('/api/hymn-recommendations', {
      cache: 'no-store', credentials: 'same-origin', signal: controller.signal,
    }).then(async response => {
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.entries)) throw Error('load_failed');
      return result.entries;
    }).then(data => {
      if (!active) return;
      setEntries(data);
      setLoaded(true);
    }).catch(() => {
      if (active) setLoadError('찬송가 추천 목록을 불러오지 못했습니다.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; controller.abort(); };
  }, [open, loaded, retry]);

  async function submit(event) {
    event.preventDefault();
    if (saving || loading || !loaded || !title.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/hymn-recommendations', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ number, title, recommender, website }),
      });
      const result = await response.json();
      if (!response.ok || !result.entry) {
        if (result.error === 'duplicate_submission') throw Error('duplicate');
        if (result.error === 'invalid_fields') throw Error('invalid');
        throw Error('save_failed');
      }
      setEntries(current => [...current, result.entry]);
      setNumber('');
      setTitle('');
      setRecommender('');
      setMessage('찬송가 추천이 등록되었습니다. 감사합니다!');
    } catch (error) {
      setMessage(error.message === 'duplicate'
        ? '동일한 추천이 최근 등록되었습니다. 아래 목록을 확인해 주세요.'
        : error.message === 'invalid'
        ? '찬송가 번호와 곡명을 확인해 주세요. 번호는 숫자 또는 숫자+장으로 입력합니다.'
        : '추천을 저장하지 못했습니다. 입력 내용은 그대로 남아 있습니다.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="hymn-recommendations" aria-labelledby="hymn-recommendations-heading">
    <h2 id="hymn-recommendations-heading" className="hymn-recommendations-heading">
      <button type="button" className="hymn-recommendations-toggle"
        aria-label={open ? '찬송가 추천 접기' : '찬송가 추천 펼치기'}
        aria-expanded={open} aria-controls="hymn-recommendations-panel"
        onClick={() => setOpen(current => !current)}>
        <span>찬송가 추천</span>
        {open ? <ChevronUp size={19} aria-hidden="true"/> : <ChevronDown size={19} aria-hidden="true"/>}
      </button>
    </h2>
    {open && <div id="hymn-recommendations-panel" className="hymn-recommendations-panel">
      <p className="hymn-recommendations-description">예배 때 부르고 싶은 찬송가를 추천해 주세요.</p>
      {loading && <p role="status">추천 목록을 불러오는 중입니다.</p>}
      {loadError && <p role="alert">{loadError} <button type="button"
        onClick={() => { setLoadError(''); setRetry(count => count + 1); }}>
        다시 시도</button></p>}
      {loaded && <div className="hymn-recommendations-table-wrap">
        <table className="hymn-recommendations-table">
          <thead><tr><th scope="col">날짜</th><th scope="col">찬송가</th>
            <th scope="col">곡명</th><th scope="col">추천</th></tr></thead>
          <tbody>{entries.map(item => <tr key={item.id}>
            <td>{item.date_label || '—'}</td>
            <td>{item.hymn_number || '—'}</td>
            <td>{item.title}</td>
            <td>{item.recommender || '—'}</td>
          </tr>)}</tbody>
          <tfoot><tr className="hymn-recommendations-entry">
            <td aria-label="날짜 자동 기록"></td>
            <td><input aria-label="추천 찬송가 번호" form="hymn-recommendations-form"
              type="text" inputMode="numeric" maxLength={8}
              placeholder="번호" value={number} disabled={saving}
              onChange={event => setNumber(event.target.value)} /></td>
            <td><input aria-label="추천 찬송가 제목" form="hymn-recommendations-form"
              type="text" maxLength={120} required
              placeholder="찬송가 제목" value={title} disabled={saving}
              onChange={event => setTitle(event.target.value)} /></td>
            <td><input aria-label="추천자 이름" form="hymn-recommendations-form"
              type="text" maxLength={40} placeholder="이름" value={recommender}
              disabled={saving} onChange={event => setRecommender(event.target.value)} /></td>
          </tr></tfoot>
        </table>
      </div>}
      <form id="hymn-recommendations-form" className="hymn-recommendations-inline-form"
        onSubmit={submit}>
        <div className="hymn-recommendations-honeypot" aria-hidden="true">
          <label>웹사이트<input tabIndex={-1} autoComplete="off" type="text"
            value={website} onChange={event => setWebsite(event.target.value)}/></label>
        </div>
        <button type="submit" className="hymn-recommendations-submit"
          disabled={!loaded || saving || !title.trim()}>
          {saving ? '등록 중…' : '추천 등록'}
        </button>
        <p className="hymn-recommendations-status" role="status">{message}</p>
      </form>
    </div>}
  </section>;
}
