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
    <h2 id="hymn-recommendations-heading">찬송가 추천</h2>
    <p className="hymn-recommendations-description">
      찬송가를 추천해주세요. 다음을 눌러서 그동안 추천된 찬송가를 확인하시고
      예배 때 부르고 싶은 찬송가를 작성해주세요.
    </p>
    <button type="button" className="hymn-recommendations-toggle"
      aria-expanded={open} aria-controls="hymn-recommendations-panel"
      onClick={() => setOpen(current => !current)}>
      {open ? <>접기 <ChevronUp size={18}/></> : <>다음 <ChevronDown size={18}/></>}
    </button>
    {open && <div id="hymn-recommendations-panel" className="hymn-recommendations-panel">
      <h3>지금까지 추천된 찬송가</h3>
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
        </table>
      </div>}
      <form className="hymn-recommendations-form" onSubmit={submit}>
        <h3>찬송가 추천하기</h3>
        <p>예배 때 함께 부르고 싶은 찬송가를 적어주세요.</p>
        <div className="hymn-recommendations-fields">
          <label>찬송가 번호 (선택)
            <input type="text" inputMode="numeric" maxLength={8}
              placeholder="예: 325장" value={number} disabled={saving}
              onChange={event => setNumber(event.target.value)} />
          </label>
          <label>추천자 이름 (선택)
            <input type="text" maxLength={40} placeholder="이름"
              value={recommender} disabled={saving}
              onChange={event => setRecommender(event.target.value)} />
          </label>
        </div>
        <label>찬송가 제목 <span aria-hidden="true">*</span>
          <input type="text" maxLength={120} required
            placeholder="예: 예수가 함께 계시니" value={title}
            disabled={saving} onChange={event => setTitle(event.target.value)} />
        </label>
        <div className="hymn-recommendations-honeypot" aria-hidden="true">
          <label>웹사이트<input tabIndex={-1} autoComplete="off" type="text"
            value={website} onChange={event => setWebsite(event.target.value)}/></label>
        </div>
        <button type="submit" className="hymn-recommendations-submit"
          disabled={!loaded || saving || !title.trim()}>
          {saving ? '등록 중…' : '찬송가 추천 등록'}
        </button>
        <p className="hymn-recommendations-status" role="status">{message}</p>
      </form>
    </div>}
  </section>;
}
