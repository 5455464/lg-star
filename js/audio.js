/* ============================================
   STAR 音效系统 —— 纯WebAudio合成，零外部依赖
   同时提供触觉震动反馈（Mobile Vibration API）
   ============================================ */

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let ctx = null;

function getCtx() {
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// 简短音效 —— 物理弹性风格
export const SFX = {
  click: () => {
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, c.currentTime + 0.08);
      gain.gain.setValueAtTime(0.0001, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.14);
    } catch(e) {}
  },

  enter: () => {
    try {
      const c = getCtx();
      // 两音符上行琶音
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, c.currentTime + i * 0.07);
        gain.gain.setValueAtTime(0.0001, c.currentTime + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.22, c.currentTime + i * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + i * 0.07 + 0.35);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(c.currentTime + i * 0.07);
        osc.stop(c.currentTime + i * 0.07 + 0.4);
      });
    } catch(e) {}
  },

  hover: () => {
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, c.currentTime);
      gain.gain.setValueAtTime(0.0001, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.05);
    } catch(e) {}
  },

  switch: () => {
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(300, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, c.currentTime + 0.06);
      gain.gain.setValueAtTime(0.0001, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.1, c.currentTime + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.1);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.12);
    } catch(e) {}
  },

  open: () => {
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(200, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(400, c.currentTime + 0.15);
      gain.gain.setValueAtTime(0.0001, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.2, c.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.42);
    } catch(e) {}
  }
};

// 震动反馈（Mobile）
export function vibrate(pattern = [30]) {
  if (navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

// 绑定全局交互音效
export function bindAudio() {
  // 首次用户交互时解锁 AudioContext
  document.addEventListener('click', () => { getCtx(); }, { once: true });

  // 关键按钮
  document.querySelectorAll('[data-sfx="enter"]').forEach(el => {
    el.addEventListener('click', () => { SFX.enter(); vibrate([40, 30, 40]); });
  });

  document.querySelectorAll('[data-sfx="click"]').forEach(el => {
    el.addEventListener('click', () => { SFX.click(); vibrate([15]); });
  });

  document.querySelectorAll('[data-sfx="switch"]').forEach(el => {
    el.addEventListener('click', () => { SFX.switch(); vibrate([10, 20, 10]); });
  });

  document.querySelectorAll('[data-sfx="open"]').forEach(el => {
    el.addEventListener('click', () => { SFX.open(); vibrate([30, 40]); });
  });

  // 悬停微响（节流）
  let lastHover = 0;
  document.querySelectorAll('[data-sfx-hover]').forEach(el => {
    el.addEventListener('mouseenter', () => {
      const now = Date.now();
      if (now - lastHover > 120) {
        SFX.hover();
        lastHover = now;
      }
    });
  });
}
