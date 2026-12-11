import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Approved public destinations as of 2026-12-12. Updating these requires the
// operator's confirmation; this check complements review, not access control.
const approved = {
  contact: 'https://forms.gle/Mmrmu9xTuYpot9Dz6',
  live: 'https://pienipisara2.thebase.in/',
  operator: 'https://toma-oshikatsubu.pages.dev/',
  start: 'https://toma-oshikatsubu.pages.dev/start/',
  feedbackReadme: 'https://github.com/morikyun/toma-oto-mikuji/blob/main/README.md',
  feedbackIssues: 'https://github.com/morikyun/toma-oto-mikuji/issues',
  toma: 'https://www.tunecore.co.jp/artists/tomasource?lang=ja',
  kamimusuhi: 'https://www.tunecore.co.jp/artists/kamimusuhi',
  cloudflarePrivacy: 'https://www.cloudflare.com/privacypolicy/',
  cloudflareCookies: 'https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/',
  googlePrivacy: 'https://policies.google.com/privacy?hl=ja'
};
const approvedFeedbackForms = [
  '01-change.yml', '02-new-page.yml', '03-problem.yml',
  '04-usability.yml', '05-feature.yml', '06-question.yml'
].map(template => `https://github.com/morikyun/toma-oto-mikuji/issues/new?template=${template}`);

// Exact song-to-release pairs prevent links to another artist on the same host.
const releases = [
  ['pSdF1XPm', [3274365, 3274369, 3274372, 3274374, 3274378, 3274380, 3274384, 3274386, 3274387]],
  ['Z6GsbBAA', [1804387, 1804431, 1804432, 1804436, 1804437, 1804439, 1804440, 1804442]],
  ['umD0nEaD', [2310402, 2310409, 2310411, 2310416, 2310417, 2310419, 2310420, 2310421]],
  ['TTZuMtpA', [2213371, 2213372, 2213374, 2213377]],
  ['fsf4azfq', [1690518, 1690541, 1690542, 1690546, 1690548]],
  ['Yy9NShVs', [1824960, 1824962, 1824965, 1824966, 1824968, 1824970]],
  ['8B4bBhFs', [4942742, 4943103, 4950000, 4950007, 4950022, 4950049]],
  ['NEu1EsFy', [1116329, 1116391, 1116395, 1116399, 1116405], false]
];

// Songs not on TuneCore yet: no release page, and the lyrics are published on the artists' blogs.
const unreleased = [
  ['garasu-no-rousha', 'tomasource/entry-12950401206'], // 硝子の籠舎
  ['megumu-uta', 'tomasource/entry-12950401647'], // 芽ぐむ歌
  ['odoru-hakobune', 'tomasource/entry-12950402183'], // 踊る箱舟
  ['chinkon-no-chizu', 'tomasource/entry-12950402740'], // 鎮魂の地図
  ['hoshi-musubu-kotonoha', 'tomasource/entry-12950403514'], // 星結ぶ言の葉
  ['hikari-no-yadorigi', 'tomasource/entry-12950403884'], // 光の宿り木
  ['souju-no-inori', 'tomasource/entry-12950404877'], // 蒼樹の祈り
  ['hoshiwatari-no-uta', 'tomasource/entry-12950405631'], // 星渡りの歌
  ['utsurou-minori-no-naka-de', 'tomasource/entry-12950406055'], // 移ろう実りの中で
  ['chi-no-kioku', 'tomasource/entry-12975883438'], // 地の記憶
  ['kanjin-kanwa', 'zhenxizhenhua/entry-12825642313'], // 閑人閑話
  ['hajimari', 'zhenxizhenhua/entry-12918348917'], // HAJIMARI
  ['one-with-love', 'tomasource/entry-12854869438'], // One with love
  ['all-need-tough-soul', 'tomasource/entry-12854870956'], // All need tough soul
  ['cute-and-thrill', 'tomasource/entry-12854872375'], // Cute and thrill
  ['dancing-of-grace', 'tomasource/entry-12854874061'], // Dancing of grace
  ['floating-in-sunlit-haze', 'tomasource/entry-12854875012'], // Floating in sunlit haze
  ['bask-in-radiant-dawn', 'tomasource/entry-12854877469'], // Bask in radiant dawn
  ['walk-on-lonely-forest', 'tomasource/entry-12856002932'] // Walk on lonely forest
];

// Official videos on 總水とおま's YouTube channel, as paths after https://www.youtube.com/.
const approvedVideos = new Map([
  ['song-3274365', ['shorts/ofys5u9d6dg', 'shorts/zAKTSYt9hwU', 'shorts/pArR_O5q8nA']], // 隠の劫火
  ['song-3274369', ['shorts/r149nmE2Xq8', 'shorts/KmM5DKbEXpA', 'shorts/VLznbIdmbLk']], // 旅する星
  ['song-3274372', ['shorts/b3lFrZ1UFpw', 'shorts/LbQhX58ZRlY']], // 天つ空
  ['song-3274374', ['shorts/CbEvsU_JBeI']], // 謎と鍵
  ['song-3274378', ['shorts/xDJDjGY2SNQ', 'shorts/_x56T85iDwg']], // 愛する虹へ
  ['song-3274380', ['shorts/rsLnZ7l45rc']], // 双生の丘
  ['song-3274384', ['shorts/Luoohrc-fUI', 'shorts/BLLqrjWdlMY', 'shorts/UN_bwkY9zfQ']], // 片道の約束
  ['song-3274386', ['shorts/RMqnrqUD__s', 'shorts/0w9ja5u-IoM', 'shorts/K3HEjgfPVSw']], // 青の予感
  ['song-3274387', ['shorts/5r6FTxjSjto', 'shorts/ZyNxuN72Bq0']], // それでもぼくらは種をまく
  ['song-1804431', ['shorts/ecMsd6cFQ94']], // 蕾
  ['song-1804432', ['shorts/GFgNHCwjzuk']], // 澪標
  ['song-1804439', ['shorts/2smOU2OrLDM']], // 無垢なる獣
  ['song-2310409', ['shorts/000DNLRfv6E', 'shorts/i3jGC2CHzJM']], // 静熱
  ['song-2310411', ['shorts/o6ZE6Df4QMw']], // 天使の証明
  ['song-2310416', ['shorts/zqrasf6X68E']], // 他人探し
  ['song-2310421', ['shorts/XuKhuHnPimM']], // 幸わう國
  ['song-2213374', ['shorts/COgpyxGlbtE']], // 猫と浪漫
  ['song-1116329', ['shorts/DlZntUGNZcM', 'shorts/pJ6ZfPzTz90']], // 誓い
  ['song-1116399', ['shorts/d6njNkEMbfA']], // 継がれる想い
  ['song-garasu-no-rousha', ['watch?v=JsJOw_soyIc&t=64s']], // 硝子の籠舎
  ['song-megumu-uta', ['shorts/HXiATxTcevw']], // 芽ぐむ歌
  ['song-odoru-hakobune', ['shorts/A8XJApOg8IM']], // 踊る箱舟
  ['song-chinkon-no-chizu', ['shorts/nmsG0aTVSfM']], // 鎮魂の地図
  ['song-hoshi-musubu-kotonoha', ['shorts/mktGnhQ_Cf0']], // 星結ぶ言の葉
  ['song-hikari-no-yadorigi', ['watch?v=wAI1tNwWLdo&t=180s']], // 光の宿り木
  ['song-souju-no-inori', ['watch?v=wAI1tNwWLdo&t=110s']], // 蒼樹の祈り
  ['song-hoshiwatari-no-uta', ['watch?v=JsJOw_soyIc&t=139s']], // 星渡りの歌
  ['song-utsurou-minori-no-naka-de', ['watch?v=EIWO1oCSVyw&t=144s']], // 移ろう実りの中で
  ['song-chi-no-kioku', ['shorts/GMOQs95QVq4']], // 地の記憶
  ['song-kanjin-kanwa', ['shorts/Y1ibwDaFHeI']], // 閑人閑話
  ['song-one-with-love', ['shorts/5EKxeY28nQc', 'shorts/K2maTFA02x0', 'watch?v=bDSRfhUJFoM&t=178s']], // One with love
  ['song-all-need-tough-soul', ['watch?v=bDSRfhUJFoM&t=224s']], // All need tough soul
  ['song-cute-and-thrill', ['watch?v=bDSRfhUJFoM&t=299s']], // Cute and thrill
  ['song-dancing-of-grace', ['watch?v=bDSRfhUJFoM']], // Dancing of grace
  ['song-floating-in-sunlit-haze', ['shorts/a8d00ArCTvE', 'watch?v=bDSRfhUJFoM&t=343s']], // Floating in sunlit haze
  ['song-bask-in-radiant-dawn', ['watch?v=bDSRfhUJFoM&t=137s']], // Bask in radiant dawn
  ['song-walk-on-lonely-forest', ['watch?v=bDSRfhUJFoM&t=71s']] // Walk on lonely forest
]);
const approvedSongs = new Map([
  ...releases.flatMap(([release, ids, lyrics = true]) => ids.map(id => [
    `song-${id}`, {
      url: `https://linkco.re/${release}?lang=ja`,
      lyricsUrl: lyrics ? `https://linkco.re/${release}/songs/${id}/lyrics?lang=ja` : null
    }
  ])),
  ...unreleased.map(([slug, entry]) => [`song-${slug}`, {url: null, lyricsUrl: `https://ameblo.jp/${entry}.html`}])
]);

function anchors(source) {
  return [...source.matchAll(/<a\b([^>]*?)>/gs)].map(([, attributes]) => ({
    href: attributes.match(/\bhref\s*=\s*(["'])(.*?)\1/s)?.[2],
    classes: (attributes.match(/\bclass\s*=\s*(["'])(.*?)\1/s)?.[2] || '').split(/\s+/)
  }));
}

function objectURL(source, name) {
  const object = source.match(new RegExp(`export\\s+const\\s+${name}\\s*=\\s*\\{([^}]+)\\}`, 's'))?.[1];
  return object?.match(/\burl\s*:\s*(['"])(.*?)\1/s)?.[2];
}

function checkStaticLinks(source, allowed, label) {
  for (const {href} of anchors(source)) {
    if (!href || href.startsWith('${')) continue;
    if (href.startsWith('#') || (href.startsWith('/') && !href.startsWith('//'))) continue;
    assert.ok(allowed.includes(href), `${label}: 承認済みのリンク先と一致しません。運営者に確認してください。`);
  }
}

export function checkTrustedLinks({index, privacy, notFound, feedback, notebook, app, engine, songs}) {
  const contact = anchors(privacy).filter(link => link.classes.includes('privacy-contact-link'));
  assert.deepEqual(contact.map(link => link.href), [approved.contact], 'お問い合わせフォームの変更には運営者の確認が必要です。');
  for (const [label, source] of [['トップ', index], ['プライバシー', privacy], ['404', notFound], ['ご要望', feedback]]) {
    const footer = source.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1] || '';
    const powered = footer.match(/<p\b[^>]*class=["']footer-powered["'][^>]*>([\s\S]*?)<\/p>/)?.[1] || '';
    assert.deepEqual(anchors(powered).map(link => link.href), [approved.operator], `${label}: Powered byの変更には運営者の確認が必要です。`);
    const feedbackLinks = anchors(footer).filter(link => link.classes.includes('footer-feedback'));
    assert.deepEqual(feedbackLinks.map(link => link.href), ['/feedback/'], `${label}: フッターのご要望リンクはサイト内の案内ページにしてください。`);
  }
  const formLinks = anchors(feedback).filter(link => link.classes.includes('feedback-form-link'));
  assert.deepEqual(formLinks.map(link => link.href).sort(), [...approvedFeedbackForms].sort(), 'ご要望フォームは承認済みの6種類のURLと一致する必要があります。');
  // 結果画面の下の案内（dist/notebook.mjs）：ライブは「ライブに行く」と同じ LIVE_SHOP、もう一つは推し活部の「はじめての方へ」。
  assert.equal(objectURL(notebook, 'OSHIKATSU_START'), approved.start, '推し活部の「はじめての方へ」の案内先の変更には運営者の確認が必要です。');
  assert.match(notebook, /import\s*\{[^}]*\bLIVE_SHOP\b[^}]*\}\s*from\s*['"]\.\/engine\.mjs['"]/, 'ライブの案内先は、engine.mjs の LIVE_SHOP を使ってください。');
  assert.ok(!/\b(?:const|let|var|function|class)\s+LIVE_SHOP\b/.test(notebook), 'ライブの案内先は、engine.mjs の LIVE_SHOP を使ってください。');
  assert.deepEqual(anchors(notebook).map(link => link.href).filter(href => href?.startsWith('${')), ['${LIVE_SHOP.url}', '${OSHIKATSU_START.url}'],
    '結果画面の下の案内は、承認済みのライブの案内先と「はじめての方へ」だけにしてください。');
  assert.equal(objectURL(engine, 'LIVE_SHOP'), approved.live, '「ライブに行く」の案内先の変更には運営者の確認が必要です。');
  assert.ok(anchors(index).some(link => link.href === approved.toma), '公式配信一覧のリンクが見つかりません。');
  for (const url of [approved.toma, approved.kamimusuhi]) {
    assert.ok(anchors(app).some(link => link.href === url), '公式アーティストのリンクが見つかりません。');
  }
  checkStaticLinks(index, [approved.operator, approved.toma], 'トップ');
  checkStaticLinks(app, [approved.toma, approved.kamimusuhi], '音みくじ');
  checkStaticLinks(privacy, [approved.contact, approved.operator, approved.cloudflarePrivacy, approved.cloudflareCookies, approved.googlePrivacy], 'プライバシー');
  checkStaticLinks(notFound, [approved.operator], '404');
  checkStaticLinks(feedback, [approved.operator, approved.feedbackReadme, approved.feedbackIssues, ...approvedFeedbackForms], 'ご要望');
  checkStaticLinks(notebook, [approved.live, approved.start], 'ライブ・はじめての方へ');

  assert.ok(Array.isArray(songs), '楽曲カタログが配列ではありません。');
  assert.equal(songs.length, approvedSongs.size, '楽曲の追加・削除には承認済みリンク一覧の確認が必要です。');
  assert.equal(new Set(songs.map(song => song.id)).size, songs.length, '楽曲IDが重複しています。');
  for (const song of songs) {
    const expected = approvedSongs.get(song.id);
    assert.ok(expected, '未確認の楽曲IDです。運営者に確認してください。');
    assert.deepEqual({url: song.url, lyricsUrl: song.lyricsUrl}, expected, `${song.id}: 公式配信・歌詞ページの変更には運営者の確認が必要です。`);
    const videos = song.videos ?? [];
    assert.ok(Array.isArray(videos), `${song.id}: 動画の一覧が配列ではありません。`);
    assert.deepEqual(videos.map(video => video?.url), (approvedVideos.get(song.id) || []).map(path => `https://www.youtube.com/${path}`),
      `${song.id}: 公式YouTubeの動画の変更には運営者の確認が必要です。`);
  }
  return {songs: songs.length};
}

export async function readLinkInputs(root = fileURLToPath(new URL('../', import.meta.url))) {
  const read = path => fs.readFile(new URL(path, pathToFileURL(`${root.replace(/\/$/, '')}/`)), 'utf8');
  const [index, privacy, notFound, feedback, notebook, app, engine, catalog] = await Promise.all([
    read('dist/index.html'), read('dist/privacy/index.html'), read('cloudflare/404.html'),
    read('dist/feedback/index.html'),
    read('dist/notebook.mjs'), read('dist/app.mjs'), read('dist/engine.mjs'), read('dist/songs.json')
  ]);
  return {index, privacy, notFound, feedback, notebook, app, engine, songs: JSON.parse(catalog)};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = checkTrustedLinks(await readLinkInputs());
    console.log(`Approved contact, official links and ${result.songs} song destinations verified.`);
  } catch (error) {
    // Assertion diffs contain the altered URL, so print only the review instruction.
    console.error(error instanceof Error ? error.message.split('\n')[0] : 'Trusted link check failed.');
    process.exitCode = 1;
  }
}
