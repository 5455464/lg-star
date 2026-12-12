/* ============================================
   STAR · 入口页脚本
   落地页底部统计由 CARDS 动态填充，无需手改数字
   ============================================ */

import { CARDS, CARD_RANKS } from './data.js';
import { bindAudio } from './audio.js';
import { initDock } from './dock.js';
import { backendReady } from './backend.js';

document.addEventListener('DOMContentLoaded', async () => {
  bindAudio();
  initDock();
  await backendReady;   // 服务端数据优先，拿不到再用包内静态数据

  // 底部统计条：作者数 / 分级档位数 / 限定编号数
  const setStat = (key, val) => {
    const el = document.querySelector(`.landing-stat-num[data-stat="${key}"]`);
    if (el) el.textContent = String(val);
  };
  const refreshStats = () => {
    setStat('creators', CARDS.length);
    setStat('ranks', CARD_RANKS.length);
    setStat('limited', CARDS.filter(c => c.limited).length);
  };
  refreshStats();
  window.addEventListener('lgstar:community', refreshStats);

  // 标题入场动画
  const hero = document.querySelector('.landing-hero');
  if (hero) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          hero.classList.add('anim-scale-in');
          hero.style.animationDelay = '0.2s';
        }
      });
    }, { threshold: 0.1 });
    observer.observe(hero);
  }
});
