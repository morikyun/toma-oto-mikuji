import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MEASUREMENT_ID, ANALYTICS_HOST, TAG_URL, CHOICE_KEY, COOKIE_DAYS, TAG_CONFIG, CONSENT, EVENTS, createAnalytics } from '../dist/analytics.mjs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const headers = read('../cloudflare/_headers');
const privacy = read('../dist/privacy/index.html');
const app = read('../dist/app.mjs');
const notebook = read('../dist/notebook.mjs');
const SITE = `https://${ANALYTICS_HOST}/`;
const COOKIE = `_ga_${MEASUREMENT_ID.slice(2)}`;
const song = { id: 'song-1116329', title: '誓い', themes: { calm: 3 }, keywords: ['誓い'] };
const answered = { question: '質問1：今のあなたは、どんな気分？', answer: 'ちょっと、ひと休みしたい' };

// ブラウザーの代わり：アドレス・GPC・localStorage・Cookie と、タグを足す <head>。
function browser({ host = ANALYTICS_HOST, saved = null, gpc = false, storage = true, search = '', hash = '#song=song-1116329&tone=calm&kw=2' } = {}) {
  const store = new Map(saved ? [[CHOICE_KEY, saved]] : []);
  const listeners = {};
  const scripts = [];
  const cookieWrites = [];
  let cookies = ['_ga=GA1.1.123.456', `${COOKIE}=GS2.1.s1`, 'other=1'];
  const win = {
    location: { hostname: host, origin: `https://${host}`, pathname: '/', search, hash, href: `https://${host}/${search}${hash}` },
    navigator: { globalPrivacyControl: gpc },
    localStorage: {
      getItem(key) { if (!storage) throw new Error('blocked'); return store.has(key) ? store.get(key) : null; },
      setItem(key, value) { if (!storage) throw new Error('blocked'); store.set(key, String(value)); }
    },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }
  };
  const doc = {
    createElement(tag) { return { tag }; },
    head: { append(element) { scripts.push(element); } },
    get cookie() { return cookies.join('; '); },
    set cookie(value) {
      cookieWrites.push(value);
      const name = value.split('=')[0];
      if (/Max-Age=0/.test(value)) cookies = cookies.filter(cookie => cookie.split('=')[0] !== name);
    }
  };
  return {
    win, doc, store, scripts, cookieWrites,
    analytics: createAnalytics(win, doc),
    calls: () => (win.dataLayer || []).map(entry => Array.from(entry)),
    fire: (type, event) => (listeners[type] || []).forEach(fn => fn(event)),
    cookies: () => cookies
  };
}

test('the tag is the Google Analytics 4 property chosen by the operator, without advertising features', () => {
  assert.equal(MEASUREMENT_ID, 'G-FGRF903WWZ');
  assert.equal(ANALYTICS_HOST, 'toma-oto-mikuji.pages.dev');
  assert.equal(TAG_URL, 'https://www.googletagmanager.com/gtag/js?id=G-FGRF903WWZ');
  assert.equal(COOKIE_DAYS, 365);
  assert.deepEqual({ ...TAG_CONFIG }, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: 365 * 24 * 60 * 60,
    cookie_flags: 'SameSite=Lax;Secure'
  });
  assert.deepEqual({ ...CONSENT }, { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
});

test('only the public site loads the tag: never the previews, a local server or a lookalike host', () => {
  for (const host of ['localhost', '127.0.0.1', 'pr-40.toma-oto-mikuji.pages.dev', '1a2b3c4d.toma-oto-mikuji.pages.dev', 'toma-oto-mikuji.pages.dev.example.com']) {
    const b = browser({ host });
    b.analytics.start();
    b.analytics.screenView('トップ');
    b.analytics.event('listen_youtube', { song, place: '結果' });
    b.analytics.event('quiz_answer', answered);
    assert.equal(b.scripts.length, 0, host);
    assert.equal(b.win.dataLayer, undefined, host);
    assert.equal(b.cookieWrites.length, 0, host);
  }
});

test('on the public site the tag loads once, set up before the first screen is sent', () => {
  const b = browser();
  b.analytics.start();
  b.analytics.screenView('トップ');
  b.analytics.screenView('質問1');
  assert.equal(b.scripts.length, 1);
  assert.deepEqual(b.scripts[0], { tag: 'script', async: true, src: TAG_URL });
  const calls = b.calls();
  // 設定は js より前に set で渡す（Google のタグは読み込まれると自分で設定を済ませ、あとの config の設定を使わないため）。
  assert.deepEqual(calls[0], ['consent', 'default', { ...CONSENT }]);
  assert.deepEqual(calls[1], ['set', { ...TAG_CONFIG, page_location: SITE }]);
  assert.equal(calls[2][0], 'js');
  assert.deepEqual(calls[3], ['config', MEASUREMENT_ID, { ...TAG_CONFIG, page_location: SITE }]);
  assert.deepEqual(calls.slice(4), [
    ['set', { page_title: 'トップ', page_location: SITE }],
    ['event', 'page_view', { page_title: 'トップ', page_location: SITE }],
    ['set', { page_title: '質問1', page_location: SITE }],
    ['event', 'page_view', { page_title: '質問1', page_location: SITE }]
  ]);
});

test('screens and events carry only the screen, the song title, the place, the share method and the chosen answer', () => {
  const b = browser();
  b.analytics.start();
  b.analytics.screenView('結果：誓い', song);
  b.analytics.event('listen_youtube', { song, place: '結果' });
  b.analytics.event('share', { song, place: '結果', method: 'リンクをコピー' });
  b.analytics.event('view_song_list', { place: 'トップ' });
  b.analytics.event('quiz_answer', answered);
  b.analytics.event('unknown_event', { song, place: '結果' });
  b.analytics.event('toString', { song });
  assert.deepEqual(b.calls().slice(4), [
    ['set', { page_title: '結果：誓い', page_location: SITE }],
    ['event', 'page_view', { page_title: '結果：誓い', page_location: SITE, song_title: '誓い' }],
    ['event', 'listen_youtube', { song_title: '誓い', place: '結果' }],
    ['event', 'share', { song_title: '誓い', place: '結果', method: 'リンクをコピー' }],
    ['event', 'view_song_list', { place: 'トップ' }],
    ['event', 'quiz_answer', { question: '質問1：今のあなたは、どんな気分？', answer: 'ちょっと、ひと休みしたい' }]
  ]);
  // 共有リンクの # のあと（曲・テーマ・ことばの番号）は送らない。キャンペーンの印（? のあと）は残す。
  assert.doesNotMatch(JSON.stringify(b.calls()), /#|tone|calm|kw=/);
  const campaign = browser({ search: '?utm_source=x' });
  campaign.analytics.start();
  campaign.analytics.screenView('トップ');
  assert.equal(campaign.calls().at(-1)[2].page_location, `${SITE}?utm_source=x`);
});

test('a browser that chose off, or sends Global Privacy Control, loads nothing and keeps no analytics cookies', () => {
  for (const options of [{ saved: 'off' }, { gpc: true }]) {
    const b = browser(options);
    b.analytics.start();
    b.analytics.screenView('トップ');
    b.analytics.event('listen_official', { song, place: '結果' });
    b.analytics.event('quiz_answer', answered);
    assert.equal(b.scripts.length, 0);
    assert.equal(b.win.dataLayer, undefined);
    assert.deepEqual(b.cookies(), ['other=1']);
  }
  assert.deepEqual(browser({ saved: 'off' }).analytics.choice(), { on: false, by: 'user' });
  assert.deepEqual(browser({ gpc: true }).analytics.choice(), { on: false, by: 'gpc' });
  assert.deepEqual(browser().analytics.choice(), { on: true, by: 'default' });
  // GPC を送っていても、ボタンでオンを選んだブラウザーでは読み込む。
  const chosen = browser({ gpc: true, saved: 'on' });
  assert.deepEqual(chosen.analytics.choice(), { on: true, by: 'user' });
  chosen.analytics.start();
  assert.equal(chosen.scripts.length, 1);
});

test('turning analytics off stops sending at once and removes the cookies, also those on the site domain', () => {
  const b = browser();
  b.analytics.start();
  b.analytics.screenView('トップ');
  assert.equal(b.analytics.setChoice(false), true);
  assert.equal(b.store.get(CHOICE_KEY), 'off');
  assert.equal(b.win[`ga-disable-${MEASUREMENT_ID}`], true);
  assert.deepEqual(b.cookies(), ['other=1']);
  for (const name of ['_ga', COOKIE]) {
    for (const domain of ['', '; domain=.toma-oto-mikuji.pages.dev', '; domain=.pages.dev']) {
      assert.ok(b.cookieWrites.includes(`${name}=; Max-Age=0; path=/${domain}`), `${name}${domain}`);
    }
  }
  const sent = b.calls().length;
  b.analytics.screenView('質問1');
  b.analytics.event('read_story', { song, place: '結果' });
  b.analytics.event('quiz_answer', answered);
  assert.equal(b.calls().length, sent);
  // オンにもどすと、いまの画面から送り直す。
  assert.equal(b.analytics.setChoice(true), true);
  b.analytics.sync();
  assert.equal(b.win[`ga-disable-${MEASUREMENT_ID}`], false);
  assert.deepEqual(b.calls().at(-1), ['event', 'page_view', { page_title: '質問1', page_location: SITE }]);
  assert.equal(b.scripts.length, 1);
});

test('another tab or the back button picks up a changed choice', () => {
  const b = browser();
  b.analytics.start();
  b.analytics.screenView('曲のページ：誓い', song);
  b.store.set(CHOICE_KEY, 'off');
  b.fire('storage', { key: 'toma-oto-video' });
  assert.equal(b.win[`ga-disable-${MEASUREMENT_ID}`], false);
  b.fire('storage', { key: CHOICE_KEY });
  assert.equal(b.win[`ga-disable-${MEASUREMENT_ID}`], true);
  b.store.set(CHOICE_KEY, 'on');
  b.fire('pageshow', { persisted: false });
  assert.equal(b.win[`ga-disable-${MEASUREMENT_ID}`], true);
  b.fire('pageshow', { persisted: true });
  assert.equal(b.win[`ga-disable-${MEASUREMENT_ID}`], false);
  assert.deepEqual(b.calls().at(-1), ['event', 'page_view', { page_title: '曲のページ：誓い', page_location: SITE, song_title: '誓い' }]);
});

test('when the browser cannot store the choice, the button is told so', () => {
  const b = browser({ storage: false });
  assert.equal(b.analytics.setChoice(false), false);
  assert.deepEqual(b.analytics.choice(), { on: true, by: 'default' });
});

test('the security policy adds only the hosts Google lists for Analytics without advertising features', () => {
  const csp = headers.match(/Content-Security-Policy:\s*(.+)/)[1];
  const directives = Object.fromEntries(csp.split(';').map(part => part.trim().split(/\s+/)).filter(([name]) => name).map(([name, ...values]) => [name, values]));
  assert.deepEqual(directives, {
    'default-src': ["'self'"],
    'script-src': ["'self'", 'https://www.googletagmanager.com'],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https://www.googletagmanager.com', 'https://*.google-analytics.com'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", 'https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.google.com'],
    'media-src': ["'self'", 'blob:'],
    'frame-src': ['https://www.youtube-nocookie.com'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'none'"],
    'frame-ancestors': ["'none'"]
  });
  assert.equal(new URL(TAG_URL).origin, directives['script-src'][1]);
});

test('the app sends the answers only as quiz_answer, never with the screens or links, and names only known events', () => {
  const calls = [...app.matchAll(/track(?:Screen|Event)\(([\s\S]*?)\);/g)].map(match => match[1]);
  assert.equal(calls.length, 9);
  for (const args of calls) assert.doesNotMatch(args, /answers|reason|theme|\.kw\b|keyword|hash/, args);
  assert.deepEqual(calls.filter(args => /answer/.test(args)), ["'quiz_answer', { question, answer }"]);
  const named = [
    ...[...app.matchAll(/trackEvent\('([a-z_]+)'/g)].map(match => match[1]),
    ...[...app.matchAll(/\['([a-z_]+)', song\]/g)].map(match => match[1]),
    ...Object.values(JSON.parse(app.match(/const LISTEN_EVENT = (\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":').replaceAll("'", '"'))),
    ...[...notebook.matchAll(/data-track="([a-z_]+)"/g)].map(match => match[1])
  ];
  assert.deepEqual([...new Set(named)].sort(), Object.keys(EVENTS).sort());
  assert.match(app, /^startAnalytics\(\);\nvoid init\(\);$/m);
  assert.ok(app.includes('<a href="/privacy/#analytics">プライバシーポリシー</a>'));
});

test('the answers are counted once, when the song is drawn, and not those given while the site promised not to send them', () => {
  const count = app.match(/function countAnswers\(\) \{\n([\s\S]*?)\n\}/)[1];
  assert.equal(count, [
    '  if (state.counted) return;',
    '  state.counted = true;',
    '  save();',
    "  for (const { question, answer } of answerLabels(state.answers)) trackEvent('quiz_answer', { question, answer });"
  ].join('\n'));
  // 数えるのは、抽選を始めたときだけ。「もう一曲、出会う」も同じ beginSpin を通るが、counted で止まる。
  assert.equal(app.match(/countAnswers\(\)/g).length, 2);
  assert.match(app, /function beginSpin\(\) \{(?:(?!\nfunction )[\s\S])*?\n  spinning = true;\n  countAnswers\(\);\n/);
  // はじめから選び直したら、新しい答えとして数える。
  assert.match(app, /function startQuiz\(\) \{(?:(?!\nfunction )[\s\S])*?answers: emptyAnswers\(\), counted: false,/);
  // 答えを数えるようになる前の画面の続き（counted がない）は、数えない。
  assert.ok(app.includes('const counted = cached.counted !== false;'));
  assert.match(app, /state = \{ \.\.\.state, \.\.\.cached, answers: normalizeAnswers\(cached\.answers\), counted, /);
});

test('the question screen says how the answers are used, or that they are not sent while analytics is off', () => {
  const [, on, off] = app.match(/const answerNote = \(\) => analyticsChoice\(\)\.on\n  \? '([^\n]+)'\n  : '([^\n]+)';\n/);
  const words = (markup) => markup.replace(/<[^>]+>/g, '');
  assert.equal(words(on), '選んだ答えは、Google アナリティクスで集計し、サイトをよりよくするために使います。くわしく・オフにする');
  assert.equal(words(off), 'アクセス解析がオフなので、選んだ答えは送りません。くわしく');
  for (const text of [on, off]) assert.ok(text.includes('<a href="/privacy/#analytics">'), text);
  const quiz = app.match(/function renderQuiz\(\) \{([\s\S]*?)\n\}/)[1];
  assert.ok(quiz.includes('<p class="answer-note" id="answer-note">${answerNote()}</p>'));
  // ポリシーのボタンで切り替えてもどったときも、いまの選択に合わせる。
  for (const type of ['pageshow', 'storage']) assert.ok(app.includes(`window.addEventListener('${type}', refreshAnswerNote);`), type);
});

test('the privacy policy explains the analytics, with the answers, and offers the switch', () => {
  assert.doesNotMatch(privacy, /Google Analyticsなどのアクセス解析や、広告配信のための追跡機能を組み込んでいません/);
  assert.deepEqual([...privacy.matchAll(/<h2><span>(\d+)<\/span>/g)].map(match => match[1]), ['01', '02', '03', '04', '05', '06', '07', '08']);
  // 「回答は送らない」と案内していたときの文が、ポリシーにも「この音みくじについて」にも残っていないこと。
  for (const page of [privacy, app]) {
    assert.doesNotMatch(page, /回答をサーバーへ送信することはありません|回答は送りません|ブラウザーの中で扱います|収集・保管する機能はありません/);
  }
  const section = privacy.match(/<section id="analytics">([\s\S]*?)<\/section>/)[1];
  const item = (name) => section.match(new RegExp(`<dt>${name}</dt>([\\s\\S]*?)</div>`))[1];
  assert.match(item('送る情報'), /<strong>質問への回答<\/strong>抽選したとき/);
  assert.doesNotMatch(item('送らない情報'), /回答|答え/);
  assert.match(section, /オフにすると、[^。]*質問への回答も送らなくなります。/);
  assert.match(privacy.match(/<section id="changes">([\s\S]*?)<\/section>/)[1], /質問で選ばれた答えを、アクセス解析で数えるようにしました。/);
  for (const text of ['Google アナリティクス', `_ga、${COOKIE}`, '1年', 'Global Privacy Control（GPC）', '質問への回答', '結果のテーマ', 'Google シグナル',
    'href="https://policies.google.com/technologies/partner-sites?hl=ja"', 'href="https://policies.google.com/privacy?hl=ja"',
    '<div class="analytics-choice" id="analytics-choice" hidden>']) {
    assert.ok(section.includes(text), text);
  }
  assert.ok(privacy.includes('<a href="#analytics">04 アクセス解析（Google アナリティクス）</a>'));
  assert.ok(privacy.includes('<dt>アクセス解析のオン・オフ</dt>'));
  assert.ok(privacy.includes('<script type="module" src="/privacy.mjs"></script>'));
});

test('the switch script on the privacy page parses', () => {
  for (const file of ['../dist/privacy.mjs', '../dist/analytics.mjs']) {
    execFileSync(process.execPath, ['--check', fileURLToPath(new URL(file, import.meta.url))]);
  }
});
