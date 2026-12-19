import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Approved public destinations as of 2026-12-14. Updating these requires the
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
  googlePrivacy: 'https://policies.google.com/privacy?hl=ja',
  // Google's page on how it uses data from sites that use Google Analytics (linked from the privacy policy).
  googlePartnerSites: 'https://policies.google.com/technologies/partner-sites?hl=ja'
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
  ['walk-on-lonely-forest', 'tomasource/entry-12856002932'], // Walk on lonely forest
  ['hana-no-kotowari', 'tomasource/entry-12975814029'], // 花の理
  ['kaika-sengen', 'tomasource/entry-12852353398'], // 開花宣言
  ['akatsuki-no-shukuhai', 'newrealme/entry-12987688853'] // 暁の祝杯（REINAさんのブログ。2026年12月19日の時点で、とおまさんのブログにはまだ載っていない）
];

// Official videos on 總水とおま's YouTube channel, as paths after https://www.youtube.com/.
// Each song lists live-footage shorts first, then live videos, then jacket-only videos such as CD digests, then other shorts,
// longest listening first within each group: the first one is where 「YouTubeで聴く」 on the result screen goes.
const approvedVideos = new Map([
  ['song-3274365', ['shorts/pArR_O5q8nA', 'shorts/zAKTSYt9hwU', 'watch?v=4vzbfxUSBe4&t=40s', 'watch?v=Wn4g3jd9D8c&t=85s', 'watch?v=4aB51hMvLjQ&t=321s', 'watch?v=5kFaCaEXozU&t=9s', 'watch?v=waYfhPuSJ6A&t=13s', 'watch?v=tKrLZ7mfVF8&t=340s', 'watch?v=wAI1tNwWLdo&t=52s', 'watch?v=AY4UO54mvi0&t=3s', 'watch?v=Jqbdb3MALZw', 'shorts/ofys5u9d6dg']], // 隠の劫火
  ['song-3274369', ['shorts/r149nmE2Xq8', 'shorts/VLznbIdmbLk', 'watch?v=kSqdRK43uAA', 'watch?v=5kFaCaEXozU&t=75s', 'watch?v=EIWO1oCSVyw&t=88s', 'watch?v=wAI1tNwWLdo&t=8s', 'watch?v=Jqbdb3MALZw&t=45s', 'shorts/KmM5DKbEXpA']], // 旅する星
  ['song-3274372', ['shorts/b3lFrZ1UFpw', 'watch?v=kSqdRK43uAA&t=73s', 'watch?v=waYfhPuSJ6A&t=78s', 'watch?v=5kFaCaEXozU&t=140s', 'watch?v=Wn4g3jd9D8c&t=173s', 'watch?v=wAI1tNwWLdo&t=91s', 'watch?v=AY4UO54mvi0&t=23s', 'watch?v=Jqbdb3MALZw&t=76s', 'shorts/LbQhX58ZRlY']], // 天つ空
  ['song-3274374', ['watch?v=Wn4g3jd9D8c&t=4s', 'watch?v=5kFaCaEXozU&t=196s', 'watch?v=4aB51hMvLjQ&t=9s', 'watch?v=JsJOw_soyIc&t=100s', 'watch?v=EFt4kBxZG08&t=153s', 'watch?v=tKrLZ7mfVF8&t=48s', 'watch?v=AY4UO54mvi0&t=11s', 'watch?v=Jqbdb3MALZw&t=95s', 'shorts/CbEvsU_JBeI']], // 謎と鍵
  ['song-3274378', ['shorts/_x56T85iDwg', 'watch?v=GPpaOjy1iOk&t=128s', 'watch?v=EFt4kBxZG08&t=369s', 'watch?v=5kFaCaEXozU&t=235s', 'watch?v=Jqbdb3MALZw&t=133s', 'shorts/xDJDjGY2SNQ']], // 愛する虹へ
  ['song-3274380', ['watch?v=4vzbfxUSBe4&t=183s', 'watch?v=GPpaOjy1iOk&t=70s', 'watch?v=Qe2ODNyQZAI&t=246s', 'watch?v=EFt4kBxZG08&t=314s', 'watch?v=5kFaCaEXozU&t=287s', 'watch?v=AY4UO54mvi0&t=31s', 'watch?v=Jqbdb3MALZw&t=180s', 'shorts/rsLnZ7l45rc']], // 双生の丘
  ['song-3274384', ['shorts/UN_bwkY9zfQ', 'shorts/BLLqrjWdlMY', 'watch?v=waYfhPuSJ6A&t=148s', 'watch?v=oVEcPHsmNCc&t=2710s', 'watch?v=Qe2ODNyQZAI&t=303s', 'watch?v=5kFaCaEXozU&t=338s', 'watch?v=kSqdRK43uAA&t=205s', 'watch?v=4aB51hMvLjQ&t=48s', 'watch?v=wAI1tNwWLdo&t=21s', 'watch?v=Jqbdb3MALZw&t=207s', 'shorts/Luoohrc-fUI']], // 片道の約束
  ['song-3274386', ['shorts/RMqnrqUD__s', 'shorts/K3HEjgfPVSw', 'watch?v=oVEcPHsmNCc&t=940s', 'watch?v=4aB51hMvLjQ&t=254s', 'watch?v=pij0V_a5iM8&t=5s', 'watch?v=5kFaCaEXozU&t=411s', 'watch?v=GPpaOjy1iOk&t=14s', 'watch?v=EIWO1oCSVyw&t=327s', 'watch?v=Wn4g3jd9D8c&t=222s', 'watch?v=wAI1tNwWLdo&t=151s', 'watch?v=1E3rDNkeyp0&t=80s', 'watch?v=AY4UO54mvi0&t=43s', 'watch?v=Jqbdb3MALZw&t=255s', 'shorts/0w9ja5u-IoM']], // 青の予感
  ['song-3274387', ['shorts/5r6FTxjSjto', 'watch?v=oVEcPHsmNCc&t=1443s', 'watch?v=Ab7QY5eBeac&t=395s', 'watch?v=Jqbdb3MALZw&t=282s', 'shorts/ZyNxuN72Bq0']], // それでもぼくらは種をまく
  ['song-1804387', ['watch?v=EFt4kBxZG08&t=192s', 'watch?v=qoa8PuHwq80&t=9s', 'watch?v=KJL8EHZ5muQ']], // 凍りの盟約
  ['song-1804431', ['shorts/ecMsd6cFQ94', 'watch?v=qoa8PuHwq80&t=44s', 'watch?v=Ab7QY5eBeac&t=9s', 'watch?v=KJL8EHZ5muQ&t=48s']], // 蕾
  ['song-1804432', ['shorts/GFgNHCwjzuk', 'watch?v=kSqdRK43uAA&t=277s', 'watch?v=qoa8PuHwq80&t=92s', 'watch?v=tKrLZ7mfVF8&t=118s', 'watch?v=Ab7QY5eBeac&t=111s', 'watch?v=wAI1tNwWLdo&t=34s', 'watch?v=KJL8EHZ5muQ&t=81s']], // 澪標
  ['song-1804436', ['watch?v=zZ5UqNQzx_g&t=246s', 'watch?v=qoa8PuHwq80&t=160s', 'watch?v=kSqdRK43uAA&t=148s', 'watch?v=Ab7QY5eBeac&t=56s', 'watch?v=KJL8EHZ5muQ&t=129s']], // 輪廻の根
  ['song-1804437', ['watch?v=EFt4kBxZG08&t=62s', 'watch?v=qoa8PuHwq80&t=218s', 'watch?v=wAI1tNwWLdo&t=75s', 'watch?v=tKrLZ7mfVF8&t=33s', 'watch?v=KJL8EHZ5muQ&t=191s']], // 幸せな羊達
  ['song-1804439', ['shorts/2smOU2OrLDM', 'watch?v=8IizuZh-JO8&t=131s', 'watch?v=Ab7QY5eBeac&t=331s', 'watch?v=qoa8PuHwq80&t=271s', 'watch?v=EFt4kBxZG08&t=260s', 'watch?v=EIWO1oCSVyw&t=33s', 'watch?v=wAI1tNwWLdo&t=212s', 'watch?v=JsJOw_soyIc&t=6s', 'watch?v=KJL8EHZ5muQ&t=241s']], // 無垢なる獣
  ['song-1804440', ['watch?v=Ab7QY5eBeac&t=220s', 'watch?v=qoa8PuHwq80&t=329s', 'watch?v=tKrLZ7mfVF8&t=71s', 'watch?v=KJL8EHZ5muQ&t=290s']], // 薔薇の靴
  ['song-1804442', ['watch?v=kSqdRK43uAA&t=379s', 'watch?v=qoa8PuHwq80&t=382s', 'watch?v=4aB51hMvLjQ&t=391s', 'watch?v=KJL8EHZ5muQ&t=333s']], // 朝のために
  ['song-2310402', ['watch?v=xWD6NoC1SxI']], // 凍みる永遠
  ['song-2310409', ['shorts/000DNLRfv6E', 'shorts/i3jGC2CHzJM', 'watch?v=-a9za8mLsXs&t=773s', 'watch?v=EIWO1oCSVyw&t=63s', 'watch?v=xWD6NoC1SxI&t=22s']], // 静熱
  ['song-2310411', ['shorts/o6ZE6Df4QMw', 'watch?v=xWD6NoC1SxI&t=47s']], // 天使の証明
  ['song-2310416', ['shorts/zqrasf6X68E', 'watch?v=xWD6NoC1SxI&t=64s']], // 他人探し
  ['song-2310417', ['watch?v=xWD6NoC1SxI&t=87s']], // 日々礼賛
  ['song-2310419', ['watch?v=zZ5UqNQzx_g', 'watch?v=xWD6NoC1SxI&t=112s']], // 魂逢い
  ['song-2310420', ['watch?v=xWD6NoC1SxI&t=131s']], // 燈の道標
  ['song-2310421', ['shorts/XuKhuHnPimM', 'watch?v=pij0V_a5iM8&t=62s', 'watch?v=LnGRlje_uTw&t=171s', 'watch?v=xWD6NoC1SxI&t=151s']], // 幸わう國
  ['song-2213371', ['watch?v=-a9za8mLsXs&t=5s', 'watch?v=vRktLDNAi6s']], // 大きな嘘
  ['song-2213372', ['watch?v=4vzbfxUSBe4&t=243s', 'watch?v=1E3rDNkeyp0&t=40s', 'watch?v=vRktLDNAi6s&t=25s']], // 未だ見ぬ夢
  ['song-2213374', ['shorts/COgpyxGlbtE', 'watch?v=-a9za8mLsXs&t=489s', 'watch?v=vRktLDNAi6s&t=43s']], // 猫と浪漫
  ['song-2213377', ['watch?v=-a9za8mLsXs&t=236s', 'watch?v=vRktLDNAi6s&t=67s']], // 風が知っている
  ['song-1690518', ['watch?v=C0WA3flLS0k&t=30s', 'watch?v=8IizuZh-JO8&t=13s']], // アウラ
  ['song-1690541', ['watch?v=C0WA3flLS0k&t=722s']], // 夢浮時
  ['song-1690548', ['watch?v=C0WA3flLS0k&t=1930s']], // 万華鏡
  ['song-1824960', ['watch?v=kaos0cyQWyM']], // 一二三
  ['song-1824962', ['watch?v=C0WA3flLS0k&t=407s', 'watch?v=kaos0cyQWyM&t=20s']], // 望郷
  ['song-1824965', ['watch?v=C0WA3flLS0k&t=1239s', 'watch?v=kaos0cyQWyM&t=39s']], // 双龍
  ['song-1824966', ['watch?v=C0WA3flLS0k&t=1485s', 'watch?v=kaos0cyQWyM&t=55s']], // 相剋
  ['song-1824968', ['watch?v=kaos0cyQWyM&t=74s']], // Kushinada
  ['song-1824970', ['watch?v=kaos0cyQWyM&t=90s']], // あわうた
  ['song-4942742', ['watch?v=yq-wFPLURY0']], // ミクマリノカミ
  ['song-4943103', ['watch?v=yq-wFPLURY0&t=29s']], // Kifune
  ['song-4950000', ['watch?v=yq-wFPLURY0&t=54s']], // あふひ
  ['song-4950007', ['watch?v=yq-wFPLURY0&t=85s']], // 天つ神へ
  ['song-4950022', ['watch?v=yq-wFPLURY0&t=126s']], // さくやひめ
  ['song-4950049', ['watch?v=yq-wFPLURY0&t=153s']], // 鎮魂華
  ['song-1116329', ['shorts/DlZntUGNZcM', 'shorts/pJ6ZfPzTz90', 'watch?v=pij0V_a5iM8&t=180s', 'watch?v=Qe2ODNyQZAI&t=378s', 'watch?v=Ab7QY5eBeac&t=157s', 'watch?v=y_VxWutXeuY']], // 誓い
  ['song-1116391', ['watch?v=y_VxWutXeuY&t=17s']], // 十六夜
  ['song-1116395', ['watch?v=4aB51hMvLjQ&t=120s', 'watch?v=y_VxWutXeuY&t=37s']], // 薄暮を往く
  ['song-1116399', ['shorts/d6njNkEMbfA', 'watch?v=EFt4kBxZG08&t=1s', 'watch?v=4aB51hMvLjQ&t=195s', 'watch?v=y_VxWutXeuY&t=53s']], // 継がれる想い
  ['song-1116405', ['watch?v=Ab7QY5eBeac&t=297s', 'watch?v=y_VxWutXeuY&t=70s']], // 限り在るもの
  ['song-garasu-no-rousha', ['watch?v=Wn4g3jd9D8c&t=275s', 'watch?v=tKrLZ7mfVF8&t=175s', 'watch?v=JsJOw_soyIc&t=64s', 'watch?v=AY4UO54mvi0&t=71s']], // 硝子の籠舎
  ['song-megumu-uta', ['shorts/HXiATxTcevw', 'watch?v=EIWO1oCSVyw&t=182s', 'watch?v=JsJOw_soyIc&t=32s', 'watch?v=tKrLZ7mfVF8&t=254s', 'watch?v=AY4UO54mvi0&t=55s']], // 芽ぐむ歌
  ['song-odoru-hakobune', ['shorts/A8XJApOg8IM', 'watch?v=oVEcPHsmNCc&t=562s', 'watch?v=Wn4g3jd9D8c&t=439s', 'watch?v=wAI1tNwWLdo&t=269s', 'watch?v=AY4UO54mvi0&t=134s', 'watch?v=JsJOw_soyIc&t=200s']], // 踊る箱舟
  ['song-chinkon-no-chizu', ['shorts/nmsG0aTVSfM', 'watch?v=Wn4g3jd9D8c&t=346s', 'watch?v=AY4UO54mvi0&t=107s', 'watch?v=tKrLZ7mfVF8&t=227s', 'watch?v=wAI1tNwWLdo&t=125s']], // 鎮魂の地図
  ['song-hoshi-musubu-kotonoha', ['shorts/mktGnhQ_Cf0', 'watch?v=oVEcPHsmNCc&t=3386s', 'watch?v=tKrLZ7mfVF8&t=286s', 'watch?v=AY4UO54mvi0&t=179s', 'watch?v=JsJOw_soyIc&t=171s', 'watch?v=wAI1tNwWLdo&t=240s', 'watch?v=Wn4g3jd9D8c&t=411s', 'watch?v=EIWO1oCSVyw&t=119s']], // 星結ぶ言の葉
  ['song-hikari-no-yadorigi', ['watch?v=wAI1tNwWLdo&t=180s']], // 光の宿り木
  ['song-souju-no-inori', ['watch?v=wAI1tNwWLdo&t=110s']], // 蒼樹の祈り
  ['song-hoshiwatari-no-uta', ['watch?v=JsJOw_soyIc&t=139s']], // 星渡りの歌
  ['song-utsurou-minori-no-naka-de', ['watch?v=EIWO1oCSVyw&t=144s', 'watch?v=tKrLZ7mfVF8&t=6s', 'watch?v=AY4UO54mvi0&t=89s']], // 移ろう実りの中で
  ['song-chi-no-kioku', ['shorts/GMOQs95QVq4', 'watch?v=EIWO1oCSVyw&t=244s']], // 地の記憶
  ['song-kanjin-kanwa', ['shorts/Y1ibwDaFHeI']], // 閑人閑話
  ['song-one-with-love', ['shorts/5EKxeY28nQc', 'shorts/K2maTFA02x0', 'watch?v=zZ5UqNQzx_g&t=100s', 'watch?v=bDSRfhUJFoM&t=178s', 'watch?v=LnGRlje_uTw', 'watch?v=c6xkaQDxQcs&t=12s']], // One with love
  ['song-all-need-tough-soul', ['watch?v=bDSRfhUJFoM&t=224s', 'watch?v=1E3rDNkeyp0&t=109s']], // All need tough soul
  ['song-cute-and-thrill', ['watch?v=Qe2ODNyQZAI&t=161s', 'watch?v=4vzbfxUSBe4&t=312s', 'watch?v=bDSRfhUJFoM&t=299s', 'watch?v=LnGRlje_uTw&t=132s', 'watch?v=c6xkaQDxQcs&t=56s', 'watch?v=XjkmnS7eAXo&t=57s']], // Cute and thrill
  ['song-dancing-of-grace', ['watch?v=Qe2ODNyQZAI&t=4s', 'watch?v=bDSRfhUJFoM', 'watch?v=zZ5UqNQzx_g&t=179s', 'watch?v=LnGRlje_uTw&t=44s']], // Dancing of grace
  ['song-floating-in-sunlit-haze', ['shorts/a8d00ArCTvE', 'watch?v=bDSRfhUJFoM&t=343s', 'watch?v=8IizuZh-JO8&t=59s', 'watch?v=LnGRlje_uTw&t=104s', 'watch?v=XjkmnS7eAXo&t=78s']], // Floating in sunlit haze
  ['song-bask-in-radiant-dawn', ['watch?v=Qe2ODNyQZAI&t=81s', 'watch?v=LnGRlje_uTw&t=207s', 'watch?v=c6xkaQDxQcs&t=94s', 'watch?v=bDSRfhUJFoM&t=137s', 'watch?v=zZ5UqNQzx_g&t=59s']], // Bask in radiant dawn
  ['song-walk-on-lonely-forest', ['watch?v=bDSRfhUJFoM&t=71s', 'watch?v=1E3rDNkeyp0']], // Walk on lonely forest
  ['song-hana-no-kotowari', ['watch?v=EIWO1oCSVyw&t=3s']] // 花の理
]);
// Videos that fans published on their own YouTube channels (not official), introduced only in 「ファンのみなさんの動画」:
// never the 「YouTubeで聴く」 button, the background or the song list links. Song ID → [path after https://www.youtube.com/, channel name].
const approvedFanVideos = new Map([
  ['song-kanjin-kanwa', [['watch?v=IJaPJ7LB1Uc', '黒川宇宙研究所']]], // 閑人閑話（【みんなで詠ってみました】、2023年11月11日の燈詠祭りに向けて）
  ['song-hana-no-kotowari', [['watch?v=86Td9xeXam8', '黒川宇宙研究所']]] // 花の理（【歌詞解説】、2023年8月28日の生配信）
]);
// Videos introduced only under 「そのほかの動画」 in 「この曲が聴ける動画」 (older live footage, live footage on other channels such as
// festival streams, short CD trailers, choreography lessons): never the 「YouTubeで聴く」 button, the background or the song list
// links. Song ID → [path after https://www.youtube.com/, channel name for videos that are not on 總水とおま's official channel,
// or '' for official ones].
const approvedMoreVideos = new Map([
  ['song-1690518', [['watch?v=1K5cNelTTb8&t=3910s', 'Earthfamilyfes'], ['watch?v=PrK10P5XrEE&t=1340s', 'ちいさいまつりアースファミリー'], ['watch?v=--Yb7R9x2Js&t=13s', '']]], // アウラ
  ['song-1690541', [['watch?v=PrK10P5XrEE&t=3097s', 'ちいさいまつりアースファミリー'], ['watch?v=--Yb7R9x2Js&t=17s', '']]], // 夢浮時
  ['song-1690542', [['watch?v=--Yb7R9x2Js&t=22s', '']]], // Tsukuyomi
  ['song-1690546', [['watch?v=PrK10P5XrEE&t=1944s', 'ちいさいまつりアースファミリー'], ['watch?v=--Yb7R9x2Js&t=28s', '']]], // 結び
  ['song-1690548', [['watch?v=--Yb7R9x2Js&t=32s', '']]], // 万華鏡
  ['song-1824960', [['watch?v=PrK10P5XrEE&t=407s', 'ちいさいまつりアースファミリー'], ['watch?v=PyUXYowt1jo', 'HEART SHARE PARK'], ['watch?v=3qTSn7xwY7g', 'HEART SHARE PARK']]], // 一二三
  ['song-1824966', [['watch?v=PrK10P5XrEE&t=2589s', 'ちいさいまつりアースファミリー']]], // 相剋
  ['song-1824970', [['watch?v=PrK10P5XrEE&t=1470s', 'ちいさいまつりアースファミリー']]], // あわうた
  ['song-4950049', [['watch?v=PrK10P5XrEE&t=821s', 'ちいさいまつりアースファミリー']]], // 鎮魂華
  ['song-odoru-hakobune', [['watch?v=_tUKJk2iYNM&t=276s', '']]], // 踊る箱舟
  ['song-hoshi-musubu-kotonoha', [['watch?v=_tUKJk2iYNM&t=96s', '']]], // 星結ぶ言の葉
  ['song-hajimari', [['watch?v=1K5cNelTTb8&t=3662s', 'Earthfamilyfes']]] // HAJIMARI（Earth Family Festival 2026 in 沖縄、2026年11月11日）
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
  checkStaticLinks(privacy, [approved.contact, approved.operator, approved.cloudflarePrivacy, approved.cloudflareCookies, approved.googlePrivacy, approved.googlePartnerSites], 'プライバシー');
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
    const fanVideos = song.fanVideos ?? [];
    assert.ok(Array.isArray(fanVideos), `${song.id}: ファンの動画の一覧が配列ではありません。`);
    assert.deepEqual(fanVideos.map(video => [video?.url, video?.channel]),
      (approvedFanVideos.get(song.id) || []).map(([path, channel]) => [`https://www.youtube.com/${path}`, channel]),
      `${song.id}: ファンの動画の変更には運営者の確認が必要です。`);
    const moreVideos = song.moreVideos ?? [];
    assert.ok(Array.isArray(moreVideos), `${song.id}: そのほかの動画の一覧が配列ではありません。`);
    assert.deepEqual(moreVideos.map(video => [video?.url, video?.channel ?? '']),
      (approvedMoreVideos.get(song.id) || []).map(([path, channel]) => [`https://www.youtube.com/${path}`, channel]),
      `${song.id}: そのほかの動画（「YouTubeで聴く」に使わない動画）の変更には運営者の確認が必要です。`);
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
