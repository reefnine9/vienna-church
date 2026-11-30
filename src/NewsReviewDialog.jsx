import React, { useLayoutEffect, useRef, useState } from 'react';

import { applyChurchNewsEdits, summarizeChurchNewsChanges } from './newsReviewDiff.js';

export default function NewsReviewDialog({ review, publishing, onConfirm, onCancel, onRetry }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const [edits, setEdits] = useState({});
  const [fullEdit, setFullEdit] = useState(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    cancelRef.current.autofocus = true;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const result = review.result;
  const { changes, aligned, finalizedSentences, needsFullCorrection } = result
    ? summarizeChurchNewsChanges(review.originalNews || '', review.payload.news, result.news || '')
    : { changes: [], aligned: false, finalizedSentences: [], needsFullCorrection: false };
  const setEdit = (index, text) => setEdits(current => ({ ...current, [index]: text }));
  const composedNews = result && aligned
    ? applyChurchNewsEdits(result.news, finalizedSentences, edits)
    : result?.news || '';
  const confirmedNews = fullEdit ?? composedNews;
  const newsChanged = !!result && confirmedNews !== (review.originalNews || '');
  const startFullEditing = () => setFullEdit(confirmedNews);

  return <dialog
    className="admin-news-review"
    ref={dialogRef}
    aria-labelledby="news-review-title"
    onCancel={event => {
      event.preventDefault();
      if (!publishing) onCancel();
    }}
  >
    <div className="admin-news-review-layout">
      <header className="admin-news-review-header">
        <h2 id="news-review-title">교회 소식 교정 확인</h2>
        <p><time dateTime={review.payload.date}>{review.payload.date}</time> 주보</p>
      </header>

      <div className="admin-news-review-content">
        {!result && !review.error &&
          <p role="status">{review.payload.news.trim() ? '교회 소식의 변경 사항을 확인하고 있습니다.' : '주보를 확인하고 있습니다.'}</p>}
        {result?.newsNeedsReview &&
          <p className="admin-news-review-notice">자동으로 판단하기 어려운 문장이 있습니다. 본문을 확인해 주세요.</p>}
        {result && <p className="admin-news-review-summary" role="status">
          {newsChanged ? '교회 소식에 변경 사항이 있습니다.' : '교회 소식에 변경 사항이 없습니다.'}
        </p>}

        {result && changes.length > 0 && <div className="admin-news-review-events">
          {changes.map(change => <div className="admin-news-review-event" key={'change-' + change.index}>
            <strong className="admin-news-review-event-label">{change.label}</strong>
            <textarea
              aria-label={change.label + ' 문장 ' + (change.index + 1)}
              rows={2}
              value={edits[change.index] ?? change.text}
              onChange={event => setEdit(change.index, event.target.value)}
              disabled={publishing || fullEdit !== null}
            />
          </div>)}
        </div>}

        {needsFullCorrection && <div className="admin-news-review-fallback">
          <p>문장 구성이 달라진 교정 결과입니다. 최종 문장을 확인해 주세요.</p>
          <label>교정 후
            <textarea rows={6} value={fullEdit ?? result.news} onChange={event => setFullEdit(event.target.value)} disabled={publishing} />
          </label>
        </div>}

        {result && !needsFullCorrection && (fullEdit === null
          ? <button type="button" className="admin-news-review-edit-all" onClick={startFullEditing} disabled={publishing}>
              전체 본문 직접 수정
            </button>
          : <div className="admin-news-review-fallback">
              <label>최종 게시 내용
                <textarea rows={6} value={fullEdit} onChange={event => setFullEdit(event.target.value)} disabled={publishing} />
              </label>
            </div>)}
      </div>

      {review.error && <p className="admin-news-review-error" role="alert">{review.error}</p>}
      <footer className="admin-news-review-actions">
        <button type="button" className="admin-reset" ref={cancelRef} onClick={onCancel} disabled={publishing}>취소</button>
        {!result && review.error ?
          <button type="button" className="admin-save" onClick={onRetry}>다시 시도</button> :
          <button type="button" className="admin-save" onClick={() => onConfirm(confirmedNews)} disabled={publishing || !result}>
            {publishing ? '게시 중…' : '확인'}
          </button>}
      </footer>
    </div>
  </dialog>;
}
