import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EMBED_ORIGIN, TOP_VIDEOS, backdropVideo, topBackdrop, songBackdrop, embedURL, listenLinks } from '../dist/engine.mjs';

const songs = JSON.parse(fs.readFileSync(new URL('../dist/songs.json', import.meta.url), 'utf8'));
const headers = fs.readFileSync(new URL('../cloudflare/_headers', import.meta.url), 'utf8');
const byTitle = (title) => songs.find(song => song.title === title);

test('the top page uses only the eight official videos chosen by the operator', () => {
  assert.deepEqual(TOP_VIDEOS.map(video => video.id), [
    'bDSRfhUJFoM', 'EIWO1oCSVyw', 'wAI1tNwWLdo', 'JsJOw_soyIc',
    '1O27RSqRLdw', 'AY4UO54mvi0', 'Wn4g3jd9D8c', 'V5GIb8-3rF8'
  ]);
  assert.ok(TOP_VIDEOS.every(video => /Digest|Backstage/.test(video.title)));
  const picked = new Set([0, .13, .26, .38, .51, .63, .76, .9999999].map(random => topBackdrop(() => random).id));
  assert.equal(picked.size, 8);
  assert.deepEqual(topBackdrop(() => 0), { id: 'bDSRfhUJFoM', start: 0, portrait: false, title: TOP_VIDEOS[0].title, url: 'https://www.youtube.com/watch?v=bDSRfhUJFoM' });
});

test('results use the video they lead to, and songs without a video get no background', () => {
  assert.deepEqual(songBackdrop(byTitle('隠の劫火')), { id: 'pArR_O5q8nA', start: 0, portrait: true, title: byTitle('隠の劫火').videos[0].title, url: 'https://www.youtube.com/shorts/pArR_O5q8nA' });
  assert.deepEqual({ ...songBackdrop(byTitle('硝子の籠舎')), title: '' }, { id: 'Wn4g3jd9D8c', start: 275, portrait: false, title: '', url: 'https://www.youtube.com/watch?v=Wn4g3jd9D8c&t=275s' });
  assert.deepEqual(songBackdrop(byTitle('他人探し')), { id: 'zqrasf6X68E', start: 0, portrait: true, title: byTitle('他人探し').videos[0].title, url: 'https://www.youtube.com/shorts/zqrasf6X68E' });
  assert.deepEqual({ ...songBackdrop(byTitle('幸わう國')), title: '' }, { id: 'XuKhuHnPimM', start: 0, portrait: true, title: '', url: 'https://www.youtube.com/shorts/XuKhuHnPimM' });
  assert.deepEqual({ ...songBackdrop(byTitle('十六夜')), title: '' }, { id: 'y_VxWutXeuY', start: 17, portrait: false, title: '', url: 'https://www.youtube.com/watch?v=y_VxWutXeuY&t=17s' });
  assert.equal(songBackdrop(byTitle('HAJIMARI')), null);
  for (const song of songs) {
    const backdrop = songBackdrop(song);
    if (!song.videos.length) assert.equal(backdrop, null, song.title);
    else {
      const linked = listenLinks(song).find(link => link.video);
      assert.equal(backdrop.url, new URL((linked?.video || song.videos[0]).url).href, song.title);
    }
  }
  assert.equal(songs.filter(song => songBackdrop(song)).length, 67);
});

test('only official YouTube video URLs become a background', () => {
  for (const url of ['https://www.youtube.com.attacker.example/shorts/ofys5u9d6dg', 'http://www.youtube.com/shorts/ofys5u9d6dg',
    'https://www.youtube.com/@TomaSource/streams', 'https://www.youtube.com/watch?v=short', 'not a url']) {
    assert.equal(backdropVideo({ url, title: 'x', kind: 'ショート' }), null, url);
  }
});

test('the embed is muted, looping, privacy-enhanced and starts at the song', () => {
  const url = new URL(embedURL({ id: 'JsJOw_soyIc', start: 64 }, 'https://toma-oto-mikuji.pages.dev'));
  assert.equal(url.origin, EMBED_ORIGIN);
  assert.equal(url.pathname, '/embed/JsJOw_soyIc');
  for (const [key, value] of Object.entries({ autoplay: '1', mute: '1', loop: '1', playlist: 'JsJOw_soyIc', playsinline: '1', controls: '0', start: '64', enablejsapi: '1', origin: 'https://toma-oto-mikuji.pages.dev' })) {
    assert.equal(url.searchParams.get(key), value, key);
  }
  assert.equal(new URL(embedURL({ id: 'bDSRfhUJFoM', start: 0 })).searchParams.has('start'), false);
});

test('the security policy allows only the privacy-enhanced YouTube embed as a frame', () => {
  const csp = headers.match(/Content-Security-Policy:\s*(.+)/)[1];
  const directives = Object.fromEntries(csp.split(';').map(part => part.trim().split(/\s+/)).filter(([name]) => name).map(([name, ...values]) => [name, values]));
  assert.deepEqual(directives['frame-src'], ['https://www.youtube-nocookie.com']);
  assert.deepEqual(directives['default-src'], ["'self'"]);
  // スクリプトは、このサイトのものと Google アナリティクスのタグだけ（送り先などは tests/analytics.test.mjs）。
  assert.deepEqual(directives['script-src'], ["'self'", 'https://www.googletagmanager.com']);
  assert.deepEqual(directives['frame-ancestors'], ["'none'"]);
});
