import { moonPhases } from './art.mjs';
import { LIVE_SHOP } from './engine.mjs';

// 結果画面の下の案内：ライブ（チケット）と、TOMA推し活部の「はじめての方へ」。
// ファイル名は、以前ここで願い事ノートを案内していたときのものです（リンクの検査がこのファイルを読みます）。
// data-track は、押されたときにアクセス解析で数えるできごとの名前（analytics.mjs の EVENTS。曲は、いま表示している曲）。
export const OSHIKATSU_START = {
  url: 'https://toma-oshikatsubu.pages.dev/start/'
};

export function renderNotebook() {
  return `<aside class="notebook-section notebook-result" aria-label="ライブと、はじめての方へのご案内">
    <section class="notebook-transition live-invite" aria-labelledby="live-invite-heading">${moonPhases()}
      <span class="eyebrow">TOMA LIVE</span>
      <p class="live-invite-intro">この一曲で、とおまさんが気になったら。</p>
      <h2 id="live-invite-heading">次は、ライブで生の歌声を。</h2>
      <p class="notebook-transition-note">總水とおまさんの歌声と響きを、<br class="live-invite-mobile-break">ライブ会場で感じてみませんか。<br>チケットは、公式オンラインショップで取り扱っています。</p>
      <a class="button-primary live-invite-link" href="${LIVE_SHOP.url}" target="_blank" rel="noopener noreferrer" data-track="go_live" aria-label="ライブのチケットを公式オンラインショップで探す（別タブ）">公式オンラインショップでチケットを探す <span aria-hidden="true">↗</span></a>
      <p class="live-invite-shop">${LIVE_SHOP.name}へ</p>
    </section>
    <section class="start-guide-section" aria-labelledby="start-guide-heading">
      <div class="notebook-companion">
        <h2 id="start-guide-heading">とおまさんを、もっと知りたくなったら。</h2>
        <p>はじめての方に向けた、ご案内のページがあります。</p>
      </div>
      <div class="start-guide">
        <p class="start-guide-overline">TOMA推し活部<span>はじめての方へ</span></p>
        <h3>はじめての、とおまさん。</h3>
        <p class="start-guide-description">プロフィールや音楽作品、ライブ映像、<br>新月・満月の配信、公式ファンクラブのことまで。<br>気になるところから、少しずつのぞいてみませんか。</p>
        <a class="button-secondary start-guide-link" href="${OSHIKATSU_START.url}" target="_blank" rel="noopener noreferrer" data-track="open_start_guide" aria-label="TOMA推し活部の「はじめての方へ」を見る（別タブ）">「はじめての方へ」を見る <span aria-hidden="true">↗</span></a>
        <p class="start-guide-note">TOMA推し活部は、總水とおまさんを応援する<br class="start-guide-mobile-break">非公式のファンコミュニティです。</p>
      </div>
    </section>
  </aside>`;
}
