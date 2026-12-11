/*
 * STAR · 公共信令适配层（多适配器注册）
 *
 * 路径 B：局域网失败后使用公共信令；打洞失败由具体信令库内部自动降级中转。
 * 本文件只负责注册、选择与会话事件归一，不实现公共信令和中转服务。
 *
 * 接入方式（宿主自行加载第三方库，禁止把库源码打包进本文件）：
 *   STAR.registerSignalAdapter({
 *     id: 'my-signal',
 *     label: '我的公共信令',
 *     connect(room, { onData, onEvent }) {
 *       return { send(data), requestRelay(), close() };
 *     }
 *   });
 *
 * 内置 broadcast-debug 适配器只用于同源多标签页调试，不是公共节点，
 * 也不提供跨网络能力；真实跨网络接入必须注册正式适配器。
 *
 * 中转时数据经过公共节点，敏感数据需提示用户；公共节点可用性不作保证。
 * 非企业级，允许失败，失败由 transport 提示“同一 Wi-Fi 下重试”。
 * iOS Safari 不支持 Web Bluetooth，但 WebRTC 可用，双路径可覆盖 iOS。
 *
 * TODO：按所选 webConnect.js 版本补齐房间权限与错误码映射。
 */

import { log as devLog } from './devlog.js';

const adapters = new Map();
const dataListeners = new Set();
const eventListeners = new Set();
const statusListeners = new Set();

let selectedAdapterId = null;
let session = null;
let connecting = null;
let activeSessionAdapterId = null;
let status = { state: 'idle', message: '公共信令未连接', adapterId: null };

function emitData(data) {
  dataListeners.forEach(listener => {
    try { listener(data); } catch (_) {}
  });
}

function emitEvent(event) {
  eventListeners.forEach(listener => {
    try { listener(event); } catch (_) {}
  });
}

function setStatus(state, message = '', adapterId = activeSessionAdapterId || selectedAdapterId) {
  status = { state, message, adapterId: adapterId || null };
  statusListeners.forEach(listener => {
    try { listener({ ...status }); } catch (_) {}
  });
}

function normalizeAdapter(adapter) {
  if (!adapter || typeof adapter.connect !== 'function') {
    throw new TypeError('适配器必须提供 connect(roomOrCode, handlers)');
  }
  const id = String(adapter.id || `adapter-${adapters.size + 1}`);
  return {
    ...adapter,
    id,
    label: String(adapter.label || id)
  };
}

/** 注册或覆盖一个公共信令适配器，返回适配器 id。 */
export function registerAdapter(adapter) {
  const normalized = normalizeAdapter(adapter);
  adapters.set(normalized.id, normalized);
  if (!selectedAdapterId) selectedAdapterId = normalized.id;
  devLog('info', `已注册公共信令适配器：${normalized.label}（${normalized.id}）`);
  setStatus(status.state, status.message);
  return normalized.id;
}

/** 兼容早期接口命名。 */
export const registerWebConnectAdapter = registerAdapter;

export function unregisterAdapter(id) {
  const key = String(id);
  if (session && activeSessionAdapterId === key) {
    throw new Error('该适配器正在使用中，请先断开连接');
  }
  const removed = adapters.delete(key);
  if (selectedAdapterId === key) {
    selectedAdapterId = adapters.keys().next().value || null;
  }
  if (removed) devLog('warn', `已移除公共信令适配器：${key}`);
  setStatus(status.state, status.message);
  return removed;
}

export function listAdapters() {
  return [...adapters.values()].map(adapter => ({ id: adapter.id, label: adapter.label }));
}

export function selectAdapter(id) {
  const key = String(id);
  if (!adapters.has(key)) throw new Error(`未找到适配器：${key}`);
  if (session) throw new Error('切换适配器前请先断开当前公共信令');
  selectedAdapterId = key;
  setStatus('idle', '适配器已切换', key);
  return key;
}

export function getActiveAdapterId() {
  return activeSessionAdapterId || selectedAdapterId;
}

export function getStatus() {
  return { ...status, connected: Boolean(session), adapters: listAdapters() };
}

/** 订阅连接状态，回调参数为 { state, message, adapterId }。 */
export function onStatus(callback) {
  if (typeof callback !== 'function') throw new TypeError('callback 必须是函数');
  statusListeners.add(callback);
  callback({ ...status });
  return () => statusListeners.delete(callback);
}

/** 建立公共信令连接；打洞与自动中转均由库内部处理。 */
export async function connect(roomOrCode, options = {}) {
  if (session) return session;
  if (connecting) return connecting;

  const adapterId = String(options.adapterId || selectedAdapterId || '');
  const adapter = adapters.get(adapterId);
  if (!adapter) {
    throw new Error('公共信令适配器未注册：请先注册并选择适配器');
  }
  if (!roomOrCode) throw new Error('缺少房间号或连接码');

  connecting = (async () => {
    setStatus('connecting', `正在通过 ${adapter.label} 连接`, adapter.id);
    try {
      const client = await adapter.connect(String(roomOrCode), {
        onData: emitData,
        onEvent: emitEvent
      });
      if (!client || typeof client.send !== 'function') {
        throw new Error('适配器返回的会话缺少 send(data)');
      }
      session = client;
      activeSessionAdapterId = adapter.id;
      devLog('success', `公共信令已连接：${adapter.label} · 房间 ${roomOrCode}`);
      setStatus('connected', `已连接房间 ${roomOrCode}`, adapter.id);
      return session;
    } catch (error) {
      setStatus('error', error.message, adapter.id);
      devLog('error', `公共信令连接失败：${error.message}`);
      throw error;
    }
  })();

  try {
    return await connecting;
  } finally {
    connecting = null;
  }
}

/** 注册数据回调，数据原样交给 transport 的分片接收器解析。 */
export function onData(callback) {
  if (typeof callback !== 'function') throw new TypeError('callback 必须是函数');
  dataListeners.add(callback);
  return () => dataListeners.delete(callback);
}

/** 订阅归一化事件，transport 主要消费 relay / relay-start。 */
export function onSignalEvent(callback) {
  if (typeof callback !== 'function') throw new TypeError('callback 必须是函数');
  eventListeners.add(callback);
  return () => eventListeners.delete(callback);
}

export async function send(data) {
  if (!session || typeof session.send !== 'function') throw new Error('公共信令尚未连接');
  await session.send(data);
}

/** 手动请求中转只转发给库，前端适配层不实现中转。 */
export async function requestRelay() {
  if (!session || typeof session.requestRelay !== 'function') {
    throw new Error('当前公共信令会话不支持手动中转');
  }
  await session.requestRelay();
  devLog('warn', '已请求公共节点中转：数据将经过公共节点');
}

export async function close() {
  const current = session;
  const adapterId = activeSessionAdapterId;
  session = null;
  activeSessionAdapterId = null;
  try {
    if (current && typeof current.close === 'function') await current.close();
  } finally {
    setStatus('idle', '公共信令已断开', selectedAdapterId);
    devLog('info', `公共信令已断开${adapterId ? `：${adapterId}` : ''}`);
  }
}

/**
 * 内置调试适配器：使用 BroadcastChannel，仅同源多标签页可见。
 * 它不代表公共节点，也不具备跨设备能力，只用于验证路径 B 的状态流转。
 */
function createBroadcastAdapter() {
  return {
    id: 'broadcast-debug',
    label: 'BroadcastChannel 调试适配器（同源标签页）',
    async connect(room, handlers) {
      if (typeof BroadcastChannel !== 'function') {
        throw new Error('当前环境不支持 BroadcastChannel');
      }
      const channel = new BroadcastChannel(`star-public-signal-${room}`);
      channel.onmessage = event => {
        const payload = event.data || {};
        if (payload.event) handlers.onEvent(payload.event);
        else if (payload.data !== undefined) handlers.onData(payload.data);
      };
      return {
        async send(data) {
          channel.postMessage({ data });
        },
        async requestRelay() {
          // 仅模拟库内部的中转事件，不真正经过任何公共节点。
          handlers.onEvent({ type: 'relay', simulated: true });
        },
        async close() {
          channel.onmessage = null;
          channel.close();
        }
      };
    }
  };
}

registerAdapter(createBroadcastAdapter());
// 调试适配器只作为开发台里的可选项目，不默认接管公共路径；
// 真实接入方注册适配器后才会自动成为默认选择。
selectedAdapterId = null;
setStatus('idle', '公共信令未连接', null);
