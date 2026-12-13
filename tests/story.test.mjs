import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ISHTAR_STORY, ISHTAR_SERIES, songStory, listenLinks, catalogLinks, songBackdrop } from '../dist/engine.mjs';

const songs = JSON.parse(fs.readFileSync(new URL('../dist/songs.json', import.meta.url), 'utf8'));

// 「この曲の物語」の「物語を読む」の行き先：とおまさんの公式ブログ（アメブロ tomasource）の物語の記事だけ。
// 曲のID → 記事番号。行き先を変えるときは、運営者が元の記事を確かめてから、ここと dist/engine.mjs をそろえて直す。
const approvedStories = new Map([
  // 超次元トリッパー☆イシュタール「新章が始まる」
  ['song-megumu-uta', '12932817630'], // 第1話 芽ぐむ歌
  ['song-hoshiwatari-no-uta', '12933011129'], // 外伝 星渡りの歌
  ['song-souju-no-inori', '12933331301'], // 第2話 蒼樹の祈り
  ['song-hikari-no-yadorigi', '12933476243'], // 第3話 光の宿り木
  ['song-garasu-no-rousha', '12933946680'], // 第4話 硝子の籠舎
  ['song-hoshi-musubu-kotonoha', '12934158479'], // 第5話 星結ぶ言の葉
  ['song-utsurou-minori-no-naka-de', '12934420668'], // 第6話 移ろう実りの中で
  ['song-odoru-hakobune', '12934874691'], // 第7話 踊る箱舟
  ['song-chinkon-no-chizu', '12935192840'], // 外伝2 鎮魂の地図
  // 「新しい命の響きが始まる」（アルバム『響新共命』の9曲）
  ['song-3274365', '12935691754'], // 第1話 隠の劫火
  ['song-3274369', '12935798853'], // 第2話 旅する星
  ['song-3274374', '12935942970'], // 第3話 謎と鍵
  ['song-3274372', '12936104157'], // 第4話 天つ空
  ['song-3274384', '12936314057'], // 第5話 片道の約束
  ['song-3274378', '12936889939'], // 第6話 愛する虹へ
  ['song-3274380', '12937336737'], // 第7話 双生の丘
  ['song-3274386', '12937630921'], // 第8話 青の予感
  ['song-3274387', '12937703678'] // 第9話 それでもぼくらは種をまく
]);
// ファンのカオス屋みやさんが「新章が始まる」をAIで映像にした動画（公式チャンネルではない）。曲のID → YouTubeの動画ID。
// 外伝2「鎮魂の地図」と「新しい命の響きが始まる」の話には映像がない。
const approvedStoryVideos = new Map([
  ['song-megumu-uta', 'K82pBrtkjfk'], // 第1話
  ['song-hoshiwatari-no-uta', 'kadkHvd-85g'], // 外伝
  ['song-souju-no-inori', 'Gmgq-Z21lGg'], // 第2話
  ['song-hikari-no-yadorigi', 'TcSGPMWn0wo'], // 第3話
  ['song-garasu-no-rousha', '1vux6-MbBfs'], // 第4話
  ['song-hoshi-musubu-kotonoha', 'cyapKLyAadQ'], // 第5話
  ['song-utsurou-minori-no-naka-de', 'i32U8_ebFP4'], // 第6話
  ['song-odoru-hakobune', 'fvtz4N-rgfc'] // 第7話
]);

test('songs tied to the Ishtar story lead only to their episode on the official blog', () => {
  assert.equal(ISHTAR_STORY, '超次元トリッパー☆イシュタール');
  assert.deepEqual(ISHTAR_SERIES.map(series => [series.title, series.episodes.length]), [['新章が始まる', 9], ['新しい命の響きが始まる', 9]]);
  const episodes = ISHTAR_SERIES.flatMap(series => series.episodes);
  assert.deepEqual(episodes.map(episode => [episode.song, episode.entry]), [...approvedStories]);
  const linked = songs.filter(song => songStory(song));
  assert.equal(linked.length, 18);
  for (const song of linked) {
    const story = songStory(song);
    assert.equal(story.url, `https://ameblo.jp/tomasource/entry-${approvedStories.get(song.id)}.html`, song.id);
    // どの話も、題がその曲の名前と同じ
    assert.equal(story.title, song.title, song.id);
  }
  // 公開日は、ブログで公開された順（2025年9月23日〜10月10日、1日1話）
  const dates = episodes.map(episode => episode.date);
  assert.ok(dates.every(date => /^2025-(09|10)-\d\d$/.test(date)));
  assert.deepEqual(dates, [...dates].sort());
  assert.equal(new Set(dates).size, dates.length);
});

test('the story block covers the whole album 響新共命 and the nine new songs, and no other song', () => {
  const linked = new Set(songs.filter(song => songStory(song)).map(song => song.id));
  for (const song of songs.filter(song => song.album === '響新共命')) assert.ok(linked.has(song.id), song.title);
  for (const song of songs.filter(song => linked.has(song.id))) assert.ok(song.album === '響新共命' || !song.album, song.title);
  const unrelated = songs.find(song => song.title === '誓い');
  assert.ok(unrelated);
  assert.equal(songStory(unrelated), null);
  assert.equal(songStory({ id: 'song-unknown' }), null);
  assert.equal(songStory(null), null);
  assert.deepEqual(songStory(songs.find(song => song.id === 'song-garasu-no-rousha')), {
    series: '新章が始まる', part: '第4話', title: '硝子の籠舎', date: '2025-09-27',
    url: 'https://ameblo.jp/tomasource/entry-12933946680.html',
    video: { url: 'https://www.youtube.com/watch?v=1vux6-MbBfs', channel: 'カオス屋みや' }
  });
});

test('fan videos of the story are shown only in the story block, never as the listen button, the song list link or the background', () => {
  const withVideo = songs.filter(song => songStory(song)?.video);
  assert.deepEqual(withVideo.map(song => [song.id, songStory(song).video]),
    [...approvedStoryVideos].map(([id, video]) => [id, { url: `https://www.youtube.com/watch?v=${video}`, channel: 'カオス屋みや' }])
      .sort(([a], [b]) => songs.findIndex(song => song.id === a) - songs.findIndex(song => song.id === b)));
  for (const id of ['song-chinkon-no-chizu', 'song-3274365', 'song-3274387']) {
    const story = songStory(songs.find(song => song.id === id));
    assert.ok(story, id);
    assert.equal(story.video, null, id);
  }
  const fanIds = [...approvedStoryVideos.values()];
  const mentions = (url) => fanIds.some(id => String(url || '').includes(id));
  for (const song of songs) {
    assert.ok(!(song.videos || []).some(video => mentions(video.url)), `${song.id}: 公式の動画の一覧に入っている`);
    assert.ok(!listenLinks(song).some(link => mentions(link.url)), `${song.id}: 「YouTubeで聴く」に使われている`);
    assert.ok(!catalogLinks(song).some(link => mentions(link.url)), `${song.id}: 曲の一覧のリンクに使われている`);
    assert.ok(!fanIds.includes(songBackdrop(song)?.id), `${song.id}: 背景に使われている`);
  }
});
