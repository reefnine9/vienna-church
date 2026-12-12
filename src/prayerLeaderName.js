// Format only the "대표기도" cells of the worship helpers table.
// Preserve names that are not unambiguously three Korean syllables, and
// leave other roles/titles alone to avoid truncating someone's name.
export function prayerLeaderDisplayName(value) {
  return String(value ?? '').trim().replace(
    /(^|[,/·;]\s*)([가-힣]{3})\s*(?:집사님|님)(?=\s*(?:[,/·;]|$))/g,
    '$1$2'
  );
}
