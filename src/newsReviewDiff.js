// Compare the saved church news with the editor's typed text, before automatic
// proofreading. A changed sentence is one edit, not a deletion plus addition.
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('ko', { granularity: 'sentence' })
  : null;

export function splitChurchNewsSentences(news) {
  const found = [];
  let lineNumber = 0;
  for (const match of String(news || '').matchAll(/[^\r\n]+/g)) {
    const line = match[0];
    const prefix = line.match(/^\s*(?:\d+[.)]|[-*•])\s+/)?.[0] || '';
    const rest = line.slice(prefix.length);
    const fragments = segmenter
      ? Array.from(segmenter.segment(rest), part => ({ text: part.segment, start: part.index }))
      : Array.from(rest.matchAll(/[^.!?。！？]+(?:[.!?。！？]+|$)/g),
          part => ({ text: part[0], start: part.index }));
    fragments.forEach((part, index) => {
      const raw = index === 0 ? prefix + part.text : part.text;
      const spanStart = index === 0 ? match.index : match.index + prefix.length + part.start;
      const lead = raw.length - raw.trimStart().length;
      const trailing = raw.length - raw.trimEnd().length;
      const text = raw.slice(lead, raw.length - trailing);
      if (text) found.push({
        text, start: spanStart + lead, end: spanStart + raw.length - trailing,
        line: lineNumber,
      });
    });
    lineNumber++;
  }
  return found;
}

function sentenceKey(text) {
  return String(text || '').trim()
    .replace(/^(?:\d+[.)]|[-*•])\s+/, '')
    .replace(/\s+/g, '').replace(/[.!?。！？]+$/, '');
}

// Character bigrams accommodate spacing, punctuation, and small phrase edits
// without interpreting totally unrelated replacements as the same sentence.
function similarity(before, after) {
  const a = before.replace(/[^\p{L}\p{N}]/gu, '');
  const b = after.replace(/[^\p{L}\p{N}]/gu, '');
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 3 || b.length < 3) return a === b ? 1 : 0;
  const counts = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const pair = a.slice(i, i + 2);
    counts.set(pair, (counts.get(pair) || 0) + 1);
  }
  let common = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const pair = b.slice(i, i + 2);
    const available = counts.get(pair) || 0;
    if (available) { common++; counts.set(pair, available - 1); }
  }
  return (2 * common) / (a.length + b.length - 2);
}

function pairUnmatchedBlock(oldItems, newItems, oldStart, oldEnd, newStart, newEnd, diff) {
  const m = oldEnd - oldStart, n = newEnd - newStart;
  if (!m) {
    for (let j = newStart; j < newEnd; j++) diff.added.push({ ...newItems[j], index: j });
    return;
  }
  if (!n) {
    for (let i = oldStart; i < oldEnd; i++) diff.removed.push(oldItems[i]);
    return;
  }
  const scores = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
      similarity(sentenceKey(oldItems[oldStart + i].text),
        sentenceKey(newItems[newStart + j].text))));
  const dp = Array.from({ length: m + 1 }, () => new Float64Array(n + 1));
  // Align only recognizably similar sentences. Non-matches remain deletions
  // (not shown) and newly added sentences (shown).
  const minSimilarity = 0.50;
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      const paired = scores[i][j] >= minSimilarity
        ? scores[i][j] + dp[i + 1][j + 1] : -1;
      dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1], paired);
    }
  }
  let i = 0, j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && scores[i][j] >= minSimilarity
      && Math.abs(dp[i][j] - (scores[i][j] + dp[i + 1][j + 1])) < 1e-8) {
      diff.modified.push({ oldIndex: oldStart + i, newIndex: newStart + j });
      i++; j++;
    } else if (i < m && (j === n || dp[i + 1][j] >= dp[i][j + 1])) {
      diff.removed.push(oldItems[oldStart + i++]);
    } else {
      diff.added.push({ ...newItems[newStart + j], index: newStart + j });
      j++;
    }
  }
}

export function diffChurchNewsSentences(oldItems, newItems) {
  const oldKeys = oldItems.map(item => sentenceKey(item.text));
  const newKeys = newItems.map(item => sentenceKey(item.text));
  const rows = oldKeys.length, cols = newKeys.length;
  const lcs = Array.from({ length: rows + 1 }, () => new Uint16Array(cols + 1));
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      lcs[i][j] = oldKeys[i] === newKeys[j]
        ? 1 + lcs[i + 1][j + 1]
        : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const diff = { added: [], removed: [], matched: [], modified: [] };
  let i = 0, j = 0;
  while (i < rows || j < cols) {
    if (i < rows && j < cols && oldKeys[i] === newKeys[j]) {
      diff.matched.push({ oldIndex: i, newIndex: j });
      i++; j++;
    } else {
      const oldStart = i, newStart = j;
      while (i < rows || j < cols) {
        if (i < rows && j < cols && oldKeys[i] === newKeys[j]) break;
        if (i < rows && (j === cols || lcs[i + 1][j] >= lcs[i][j + 1])) i++;
        else j++;
      }
      pairUnmatchedBlock(oldItems, newItems, oldStart, i, newStart, j, diff);
    }
  }
  return diff;
}

export function summarizeChurchNewsChanges(originalNews, typedNews, finalizedNews) {
  const original = splitChurchNewsSentences(originalNews);
  const typed = splitChurchNewsSentences(typedNews);
  const finalized = splitChurchNewsSentences(finalizedNews);
  const diff = diffChurchNewsSentences(original, typed);
  const added = new Set(diff.added.map(item => item.index));
  const modified = new Set([
    ...diff.modified.map(pair => pair.newIndex),
    ...diff.matched.filter(pair => original[pair.oldIndex].text !== typed[pair.newIndex].text)
      .map(pair => pair.newIndex),
  ]);
  const aligned = typed.length === finalized.length &&
    typed.every((item, index) => item.line === finalized[index].line);
  // A missing sentence-final period (or insignificant edge spacing) may be
  // normalized by the server, but that is not a substantive proofreading edit.
  // Keep actual spacing changes *inside* the sentence as corrections.
  const comparableProofreadText = text => String(text || '').normalize('NFC')
    .replace(/^(?:\d+[.)]|[-*•])\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?。！？]+$/, '')
    .trim();
  const changes = aligned ? finalized.flatMap((sentence, index) => {
    const serverChanged = typed[index].text !== sentence.text;
    const meaningfullyCorrected =
      comparableProofreadText(typed[index].text) !== comparableProofreadText(sentence.text);
    const label = modified.has(index) ? '수정됨'
      : added.has(index) ? (meaningfullyCorrected ? '교정됨' : '확인됨')
      : meaningfullyCorrected ? '교정됨'
      : serverChanged ? '확인됨' : null;
    return label ? [{ index, label, text: sentence.text }] : [];
  }) : [];
  return {
    changes, aligned, finalizedSentences: finalized,
    // If proofreading split or merged sentences, the entire resulting text
    // must be shown for confirmation rather than silently publishing it.
    needsFullCorrection: !aligned && typedNews !== finalizedNews,
  };
}

export function applyChurchNewsEdits(news, segments, edits) {
  const replacements = Object.entries(edits)
    .map(([index, value]) => ({ index: Number(index), value }))
    .filter(item => Number.isInteger(item.index) && segments[item.index])
    .sort((a, b) => segments[b.index].start - segments[a.index].start);
  return replacements.reduce((text, entry) => {
    const span = segments[entry.index];
    return text.slice(0, span.start) + entry.value + text.slice(span.end);
  }, news);
}
