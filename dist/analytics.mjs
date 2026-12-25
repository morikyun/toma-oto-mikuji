// アクセス解析（Google アナリティクス 4）。
// ・本番のアドレス（toma-oto-mikuji.pages.dev）でだけ、Google のタグ（gtag.js）を読み込む。確認用サイトや手元では読み込まない。
// ・プライバシーポリシーのボタンでオフにしたブラウザーと、Global Privacy Control（GPC）を送っているブラウザー
//   （ボタンでオンを選んだ場合を除く）では読み込まない。
// ・送るのは、開いた画面の名前・表示した曲の名前・押したリンクやボタンの種類と、抽選したときに質問ごとに選ばれていた答えだけ。
//   結果のテーマ・共有リンクの # のあと（曲・テーマ・ことばの番号）は送らない。
// ・広告のための機能（Google シグナル・広告のパーソナライズ・広告用の Cookie）は使わない。
// 送る中身や送り先を変えるときは、プライバシーポリシーの「アクセス解析」と、cloudflare/_headers の Content-Security-Policy も直す。

export const MEASUREMENT_ID = 'G-FGRF903WWZ';
export const ANALYTICS_HOST = 'toma-oto-mikuji.pages.dev';
export const TAG_URL = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
// このブラウザーでの選択（'on' / 'off'）を localStorage に残すときの名前。
export const CHOICE_KEY = 'toma-oto-analytics';
// Google アナリティクスの Cookie の有効期限：最後に音みくじを開いた日から1年。
export const COOKIE_DAYS = 365;
export const TAG_CONFIG = Object.freeze({
  // 音みくじは1つのページの中で画面が切り替わるので、ページを開いたときの自動の送信は止め、画面ごとに送る。
  send_page_view: false,
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
  cookie_expires: COOKIE_DAYS * 24 * 60 * 60,
  cookie_flags: 'SameSite=Lax;Secure'
});
// 広告のための保存と送信は、はじめから断っておく（同意モード）。アクセス解析の Cookie だけを使う。
export const CONSENT = Object.freeze({ ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
// 数えるできごと（Google アナリティクスのイベント名と、どのボタン・リンク・答えか）。ここにないものは送らない。
export const EVENTS = Object.freeze({
  listen_youtube: '「YouTubeで聴く」・曲の一覧の「YouTube」',
  listen_official: '「公式配信で聴く」・曲の一覧の「聴く」',
  go_live: '「ライブに行く」・曲の一覧の「ライブ」・結果の下のチケットの案内',
  read_story: '「物語を読む」',
  watch_story_video: 'ファンの方の物語の映像（「映像で見る」）',
  open_start_guide: 'TOMA推し活部の「はじめての方へ」',
  view_song_list: '曲の一覧（「楽曲をみる」など）を開く',
  share: '「リンクをコピー」「カード画像を保存」',
  quiz_answer: '音みくじの質問で選ばれた答え（抽選したときに、質問ごとに1回）'
});

// win・doc は、ブラウザーでは window・document（テストでは作り物を渡す）。
export function createAnalytics(win, doc) {
  const disableKey = `ga-disable-${MEASUREMENT_ID}`;
  let loaded = false;
  // いま開いている画面（あとからオンにしたとき、この画面から送るため）。
  let screen = null;

  const storage = {
    get() { try { return win.localStorage.getItem(CHOICE_KEY); } catch { return null; } },
    set(value) { try { win.localStorage.setItem(CHOICE_KEY, value); return win.localStorage.getItem(CHOICE_KEY) === value; } catch { return false; } }
  };
  const onSite = () => win.location?.hostname === ANALYTICS_HOST;

  // このブラウザーでの選択。ボタンで選んでいればそれ、選んでいなければ GPC を送っているときだけオフ。
  function choice() {
    const saved = storage.get();
    if (saved === 'on' || saved === 'off') return { on: saved === 'on', by: 'user' };
    if (win.navigator?.globalPrivacyControl === true) return { on: false, by: 'gpc' };
    return { on: true, by: 'default' };
  }
  const active = () => onSite() && choice().on;

  // Google のタグへの指示は、arguments のまま dataLayer に積む（gtag.js の決まり）。
  function gtag() { win.dataLayer.push(arguments); }

  // ページの場所：# のあと（共有リンクの曲・テーマ・ことばの番号）を除いたアドレス。
  function pageLocation() {
    const { origin, pathname, search } = win.location;
    return `${origin}${pathname}${search}`;
  }

  function load() {
    win[disableKey] = false;
    if (loaded) return;
    loaded = true;
    win.dataLayer = win.dataLayer || [];
    // Google のタグは、読み込まれた時点で自分で設定を済ませ、あとの config を重複として使わない。
    // そのままでは、ページを開いたときのページビューが送られ、Cookie の期限も既定の2年になる。
    // そこで、設定は js より前に set で渡しておく（config にも同じ設定を渡す）。
    const settings = { ...TAG_CONFIG, page_location: pageLocation() };
    gtag('consent', 'default', { ...CONSENT });
    gtag('set', settings);
    gtag('js', new Date());
    gtag('config', MEASUREMENT_ID, settings);
    const script = doc.createElement('script');
    script.async = true;
    script.src = TAG_URL;
    doc.head.append(script);
  }

  // Google アナリティクスの Cookie（_ga・_ga_…）を消す。サイトのアドレスと、その上の階層に付いたものも。
  function removeCookies() {
    const names = String(doc.cookie || '').split(';').map(part => part.split('=')[0].trim()).filter(name => /^_ga(_|$)/.test(name));
    const labels = String(win.location?.hostname || '').split('.');
    const domains = [''];
    for (let i = 0; i < labels.length - 1; i++) domains.push(`; domain=.${labels.slice(i).join('.')}`);
    for (const name of names) for (const domain of domains) doc.cookie = `${name}=; Max-Age=0; path=/${domain}`;
  }

  // 送るのを止めて、Cookie を消す。
  function stop() {
    if (loaded) win[disableKey] = true;
    removeCookies();
  }

  function sendScreen() {
    const params = { page_title: screen.title, page_location: pageLocation() };
    // 画面のあとに送るできごと（スクロールや、外部サイトへのリンクなど）も、この画面のものとして数える。
    gtag('set', params);
    gtag('event', 'page_view', screen.song ? { ...params, song_title: screen.song } : params);
  }

  // 選択を読み直す：オフなら送るのを止めて Cookie を消す。オンにもどったら、いまの画面から送る。
  function sync() {
    if (!onSite()) return;
    if (!choice().on) { stop(); return; }
    const resumed = !loaded || win[disableKey] === true;
    load();
    if (resumed && screen) sendScreen();
  }

  return {
    choice,
    sync,
    // ページを開いたときに1回呼ぶ。オンなら Google のタグを読み込み、オフなら残っていた Cookie を消す。
    start() {
      if (!onSite()) return;
      if (choice().on) load();
      else removeCookies();
      // ほかのタブでボタンを押したとき・「戻る」でこのページにもどったときは、選択を読み直す。
      win.addEventListener('storage', event => { if (event.key === CHOICE_KEY || event.key === null) sync(); });
      win.addEventListener('pageshow', event => { if (event.persisted) sync(); });
    },
    // 開いた画面。title は画面の名前（曲の画面は「結果：曲名」など）、song は表示した曲。
    screenView(title, song = null) {
      screen = { title: String(title), song: song?.title ? String(song.title) : null };
      if (!active()) return;
      load();
      sendScreen();
    },
    // 押されたリンクやボタン・選ばれた答え。name は EVENTS のどれか。song は曲、place は押された画面、method はシェアのしかた。
    // question と answer は、quiz_answer の質問と、選ばれた答えの言葉。
    event(name, { song = null, place = null, method = null, question = null, answer = null } = {}) {
      if (!Object.prototype.hasOwnProperty.call(EVENTS, name) || !active()) return;
      load();
      const params = {};
      if (song?.title) params.song_title = String(song.title);
      if (place) params.place = String(place);
      if (method) params.method = String(method);
      if (question) params.question = String(question);
      if (answer) params.answer = String(answer);
      gtag('event', name, params);
    },
    // プライバシーポリシーのボタンから。保存できたら true。オフにしたときは、このページでの送信も止めて Cookie を消す。
    setChoice(on) {
      const saved = storage.set(on ? 'on' : 'off');
      if (!on) stop();
      return saved;
    }
  };
}

const analytics = typeof window === 'undefined' ? null : createAnalytics(window, document);
export const startAnalytics = () => analytics?.start();
export const trackScreen = (title, song) => analytics?.screenView(title, song);
export const trackEvent = (name, details) => analytics?.event(name, details);
export const analyticsChoice = () => analytics?.choice() ?? { on: false, by: 'default' };
export const setAnalyticsChoice = (on) => analytics?.setChoice(on) ?? false;
