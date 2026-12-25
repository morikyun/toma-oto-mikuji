import { THEMES, QUESTIONS, emptyAnswers, normalizeAnswers, answerLabels, drawSong, songTheme, songTags, makeShareURL, songPageHash, LIVE_SHOP, isReleased, listenLinks, catalogLinks, ISHTAR_STORY, songStory, EMBED_ORIGIN, topBackdrop, songBackdrop, embedURL } from './engine.mjs';
import { icon, arrow, machine, talisman, moonPhases } from './art.mjs';
import { renderNotebook } from './notebook.mjs';
import { startAnalytics, trackScreen, trackEvent, analyticsChoice } from './analytics.mjs';

const $ = (selector) => document.querySelector(selector);
const main = $('#main');
const modal = $('#modal');
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const storage = {
  get(key, session = false) { try { return (session ? sessionStorage : localStorage).getItem(key); } catch { return null; } },
  set(key, value, session = false) { try { (session ? sessionStorage : localStorage).setItem(key, value); } catch { /* Private browsing still supports the full experience. */ } }
};
const STORE_KEY = 'toma-oto-session-v1';
let songs = [];
// view が 'song' のときは、曲の一覧から開いた曲のページ。page に { id: 曲, kw: 見出しのことばの番号, from: 開く前の画面 } を持ち、
// 音みくじの答えや結果（resultId・theme・kw）はそのまま残す（ブラウザーの「戻る」で、開く前の画面にもどれるように）。
// counted は、いまの答えをアクセス解析でもう数えたか（countAnswers）。
let state = { view: 'home', step: 0, answers: emptyAnswers(), counted: false, resultId: null, theme: null, shared: false, kw: null, page: null };
const PAGE_FROM = ['home', 'quiz', 'draw', 'result'];
// いまアドレスに出している # のあと。「戻る」「進む」で同じ移動を二度扱わないために使う。
let renderedHash = null;
// 曲の一覧の検索語・テーマと、一覧から最後に開いた曲（一覧へもどったとき、その曲の位置から見せる）。
let catalogView = { query: '', filter: 'all', song: null };
let soundOn = storage.get('toma-oto-sound') === 'on';
// 背景の映像は、動きを減らす設定・データ節約の設定がなければ最初からオン。選んだ設定は次回も使う。
const VIDEO_KEY = 'toma-oto-video';
let videoOn = storage.get(VIDEO_KEY) ? storage.get(VIDEO_KEY) === 'on' : !(isReducedMotion() || navigator.connection?.saveData);
const homeBackdrop = topBackdrop();
let backdropKey = null;
let backdropFrame = null;
let audioContext;
let audioTimers = [];
let spinTimer;
let spinning = false;
let pendingSong;
let toastTimer;
let focusBeforeModal;

function save() { storage.set(STORE_KEY, JSON.stringify(state), true); }
function isReducedMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
// アドレスの # のあとを書き換える（履歴は増やさない）。「戻ったら一覧を開く」印（history.state）は残す。
function setHash(value = '') {
  renderedHash = value;
  history.replaceState(history.state, '', `${location.pathname}${location.search}${value ? `#${value}` : ''}`);
}
function focusHeading() { const heading = main.querySelector('h1'); heading?.setAttribute('tabindex', '-1'); heading?.focus({ preventScroll: true }); }
function showView(markup, focus = true) {
  main.innerHTML = markup;
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (focus) focusHeading();
  save();
  syncBackdrop();
}
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), 3800);
}
function updateSoundButton() {
  const button = $('[data-action="sound"]');
  button.setAttribute('aria-pressed', String(soundOn));
  button.setAttribute('aria-label', `演出音を${soundOn ? 'オフ' : 'オン'}にする`);
  button.querySelector('.sound-label').textContent = `音 ${soundOn ? 'ON' : 'OFF'}`;
}
function updateVideoButton() {
  const button = $('[data-action="video"]');
  if (!button) return;
  button.setAttribute('aria-pressed', String(videoOn));
  button.setAttribute('aria-label', `背景の映像を${videoOn ? 'オフ' : 'オン'}にする`);
  button.querySelector('.sound-label').textContent = `映像 ${videoOn ? 'ON' : 'OFF'}`;
}
// 結果画面と曲のページは曲の動画、それ以外の画面はトップの動画。オフのときはYouTubeを読み込まない。
function syncBackdrop() {
  const songView = state.view === 'result' || state.view === 'song';
  setBackdrop(songView ? songBackdrop(shownSong()?.song) : homeBackdrop);
}
// いま画面に出している曲：曲のページの曲か、音みくじの結果の曲。
function shownSong() {
  if (state.view === 'song') {
    const song = songs.find(s => s.id === state.page?.id);
    return song ? { song, theme: songTheme(song), kw: state.page.kw, page: true } : null;
  }
  const song = songs.find(s => s.id === state.resultId);
  return song ? { song, theme: state.theme, kw: state.kw, page: false } : null;
}
function setBackdrop(video) {
  const layer = $('#backdrop');
  if (!layer) return;
  const next = videoOn && video ? video : null;
  const credit = $('#backdrop-credit');
  if (credit) {
    credit.hidden = !next;
    credit.innerHTML = next ? `背景の映像：${externalLink(next.url, '', escape(next.title), `背景の映像「${next.title}」を公式YouTubeで見る`)}` : '';
  }
  const key = next ? `${next.id}@${next.start}` : null;
  if (key === backdropKey) return;
  backdropKey = key;
  layer.classList.remove('is-playing');
  layer.replaceChildren();
  backdropFrame = null;
  if (!next) return;
  const frame = document.createElement('iframe');
  frame.src = embedURL(next, location.origin);
  frame.title = '背景の映像（總水とおま 公式YouTube）';
  frame.tabIndex = -1;
  frame.allow = 'autoplay; encrypted-media';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.addEventListener('load', () => listenToBackdrop(frame));
  layer.classList.toggle('is-portrait', next.portrait);
  layer.append(frame);
  backdropFrame = frame;
}
// プレーヤーに再生状態を知らせてもらう。準備ができるまで、少しずつ間をあけて送り直す。
function listenToBackdrop(frame, tries = 0) {
  if (frame !== backdropFrame || frame.dataset.heard || tries > 8) return;
  frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'backdrop', channel: 'widget' }), EMBED_ORIGIN);
  setTimeout(() => listenToBackdrop(frame, tries + 1), 600);
}
// 再生が始まってから映像を浮かび上がらせる（自動再生が止められた端末では、何も表示しない）。
window.addEventListener('message', event => {
  if (event.origin !== EMBED_ORIGIN || !backdropFrame || event.source !== backdropFrame.contentWindow) return;
  backdropFrame.dataset.heard = '1';
  let data;
  try { data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data; } catch { return; }
  const playerState = data?.event === 'onStateChange' ? data.info : data?.event === 'infoDelivery' ? data.info?.playerState : undefined;
  if (playerState === 1) $('#backdrop')?.classList.add('is-playing');
});
document.addEventListener('visibilitychange', () => {
  backdropFrame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: document.hidden ? 'pauseVideo' : 'playVideo', args: [] }), EMBED_ORIGIN);
});
function chime(frequency = 660, duration = .5, volume = .025) {
  if (!soundOn) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    void audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch { /* Sound is optional. */ }
}
function stopSpin() {
  clearTimeout(spinTimer);
  audioTimers.forEach(clearTimeout);
  audioTimers = [];
  spinning = false;
  pendingSong = null;
}
function startQuiz() {
  stopSpin();
  setHash();
  state = { view: 'quiz', step: 0, answers: emptyAnswers(), counted: false, resultId: null, theme: null, shared: false, kw: null, page: null };
  renderQuiz();
}
// アクセス解析（analytics.mjs）で使う、いまの画面の名前。リンクやボタンが押された場所として送る。
function currentPlace() {
  if (state.view === 'song') return '曲のページ';
  if (state.view === 'result') return state.shared ? '共有された結果' : '結果';
  return { quiz: '質問', draw: '抽選' }[state.view] || 'トップ';
}
function renderHome(focus = true) {
  state.view = 'home';
  setHash();
  document.title = 'とおまの音みくじ — いまのあなたに、響く一曲を。';
  trackScreen('トップ');
  const startButton = `<button class="button-primary" data-action="start">今日の一曲を探す ${arrow}</button><span class="hero-time"><span>✧</span> 5つの質問 · 約1分</span>`;
  showView(`<section class="hero view-enter">
    <div class="hero-copy"><span class="eyebrow">A SONG UNDER THE MOON</span><h1>いまのあなたに、<br><em>響く一曲</em>を。</h1><p class="hero-intro">月の光に、ひと息ついて。<br>心に、5つの小さな問いかけ。<br>とおまの音楽と出会う、小さな旅へ。</p><div class="hero-action">${startButton}</div></div>
    <div class="hero-art">${machine('home')}</div>
    <div class="mobile-hero-action">${startButton}</div>
  </section>
  <div class="steps" aria-label="音みくじの楽しみ方"><div class="step"><span class="step-number">01</span><div><strong>心にたずねる</strong><p>今の気分を、直感で選んで。</p></div></div><div class="step"><span class="step-number">02</span><div><strong>光をまわす</strong><p>ひと粒の偶然に、まかせて。</p></div></div><div class="step"><span class="step-number">03</span><div><strong>音に出会う</strong><p>今日の一曲を、聴いてみよう。</p></div></div></div>
  <p class="home-note">總水とおまとカミムスヒの ${songs.length} 曲から、今のあなたへ。<button data-action="catalog">収録曲をみる ↗</button></p>`, focus);
}
// 質問の画面のいちばん下に添える、選んだ答えの使いみち。アクセス解析がオフのブラウザーでは送らないので、そう伝える。
// span は、せまい画面でも言葉の途中で折り返さないための区切り。
const answerNote = () => analyticsChoice().on
  ? '<span>選んだ答えは、Google アナリティクスで集計し、</span><span>サイトをよりよくするために使います。</span><a href="/privacy/#analytics">くわしく・オフにする</a>'
  : '<span>アクセス解析がオフなので、</span><span>選んだ答えは送りません。</span><a href="/privacy/#analytics">くわしく</a>';
// プライバシーポリシーのボタンで切り替えてもどったとき（「戻る」や、ほかのタブ）は、いまの選択に合わせて書き直す。
function refreshAnswerNote() { const note = $('#answer-note'); if (note) note.innerHTML = answerNote(); }
window.addEventListener('pageshow', refreshAnswerNote);
window.addEventListener('storage', refreshAnswerNote);
function renderQuiz() {
  state.view = 'quiz';
  const question = QUESTIONS[state.step];
  const selected = state.answers[state.step];
  const enabled = question.options.some(option => option.id === selected);
  // 画面としては、何問目かだけを送る（選んだ答えは、抽選したときに countAnswers で数える）。
  trackScreen(`質問${state.step + 1}`);
  showView(`<section class="quiz view-enter">
    <div class="quiz-top"><button class="text-button" data-action="back">${arrow}${state.step ? 'ひとつ前の問いへ' : 'はじめの画面へ'}</button><span class="quiz-count"><strong>${String(state.step + 1).padStart(2, '0')}</strong> / 05</span></div>
    <div class="progress-track" role="progressbar" aria-label="質問の進み具合" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${state.step + 1}">${QUESTIONS.map((_, i) => `<span class="${i < state.step ? 'done' : i === state.step ? 'current' : ''}"></span>`).join('')}</div>
    <div class="question-title"><span class="eyebrow">${question.en}</span><h1 id="question-title">${question.title}</h1><p>${question.hint}</p></div>
    <fieldset class="question-options ${question.options.length === 3 ? 'three-options' : ''}" aria-labelledby="question-title">${question.options.map(option => `<label class="option"><input type="radio" name="answer" value="${option.id}" ${selected === option.id ? 'checked' : ''}><span>${icon(option.icon)}</span><span><span class="option-label">${option.label}</span><span class="option-sub">${option.sub}</span></span><span class="option-check" aria-hidden="true"></span></label>`).join('')}</fieldset>
    <div class="quiz-bottom"><button class="skip-question" data-action="skip">${state.step === 4 ? '直感にまかせる' : '今は選ばず、次へ'}</button><button class="button-primary" data-action="next" ${enabled ? '' : 'disabled'}>${state.step === 4 ? '光のガラガラへ' : '次の問いへ'} ${arrow}</button></div>
    <p class="answered-summary">${state.step === 0 ? '正解はありません。今のあなたのままで。' : '選んだ言葉が、少しずつ音になっていく。'}</p>
    <p class="answer-note" id="answer-note">${answerNote()}</p>
  </section>`);
}
function nextQuestion(skip = false) {
  if (skip) state.answers[state.step] = 'any';
  if (!state.answers[state.step]) return;
  chime(420 + state.step * 70, .22, .012);
  if (state.step < 4) { state.step++; renderQuiz(); }
  else { renderDraw(); }
}
function renderDraw() {
  state.view = 'draw';
  setHash();
  trackScreen('抽選');
  showView(`<section class="draw-screen view-enter"><button class="text-button" data-action="edit-answers">${arrow}問いにもどる</button><span class="eyebrow">A LITTLE MOMENT OF CHANCE</span><h1>さあ、光をひとまわし。</h1><p class="draw-intro">あなたの言葉が、光になりました。<br>どんな一曲に、出会えるでしょう。</p><div class="draw-machine-wrap"><button class="machine-button" data-action="spin" aria-label="ハンドルを回して一曲を引く">${machine('draw')}</button></div><button class="button-primary" data-action="spin">光のガラガラをまわす ${arrow}</button><p class="draw-hint" id="draw-status" role="status">ハンドル、またはボタンを押してください。</p><button class="skip-spin" data-action="skip-spin" hidden>演出をスキップ</button></section>`);
}
// 抽選したときに、質問ごとに選ばれた答えを1回だけ数える。「もう一曲、出会う」の引き直しや、読み込み直しでは重ねない。
function countAnswers() {
  if (state.counted) return;
  state.counted = true;
  save();
  for (const { question, answer } of answerLabels(state.answers)) trackEvent('quiz_answer', { question, answer });
}
function beginSpin() {
  if (spinning) return;
  pendingSong = drawSong(songs, state.answers, state.resultId || storage.get('toma-oto-last'));
  if (!pendingSong) { toast('曲が見つかりませんでした。もう一度お試しください。'); return; }
  spinning = true;
  countAnswers();
  const reduced = isReducedMotion();
  const duration = reduced ? 300 : 2900;
  $('.draw-screen').classList.add('is-spinning');
  document.querySelectorAll('[data-action="spin"]').forEach(el => { el.disabled = true; });
  $('[data-action="edit-answers"]').disabled = true;
  $('#draw-status').textContent = 'あなたへの一曲を、選んでいます…';
  $('[data-action="skip-spin"]').hidden = false;
  if (soundOn) {
    chime(540, .17, .012);
    for (let i = 1; i <= 7; i++) audioTimers.push(setTimeout(() => chime(540 + i * 75, .2, .014), i * 220));
  }
  spinTimer = setTimeout(finishSpin, duration);
}
function finishSpin() {
  if (!spinning || !pendingSong) return;
  const song = pendingSong;
  stopSpin();
  state.resultId = song.id;
  state.theme = songTheme(song, state.answers);
  state.shared = false;
  state.kw = null;
  storage.set('toma-oto-last', song.id);
  chime(880, 1.2, .03);
  renderResult();
}
const safeURL = (value) => /^https:\/\//.test(value || '') ? escape(value) : '';
// 動画の中の位置。1時間を超えるときは、YouTube の表示と同じ「1:01:02」にする。
const timeLabel = (seconds) => seconds >= 3600
  ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds % 3600 / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const VIDEO_KIND = { 'ショート': 'ショート動画', '動画': '動画' };
const albumLine = (song) => song.album ? `『${escape(song.album)}』収録 · ${escape(song.year)}` : `アルバム未収録 · ${escape(song.year)}年に歌詞を公開`;
// track は、アクセス解析で数えるリンクのとき [できごとの名前（analytics.mjs の EVENTS）, 曲]。押されたときに送る。
const externalLink = (url, className, label, aria = '', track = null) => `<a${className ? ` class="${className}"` : ''} href="${safeURL(url)}" target="_blank" rel="noopener noreferrer"${aria ? ` aria-label="${escape(aria)}"` : ''}${track ? ` data-track="${track[0]}" data-song="${escape(track[1].id)}"` : ''}>${label} <span aria-hidden="true">↗</span></a>`;
// 「聴く」のリンクの種類ごとの、アクセス解析のできごとの名前。
const LISTEN_EVENT = { official: 'listen_official', youtube: 'listen_youtube', live: 'go_live' };
// 「聴く」のボタン：YouTubeで聴ける曲は、videos の先頭の動画（ライブ映像のショートがあればそれ、なければいちばん長く聴けるライブ映像）
// へのボタンを1つだけ（ほかの動画は「この曲が聴ける動画」に）。
// 配信中の曲は、その下に公式配信を添える。
function listenMarkup(song) {
  const [main, ...rest] = listenLinks(song);
  const official = rest.find(link => link.type === 'official');
  const video = main.video;
  // 「YouTubeで聴く」に使わない動画（moreVideos）も、曲のページの「この曲が聴ける動画」に載る
  const more = Array.isArray(song.moreVideos) ? song.moreVideos.length : 0;
  const others = (Array.isArray(song.videos) ? song.videos.length - 1 : 0) + more;
  const below = '下の「この曲が聴ける動画」にまとめています。';
  const where = video?.kind === 'ショート' ? '公式YouTubeのショート動画で聴けます。'
    : video?.start ? `公式YouTubeの動画を、この曲が始まる${timeLabel(video.start)}から再生します。`
    : '公式YouTubeの動画で聴けます。';
  const note = {
    official: `収録作品のページで、お好きな配信サービスを選べます。${more ? `この曲が流れる動画は、${below}` : ''}`,
    youtube: `${isReleased(song) ? '' : 'まだ配信されていない曲です。'}${where}${others > 0 ? `ほかの動画は、${below}` : ''}`,
    live: `${more ? `まだ配信されていない曲です。この曲が流れる動画は、${below}` : 'まだ配信も動画もない曲です。'}ライブで出会えるかもしれません。チケットは${escape(LIVE_SHOP.name)}で。`
  }[main.type];
  const label = { official: '公式配信で聴く', youtube: 'YouTubeで聴く', live: 'ライブに行く' }[main.type];
  const button = externalLink(main.url, 'button-primary result-link', label, '', [LISTEN_EVENT[main.type], song]);
  const primary = main.type === 'youtube' ? `<div class="listen-youtube">${button}<span class="like-bubble">いいねで、とおまさんを応援</span></div>` : button;
  return `${primary}<p class="listen-note">${note}</p>${official ? externalLink(official.url, 'button-secondary result-sublink', '公式配信で聴く', `${song.title}の収録作品を公式配信で聴く`, ['listen_official', song]) : ''}`;
}
// 物語と結びついた曲（「超次元トリッパー☆イシュタール」の連載で、1話ごとに1つの曲と結びついているもの）：
// 「聴く」の下に「この曲の物語」を置き、元のブログ記事へ案内する。物語の本文はサイトに載せない。
// ファンの方がその話を映像にした動画があれば、公式の動画ではないことを添えて、その下で紹介する。
function storyMarkup(song) {
  const story = songStory(song);
  if (!story) return '';
  const [year, month, day] = story.date.split('-').map(Number);
  const episode = `「${story.series}」${story.part}「${story.title}」`;
  const video = story.video
    ? `<div class="story-fan"><div class="story-fan-text"><p class="story-fan-label">ファンの方の映像</p><p class="story-fan-note">${escape(story.video.channel)}さんが、この話をAIで映像にした動画です。音声が物語を読み上げます。總水とおまさんの公式チャンネルの動画ではありません。</p></div>${externalLink(story.video.url, 'story-video', '映像で見る', `${episode}の映像を、${story.video.channel}さんのYouTubeチャンネルで見る`, ['watch_story_video', song])}</div>`
    : '';
  return `<div class="song-story"><p class="story-label">この曲の物語</p><p class="story-title">${escape(episode)}</p><p class="story-note">${escape(ISHTAR_STORY)}の物語。${year}年${month}月${day}日に、とおまさんのブログで公開されました。</p>${externalLink(story.url, 'button-secondary result-sublink story-link', '物語を読む', `${episode}を、とおまさんのブログで読む`, ['read_story', song])}${video}</div>`;
}
// 見出しにする歌詞のことばの番号。決まっていなければ、曲のキーワードから1つを選ぶ。
function keywordIndex(song, kw) {
  const words = Array.isArray(song.keywords) ? song.keywords : [];
  return Number.isInteger(kw) && kw >= 0 && kw < words.length ? kw : words.length ? Math.floor(Math.random() * words.length) : null;
}
function renderResult() {
  const song = songs.find(s => s.id === state.resultId);
  if (!song) return renderHome();
  state.view = 'result';
  const themeKey = THEMES[state.theme] && song.themes[state.theme] > 0 ? state.theme : songTheme(song, state.answers);
  state.theme = themeKey;
  const theme = THEMES[themeKey];
  state.kw = keywordIndex(song, state.kw);
  const shareURL = makeShareURL(location.href, song.id, themeKey, state.kw);
  setHash(new URL(shareURL).hash.slice(1));
  const desire = QUESTIONS[1].options.find(o => o.id === state.answers[1]);
  const keyword = QUESTIONS[3].options.find(o => o.id === state.answers[3]);
  const chosen = [desire?.label, keyword?.label].filter(Boolean);
  const reason = chosen.length
    ? `${chosen.map(t => `「${t}」`).join('、')}。選んだ気持ちを手がかりに、${theme.label}というテーマで出会った一曲です。`
    : `${theme.label}というテーマから、今日の一曲をお届けします。`;
  renderSongScreen(song, themeKey, state.kw, state.shared ? 'shared' : 'result', reason);
}
// 曲の一覧から開く、曲のページ。テーマは曲のいちばん強いテーマにする。
function renderSongPage() {
  const song = songs.find(s => s.id === state.page?.id);
  if (!song) return renderHome();
  state.view = 'song';
  state.page.kw = keywordIndex(song, state.page.kw);
  setHash(songPageHash(song.id, state.page.kw));
  renderSongScreen(song, songTheme(song), state.page.kw, 'page');
}
// 結果画面と曲のページの共通の作り。mode は result（音みくじの結果）・shared（共有リンクで開いた結果）・page（曲のページ）。
// 曲のページは音みくじを引いていないので、「出会った理由」「もう一曲、出会う」「気分を変えて、はじめから」の代わりに、
// 音みくじへの誘いと、一覧へもどるボタンを置く。
function renderSongScreen(song, themeKey, kw, mode, reason = '') {
  const theme = THEMES[themeKey];
  const page = mode === 'page';
  const words = Array.isArray(song.keywords) ? song.keywords : [];
  const pickWord = kw === null ? '' : words[kw];
  const resultHeading = pickWord
    ? `<h1 class="result-word"><span class="word-source">「${escape(song.title)}」の歌詞から</span><span class="word-line"><span class="word-quote">「</span>${escape(pickWord)}<span class="word-quote">」</span></span></h1><button class="word-jump" data-action="jump-keyword">このことばの解説へ <span aria-hidden="true">↓</span></button>`
    : `<h1>${theme.phrase}</h1>`;
  const deepSection = `<section class="song-deep" aria-labelledby="song-deep-heading"><span class="eyebrow">MORE ABOUT THIS SONG</span><h2 id="song-deep-heading">この曲を、もう少し深く。</h2><div class="song-deep-body" id="song-deep-body" aria-live="polite"><p class="song-deep-status">解説を読み込んでいます…</p></div></section>`;
  document.title = `${song.title} — とおまの音みくじ`;
  // 画面の種類と曲だけを送る（出会った理由・テーマ・ことばの番号は送らない）。
  trackScreen(`${{ result: '結果', shared: '共有された結果', page: '曲のページ' }[mode]}：${song.title}`, song);
  const overline ={ result: '今日、あなたに届いた一曲', shared: 'この音みくじで出会った一曲', page: '曲の一覧から選んだ一曲' }[mode];
  const closing = {
    result: `<div class="result-reason"><p class="reason-label">この曲と出会った理由</p><p>${escape(reason)}</p></div>`,
    shared: `<p class="shared-note">あなたの気分でも、一曲を探してみませんか。</p><button class="button-secondary shared-start" data-action="start">私の一曲を探す ${arrow}</button>`,
    page: `<p class="shared-note">今の気分から、音みくじで一曲を探してみませんか。</p><button class="button-secondary shared-start" data-action="start">今日の一曲を探す ${arrow}</button>`
  }[mode];
  const back = page ? `<button class="text-button song-page-back" data-action="back-to-list">${arrow}曲の一覧へもどる</button>` : '';
  const redraw = mode === 'result' ? '<button class="button-secondary" data-action="redraw"><span aria-hidden="true">↻</span> もう一曲、出会う</button>' : '';
  const restart = page ? '' : `<div class="result-restart"><button class="text-button" data-action="start">${arrow}気分を変えて、はじめから</button></div>`;
  showView(`<section class="result-screen${page ? ' song-page' : ''} view-enter">${back}<div class="result-top">${resultHeading}${moonPhases()}</div><div class="result-content">${talisman(theme, String(songs.indexOf(song) + 1).padStart(2, '0'))}<div class="song-copy"><p class="song-overline">${overline}</p><h2 class="result-title">${escape(song.title)}</h2><p class="song-artist">${escape(song.artist)}</p><p class="song-album">${song.project !== song.artist ? `${escape(song.project)}<br>` : ''}${albumLine(song)}</p><div class="song-tags">${songTags(song).map(key => `<span>${THEMES[key].label}</span>`).join('')}</div><p class="song-description">${escape(song.description)}</p>${listenMarkup(song)}${storyMarkup(song)}${closing}</div></div><div class="result-actions">${redraw}<button class="button-secondary" data-action="share">${icon('spark')} ${page ? 'この曲をシェア' : '結果をシェア'}</button></div>${restart}${deepSection}</section>${renderNotebook()}`);
  void loadSongNotes(song);
}

const notesCache = new Map();
function renderSongNotes(song, notes, kw) {
  const keywords = notes.keywords || [];
  const overview = notes.overview || [];
  const toma = notes.toma || [];
  const mentions = notes.mentions || [];
  const lyricist = (song.lyricist || []).join('・');
  const videos = Array.isArray(song.videos) ? song.videos : [];
  // 「YouTubeで聴く」や背景、曲の一覧のリンクには使わない動画（以前のライブ映像・曲の一部が流れる告知・振り付けの紹介など）。
  // 「この曲が聴ける動画」の中の「そのほかの動画」にだけ載せる。公式チャンネルでない動画には channel（チャンネル名）がある。
  const moreVideos = Array.isArray(song.moreVideos) ? song.moreVideos : [];
  // チャンネル名は別の札にして、長いときは次の行へ回す（札の中では折り返さないため）
  const videoItem = (v, kind) => `<li><span class="deep-meta">${kind}${v.start ? ` · ${timeLabel(v.start)}から` : ''}</span>${v.channel ? `<span class="deep-meta">${escape(v.channel)}のチャンネル</span>` : ''}${externalLink(v.url, '', escape(v.title))}</li>`;
  const moreNote = `以前のライブ映像や、曲の一部が流れる告知・振り付けの紹介など、この曲が流れるそのほかの動画です。${moreVideos.some(v => v.channel) ? 'チャンネル名を添えたものは、ほかの方のチャンネルの動画です（總水とおまさんの公式チャンネルではありません）。' : '總水とおまさんの公式YouTubeチャンネルの動画です。'}`;
  // ファンの方が公開している動画（公式チャンネルの動画ではない）。「YouTubeで聴く」や背景には使わず、この欄でだけ紹介する。
  const fanVideos = Array.isArray(song.fanVideos) ? song.fanVideos : [];
  const meta = (item) => `<span class="deep-meta">${escape(String(item.date || '').replaceAll('-', '.'))} · ${escape(item.kind)}</span>`;
  const source = (item) => item.url ? `<a href="${safeURL(item.url)}" target="_blank" rel="noopener noreferrer">${escape(item.title)} <span aria-hidden="true">↗</span></a>` : `<span>${escape(item.title)}</span>`;
  const summary = (en, title, count) => `<summary><span class="deep-summary-en">${en}</span><span class="deep-summary-title">${title}</span>${count ? `<span class="deep-count">${count}件</span>` : ''}</summary>`;
  const keyword = (k, i) => `<div id="kw-note-${i}" class="${i === kw ? 'is-picked' : ''}"><dt>「${escape(k.word)}」${i === kw ? '<span class="picked-badge">今回のことば</span>' : ''}</dt><dd>${escape(k.text)}</dd></div>`;
  let markup = '';
  if (notes.headline || overview.length || keywords.length) markup += `<details class="deep-item" open>${summary('LYRICS NOTE', '歌詞の解説')}<div class="deep-content">
    ${notes.headline ? `<p class="deep-lead">${escape(notes.headline)}</p>` : ''}${overview.map(p => `<p>${escape(p)}</p>`).join('')}
    ${keywords.length ? `<h3 class="deep-subheading">キーワード</h3><dl class="deep-keywords">${keywords.map(keyword).join('')}</dl>` : ''}
    <p class="deep-credit">${lyricist ? `<span>作詞：${escape(lyricist)}</span>` : ''}${song.lyricsUrl ? `<a href="${safeURL(song.lyricsUrl)}" target="_blank" rel="noopener noreferrer">${isReleased(song) ? '公式の歌詞ページ' : '歌詞が載っているブログ記事'} <span aria-hidden="true">↗</span></a>` : ''}</p>
    <p class="deep-note">${isReleased(song) ? '歌詞をもとにした、当サイトの読み解きです。' : 'まだアルバムに入っていない曲です。ブログで公開された歌詞をもとにした、当サイトの読み解きです。'}</p></div></details>`;
  else if (!isReleased(song) && song.lyricsUrl) markup += `<details class="deep-item" open>${summary('LYRICS', '歌詞')}<div class="deep-content"><p>まだアルバムに入っていない曲です。歌詞は、ブログで公開されています。</p><p class="deep-credit">${externalLink(song.lyricsUrl, '', '歌詞が載っているブログ記事')}</p><p class="deep-note">歌詞の解説は、まだありません。</p></div></details>`;
  if (videos.length || moreVideos.length) markup += `<details class="deep-item">${summary('WATCH ON YOUTUBE', 'この曲が聴ける動画', videos.length + moreVideos.length)}<div class="deep-content">${videos.length ? `<ul class="deep-list deep-mentions">${videos.map(v => videoItem(v, VIDEO_KIND[v.kind] || '動画')).join('')}</ul><p class="deep-note">總水とおまさんの公式YouTubeチャンネルの動画です。ライブの雰囲気が伝わるよう、ライブ映像のショート動画、ライブ映像の動画、CDのダイジェスト、そのほかのショート動画の順に、それぞれ長く聴ける順で並べています。</p>` : ''}${moreVideos.length ? `${videos.length ? '<h3 class="deep-subheading">そのほかの動画</h3>' : ''}<ul class="deep-list deep-mentions">${moreVideos.map(v => videoItem(v, v.live ? 'ライブ映像' : VIDEO_KIND[v.kind] || '動画')).join('')}</ul><p class="deep-note">${moreNote}</p>` : ''}</div></details>`;
  if (fanVideos.length) markup += `<details class="deep-item">${summary('FROM FANS', 'ファンのみなさんの動画', fanVideos.length)}<div class="deep-content"><ul class="deep-list deep-mentions">${fanVideos.map(v => `<li><span class="deep-meta">${escape(v.channel)}のチャンネル</span>${externalLink(v.url, '', escape(v.title))}</li>`).join('')}</ul><p class="deep-note">ファンのみなさんがYouTubeで公開している動画を紹介しています。總水とおまさんの公式チャンネルの動画ではありません。</p></div></details>`;
  if (toma.length) markup += `<details class="deep-item">${summary('TOMA SAYS', 'とおまさんが語っていること', toma.length)}<div class="deep-content"><ul class="deep-list">${toma.map(t => `<li><p>${escape(t.text)}</p><p class="deep-source">${meta(t)}${source(t)}</p></li>`).join('')}</ul><p class="deep-note">ブログや配信の内容を、当サイトで要約しています。正確な言葉は、元の発信でご確認ください。</p></div></details>`;
  if (mentions.length) markup += `<details class="deep-item">${summary('ON AIR &amp; BLOG', 'この曲が出てくる発信', mentions.length)}<div class="deep-content"><ul class="deep-list deep-mentions">${mentions.map(m => `<li>${meta(m)}${source(m)}</li>`).join('')}</ul><p class="deep-note">曲名が書かれている・話されているブログと配信です。新しい順に並べています。</p></div></details>`;
  if (!toma.length && !mentions.length) markup += '<p class="deep-empty">この曲について話しているブログや配信は、<br>まだ見つかっていません。</p>';
  return markup;
}
async function loadSongNotes(song) {
  try {
    let notes = notesCache.get(song.id);
    if (!notes) {
      const response = await fetch(`./notes/${encodeURIComponent(song.id)}.json`, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('Song notes unavailable');
      notes = await response.json();
      notesCache.set(song.id, notes);
    }
    const body = $('#song-deep-body');
    const shown = shownSong();
    if (body && (state.view === 'result' || state.view === 'song') && shown?.song.id === song.id) body.innerHTML = renderSongNotes(song, notes, shown.kw);
  } catch {
    const body = $('#song-deep-body');
    if (body && shownSong()?.song.id === song.id) body.innerHTML = '<p class="song-deep-status">解説を読み込めませんでした。時間をおいて、もう一度お試しください。</p>';
  }
}
function jumpToKeyword() {
  const target = document.getElementById(`kw-note-${shownSong()?.kw}`) || $('.song-deep');
  if (!target) return;
  target.closest('details')?.setAttribute('open', '');
  target.setAttribute('tabindex', '-1');
  target.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  target.focus({ preventScroll: true });
}
function openModal(content) {
  if (!modal.open) focusBeforeModal = document.activeElement;
  $('#modal-body').innerHTML = content;
  if (!modal.open) modal.showModal();
}
function closeModal() { if (modal.open) modal.close(); }
// 画面を移るときにモーダルを閉じる。開く前の場所へはフォーカスを戻さない（移った先の見出しへ）。
function dismissModal() { focusBeforeModal = null; closeModal(); }
function showAbout() {
  openModal(`<span class="eyebrow">ABOUT THIS LITTLE JOURNEY</span><h2 class="modal-heading" id="modal-title">音との出会いに、<br>少しの偶然を。</h2><div class="modal-prose"><p>いつも聴いている曲にも、まだ知らない曲にも。<br>今のあなたの気持ちから、とおまさんの音楽に出会うための、小さな音みくじです。</p><div class="about-how"><span>心にたずねる<small>5つの問いに答える</small></span><span>光をまわす<small>ひと粒の偶然を楽しむ</small></span><span>音に出会う<small>配信や動画で聴く</small></span></div><p>公式歌詞や作品紹介、ご本人の楽曲解説を手がかりに、それぞれの曲のテーマを読み解きました。回答に近い曲の中から、ひとつの音を選びます。「もう一曲」で、新しい出会いも楽しめます。</p><p>イシュタールの「誓い」「Connect a New World」「響新共命」、Shinshokuの「逆針」「松明」、カミムスヒの「ひかりむすび」「こころむすび」「あめむすび」の8作品${songs.filter(isReleased).length}曲と、アルバム未収録の新曲${songs.filter(song => !isReleased(song)).length}曲、あわせて${songs.length}曲を収録しています。アルバム未収録の曲は、ブログで公開された歌詞からテーマを読み解き、公式YouTubeの動画やライブの案内へつないでいます。</p><p class="about-small">本サイトは總水とおまさんの音楽を紹介する非公式ファンサイトです。曲の紹介文とテーマ、結果画面の「歌詞の解説」は、制作側の解釈によるものです。「とおまさんが語っていること」は、ブログや配信の内容を当サイトで要約したものです。いずれも、ご本人の言葉そのもの・公式の推薦ではありません。</p><p class="about-small">回答は、続きから楽しめるように、このブラウザー内に保存されます。音のボタンで切り替えられるのは抽選の演出音です。映像のボタンでは、背景に音を消して流している公式YouTubeの映像をオン・オフできます。</p><p class="about-small">サイトをよりよくするため、アクセス解析（Google アナリティクス）で、開いた画面や押したボタン、質問で選ばれた答えを数えています。<a href="/privacy/#analytics">プライバシーポリシー</a>で、いつでもオフにできます。</p><p><a href="https://www.tunecore.co.jp/artists/tomasource?lang=ja" target="_blank" rel="noopener noreferrer">總水とおま 公式配信一覧 ↗</a><br><a href="https://www.tunecore.co.jp/artists/kamimusuhi" target="_blank" rel="noopener noreferrer">カミムスヒ 公式配信一覧 ↗</a></p></div>`);
}
// 曲の一覧。restore のときは（曲のページからもどったとき）、前の検索語・テーマと、開いていた曲の位置で見せる。
function showCatalog(restore = false) {
  const { query, filter, song } = restore ? catalogView : { query: '', filter: 'all', song: null };
  openModal(`<span class="eyebrow">THE SONG COLLECTION</span><h2 class="modal-heading" id="modal-title">まだ出会っていない音へ。</h2><p class="modal-prose">気になる一曲から、聴いてみるのも。</p><div class="catalog-tools"><input class="search-input" id="song-search" type="search" placeholder="曲名・作品名で探す" aria-label="曲名・作品名で探す" autocomplete="off" value="${escape(query)}"><select class="catalog-filter" id="song-filter" aria-label="テーマで絞り込む"><option value="all">すべてのテーマ</option>${Object.entries(THEMES).map(([key, theme]) => `<option value="${key}"${key === filter ? ' selected' : ''}>${theme.label}</option>`).join('')}</select></div><p class="catalog-count" id="catalog-count" role="status"></p><div class="catalog-list" id="catalog-list"></div>`);
  updateCatalog();
  const list = $('#catalog-list');
  const link = song && list?.querySelector(`[data-song-page="${CSS.escape(song)}"]`);
  if (!link) return;
  const item = link.closest('.catalog-item');
  list.scrollTop = item.offsetTop - list.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
  link.focus({ preventScroll: true });
}
function updateCatalog() {
  catalogView.query = $('#song-search')?.value || '';
  catalogView.filter = $('#song-filter')?.value || 'all';
  const query = catalogView.query.normalize('NFKC').trim().toLowerCase();
  const filter = catalogView.filter;
  const visible = songs.filter(song => `${song.title} ${song.album || 'アルバム未収録 新曲'} ${song.project}`.normalize('NFKC').toLowerCase().includes(query) && (filter === 'all' || song.themes[filter] >= 2));
  $('#catalog-count').textContent = `${visible.length} 曲 / 全 ${songs.length} 曲`;
  $('#catalog-list').innerHTML = visible.length ? visible.map(song => `<article class="catalog-item">${icon(THEMES[songTheme(song)].glyph)}<div class="catalog-text"><h3 class="catalog-title"><a href="#${songPageHash(song.id)}" data-song-page="${escape(song.id)}">${escape(song.title)}</a></h3><p class="catalog-album">${escape(song.project)}<br>${song.album ? `『${escape(song.album)}』` : 'アルバム未収録'} · ${escape(song.year)}</p></div><div class="catalog-links">${catalogLinkMarkup(song)}</div></article>`).join('') : '<p class="catalog-empty">見つかりませんでした。<br>別の言葉やテーマで探してみてください。</p>';
}
// 曲の一覧のリンク：配信中の曲は公式配信の「聴く」、公式YouTubeで聴ける曲は「YouTube」も（結果画面の「YouTubeで聴く」と同じ動画）。
function catalogLinkMarkup(song) {
  return catalogLinks(song).map(link => {
    const [label, aria] = {
      official: ['聴く', `${song.title}の収録作品を公式配信で聴く`],
      youtube: ['YouTube', `${song.title}を公式YouTubeで聴く`],
      live: ['ライブ', `${song.title}に出会えるライブの案内（${LIVE_SHOP.name}）`]
    }[link.type];
    return externalLink(link.url, '', label, aria, [LISTEN_EVENT[link.type], song]);
  }).join('');
}
// 一覧を開く前の画面（曲のページから「戻る」で、ここへもどる）。曲のページから別の曲へ移っても、最初の画面を覚えておく。
function pageOrigin() {
  const from = state.view === 'song' ? state.page?.from : state.view;
  return PAGE_FROM.includes(from) ? from : 'home';
}
// 曲の一覧から曲のページへ。履歴を1つ増やし、いまの画面には「戻ったら一覧を開く」印を付ける。
function openSongPage(id) {
  const song = songs.find(s => s.id === id);
  if (!song) return;
  catalogView.song = song.id;
  dismissModal();
  if (state.view === 'song' && state.page?.id === song.id) return;
  stopSpin();
  const from = pageOrigin();
  history.replaceState({ ...(history.state && typeof history.state === 'object' ? history.state : {}), otoList: true }, '');
  history.pushState(null, '', `#${songPageHash(song.id)}`);
  state.page = { id: song.id, kw: null, from };
  renderSongPage();
}
// 共有リンクは、曲のページからでも結果と同じ形（#song=…）。開いた人には、音みくじへの誘いが付いた画面を見せる。
function showShare() {
  const shown = shownSong();
  if (!shown) return;
  const { song } = shown;
  const url = makeShareURL(location.href, song.id, shown.theme, shown.kw);
  openModal(`<span class="eyebrow">PASS THE MUSIC ON</span><h2 class="modal-heading" id="modal-title">出会った音を、<br>おすそわけ。</h2><p class="modal-prose">カードを保存したり、リンクを送ったり。<br>${shown.page ? 'この一曲' : '今日の一曲'}を、大切な人にも。</p><div class="share-preview"><h3>${escape(song.title)}</h3><p>${escape(song.artist)} · とおまの音みくじ</p></div><div class="share-actions"><button class="button-primary" data-action="copy-link">リンクをコピー ${arrow}</button><button class="button-secondary" data-action="save-card">カード画像を保存 <span aria-hidden="true">↓</span></button></div><input class="share-url" aria-label="この一曲の共有リンク" value="${escape(url)}" readonly><p class="listen-note">リンクを開くと、同じ一曲が表示されます。</p>`);
}
async function copyLink() {
  const input = $('.share-url');
  if (!input) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(input.value);
    $('[data-action="copy-link"]').textContent = 'コピーしました ✓';
    toast('この一曲へのリンクをコピーしました。');
    trackEvent('share', { song: shownSong()?.song, place: currentPlace(), method: 'リンクをコピー' });
  } catch {
    input.focus();
    input.select();
    toast('リンクを選択しました。コピーしてお使いください。');
  }
}
function wrapText(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const char of text) {
    if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = char; }
    else line += char;
  }
  if (line) lines.push(line);
  return lines;
}
async function saveCard() {
  const shown = shownSong();
  if (!shown) return;
  const { song } = shown;
  const button = $('[data-action="save-card"]');
  button.disabled = true;
  button.textContent = 'カードを用意しています…';
  try {
    await document.fonts.ready;
    const theme = THEMES[shown.theme];
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1500;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101e27';
    ctx.fillRect(0, 0, 1200, 1500);
    const glow = ctx.createRadialGradient(600, 500, 0, 600, 500, 570);
    glow.addColorStop(0, theme.color + '28');
    glow.addColorStop(1, '#101e2700');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1200, 1500);
    ctx.strokeStyle = '#bdab7b';
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 50, 1100, 1400);
    ctx.strokeStyle = '#bdab7b55';
    ctx.strokeRect(67, 67, 1066, 1366);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ccba8e';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('T O M A  ·  S O U N D  F O R T U N E', 600, 150);
    for (let i = 0; i < 45; i++) {
      const x = 130 + (i * 229 % 950);
      const y = 205 + (i * 167 % 1030);
      ctx.globalAlpha = .15 + (i % 4) * .08;
      ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 3 : 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.color + '80';
    for (const radius of [190, 210]) { ctx.beginPath(); ctx.arc(600, 430, radius, 0, Math.PI * 2); ctx.stroke(); }
    ctx.save(); ctx.translate(600, 430); ctx.rotate(Math.PI / 4); ctx.strokeStyle = theme.color + '55'; ctx.strokeRect(-130, -130, 260, 260); ctx.restore();
    const svg = icon(theme.glyph).replace('class="line-icon "', 'xmlns="http://www.w3.org/2000/svg" width="180" height="180"').replace('currentColor', theme.color);
    const svgURL = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const image = new Image(); image.src = svgURL; await image.decode(); ctx.drawImage(image, 510, 340, 180, 180);
    } finally { URL.revokeObjectURL(svgURL); }
    ctx.font = '25px Georgia, serif'; ctx.fillStyle = theme.color; ctx.fillText(theme.roman, 600, 715);
    ctx.font = '29px "Hiragino Mincho ProN", "Yu Mincho", serif'; ctx.fillStyle = '#eee9da'; ctx.fillText(theme.phrase, 600, 790);
    let size = 64;
    ctx.font = `${size}px "Hiragino Mincho ProN", "Yu Mincho", serif`;
    let lines = wrapText(ctx, song.title, 960);
    while (lines.length > 2 && size > 40) { size -= 4; ctx.font = `${size}px "Hiragino Mincho ProN", "Yu Mincho", serif`; lines = wrapText(ctx, song.title, 960); }
    lines.forEach((line, i) => ctx.fillText(line, 600, 925 + i * (size + 30)));
    const titleEnd = 925 + (lines.length - 1) * (size + 30);
    ctx.font = '27px "Hiragino Mincho ProN", "Yu Mincho", serif'; ctx.fillStyle = '#bfcac3'; ctx.fillText(song.artist, 600, titleEnd + 66);
    ctx.font = '22px "Hiragino Kaku Gothic ProN", sans-serif'; ctx.fillStyle = '#94a7a7'; ctx.fillText(song.album ? `『${song.album}』収録` : 'アルバム未収録', 600, titleEnd + 117);
    ctx.strokeStyle = '#bdab7b50'; ctx.beginPath(); ctx.moveTo(420, 1220); ctx.lineTo(780, 1220); ctx.stroke();
    ctx.font = '30px "Hiragino Mincho ProN", "Yu Mincho", serif'; ctx.fillStyle = '#dfd3b5'; ctx.fillText('とおまの音みくじ', 600, 1295);
    ctx.font = '19px "Hiragino Kaku Gothic ProN", sans-serif'; ctx.fillStyle = '#95a6a6'; ctx.fillText(location.hostname.includes('localhost') || location.hostname === '127.0.0.1' ? 'いまのあなたに、響く一曲を。' : location.hostname, 600, 1350);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Card export failed');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `とおまの音みくじ-${song.title}.png`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    toast('カード画像を保存しました。');
    trackEvent('share', { song, place: currentPlace(), method: 'カード画像を保存' });
  } catch { toast('画像を保存できませんでした。リンクのコピーをお使いください。'); }
  finally { button.disabled = false; button.textContent = 'カード画像を保存 ↓'; }
}

document.addEventListener('click', event => {
  // アクセス解析で数えるリンク（data-track）。曲の一覧の中なら「曲の一覧」、それ以外は、いまの画面で押されたものとして送る。
  const tracked = event.target.closest('a[data-track]');
  if (tracked) {
    const song = songs.find(s => s.id === tracked.dataset.song) || shownSong()?.song;
    trackEvent(tracked.dataset.track, { song, place: tracked.closest('#modal') ? '曲の一覧' : currentPlace() });
  }
  const brand = event.target.closest('.brand');
  if (brand) { event.preventDefault(); stopSpin(); renderHome(); return; }
  // 曲の一覧の曲名：その曲のページへ。新しいタブで開くとき（Ctrl・⌘を押しながら など）は、ブラウザーにまかせる。
  const songLink = event.target.closest('a[data-song-page]');
  if (songLink) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openSongPage(songLink.dataset.songPage);
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  switch (button.dataset.action) {
    case 'start': closeModal(); startQuiz(); break;
    case 'back': state.step > 0 ? (state.step--, renderQuiz()) : renderHome(); break;
    case 'next': nextQuestion(); break;
    case 'skip': nextQuestion(true); break;
    case 'edit-answers': state.step = 4; renderQuiz(); break;
    case 'spin': beginSpin(); break;
    case 'skip-spin': finishSpin(); break;
    case 'redraw': renderDraw(); beginSpin(); break;
    case 'about': showAbout(); break;
    case 'catalog': showCatalog(); trackEvent('view_song_list', { place: currentPlace() }); break;
    case 'back-to-list': showCatalog(true); break;
    case 'close-modal': closeModal(); break;
    case 'share': showShare(); break;
    case 'jump-keyword': jumpToKeyword(); break;
    case 'copy-link': void copyLink(); break;
    case 'save-card': void saveCard(); break;
    case 'retry': location.reload(); break;
    case 'video': videoOn = !videoOn; storage.set(VIDEO_KEY, videoOn ? 'on' : 'off'); updateVideoButton(); syncBackdrop(); break;
    case 'sound': soundOn = !soundOn; storage.set('toma-oto-sound', soundOn ? 'on' : 'off'); updateSoundButton(); if (soundOn) chime(660, .3); break;
  }
});
document.addEventListener('change', event => {
  if (event.target.matches('input[name="answer"]')) {
    state.answers[state.step] = event.target.value;
    $('[data-action="next"]').disabled = false;
    save();
  }
  if (event.target.id === 'song-filter') updateCatalog();
});
document.addEventListener('input', event => { if (event.target.id === 'song-search') updateCatalog(); });
modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });
modal.addEventListener('close', () => { if (focusBeforeModal?.isConnected) focusBeforeModal.focus({ preventScroll: true }); });
// アドレスの # のあとから画面を決める（ページを開いたとき・ブラウザーの「戻る」「進む」・# を書き換えたとき）。
//   #detail=曲 … 曲の一覧から開いた曲のページ
//   #song=曲   … 音みくじの結果（自分の結果でなければ、共有リンクで開いた画面）
//   なし       … 曲のページからもどったときは、開く前の画面。それ以外はトップ（開いたときは、続きの画面）
function route(initial = false) {
  const hash = location.hash.slice(1);
  const params = new URLSearchParams(hash);
  const pageSong = songs.find(song => song.id === params.get('detail'));
  const sharedSong = songs.find(song => song.id === params.get('song'));
  const keyword = Number.parseInt(params.get('kw'), 10);
  // ページの中のリンク（「本文へ」の #main など）では、画面を変えない。
  if (!initial && hash && !pageSong && !sharedSong) { renderedHash = hash; return; }
  if (!initial) { stopSpin(); dismissModal(); }
  if (pageSong) {
    const kw = Number.isInteger(keyword) ? keyword : state.view === 'song' && state.page?.id === pageSong.id ? state.page.kw : null;
    state.page = { id: pageSong.id, kw, from: pageOrigin() };
    renderSongPage();
  } else {
    const leavingPage = state.view === 'song';
    if (leavingPage) state.view = pageOrigin();
    state.page = null;
    if (sharedSong) {
      if (state.resultId !== sharedSong.id) { state.shared = true; state.answers = emptyAnswers(); state.kw = null; }
      if (Number.isInteger(keyword)) state.kw = keyword;
      state.resultId = sharedSong.id;
      state.theme = params.get('tone');
      renderResult();
    } else if (initial || leavingPage) {
      if (state.view === 'quiz') renderQuiz();
      else if (state.view === 'draw') renderDraw();
      else if (state.view === 'result' && state.resultId) renderResult();
      else renderHome(!initial);
    } else renderHome();
  }
  renderedHash = location.hash.slice(1);
  // 曲の一覧から曲のページへ移った画面にもどったときは、一覧を開き直す。
  if (!initial && history.state?.otoList) showCatalog(true);
}
window.addEventListener('popstate', () => { if (songs.length) route(); });
window.addEventListener('hashchange', () => { if (songs.length && location.hash.slice(1) !== renderedHash) route(); });

async function init() {
  updateSoundButton();
  updateVideoButton();
  try {
    const response = await fetch('./songs.json', { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('Song catalog unavailable');
    const catalog = await response.json();
    if (!Array.isArray(catalog) || !catalog.length) throw new Error('Empty catalog');
    songs = catalog;
    try {
      const cached = JSON.parse(storage.get(STORE_KEY, true));
      if (cached && [...PAGE_FROM, 'song'].includes(cached.view)) {
        const page = cached.page && typeof cached.page.id === 'string'
          ? { id: cached.page.id, kw: Number.isInteger(cached.page.kw) ? cached.page.kw : null, from: PAGE_FROM.includes(cached.page.from) ? cached.page.from : 'home' }
          : null;
        // counted がないのは、答えを数えるようになる前の画面の続き。「回答は送らない」と案内していたときの答えなので、数えない。
        const counted = cached.counted !== false;
        state = { ...state, ...cached, answers: normalizeAnswers(cached.answers), counted, step: Math.min(4, Math.max(0, Number(cached.step) || 0)), page };
      }
    } catch { /* Start a fresh session if browser state is invalid. */ }
    route(true);
  } catch {
    main.innerHTML = `<section class="loading-screen"><span class="eyebrow">A LITTLE PAUSE</span><h1>音の準備が、うまくできませんでした。</h1><p>通信環境を確認して、もう一度お試しください。</p><button class="button-primary" data-action="retry">もう一度読み込む ${arrow}</button><a class="text-button" href="https://www.tunecore.co.jp/artists/tomasource?lang=ja" target="_blank" rel="noopener noreferrer">公式配信一覧を開く ↗</a></section>`;
  }
}
startAnalytics();
void init();
