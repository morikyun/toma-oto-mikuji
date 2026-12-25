import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// 検索での見え方を調べる Google Search Console（サーチコンソール）のための設定。
const dist = new URL('../dist/', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, dist), 'utf8');
const SITE = JSON.parse(read('../cloudflare/config.json')).siteUrl;
// Search Console が示した、サイトの持ち主の目印。ページを見る人ならだれでも読める文字で、秘密ではない。
const VERIFICATION = 'rC1CBrxnXcW5fzvT1rMnQpCc8ryxiDiS19hIsE2tQrU';

test('トップページの head に、Search Console の目印が1つだけある', () => {
  const index = read('index.html');
  assert.deepEqual([...index.matchAll(/<meta\b[^>]*google-site-verification[^>]*>/g)].map(match => match[0]),
    [`<meta name="google-site-verification" content="${VERIFICATION}">`],
    'Search Console の目印です。消したり変えたりすると、所有者の確認が外れます。');
  assert.ok(index.indexOf('google-site-verification') < index.indexOf('</head>'), '目印は <head> の中に置いてください。');
});

test('サイトマップは、いまあるページをすべて、本番のアドレスで並べる', () => {
  // dist/ と、その下の index.html があるフォルダー。ページを足したら、dist/sitemap.xml にも足す。
  const folders = fs.readdirSync(dist, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(new URL(`${entry.name}/index.html`, dist)))
    .map(entry => `${entry.name}/`);
  const pages = ['', ...folders];
  const sitemap = read('sitemap.xml');
  assert.ok(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(match => match[1]).sort(), pages.map(path => SITE + path).sort());
  // 検索に出さない設定（noindex）のページは、サイトマップに並べない。
  for (const path of pages) assert.doesNotMatch(read(`${path}index.html`), /<meta\b[^>]*noindex/i, `${path || 'トップ'} に noindex があります。`);
});
