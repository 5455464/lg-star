/*
 * STAR · 开发日志总线
 *
 * 传输层、公共信令适配层和连接开发台共用一条内存日志流，最多保留 200 条。
 * 日志只存在当前页面内存，不写 IndexedDB、不写 Cache Storage，刷新即清空。
 *
 * TODO：需要长期排查时再增加按级别过滤与导出文件能力。
 */

const MAX_ENTRIES = 200;
const entries = [];
const listeners = new Set();

const LEVELS = new Set(['info', 'warn', 'error', 'success', 'debug']);

function normalizeLevel(level) {
  const value = String(level || 'info').toLowerCase();
  return LEVELS.has(value) ? value : 'info';
}

function emit() {
  const snapshot = entries.slice();
  listeners.forEach(listener => {
    try { listener(snapshot); } catch (_) {}
  });
}

/** 追加一条开发日志，返回写入的记录。 */
export function log(level, message, data) {
  const entry = {
    time: Date.now(),
    level: normalizeLevel(level),
    message: String(message ?? ''),
    data: data ?? null
  };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) entries.splice(0, entries.length - MAX_ENTRIES);
  emit();
  return entry;
}

/** 订阅日志；回调会立即收到当前全部日志快照，返回取消函数。 */
export function onLog(callback) {
  if (typeof callback !== 'function') throw new TypeError('callback 必须是函数');
  listeners.add(callback);
  callback(entries.slice());
  return () => listeners.delete(callback);
}

export function getLogs() {
  return entries.slice();
}

export function clearLogs() {
  entries.length = 0;
  emit();
}

/** 统一的时间前缀，供开发台和外部接入方复用。 */
export function formatLogTime(timestamp) {
  const date = new Date(timestamp || Date.now());
  const pad = (value, size = 2) => String(value).padStart(size, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}
