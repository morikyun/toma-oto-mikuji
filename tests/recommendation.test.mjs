import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { THEMES, QUESTIONS, SKIPPED_ANSWER, emptyAnswers, normalizeAnswers, answerLabels, getProfile, getCandidates, drawSong, songTheme, makeShareURL, songPageHash, LIVE_SHOP, isReleased, listenLinks, catalogLinks, songBackdrop } from '../dist/engine.mjs';

const songs = JSON.parse(fs.readFileSync(new URL('../dist/songs.json', import.meta.url), 'utf8'));
const keys = Object.keys(THEMES).sort();
let allAnswers = [[]];
for (const question of QUESTIONS) allAnswers = allAnswers.flatMap(answers => question.options.map(option => [...answers, option.id]));

test('the published catalog contains unique songs with usable official links and six valid themes', () => {
  assert.equal(songs.length, 73);
  assert.equal(new Set(songs.map(song => song.id)).size, songs.length);
  const released = songs.filter(isReleased);
  const albums = Object.fromEntries([...new Set(released.map(song => song.album))].map(album => [album, released.filter(song => song.album === album).length]));
  assert.deepEqual(albums, {
    '響新共命': 9, 'Connect a New World': 8, '松明': 8, '逆針': 4,
    'ひかりむすび': 5, 'こころむすび': 6, 'あめむすび': 6, '誓い': 5
  });
  // Songs whose lyrics were published before release keep a stable ID of their own and come after the 51 released songs.
  const unreleased = songs.filter(song => !isReleased(song));
  assert.deepEqual(songs.slice(51), unreleased);
  const projects = Object.fromEntries([...new Set(unreleased.map(song => song.project))].map(project => [project, unreleased.filter(song => song.project === project).length]));
  assert.deepEqual(projects, { '超次元トリッパー☆イシュタール': 12, 'Shinshoku': 3, 'TOMA ACOUSTIC LIVE': 7 });
  for (const song of songs) {
    assert.ok(song.title && song.artist && song.description);
    if (isReleased(song)) {
      assert.ok(song.album);
      assert.equal(new URL(song.url).hostname, 'linkco.re');
      if (song.lyricsUrl) assert.equal(new URL(song.lyricsUrl).hostname, 'linkco.re');
      else assert.equal(song.album, '誓い');
    } else {
      assert.match(song.id, /^song-[a-z]+(-[a-z]+)*$/);
      assert.equal(song.album, null);
      assert.equal(song.url, null);
      assert.equal(new URL(song.lyricsUrl).hostname, 'ameblo.jp');
      assert.ok(Number.isInteger(song.year) && song.year >= 2023);
    }
    assert.deepEqual(Object.keys(song.themes).sort(), keys);
    assert.ok(Object.values(song.themes).every(value => Number.isInteger(value) && value >= 0 && value <= 3));
    assert.ok(Object.values(song.themes).some(value => value > 0));
    assert.ok(song.evidence.length > 0);
    assert.ok(song.evidence.every(source => new URL(source.url).protocol === 'https:' && source.note));
  }
});

test('listen links lead to the first YouTube video (a live short if any), then official streaming, else the live shop', () => {
  for (const song of songs) {
    const links = listenLinks(song);
    const videos = song.videos || [];
    assert.ok(links.every(link => new URL(link.url).protocol === 'https:'));
    const official = isReleased(song) ? [['official', song.url]] : [];
    if (videos.length) {
      // songs.json の videos は、ライブ映像のショート → ライブ映像の動画 → CDのダイジェスト → そのほかのショートの順
      // （同じ種類の中では聴ける長さの長い順）。YouTubeのボタンは先頭の1本だけ。
      assert.deepEqual(links[0], { type: 'youtube', url: videos[0].url, video: videos[0] });
      assert.deepEqual(links.slice(1).map(link => [link.type, link.url]), official);
    } else if (isReleased(song)) {
      assert.deepEqual(links, [{ type: 'official', url: song.url }]);
    } else {
      assert.deepEqual(links, [{ type: 'live', url: LIVE_SHOP.url }]);
    }
  }
  const listen = (title) => listenLinks(songs.find(song => song.title === title));
  const types = (title) => listen(title).map(link => link.type);
  assert.deepEqual(types('隠の劫火'), ['youtube', 'official']);
  assert.deepEqual(types('硝子の籠舎'), ['youtube']);
  assert.deepEqual(types('HAJIMARI'), ['live']);
  // まだ聴ける動画のない新曲は「ライブに行く」
  assert.deepEqual(types('開花宣言'), ['live']);
  assert.deepEqual(types('暁の祝杯'), ['live']);
  // ライブ映像のショートがあれば、もっと長く聴けるダイジェストより先に（隠の劫火のダイジェストは143秒、ショートは48秒）
  assert.equal(listen('隠の劫火')[0].url, 'https://www.youtube.com/shorts/pArR_O5q8nA');
  assert.equal(listen('静熱')[0].url, 'https://www.youtube.com/shorts/000DNLRfv6E');
  assert.equal(listen('硝子の籠舎')[0].url, 'https://www.youtube.com/watch?v=Wn4g3jd9D8c&t=275s');
  assert.equal(listen('他人探し')[0].url, 'https://www.youtube.com/shorts/zqrasf6X68E');
  assert.equal(listen('幸わう國')[0].url, 'https://www.youtube.com/shorts/XuKhuHnPimM');
  // ライブ映像でない告知のショートは、ダイジェストのあと（いちばん最後）
  assert.equal(listen('謎と鍵')[0].url, 'https://www.youtube.com/watch?v=Wn4g3jd9D8c&t=4s');
  assert.equal(songs.find(song => song.title === '謎と鍵').videos.at(-1).url, 'https://www.youtube.com/shorts/CbEvsU_JBeI');
  // ライブ映像の動画は、もっと長く聴けるCDのダイジェスト（ジャケットだけが映る動画）より先に
  assert.deepEqual(songs.find(song => song.title === '凍りの盟約').videos.map(video => video.url), ['https://www.youtube.com/watch?v=EFt4kBxZG08&t=192s', 'https://www.youtube.com/watch?v=qoa8PuHwq80&t=9s', 'https://www.youtube.com/watch?v=KJL8EHZ5muQ']);
  // ほかに動画がない曲は、CDのダイジェストへ
  assert.equal(listen('十六夜')[0].url, 'https://www.youtube.com/watch?v=y_VxWutXeuY&t=17s');
  assert.equal(listen('凍みる永遠')[0].url, 'https://www.youtube.com/watch?v=xWD6NoC1SxI');
  assert.deepEqual(listen('未だ見ぬ夢').map(link => link.url), ['https://www.youtube.com/watch?v=4vzbfxUSBe4&t=243s', songs.find(song => song.title === '未だ見ぬ夢').url]);
  assert.deepEqual(listen('望郷').map(link => link.url), ['https://www.youtube.com/watch?v=C0WA3flLS0k&t=407s', songs.find(song => song.title === '望郷').url]);
  assert.equal(songs.filter(song => song.url && listenLinks(song).length === 2).length, 49);
  assert.equal(songs.filter(song => listenLinks(song)[0].type === 'live').length, 3);
});

test('the song list keeps official streaming first and adds the same YouTube video as the result screen', () => {
  for (const song of songs) {
    const links = catalogLinks(song);
    const official = isReleased(song) ? [['official', song.url]] : [];
    // 「YouTube」の行き先は、結果画面の「YouTubeで聴く」と同じ動画（videos の先頭）
    const youtube = song.videos?.length ? [['youtube', listenLinks(song)[0].url]] : [];
    const expected = official.length || youtube.length ? [...official, ...youtube] : [['live', LIVE_SHOP.url]];
    assert.deepEqual(links.map(link => [link.type, link.url]), expected, song.id);
    if (youtube.length) assert.equal(youtube[0][1], song.videos[0].url);
  }
  const types = (song) => catalogLinks(song).map(link => link.type).join(' ');
  const count = (kinds) => songs.filter(song => types(song) === kinds).length;
  assert.equal(count('official youtube'), 49);
  assert.equal(count('official'), 2);
  assert.equal(count('youtube'), 19);
  assert.equal(count('live'), 3);
  assert.equal(types(songs.find(song => song.title === '隠の劫火')), 'official youtube');
  assert.equal(catalogLinks(songs.find(song => song.title === '隠の劫火'))[1].url, 'https://www.youtube.com/shorts/pArR_O5q8nA');
});

test('fan videos are introduced only in their own section, never as the listen button, the song list link or the background', () => {
  const fans = songs.filter(song => song.fanVideos?.length);
  assert.deepEqual(fans.map(song => song.title), ['閑人閑話', '花の理']);
  for (const song of fans) {
    const fanURLs = new Set(song.fanVideos.map(video => video.url));
    for (const link of [...listenLinks(song), ...catalogLinks(song)]) assert.ok(!fanURLs.has(link.url), song.title);
    const backdrop = songBackdrop(song);
    assert.ok(!backdrop || !fanURLs.has(backdrop.url), song.title);
  }
  const kanjin = songs.find(song => song.title === '閑人閑話');
  assert.equal(listenLinks(kanjin)[0].url, 'https://www.youtube.com/shorts/Y1ibwDaFHeI');
  assert.equal(songBackdrop(kanjin).id, 'Y1ibwDaFHeI');
  // 花の理のボタンと背景は、公式のライブ映像（WHITEBURN③のダイジェストの0:03から）
  const hana = songs.find(song => song.title === '花の理');
  assert.equal(listenLinks(hana)[0].url, 'https://www.youtube.com/watch?v=EIWO1oCSVyw&t=3s');
  assert.deepEqual([songBackdrop(hana).id, songBackdrop(hana).start], ['EIWO1oCSVyw', 3]);
});

test('videos listed only on the song page are never the listen button, the song list link or the background', () => {
  const listed = songs.filter(song => song.moreVideos?.length);
  assert.equal(listed.length, 12);
  for (const song of listed) {
    const urls = new Set(song.moreVideos.map(video => video.url));
    for (const link of [...listenLinks(song), ...catalogLinks(song)]) assert.ok(!urls.has(link.url), song.title);
    const backdrop = songBackdrop(song);
    assert.ok(!backdrop || !urls.has(backdrop.url), song.title);
  }
  // Songs with only such videos keep official streaming as their listen button and get no background.
  for (const title of ['Tsukuyomi', '結び']) {
    const song = songs.find(item => item.title === title);
    assert.deepEqual(song.videos, []);
    assert.deepEqual(listenLinks(song).map(link => link.type), ['official']);
    assert.equal(songBackdrop(song), null);
  }
});

test('all 960 answer combinations draw from the intended candidate set, avoid the previous song and reach every song', () => {
  assert.equal(allAnswers.length, 960);
  const reachable = new Set();
  for (const answers of allAnswers) {
    const candidates = getCandidates(songs, answers);
    const pool = QUESTIONS[4].options.find(option => option.id === answers[4]).pool;
    assert.equal(candidates.length, pool);
    for (const candidate of candidates) reachable.add(candidate.song.id);
    for (const random of [0, .2, .5, .8, .9999999]) {
      const drawn = drawSong(songs, answers, null, () => random);
      assert.ok(candidates.some(candidate => candidate.song.id === drawn.id));
      assert.notEqual(drawSong(songs, answers, drawn.id, () => random).id, drawn.id);
      assert.ok(drawn.themes[songTheme(drawn, answers)] > 0);
    }
  }
  assert.equal(reachable.size, songs.length);
});

test('answer meaning changes the selection toward its strongest theme', () => {
  const rest = ['tired', 'hold', 'self', 'pray', 'close'];
  const courage = ['excited', 'push', 'tomorrow', 'begin', 'close'];
  assert.ok(getProfile(rest).rest > getProfile(rest).courage);
  assert.ok(getCandidates(songs, rest).every(item => item.song.themes.rest >= 2));
  assert.ok(getCandidates(songs, courage).every(item => item.song.themes.courage >= 2));
  assert.notDeepEqual(getCandidates(songs, rest).map(item => item.song.id), getCandidates(songs, courage).map(item => item.song.id));
});

test('immersion is retained when restoring answers and selects a different theme mix from comfort, release and connection', () => {
  const answers = ['any', 'immerse', 'any', 'any', 'close'];
  const restored = normalizeAnswers(JSON.parse(JSON.stringify(answers)));
  assert.deepEqual(restored, answers);
  const candidates = getCandidates(songs, restored);
  assert.ok(candidates.every(({ song }) => song.themes.release >= 2 && song.themes.discovery >= 2));
  for (const desire of ['hold', 'free', 'connect']) {
    const other = getCandidates(songs, ['any', desire, 'any', 'any', 'close']);
    assert.notDeepEqual(candidates.map(({ song }) => song.id).sort(), other.map(({ song }) => song.id).sort());
  }
});

test('immersion still responds to the mood, focus and keyword instead of fixing one set of songs', () => {
  const inward = getCandidates(songs, ['tired', 'immerse', 'self', 'pray', 'close']);
  const outward = getCandidates(songs, ['excited', 'immerse', 'world', 'begin', 'close']);
  assert.ok(inward.every(({ song }) => song.themes.rest >= 2));
  assert.ok(outward.every(({ song }) => song.themes.discovery >= 2));
  assert.notDeepEqual(inward.map(({ song }) => song.id).sort(), outward.map(({ song }) => song.id).sort());
});

test('the answers counted in analytics are named in the words shown on the question screens', () => {
  assert.deepEqual(answerLabels(['tired', 'immerse', 'any', 'bond', 'any']), [
    { question: '質問1：今のあなたは、どんな気分？', answer: 'ちょっと、ひと休みしたい' },
    { question: '質問2：今、音楽に求めているのは？', answer: '日常を離れて、音にひたりたい' },
    { question: '質問3：今、心を向けたいのは？', answer: SKIPPED_ANSWER },
    { question: '質問4：心にとまる言葉を、ひとつ。', answer: 'つながり' },
    { question: '質問5：最後は、どんな出会いにする？', answer: SKIPPED_ANSWER }
  ]);
  // 答えのない質問は数えない。
  assert.deepEqual(answerLabels(emptyAnswers()), []);
  assert.deepEqual(answerLabels(['invalid', null, 'self']), [{ question: '質問3：今、心を向けたいのは？', answer: '自分の、いちばん奥へ' }]);
  // 1つの質問の中で言葉が重ならないことと、Google アナリティクスの上限（100字）に収まること。
  QUESTIONS.forEach((question, i) => {
    const labels = [...question.options.map(option => option.label), SKIPPED_ANSWER];
    assert.equal(new Set(labels).size, labels.length);
    for (const text of [`質問${i + 1}：${question.title}`, ...labels]) assert.ok(text.length <= 100, text);
  });
});

test('skipping questions preserves the skipped state and gives every song a chance if all are skipped', () => {
  const skipped = ['any', 'any', 'any', 'any', 'any'];
  assert.deepEqual(normalizeAnswers(skipped), skipped);
  // 最後の質問を「直感にまかせる」で進んだときは、「少し意外な、出会いも」と同じ広さから選ぶ。
  const feeling = ['tired', 'hold', 'self', 'pray'];
  assert.deepEqual(getCandidates(songs, [...feeling, 'any']), getCandidates(songs, [...feeling, 'adventure']));
  assert.equal(getCandidates(songs, skipped).length, songs.length);
  assert.deepEqual(normalizeAnswers(['invalid', 'hold', null, 'pray', 'invalid']), [null, 'hold', null, 'pray', null]);
  assert.equal(drawSong([], skipped), null);
  assert.equal(drawSong([songs[0]], skipped, songs[0].id).id, songs[0].id);
});

test('shared links identify a fixed song without including the answers or query parameters', () => {
  const url = new URL(makeShareURL('https://example.netlify.app/?old=1#main', songs[0].id, 'courage'));
  assert.equal(url.search, '');
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('song'), songs[0].id);
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('tone'), 'courage');
  assert.ok(!url.href.includes('answers'));
});

test('song pages opened from the list have their own address, apart from shared results', () => {
  const params = (keyword) => new URLSearchParams(songPageHash(songs[0].id, keyword));
  assert.equal(params(2).get('detail'), songs[0].id);
  assert.equal(params(2).get('kw'), '2');
  assert.equal(params(0).get('kw'), '0');
  for (const keyword of [undefined, null, -1, 1.5, NaN, '2']) assert.equal(params(keyword).has('kw'), false);
  assert.equal(params(1).has('song'), false);
  assert.equal(params(1).has('tone'), false);
  assert.equal(songPageHash('song-garasu-no-rousha'), 'detail=song-garasu-no-rousha');
});
