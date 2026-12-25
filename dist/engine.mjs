export const THEMES = {
  rest: { label: '自分に還る', phrase: 'ひと息、あなたに還る。', color: '#a9c7bd', roman: 'QUIET', glyph: 'moon' },
  courage: { label: '一歩を踏み出す', phrase: '小さな一歩に、光を。', color: '#d6b487', roman: 'COURAGE', glyph: 'sun' },
  release: { label: '心を解き放つ', phrase: '心のままに、ほどけて。', color: '#c4aac7', roman: 'RELEASE', glyph: 'bird' },
  connection: { label: 'つながりを感じる', phrase: 'あなたの音が、響きあう。', color: '#d4a5a1', roman: 'TOGETHER', glyph: 'flower' },
  discovery: { label: '新しい世界へ', phrase: 'まだ知らない、あなたへ。', color: '#a3becf', roman: 'DISCOVERY', glyph: 'star' },
  prayer: { label: '祈りをたどる', phrase: '静かな願いを、ひとつ。', color: '#c7c39d', roman: 'PRAYER', glyph: 'spark' }
};

export const QUESTIONS = [
  {
    title: '今のあなたは、どんな気分？', en: 'FEEL YOUR HEART', hint: '一番近いものを、直感で選んでみてください。', weight: 1,
    options: [
      { id: 'tired', label: 'ちょっと、ひと休みしたい', sub: '自分のペースを取り戻したい', icon: 'moon', weights: { rest: 3, prayer: 1 } },
      { id: 'unsettled', label: '気持ちが、ゆらいでいる', sub: '心の中をそっとほどきたい', icon: 'wave', weights: { release: 3, rest: 1 } },
      { id: 'gentle', label: '穏やかな気持ちでいる', sub: 'このやさしい時間を味わいたい', icon: 'flower', weights: { connection: 2, rest: 2, prayer: 1 } },
      { id: 'excited', label: 'なんだか、ワクワクする', sub: '新しい何かに出会いたい', icon: 'star', weights: { discovery: 3, courage: 2 } }
    ]
  },
  {
    title: '今、音楽に求めているのは？', en: 'LISTEN TO YOUR WISH', hint: '今の心が求めているものは、どれでしょう。', weight: 1.8,
    options: [
      { id: 'hold', label: 'そっと、寄り添ってほしい', sub: 'そのままの自分でいられる時間', icon: 'moon', weights: { rest: 3, connection: 1 } },
      { id: 'push', label: '背中を、押してほしい', sub: '踏み出す勇気を、少しだけ', icon: 'sun', weights: { courage: 3, discovery: 1 } },
      { id: 'free', label: '気持ちを、外へ解き放ちたい', sub: 'ためていた気持ちを出して、すっきりしたい', icon: 'bird', weights: { release: 3, courage: 1 } },
      { id: 'connect', label: 'つながりを、感じたい', sub: '誰かや、世界と響きあいたい', icon: 'flower', weights: { connection: 3, prayer: 1 } },
      // Theme affinity only: stepping away from the everyday, not a claim about tempo or quietness.
      { id: 'immerse', label: '日常を離れて、音にひたりたい', sub: '考えごとを置いて、曲の世界に没頭したい', icon: 'wave', weights: { release: 2, discovery: 2 } }
    ]
  },
  {
    title: '今、心を向けたいのは？', en: 'FOLLOW YOUR FEELING', hint: 'ふっと浮かぶ景色を、大切に。', weight: 1.2,
    options: [
      { id: 'self', label: '自分の、いちばん奥へ', sub: '本当の気持ちに耳をすませる', icon: 'moon', weights: { rest: 3, prayer: 2 } },
      { id: 'someone', label: '大切な、あの人へ', sub: '出会いとつながりを思い出す', icon: 'flower', weights: { connection: 3 } },
      { id: 'tomorrow', label: 'これからの、私へ', sub: 'まだ見ぬ明日に思いをはせる', icon: 'sun', weights: { courage: 2, discovery: 2 } },
      { id: 'world', label: '広い、広い世界へ', sub: 'いつもの景色から少し遠くへ', icon: 'star', weights: { discovery: 3, release: 1, prayer: 1 } }
    ]
  },
  {
    title: '心にとまる言葉を、ひとつ。', en: 'CHOOSE A LITTLE SIGN', hint: '理由はなくても大丈夫。今、惹かれるものを。', weight: 1,
    options: [
      { id: 'begin', label: 'はじまり', sub: '新しい扉をひらく', icon: 'sun', weights: { courage: 2, discovery: 3 } },
      { id: 'bond', label: 'つながり', sub: 'めぐりあう、響きあう', icon: 'flower', weights: { connection: 3 } },
      { id: 'pray', label: '祈り', sub: '見えないものを想う', icon: 'spark', weights: { prayer: 3, rest: 1 } },
      { id: 'open', label: '解き放つ', sub: '私のままで、自由に', icon: 'bird', weights: { release: 3, courage: 1 } }
    ]
  },
  {
    title: '最後は、どんな出会いにする？', en: 'LEAVE A LITTLE TO CHANCE', hint: 'あとは、ひと粒の偶然にまかせて。', weight: 0,
    options: [
      { id: 'close', label: '今の私に、ぴったりの一曲', sub: '選んだ気持ちを、大切に', icon: 'moon', pool: 3 },
      { id: 'adventure', label: '少し意外な、出会いも', sub: '心の扉を、もう少しひらいて', icon: 'star', pool: 5 },
      { id: 'fate', label: 'ご縁に、おまかせ', sub: '気持ちを手がかりに、広く出会う', icon: 'spark', pool: 8 }
    ]
  }
];

export const emptyAnswers = () => Array(QUESTIONS.length).fill(null);
export function normalizeAnswers(answers) {
  return QUESTIONS.map((q, i) => answers?.[i] === 'any' || q.options.some(o => o.id === answers?.[i]) ? answers[i] : null);
}
// 質問ごとに選ばれた答えの言葉（アクセス解析で数えるため。app.mjs の countAnswers）。選ばずに進んだ質問（'any'）は SKIPPED_ANSWER。
export const SKIPPED_ANSWER = '選ばずに進んだ';
export function answerLabels(answers) {
  return QUESTIONS.flatMap((q, i) => {
    const answer = answers?.[i] === 'any' ? SKIPPED_ANSWER : q.options.find(o => o.id === answers?.[i])?.label;
    return answer ? [{ question: `質問${i + 1}：${q.title}`, answer }] : [];
  });
}
export function getProfile(answers) {
  const scores = Object.fromEntries(Object.keys(THEMES).map(key => [key, 0]));
  QUESTIONS.forEach((q, i) => {
    const option = q.options.find(o => o.id === answers?.[i]);
    for (const [key, value] of Object.entries(option?.weights || {})) scores[key] += value * q.weight;
  });
  return scores;
}
export function rankSongs(songs, answers) {
  const profile = getProfile(answers);
  const keys = Object.keys(THEMES);
  const profileNorm = Math.hypot(...Object.values(profile));
  return songs.map(song => {
    const songNorm = Math.hypot(...keys.map(k => song.themes[k] || 0));
    const score = profileNorm && songNorm
      ? keys.reduce((sum, k) => sum + profile[k] * (song.themes[k] || 0), 0) / (profileNorm * songNorm)
      : 0;
    return { song, score };
  }).sort((a, b) => b.score - a.score || a.song.id.localeCompare(b.song.id));
}
export function getCandidates(songs, answers) {
  const mode = QUESTIONS[4].options.find(o => o.id === answers?.[4]) || QUESTIONS[4].options[1];
  const ranked = rankSongs(songs, answers);
  if (ranked.every(item => item.score === 0)) return ranked;
  // A narrow match keeps the same-sized draw pool without ever leaving an empty result.
  return ranked.slice(0, Math.min(mode.pool, ranked.length));
}
export function drawSong(songs, answers, previousId = null, random = Math.random) {
  let candidates = getCandidates(songs, answers);
  if (candidates.length > 1) candidates = candidates.filter(item => item.song.id !== previousId);
  if (!candidates.length) return null;
  const weights = candidates.map(item => 0.3 + item.score ** 2);
  let cursor = Math.min(0.999999999, Math.max(0, random())) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidates.length; i++) {
    cursor -= weights[i];
    if (cursor < 0) return candidates[i].song;
  }
  return candidates.at(-1).song;
}
export function songTheme(song, answers = []) {
  const profile = getProfile(answers);
  return Object.keys(THEMES).sort((a, b) =>
    (song.themes[b] || 0) * (1 + profile[b]) - (song.themes[a] || 0) * (1 + profile[a])
  )[0];
}
export function songTags(song) {
  return Object.keys(THEMES).filter(k => song.themes[k] > 0)
    .sort((a, b) => song.themes[b] - song.themes[a]).slice(0, 2);
}

// 聴ける場所がまだない曲は、ライブに出会える總水とおまオフィシャル オンラインショップのトップへ案内する。
export const LIVE_SHOP = { url: 'https://pienipisara2.thebase.in/', name: '總水とおまオフィシャル オンラインショップ「PieniPisara」' };
export const isReleased = (song) => Boolean(song?.url);
// 「聴く」の案内：公式YouTubeで聴ける曲は、songs.json の videos の先頭の動画を先に（videos は、ライブ映像のショート → ライブ映像の動画 →
// CDのダイジェスト → そのほかのショートの順。同じ種類の中では聴ける長さの長い順）。
// 配信中の曲は公式配信を添える。動画も配信もない曲はライブ。
export function listenLinks(song) {
  const videos = Array.isArray(song?.videos) ? song.videos : [];
  const official = isReleased(song) ? [{ type: 'official', url: song.url }] : [];
  if (videos.length) return [{ type: 'youtube', url: videos[0].url, video: videos[0] }, ...official];
  return official.length ? official : [{ type: 'live', url: LIVE_SHOP.url }];
}
// 曲の一覧のリンク：配信中の曲は公式配信の「聴く」を先に。公式YouTubeで聴ける曲は「YouTube」も並べる（行き先は結果画面の
// 「YouTubeで聴く」と同じ動画）。配信も動画もない曲はライブ。
export function catalogLinks(song) {
  const links = listenLinks(song);
  return [...links.filter(link => link.type === 'official'), ...links.filter(link => link.type !== 'official')];
}
// とおまさんがブログで連載した「超次元トリッパー☆イシュタール」の物語のうち、1話ごとに1つの曲と結びついている2つの連載
// （発信アーカイブの 11_物語 と同じ）。結果画面と曲のページの「この曲の物語」から、元のブログ記事へ案内する（本文は載せない）。
// entry はとおまさんの公式ブログ（アメブロ tomasource）の記事番号、date は公開日。
// video は、ファンの方がその話を映像にしたYouTubeの動画（videoChannel のチャンネル。總水とおまさんの公式チャンネルではない）。
// 「この曲の物語」でだけ紹介し、「YouTubeで聴く」・背景・曲の一覧のリンクには使わない。
export const ISHTAR_STORY = '超次元トリッパー☆イシュタール';
export const ISHTAR_SERIES = [
  {
    title: '新章が始まる',
    // カオス屋みやさんが、この連載をAIで映像にした動画（とおまさんのブログ 2025年10月2日「みんなで紡ぐ物語が世界デビュー ！？…」でも紹介）
    videoChannel: 'カオス屋みや',
    episodes: [
      { song: 'song-megumu-uta', part: '第1話', title: '芽ぐむ歌', date: '2025-09-23', entry: '12932817630', video: 'K82pBrtkjfk' },
      { song: 'song-hoshiwatari-no-uta', part: '外伝', title: '星渡りの歌', date: '2025-09-24', entry: '12933011129', video: 'kadkHvd-85g' },
      { song: 'song-souju-no-inori', part: '第2話', title: '蒼樹の祈り', date: '2025-09-25', entry: '12933331301', video: 'Gmgq-Z21lGg' },
      { song: 'song-hikari-no-yadorigi', part: '第3話', title: '光の宿り木', date: '2025-09-26', entry: '12933476243', video: 'TcSGPMWn0wo' },
      { song: 'song-garasu-no-rousha', part: '第4話', title: '硝子の籠舎', date: '2025-09-27', entry: '12933946680', video: '1vux6-MbBfs' },
      { song: 'song-hoshi-musubu-kotonoha', part: '第5話', title: '星結ぶ言の葉', date: '2025-09-28', entry: '12934158479', video: 'cyapKLyAadQ' },
      { song: 'song-utsurou-minori-no-naka-de', part: '第6話', title: '移ろう実りの中で', date: '2025-09-29', entry: '12934420668', video: 'i32U8_ebFP4' },
      { song: 'song-odoru-hakobune', part: '第7話', title: '踊る箱舟', date: '2025-09-30', entry: '12934874691', video: 'fvtz4N-rgfc' },
      { song: 'song-chinkon-no-chizu', part: '外伝2', title: '鎮魂の地図', date: '2025-10-01', entry: '12935192840' }
    ]
  },
  {
    title: '新しい命の響きが始まる',
    episodes: [
      { song: 'song-3274365', part: '第1話', title: '隠の劫火', date: '2025-10-02', entry: '12935691754' },
      { song: 'song-3274369', part: '第2話', title: '旅する星', date: '2025-10-03', entry: '12935798853' },
      { song: 'song-3274374', part: '第3話', title: '謎と鍵', date: '2025-10-04', entry: '12935942970' },
      { song: 'song-3274372', part: '第4話', title: '天つ空', date: '2025-10-05', entry: '12936104157' },
      { song: 'song-3274384', part: '第5話', title: '片道の約束', date: '2025-10-06', entry: '12936314057' },
      { song: 'song-3274378', part: '第6話', title: '愛する虹へ', date: '2025-10-07', entry: '12936889939' },
      { song: 'song-3274380', part: '第7話', title: '双生の丘', date: '2025-10-08', entry: '12937336737' },
      { song: 'song-3274386', part: '第8話', title: '青の予感', date: '2025-10-09', entry: '12937630921' },
      { song: 'song-3274387', part: '第9話', title: 'それでもぼくらは種をまく', date: '2025-10-10', entry: '12937703678' }
    ]
  }
];
// 曲と結びついた物語の話：{ series, part, title, date, url, video }。video はファンの方の映像 { url, channel }（なければ null）。
// 物語と結びついていない曲は null。
export function songStory(song) {
  for (const series of ISHTAR_SERIES) {
    const episode = series.episodes.find(item => item.song === song?.id);
    if (episode) {
      const { part, title, date, entry } = episode;
      const video = episode.video && series.videoChannel
        ? { url: `https://www.youtube.com/watch?v=${episode.video}`, channel: series.videoChannel } : null;
      return { series: series.title, part, title, date, url: `https://ameblo.jp/tomasource/entry-${entry}.html`, video };
    }
  }
  return null;
}
// 背景の映像：總水とおまさんの公式YouTubeの動画を、プライバシー強化モードで音を消して流す。
export const EMBED_ORIGIN = 'https://www.youtube-nocookie.com';
// トップページの背景（運営者が選んだライブのダイジェスト・バックステージ動画）。開くたびに1本を選ぶ。
export const TOP_VIDEOS = [
  { id: 'bDSRfhUJFoM', title: 'TOMA ACOUSTIC LIVE Digest (2026.9.19 神楽坂天窓)' },
  { id: 'EIWO1oCSVyw', title: 'TOMA LIVE「WHITEBURN」③　Digest' },
  { id: 'wAI1tNwWLdo', title: 'TOMA LIVE「WHITEBURN」①　Digest' },
  { id: 'JsJOw_soyIc', title: '[528Hz] TOMA LIVE「響新共命」⑦　Digest' },
  { id: '1O27RSqRLdw', title: 'TOMA LIVE「響新共命」⑥　Backstage' },
  { id: 'AY4UO54mvi0', title: '[528Hz] TOMA LIVE 2025「響新共命」⑥　Digest' },
  { id: 'Wn4g3jd9D8c', title: '[528Hz] TOMA LIVE 2025「響新共命」⑤　Digest' },
  { id: 'V5GIb8-3rF8', title: 'TOMA LIVE 2025「響新共命」⑤　Backstage' }
];
const VIDEO_ID = /^[\w-]{11}$/;
// 曲の動画（songs.json の videos の1件）を、背景に使う形 { id, start, portrait, title, url } にする。
export function backdropVideo(video) {
  let url;
  try { url = new URL(video?.url); } catch { return null; }
  if (url.origin !== 'https://www.youtube.com') return null;
  const short = url.pathname.match(/^\/shorts\/([\w-]{11})$/);
  const id = short ? short[1] : url.pathname === '/watch' ? url.searchParams.get('v') : null;
  if (!VIDEO_ID.test(id || '')) return null;
  const start = Number.isInteger(video.start) && video.start > 0 ? video.start : 0;
  return { id, start, portrait: Boolean(short), title: video.title || '', url: url.href };
}
export function topBackdrop(random = Math.random) {
  const { id, title } = TOP_VIDEOS[Math.min(TOP_VIDEOS.length - 1, Math.floor(random() * TOP_VIDEOS.length))];
  return { id, start: 0, portrait: false, title, url: `https://www.youtube.com/watch?v=${id}` };
}
// 結果画面の背景：「YouTubeで聴く」で案内している動画（videos の先頭。ライブ映像のショートがあればそれ）。動画がない曲は null。
export function songBackdrop(song) {
  const videos = Array.isArray(song?.videos) ? song.videos : [];
  const linked = listenLinks(song).find(link => link.video)?.video;
  return backdropVideo(linked || videos[0]);
}
export function embedURL({ id, start = 0 }, origin = '') {
  const params = new URLSearchParams({
    autoplay: '1', mute: '1', controls: '0', loop: '1', playlist: id, playsinline: '1',
    rel: '0', iv_load_policy: '3', disablekb: '1', fs: '0', enablejsapi: '1'
  });
  if (start) params.set('start', String(start));
  if (origin) params.set('origin', origin);
  return `${EMBED_ORIGIN}/embed/${encodeURIComponent(id)}?${params}`;
}
export function makeShareURL(base, songId, theme, keyword = null) {
  const url = new URL(base);
  const params = { song: songId, tone: theme };
  if (Number.isInteger(keyword) && keyword >= 0) params.kw = String(keyword);
  url.hash = new URLSearchParams(params).toString();
  url.search = '';
  return url.href;
}
// 曲の一覧から開く、曲のページのアドレス（# のあと）。見出しにした歌詞のことばの番号を添える。
// 音みくじの結果・共有リンク（#song=…）とは分けて、#detail=曲のID にする。
export function songPageHash(songId, keyword = null) {
  const params = { detail: songId };
  if (Number.isInteger(keyword) && keyword >= 0) params.kw = String(keyword);
  return new URLSearchParams(params).toString();
}
