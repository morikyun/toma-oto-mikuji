// プライバシーポリシーの「アクセス解析をオフにするには」のボタン。このブラウザーでのオン・オフを切り替える。
// このページでは Google アナリティクスを読み込まない（選んだ内容は、音みくじの画面が読み込むときに使う。analytics.mjs）。
import { analyticsChoice, setAnalyticsChoice } from './analytics.mjs';

const box = document.querySelector('#analytics-choice');
const state = box?.querySelector('.analytics-state');
const button = box?.querySelector('.analytics-toggle');

function render(note = '') {
  const { on, by } = analyticsChoice();
  const now = on ? '「オン」です'
    : by === 'gpc' ? '「オフ」です（ブラウザーのGlobal Privacy Control（GPC）の設定によります）'
    : '「オフ」です';
  state.textContent = `いまは、このブラウザーでのアクセス解析は${now}。${note}`;
  button.textContent = on ? 'アクセス解析をオフにする' : 'アクセス解析をオンにする';
}

if (box && state && button) {
  button.addEventListener('click', () => {
    const on = !analyticsChoice().on;
    const saved = setAnalyticsChoice(on);
    render(saved ? '' : 'このブラウザーでは、選んだ内容を保存できませんでした。サイトデータの保存を許可してから、もう一度お試しください。');
  });
  render();
  box.hidden = false;
}
