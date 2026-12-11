/* 动态内容的安全边界：转义文本、只放行 http(s) 链接、只放行十六进制颜色。 */
export function escapeHTML(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

export function safeUrl(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return '';
  try {
    const url = new URL(raw, location.href);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  } catch (_) { /* ignore */ }
  return '';
}

export function safeColor(value) {
  const raw = String(value == null ? '' : value).trim();
  return /^#[0-9a-f]{6}$/i.test(raw) ? raw : '#8A8170';
}
