import test from 'node:test';
import assert from 'node:assert/strict';
import {checkTrustedLinks, readLinkInputs} from '../scripts/check-trusted-links.mjs';

const original = await readLinkInputs();
const copy = () => structuredClone(original);

test('current approved links and all 73 song destinations pass', () => {
  assert.deepEqual(checkTrustedLinks(copy()), {songs: 73});
});

test('another form on the same Google domain is rejected', () => {
  const input = copy();
  input.privacy = input.privacy.replace('https://forms.gle/Mmrmu9xTuYpot9Dz6', 'https://forms.gle/another-form');
  assert.throws(() => checkTrustedLinks(input), /お問い合わせフォーム/);
});

test('a lookalike host or another page for the beginners guide is rejected', () => {
  for (const replacement of ['https://toma-oshikatsubu.pages.dev.attacker.example/start/', 'https://toma-oshikatsubu.pages.dev/another-page/']) {
    const input = copy();
    input.notebook = input.notebook.replace('https://toma-oshikatsubu.pages.dev/start/', replacement);
    assert.throws(() => checkTrustedLinks(input), /はじめての方へ/);
  }
});

test('the live invitation keeps the approved shop, and no other destination can join it', () => {
  const local = copy();
  local.notebook = local.notebook.replace("import { LIVE_SHOP } from './engine.mjs';", "const LIVE_SHOP = { url: 'https://another-shop.thebase.in/' };");
  assert.throws(() => checkTrustedLinks(local), /LIVE_SHOP/);
  const literal = copy();
  literal.notebook = literal.notebook.replace('href="${LIVE_SHOP.url}"', 'href="https://pienipisara2.thebase.in/items/123456"');
  assert.throws(() => checkTrustedLinks(literal), /結果画面の下の案内/);
  const extra = copy();
  extra.notebook = extra.notebook.replace('</section>', '<a href="https://another-shop.thebase.in/">別の店</a></section>');
  assert.throws(() => checkTrustedLinks(extra), /承認済みのリンク先/);
});

test('the privacy policy links only the approved Google pages about Analytics and privacy', () => {
  const input = copy();
  input.privacy = input.privacy.replace('https://policies.google.com/technologies/partner-sites?hl=ja', 'https://policies.google.com/technologies/ads?hl=ja');
  assert.throws(() => checkTrustedLinks(input), /承認済みのリンク先/);
});

test('a changed Powered by destination is rejected', () => {
  for (const page of ['index', 'privacy', 'notFound', 'feedback']) {
    const input = copy();
    input[page] = input[page].replaceAll('https://toma-oshikatsubu.pages.dev/', 'https://toma-oshikatsubu.pages.dev/another-path');
    assert.throws(() => checkTrustedLinks(input), /Powered by/);
  }
});

test('all footer request links must keep the local feedback guide', () => {
  for (const page of ['index', 'privacy', 'notFound', 'feedback']) {
    for (const replacement of ['https://github.com/morikyun/toma-oto-mikuji/issues/new/choose', '/another-guide/']) {
      const input = copy();
      input[page] = input[page].replace('href="/feedback/"', `href="${replacement}"`);
      assert.throws(() => checkTrustedLinks(input), /フッターのご要望リンク/);
    }
  }
});

test('feedback forms reject another repository, changed template, and duplicate template', () => {
  const originalURL = 'https://github.com/morikyun/toma-oto-mikuji/issues/new?template=01-change.yml';
  for (const replacement of [
    originalURL.replace('/toma-oto-mikuji/', '/another-repo/'),
    originalURL.replace('01-change.yml', 'another-template.yml'),
    originalURL.replace('01-change.yml', '02-new-page.yml')
  ]) {
    const input = copy();
    input.feedback = input.feedback.replace(originalURL, replacement);
    assert.throws(() => checkTrustedLinks(input), /承認済みの6種類/);
  }
});

test('feedback guide rejects an extra unapproved GitHub destination', () => {
  const input = copy();
  input.feedback += '<a href="https://github.com/morikyun/another-repo/issues">依頼を見る</a>';
  assert.throws(() => checkTrustedLinks(input), /承認済みのリンク先/);
});

test('an extra unapproved artist link cannot hide beside an approved link', () => {
  const input = copy();
  input.app += '<a href="https://www.tunecore.co.jp/artists/another-artist">公式</a>';
  assert.throws(() => checkTrustedLinks(input), /承認済み/);
});

test('a different release or lyrics page on linkco.re is rejected', () => {
  const release = copy();
  release.songs[0].url = 'https://linkco.re/another-release?lang=ja';
  assert.throws(() => checkTrustedLinks(release), /公式配信・歌詞/);
  const lyrics = copy();
  lyrics.songs[0].lyricsUrl = lyrics.songs[1].lyricsUrl;
  assert.throws(() => checkTrustedLinks(lyrics), /公式配信・歌詞/);
});

test('an unreleased song cannot gain a release link or another lyrics page', () => {
  const index = original.songs.findIndex(song => song.id === 'song-hajimari');
  const release = copy();
  release.songs[index].url = 'https://linkco.re/another-release?lang=ja';
  assert.throws(() => checkTrustedLinks(release), /公式配信・歌詞/);
  const lyrics = copy();
  lyrics.songs[index].lyricsUrl = 'https://ameblo.jp/another-blog/entry-12918348917.html';
  assert.throws(() => checkTrustedLinks(lyrics), /公式配信・歌詞/);
});

test('videos must be the approved official videos of each song', () => {
  const songIndex = (id) => original.songs.findIndex(song => song.id === id);
  const another = copy();
  another.songs[songIndex('song-3274365')].videos[0].url = 'https://www.youtube.com/shorts/aaaaaaaaaaa';
  assert.throws(() => checkTrustedLinks(another), /公式YouTubeの動画/);
  const lookalike = copy();
  lookalike.songs[songIndex('song-garasu-no-rousha')].videos[0].url = 'https://www.youtube.com.attacker.example/watch?v=JsJOw_soyIc&t=64s';
  assert.throws(() => checkTrustedLinks(lookalike), /公式YouTubeの動画/);
  const moved = copy();
  moved.songs[songIndex('song-hajimari')].videos = structuredClone(original.songs[songIndex('song-garasu-no-rousha')].videos);
  assert.throws(() => checkTrustedLinks(moved), /公式YouTubeの動画/);
  const removed = copy();
  removed.songs[songIndex('song-3274365')].videos.pop();
  assert.throws(() => checkTrustedLinks(removed), /公式YouTubeの動画/);
});

test('fan videos must be the approved fan videos of each song', () => {
  const songIndex = (id) => original.songs.findIndex(song => song.id === id);
  const kanjin = songIndex('song-kanjin-kanwa');
  const another = copy();
  another.songs[kanjin].fanVideos[0].url = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';
  assert.throws(() => checkTrustedLinks(another), /ファンの動画/);
  const renamed = copy();
  renamed.songs[kanjin].fanVideos[0].channel = '別のチャンネル';
  assert.throws(() => checkTrustedLinks(renamed), /ファンの動画/);
  const moved = copy();
  moved.songs[songIndex('song-3274365')].fanVideos = structuredClone(original.songs[kanjin].fanVideos);
  assert.throws(() => checkTrustedLinks(moved), /ファンの動画/);
  const removed = copy();
  delete removed.songs[kanjin].fanVideos;
  assert.throws(() => checkTrustedLinks(removed), /ファンの動画/);
  const promoted = copy();
  promoted.songs[kanjin].videos.unshift({...original.songs[kanjin].fanVideos[0], kind: '動画'});
  assert.throws(() => checkTrustedLinks(promoted), /公式YouTubeの動画/);
});

test('videos listed only on the song page must be the approved ones and stay off the official list', () => {
  const songIndex = (id) => original.songs.findIndex(song => song.id === id);
  const hifumi = songIndex('song-1824960');
  const swapped = copy();
  swapped.songs[hifumi].moreVideos[0].url = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';
  assert.throws(() => checkTrustedLinks(swapped), /そのほかの動画/);
  const renamed = copy();
  renamed.songs[hifumi].moreVideos[1].channel = '別のチャンネル';
  assert.throws(() => checkTrustedLinks(renamed), /そのほかの動画/);
  const unlabeled = copy();
  delete unlabeled.songs[hifumi].moreVideos[1].channel;
  assert.throws(() => checkTrustedLinks(unlabeled), /そのほかの動画/);
  const moved = copy();
  moved.songs[songIndex('song-3274365')].moreVideos = structuredClone(original.songs[hifumi].moreVideos);
  assert.throws(() => checkTrustedLinks(moved), /そのほかの動画/);
  const removed = copy();
  delete removed.songs[hifumi].moreVideos;
  assert.throws(() => checkTrustedLinks(removed), /そのほかの動画/);
  const promoted = copy();
  const [old] = promoted.songs[hifumi].moreVideos.splice(0, 1);
  promoted.songs[hifumi].videos.unshift({url: old.url, title: old.title, kind: old.kind, start: old.start});
  assert.throws(() => checkTrustedLinks(promoted), /公式YouTubeの動画/);
});

test('the live shop for songs with nowhere to listen yet must stay the approved shop', () => {
  for (const replacement of ['https://pienipisara2.thebase.in/items/123456', 'https://another-shop.thebase.in/']) {
    const input = copy();
    input.engine = input.engine.replace("url: 'https://pienipisara2.thebase.in/'", `url: '${replacement}'`);
    assert.throws(() => checkTrustedLinks(input), /ライブに行く/);
  }
});

test('duplicate song IDs and unchecked new songs cannot bypass the catalog snapshot', () => {
  const duplicate = copy();
  duplicate.songs[1] = {...duplicate.songs[0]};
  assert.throws(() => checkTrustedLinks(duplicate), /重複/);
  const unknown = copy();
  unknown.songs[0].id = 'song-9999999';
  assert.throws(() => checkTrustedLinks(unknown), /未確認/);
});
