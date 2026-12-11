/*
 * STAR · 文本连接码与二维码接口骨架
 *
 * 文本码使用原生 TextEncoder/Base64URL，不依赖任何第三方库或 CDN。
 * 二维码预留原生 Canvas 渲染入口；QR 矩阵编码需以极轻量内联实现补齐。
 *
 * TODO：实现 QR 矩阵/纠错编码、摄像头扫码，以及 ICE offer/answer 的压缩与分卷。
 * TODO：连接码不得默认包含敏感卡片内容；中转路径需提示数据经过公共节点。
 */

const PREFIX = 'STAR1:';

function encodeText(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeText(encoded) {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** 将可结构化 JSON 的卡片/连接元数据编码为可粘贴文本。 */
export function makeShareCode(cardMeta = {}) {
  if (!cardMeta || typeof cardMeta !== 'object') throw new TypeError('cardMeta 必须是对象');
  const { blob, bytes, ...serializableMeta } = cardMeta;
  const payload = { version: 1, kind: 'star-card', ...serializableMeta };
  return PREFIX + encodeText(JSON.stringify(payload));
}

/** 支持直接粘贴完整文本；返回解码后的元数据对象。 */
export function parseShareCode(text) {
  const match = String(text || '').match(/STAR1:([A-Za-z0-9_-]+)/);
  if (!match) throw new Error('未找到有效的 STAR 连接码');

  let payload;
  try {
    payload = JSON.parse(decodeText(match[1]));
  } catch (_) {
    throw new Error('连接码损坏或格式不完整');
  }
  if (payload.version !== 1 || payload.kind !== 'star-card') {
    throw new Error('不支持的连接码版本或类型');
  }
  return payload;
}

/**
 * Canvas 二维码渲染入口。
 * 当前只绘制可复制的文本码提示，不绘制伪造 QR 图案，保证骨架不会误导扫码。
 */
export function renderShareQR(canvas, text) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('canvas 必须是 Canvas 元素');
  }
  const code = String(text || '');
  parseShareCode(code);

  const context = canvas.getContext('2d');
  canvas.width = 320;
  canvas.height = 160;
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#111111';
  context.font = '14px sans-serif';
  context.fillText('文本连接码（QR 编码 TODO）', 16, 28);
  context.font = '10px monospace';

  // TODO：用原生 Canvas 按 QR matrix 绘制黑白模块，并预留静区。
  const lines = code.match(/.{1,42}/g) || [];
  lines.slice(0, 5).forEach((line, index) => context.fillText(line, 16, 56 + index * 18));
  return canvas;
}
