import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeShareURL } from '../dist/engine.mjs';

const read = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
const songs = read('../dist/songs.json');
const catalog = read('../research/catalog.json');
const noteFiles = fs.readdirSync(new URL('../dist/notes/', import.meta.url)).filter(name => name.endsWith('.json'));
const KINDS = new Set(['ブログ', 'YouTube', '新月・満月配信']);
const HOSTS = new Set(['ameblo.jp', 'www.youtube.com']);
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const assertSourceLink = (url) => {
  const parsed = new URL(url);
  assert.equal(parsed.protocol, 'https:');
  assert.ok(HOSTS.has(parsed.hostname), `unexpected link host: ${url}`);
};

// Every song has lyrics commentary. Only released songs have a lyricist credit (from TuneCore);
// the lyricists of songs not released yet are not published, so none may be shown for them.
const released = (song) => Boolean(song.url);

// A YouTube link with the start position it names (shorts play from the beginning).
function checkVideo(song, video) {
  const url = new URL(video.url);
  assert.equal(url.origin, 'https://www.youtube.com');
  assert.ok(typeof video.title === 'string' && video.title.trim(), `${song.title}: video title`);
  if (video.kind === 'ショート') {
    assert.match(url.pathname, /^\/shorts\/[\w-]{11}$/);
    assert.equal(url.search, '');
    assert.equal(video.start, undefined);
  } else {
    assert.equal(video.kind, '動画');
    assert.equal(url.pathname, '/watch');
    assert.match(url.searchParams.get('v'), /^[\w-]{11}$/);
    const start = video.start ?? 0;
    assert.ok(Number.isInteger(start) && start >= 0, `${song.title}: video start`);
    assert.equal(url.searchParams.get('t'), start ? `${start}s` : null);
  }
}

test('the published catalog is the editing catalog plus generated keywords, lyricists and videos', () => {
  assert.equal(songs.length, catalog.length);
  songs.forEach((song, i) => {
    const { keywords, lyricist, videos, moreVideos, fanVideos, ...rest } = song;
    assert.deepEqual(rest, catalog[i]);
    assert.ok(Array.isArray(keywords) && keywords.length <= 5, `${song.title}: keywords`);
    assert.ok(keywords.every(word => typeof word === 'string' && word.trim() && word.length <= 20), `${song.title}: keyword text`);
    assert.equal(new Set(keywords).size, keywords.length);
    assert.ok(Array.isArray(lyricist) && lyricist.every(Boolean), `${song.title}: lyricist`);
    assert.ok(keywords.length >= 3, `${song.title}: keywords`);
    if (released(song)) assert.ok(lyricist.length >= 1, `${song.title}: lyricist`);
    else assert.deepEqual(lyricist, [], `${song.title}: no lyricist is published`);
    assert.ok(Array.isArray(videos), `${song.title}: videos`);
    assert.equal(new Set(videos.map(video => video.url)).size, videos.length);
    for (const video of videos) checkVideo(song, video);
    // Videos fans published on their own channels are kept apart from the official videos, only for songs that have them.
    if (fanVideos !== undefined) {
      assert.ok(Array.isArray(fanVideos) && fanVideos.length, `${song.title}: fanVideos`);
      for (const video of fanVideos) {
        assert.deepEqual(Object.keys(video), ['url', 'title', 'channel'], `${song.title}: fan video fields`);
        const url = new URL(video.url);
        assert.equal(url.origin, 'https://www.youtube.com');
        assert.match(`${url.pathname}${url.search}`, /^\/(watch\?v=|shorts\/)[\w-]{11}$/);
        assert.ok(video.title.trim() && video.channel.trim(), `${song.title}: fan video title and channel`);
        assert.ok(!videos.some(official => official.url === video.url), `${song.title}: a fan video is not an official video`);
      }
    }
    // Videos listed only under 「そのほかの動画」 (never the listen button): the same link rules as the official videos, whether
    // they are live footage and, for videos on channels other than 總水とおま's, the channel name.
    if (moreVideos !== undefined) {
      assert.ok(Array.isArray(moreVideos) && moreVideos.length, `${song.title}: moreVideos`);
      for (const video of moreVideos) {
        const fields = ['url', 'title', 'kind', 'live', ...('start' in video ? ['start'] : []), ...('channel' in video ? ['channel'] : [])];
        assert.deepEqual(Object.keys(video), fields, `${song.title}: more video fields`);
        assert.equal(typeof video.live, 'boolean');
        if ('channel' in video) assert.ok(typeof video.channel === 'string' && video.channel.trim(), `${song.title}: channel`);
        checkVideo(song, video);
        assert.ok(!videos.some(official => official.url === video.url), `${song.title}: listed once`);
      }
    }
  });
  assert.equal(songs.reduce((sum, song) => sum + song.videos.length, 0), 253);
  assert.equal(songs.reduce((sum, song) => sum + (song.moreVideos?.length ?? 0), 0), 18);
  assert.equal(songs.filter(song => song.moreVideos?.some(video => video.channel)).length, 8);
  assert.equal(songs.filter(song => !released(song) && song.videos.length).length, 19);
  assert.deepEqual(songs.filter(song => song.fanVideos).map(song => [song.title, song.fanVideos.length]), [['閑人閑話', 1], ['花の理', 1]]);
});

test('every song has one notes file whose keywords, commentary and links are usable', () => {
  assert.deepEqual(noteFiles.sort(), songs.map(song => `${song.id}.json`).sort());
  for (const song of songs) {
    const notes = read(`../dist/notes/${song.id}.json`);
    assert.equal(notes.id, song.id);
    assert.deepEqual(notes.keywords.map(k => k.word), song.keywords);
    assert.ok(notes.keywords.every(k => k.text && k.text.length > 10), `${song.title}: keyword notes`);
    assert.ok(notes.overview.every(p => typeof p === 'string' && p.trim()));
    assert.ok(notes.headline, `${song.title}: headline`);
    assert.ok(notes.overview.length >= 1, `${song.title}: overview`);
    for (const remark of notes.toma) {
      assert.ok(remark.text && remark.title && KINDS.has(remark.kind) && isDate(remark.date), `${song.title}: remark`);
      assertSourceLink(remark.url);
    }
    const dates = notes.mentions.map(m => m.date);
    assert.deepEqual(dates, [...dates].sort().reverse(), `${song.title}: mentions are newest first`);
    assert.equal(new Set(notes.mentions.map(m => m.url)).size, notes.mentions.length);
    for (const mention of notes.mentions) {
      assert.ok(mention.title && KINDS.has(mention.kind) && isDate(mention.date), `${song.title}: mention`);
      assertSourceLink(mention.url);
    }
  }
});

test('shared links carry the displayed keyword number only when there is one', () => {
  const base = 'https://example.pages.dev/?old=1#main';
  const params = (keyword) => new URLSearchParams(new URL(makeShareURL(base, songs[0].id, 'courage', keyword)).hash.slice(1));
  assert.equal(params(2).get('kw'), '2');
  assert.equal(params(0).get('kw'), '0');
  for (const keyword of [undefined, null, -1, 1.5, NaN, '2']) assert.equal(params(keyword).has('kw'), false);
  assert.equal(params(3).get('song'), songs[0].id);
  assert.equal(params(3).get('tone'), 'courage');
});
