// Initial public hymn recommendations transcribed from the supplied image.
// Empty date or number values are retained rather than guessed.
export const INITIAL_HYMNS = [
  ['2026-09-27','9월 27일','','선교사님 추천',''],
  ['2026-10-04','10월 4일 봉헌','325장','예수가 함께 계시니','홍성범'],
  ['2026-10-11','10월 11일','338장','내 주를 가까이 하게 함은','안민수'],
  ['2026-10-18','10월 18일','427장','맘 가난한 사람','김기현'],
  ['2026-10-25','10월 25일','94장','주 예수보다 더 귀한 것은 없네','유소연'],
  ['2026-11-01','11월 1일','406장','곤한 내영혼 편히 쉴곳과','인근아'],
  ['2026-11-08','11월 8일','382장','너 근심걱정 말아라','홍성범'],
  ['2026-11-15','11월 15일','94장','주예수보다 더 귀한것은 없네','안민수'],
  ['2026-12-06','12월 6일','435장','나의 영원하신 기업','홍성범'],
  ['2026-12-13','12월 13일','370','주안에있는 나에게','유소연'],
  ['2026-12-20','12월 20일','452','내모든 소원 기도의 제목','유소연'],
  ['','','','내손을 꼭 잡으렴','이종아'],
  ['','','','믿음으로 걸어가게 하소서','이종아'],
];

export async function initializeHymnRecommendations(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS hymn_recommendations (
    id TEXT PRIMARY KEY,
    sunday_date TEXT NOT NULL DEFAULT '',
    date_label TEXT NOT NULL DEFAULT '',
    hymn_number TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    recommender TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source TEXT NOT NULL DEFAULT 'member'
  )`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_hymn_rec_created ON hymn_recommendations(created_at DESC)').run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS hymn_recommendation_order (
    id TEXT PRIMARY KEY,
    sort_order INTEGER NOT NULL
  )`).run();

  // A separate marker prevents an administrator-deleted historical entry from
  // reappearing when someone opens the public page again.
  await db.prepare(`CREATE TABLE IF NOT EXISTS hymn_recommendation_meta (
    key TEXT PRIMARY KEY
  )`).run();
  const marker = await db.prepare(
    "SELECT key FROM hymn_recommendation_meta WHERE key='initial-history-v1'"
  ).first();
  if (marker) return;

  // If the site has already seeded the old version, preserve existing edits
  // and deletions rather than re-importing the original screenshot.
  const oldSeed = await db.prepare(
    "SELECT COUNT(*) AS count FROM hymn_recommendations WHERE source='history'"
  ).first();
  if (!Number(oldSeed?.count)) {
    await db.batch(INITIAL_HYMNS.map(([date,dateLabel,number,title,name],index) =>
      db.prepare(`INSERT OR IGNORE INTO hymn_recommendations
        (id,sunday_date,date_label,hymn_number,title,recommender,source)
        VALUES(?,?,?,?,?,?,'history')`)
        .bind('history-'+String(index+1).padStart(2,'0'),date,dateLabel,number,title,name)
    ));
  }
  await db.prepare(
    "INSERT OR IGNORE INTO hymn_recommendation_meta(key) VALUES('initial-history-v1')"
  ).run();
}
