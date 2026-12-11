/*
 * STAR · 双路径卡片传输（局域网配对 + 公共信令降级）
 *
 * 路径 A：局域网 WebRTC 优先，iceServers 为空，仅用本地候选，默认 3 秒直连超时。
 *   - 手动配对模式：邀请方生成 STARLAN1: 邀请码，加入方回传应答码，完成无后端握手。
 *   - 数据使用 UTF-8 JSON 元数据帧 + 16KB 二进制分片 + 结束帧，按单通道有序传输。
 * 路径 B：局域网不可用时动态加载公共信令；打洞失败由公共信令库内部自动降级中转。
 *   本模块只消费 relay 事件，不实现公共信令和中转。
 *
 * 非企业级、非关键业务：允许偶尔失败，失败统一提示“同一 Wi-Fi 下重试”。
 * 中转时数据经过公共节点；敏感数据必须提示用户，不应默认发送敏感内容。
 * iOS Safari 不支持 Web Bluetooth，但 WebRTC 可用，双路径可覆盖 iOS。
 *
 * TODO：需要支持多卡片并发时，把分片帧扩展为带序号与校验的协议。
 * TODO：接收确认与断点重传尚未实现，当前按 DataChannel 有序可靠传输。
 */

import { log as devLog } from './devlog.js';

export const TRANSPORT_STATES = Object.freeze({
  IDLE: 'IDLE',
  TRY_LAN: 'TRY_LAN',
  TRY_PUBLIC: 'TRY_PUBLIC',
  RELAY: 'RELAY',
  DONE: 'DONE',
  FAIL: 'FAIL'
});

export const TRANSPORT_PATHS = Object.freeze({
  AUTO: 'AUTO',
  LAN: 'LAN',
  PUBLIC: 'PUBLIC',
  RELAY: 'RELAY'
});

const LAN_TIMEOUT_MS = 3000;
const PUBLIC_TIMEOUT_MS = 8000;
const ICE_GATHER_TIMEOUT_MS = 2500;
const OPEN_TIMEOUT_MS = 20000;
const INVITE_PREFIX = 'STARLAN1:';
const CHUNK_SIZE = 16 * 1024;
const DRAIN_HIGH = 1024 * 1024;
const DRAIN_LOW = 256 * 1024;

const stateListeners = new Set();
const cardListeners = new Set();

let activeContext = null;
let activePairing = null;
let preferredPath = TRANSPORT_PATHS.AUTO;
let currentState = {
  phase: TRANSPORT_STATES.IDLE,
  path: 'NONE',
  message: '等待传输'
};

function emitState() {
  const snapshot = getTransportState();
  stateListeners.forEach(listener => {
    try { listener(snapshot); } catch (_) {}
  });
}

function transition(phase, path = currentState.path, message = '') {
  currentState = { phase, path, message };
  const level = phase === TRANSPORT_STATES.FAIL ? 'error'
    : phase === TRANSPORT_STATES.DONE ? 'success' : 'info';
  devLog(level, `传输状态 ${phase} / ${path}${message ? ` · ${message}` : ''}`);
  emitState();
}

function withTimeout(promise, milliseconds, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label}超时`)), milliseconds);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function makeCardId(meta) {
  if (meta.id) return String(meta.id);
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatBytes(size) {
  if (!Number.isFinite(size)) return '未知大小';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

function friendlyError(cause) {
  const error = new Error('传输失败：同一 Wi-Fi 下重试');
  error.cause = cause;
  error.detail = cause?.message || String(cause || '未知错误');
  return error;
}

function sanitizeMeta(meta) {
  const clean = {};
  Object.entries(meta || {}).forEach(([key, value]) => {
    if (typeof value === 'function') return;
    if (value === undefined) return;
    // 信令字段只在建连阶段使用，不能进入卡片元数据帧。
    if (['lanAnswer', 'lanCandidates', 'lanInviteCode', 'answerCode', 'onLocalDescription', 'onICECandidate'].includes(key)) return;
    clean[key] = value;
  });
  return clean;
}

/* ------------------------------ 文本连接码 ------------------------------ */

function encodeLanCode(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return INVITE_PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeLanCode(text) {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('连接码为空');
  if (raw.startsWith('{')) {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.sdp) throw new Error('连接码缺少 SDP');
    return parsed;
  }
  const match = raw.match(/STARLAN1:([A-Za-z0-9_-]+)/);
  if (!match) throw new Error('未找到有效的局域网连接码（应以 STARLAN1: 开头）');
  const base64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || !parsed.sdp) throw new Error('连接码内容不完整');
  return parsed;
}

/* ------------------------------ 数据通道 ------------------------------ */

function waitForIceGathering(peer, timeout = ICE_GATHER_TIMEOUT_MS) {
  if (peer.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    let timer = null;
    const finish = () => {
      if (timer) clearTimeout(timer);
      peer.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => {
      if (peer.iceGatheringState === 'complete') finish();
    };
    peer.addEventListener('icegatheringstatechange', check);
    timer = setTimeout(finish, timeout);
  });
}

function waitDrain(channel) {
  if (!channel || channel.readyState !== 'open') {
    return Promise.reject(new Error('数据通道未就绪'));
  }
  if (typeof channel.bufferedAmount !== 'number' || channel.bufferedAmount < DRAIN_HIGH) {
    return Promise.resolve();
  }
  channel.bufferedAmountLowThreshold = DRAIN_LOW;
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      channel.removeEventListener('bufferedamountlow', onLow);
      channel.removeEventListener('close', onClose);
    };
    const onLow = () => { cleanup(); resolve(); };
    const onClose = () => { cleanup(); reject(new Error('数据通道在发送过程中关闭')); };
    channel.addEventListener('bufferedamountlow', onLow);
    channel.addEventListener('close', onClose);
  });
}

function toArrayBuffer(data) {
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) {
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  }
  return null;
}

/** 接收端帧解析：元数据帧 → 二进制分片 → 结束帧。 */
class CardReceiver {
  constructor(onCard) {
    this.onCard = onCard;
    this.current = null;
  }

  reset() {
    this.current = null;
  }

  push(data) {
    if (typeof data === 'string') {
      this.handleText(data);
      return;
    }
    const chunk = toArrayBuffer(data);
    if (!chunk) {
      devLog('warn', '收到不支持的数据类型，已丢弃');
      return;
    }
    if (!this.current) {
      devLog('warn', '收到未配对的二进制分片，已丢弃');
      return;
    }
    this.current.chunks.push(chunk);
    this.current.received += chunk.byteLength;
    if (this.current.expected && this.current.received > this.current.expected) {
      devLog('warn', `卡片分片超过声明大小：${this.current.received}/${this.current.expected}`);
    }
  }

  handleText(text) {
    let frame;
    try {
      frame = JSON.parse(text);
    } catch (_) {
      devLog('warn', '收到无法解析的文本帧，已丢弃');
      return;
    }
    if (frame?.t === 'star-meta') {
      this.current = {
        id: String(frame.id || ''),
        meta: frame.meta || {},
        expected: Number(frame.meta?.size) || 0,
        chunks: [],
        received: 0
      };
      return;
    }
    if (frame?.t === 'star-end') {
      const current = this.current;
      this.current = null;
      if (!current) {
        devLog('warn', '收到无元数据的结束帧，已丢弃');
        return;
      }
      if (current.expected && current.received !== current.expected) {
        devLog('warn', `卡片数据不完整：${current.received}/${current.expected} 字节`);
        return;
      }
      const blob = new Blob(current.chunks, { type: current.meta.mime || 'application/octet-stream' });
      this.onCard({ id: current.id || makeCardId(current.meta), blob, meta: current.meta });
    }
  }
}

function channelConnection(channel) {
  return {
    send(data) { channel.send(data); },
    drain: () => waitDrain(channel)
  };
}

function signalConnection(signal) {
  return {
    send: data => signal.send(data),
    drain: () => Promise.resolve()
  };
}

async function writeCard(connection, cardBlob, meta = {}) {
  if (!(cardBlob instanceof Blob)) throw new TypeError('卡片数据必须是 Blob');
  const id = makeCardId(meta);
  const payloadMeta = {
    ...sanitizeMeta(meta),
    size: cardBlob.size,
    mime: cardBlob.type || 'application/octet-stream',
    sentAt: Date.now()
  };

  connection.send(JSON.stringify({ t: 'star-meta', v: 1, id, meta: payloadMeta }));

  const buffer = await cardBlob.arrayBuffer();
  for (let offset = 0; offset < buffer.byteLength; offset += CHUNK_SIZE) {
    const end = Math.min(offset + CHUNK_SIZE, buffer.byteLength);
    connection.send(buffer.slice(offset, end));
    await connection.drain();
  }

  connection.send(JSON.stringify({ t: 'star-end', v: 1, id, size: buffer.byteLength }));
  return id;
}

function publishCard(card) {
  devLog('success', `收到卡片：${card.meta?.name || card.id}（${formatBytes(card.blob.size)}）`);
  cardListeners.forEach(listener => {
    try {
      Promise.resolve(listener(card)).catch(error => devLog('error', `接收处理失败：${error.message}`));
    } catch (error) {
      devLog('error', `接收处理失败：${error.message}`);
    }
  });
}

/* ------------------------------ 局域网配对 ------------------------------ */

let pairingSerial = 0;

class LanPairing {
  constructor(role, peer) {
    this.id = `pair-${++pairingSerial}`;
    this.role = role;
    this.peer = peer;
    this.channel = null;
    this.state = 'idle';
    this.message = '';
    this.inviteCode = '';
    this.answerCode = '';
    this.sending = false;
    this.receiver = new CardReceiver(publishCard);
    this.listeners = new Set();

    peer.oniceconnectionstatechange = () => {
      const state = peer.iceConnectionState;
      if (state === 'failed') this.setState('failed', '局域网 ICE 连接失败');
      if (state === 'closed') this.setState('closed', '局域网连接已关闭');
    };
  }

  onState(callback) {
    if (typeof callback !== 'function') throw new TypeError('callback 必须是函数');
    this.listeners.add(callback);
    callback(this.snapshot());
    return () => this.listeners.delete(callback);
  }

  snapshot() {
    return { id: this.id, role: this.role, state: this.state, message: this.message };
  }

  setState(state, message = '') {
    this.state = state;
    this.message = message;
    const snapshot = this.snapshot();
    devLog(state === 'failed' ? 'error' : state === 'open' ? 'success' : 'info',
      `局域网配对 ${this.id} · ${state}${message ? ` · ${message}` : ''}`);
    this.listeners.forEach(listener => {
      try { listener(snapshot); } catch (_) {}
    });
  }

  attachChannel(channel) {
    this.channel = channel;
    channel.binaryType = 'arraybuffer';
    channel.onopen = () => this.setState('open', '局域网数据通道已建立');
    channel.onclose = () => {
      this.receiver.reset();
      this.setState('closed', '局域网数据通道已关闭');
    };
    channel.onerror = () => this.setState('failed', '局域网数据通道错误');
    channel.onmessage = event => this.receiver.push(event.data);
  }

  async acceptAnswerCode(code) {
    if (this.role !== 'host') throw new Error('只有邀请方可以接受应答码');
    if (this.state === 'open') return this;
    const payload = decodeLanCode(code);
    if (payload.kind !== 'star-lan-answer') {
      throw new Error('连接码类型不正确，这里需要对方返回的应答码');
    }
    this.setState('connecting', '正在完成局域网握手');
    await this.peer.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
    return this.waitForOpen();
  }

  waitForOpen(timeout = OPEN_TIMEOUT_MS) {
    if (this.channel?.readyState === 'open') return Promise.resolve(this);
    return new Promise((resolve, reject) => {
      let timer = null;
      const onState = state => {
        if (state.state === 'open') {
          cleanup();
          resolve(this);
        } else if (state.state === 'closed' || state.state === 'failed') {
          cleanup();
          reject(new Error(state.message || '局域网连接已结束'));
        }
      };
      const cleanup = () => {
        if (timer) clearTimeout(timer);
        this.listeners.delete(onState);
      };
      timer = setTimeout(() => {
        cleanup();
        reject(new Error('等待局域网连接建立超时'));
      }, timeout);
      this.listeners.add(onState);
    });
  }

  async send(cardBlob, meta = {}) {
    if (this.state !== 'open' || this.channel?.readyState !== 'open') {
      throw new Error('局域网连接尚未建立');
    }
    if (this.sending) throw new Error('当前配对正在发送另一张卡片');
    this.sending = true;
    try {
      const id = await writeCard(channelConnection(this.channel), cardBlob, meta);
      devLog('success', `局域网卡片已发出：${formatBytes(cardBlob.size)}`);
      return id;
    } finally {
      this.sending = false;
    }
  }

  close() {
    this.receiver.reset();
    if (this.channel) {
      this.channel.onopen = null;
      this.channel.onclose = null;
      this.channel.onerror = null;
      this.channel.onmessage = null;
      try { this.channel.close(); } catch (_) {}
      this.channel = null;
    }
    if (this.peer) {
      this.peer.oniceconnectionstatechange = null;
      try { this.peer.close(); } catch (_) {}
      this.peer = null;
    }
    if (activePairing === this) activePairing = null;
    if (this.state !== 'closed') this.setState('closed', '局域网配对已关闭');
  }
}

function setActivePairing(pairing) {
  // 允许多个配对并存：本机回环自测需要邀请方与加入方同时存活。
  // 发送时只使用最近创建且状态为 open 的配对。
  activePairing = pairing;
}

/** 邀请方：生成无后端局域网邀请码。 */
export async function createLanInvite(options = {}) {
  if (!globalThis.RTCPeerConnection) throw new Error('当前环境不支持 WebRTC');
  const peer = new RTCPeerConnection({ iceServers: [] });
  const pairing = new LanPairing('host', peer);

  const channel = peer.createDataChannel('star-card', { ordered: true });
  pairing.attachChannel(channel);

  await peer.setLocalDescription(await peer.createOffer());
  await waitForIceGathering(peer, options.gatherTimeoutMs ?? ICE_GATHER_TIMEOUT_MS);

  const description = peer.localDescription;
  pairing.inviteCode = encodeLanCode({
    v: 1,
    kind: 'star-lan-offer',
    type: description.type,
    sdp: description.sdp,
    createdAt: Date.now()
  });
  pairing.setState('waiting-answer', '邀请码已生成，等待对方应答码');
  devLog('info', `邀请码长度 ${pairing.inviteCode.length} 字符`);
  setActivePairing(pairing);
  return pairing;
}

/** 加入方：解析邀请码并生成应答码。 */
export async function joinLanInvite(code, options = {}) {
  if (!globalThis.RTCPeerConnection) throw new Error('当前环境不支持 WebRTC');
  const payload = decodeLanCode(code);
  if (payload.kind !== 'star-lan-offer') throw new Error('连接码类型不正确，需要邀请码');

  const peer = new RTCPeerConnection({ iceServers: [] });
  const pairing = new LanPairing('guest', peer);
  peer.ondatachannel = event => pairing.attachChannel(event.channel);

  await peer.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
  await peer.setLocalDescription(await peer.createAnswer());
  await waitForIceGathering(peer, options.gatherTimeoutMs ?? ICE_GATHER_TIMEOUT_MS);

  const description = peer.localDescription;
  pairing.answerCode = encodeLanCode({
    v: 1,
    kind: 'star-lan-answer',
    type: description.type,
    sdp: description.sdp,
    createdAt: Date.now()
  });
  pairing.setState('waiting-open', '应答码已生成，请回传给邀请方');
  devLog('info', `应答码长度 ${pairing.answerCode.length} 字符`);
  setActivePairing(pairing);
  return pairing;
}

export function getActivePairing() {
  return activePairing;
}

export function hasOpenConnection() {
  return activePairing?.state === 'open';
}

export function closeActivePairing() {
  if (activePairing) activePairing.close();
  activePairing = null;
}

/* ------------------------------ 公共信令 ------------------------------ */

function handleSignalEvent(event) {
  const type = event?.type || event?.name;
  if (type === 'relay' || type === 'relay-start' || event?.relay === true) {
    transition(TRANSPORT_STATES.RELAY, TRANSPORT_PATHS.RELAY,
      '公共节点中转：请勿发送未确认的敏感数据');
  }
}

function closeLan(context) {
  if (context.channel) {
    context.channel.onopen = null;
    context.channel.onerror = null;
    context.channel.onmessage = null;
    try { context.channel.close(); } catch (_) {}
    context.channel = null;
  }
  if (context.peer) {
    context.peer.onicecandidate = null;
    context.peer.oniceconnectionstatechange = null;
    try { context.peer.close(); } catch (_) {}
    context.peer = null;
  }
  context.receiver?.reset();
}

/** 兼容直接提供应答码的集成方式；手动配对请优先使用 createLanInvite / joinLanInvite。 */
async function connectLan(context, meta) {
  if (!globalThis.RTCPeerConnection) throw new Error('当前环境不支持 WebRTC');

  const peer = new RTCPeerConnection({ iceServers: [] });
  const channel = peer.createDataChannel('star-card', { ordered: true });
  context.peer = peer;
  context.channel = channel;
  channel.binaryType = 'arraybuffer';
  channel.onmessage = event => context.receiver.push(event.data);

  peer.onicecandidate = event => {
    if (!event.candidate) return;
    meta.onICECandidate?.(event.candidate.toJSON());
  };

  await peer.setLocalDescription(await peer.createOffer());

  const answer = await meta.onLocalDescription?.(peer.localDescription.toJSON());
  const remoteAnswer = answer || meta.lanAnswer;
  if (remoteAnswer) await peer.setRemoteDescription(remoteAnswer);

  const candidates = meta.lanCandidates || [];
  for (const candidate of candidates) {
    await peer.addIceCandidate(candidate);
  }

  await new Promise((resolve, reject) => {
    channel.onopen = resolve;
    channel.onerror = () => reject(new Error('LAN DataChannel 错误'));
    peer.oniceconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(peer.iceConnectionState)) {
        reject(new Error(`LAN ICE 状态：${peer.iceConnectionState}`));
      }
    };
  });
}

async function connectPublic(context, meta) {
  const signal = await import('./publicsignal.js');
  context.signal = signal;
  context.offData = signal.onData(data => context.receiver.push(data));
  context.offEvent = signal.onSignalEvent(handleSignalEvent);

  const roomOrCode = meta.roomOrCode || meta.code || meta.id;
  await withTimeout(
    signal.connect(roomOrCode, { adapterId: meta.adapterId }),
    PUBLIC_TIMEOUT_MS,
    '公共信令连接'
  );

  if (preferredPath === TRANSPORT_PATHS.RELAY) {
    await signal.requestRelay();
    transition(TRANSPORT_STATES.RELAY, TRANSPORT_PATHS.RELAY,
      '手动选择公共中转：请注意敏感数据');
  }
}

async function sendPayload(context, cardBlob, meta) {
  if (context.channel?.readyState === 'open') {
    await writeCard(channelConnection(context.channel), cardBlob, meta);
    return;
  }
  if (context.signal) {
    await writeCard(signalConnection(context.signal), cardBlob, meta);
    return;
  }
  throw new Error('没有可用的已连接通道');
}

async function closeActive(context) {
  closeLan(context);
  if (!context.signal) return;
  try { context.offData?.(); } catch (_) {}
  try { context.offEvent?.(); } catch (_) {}
  try { await context.signal.close(); } catch (_) {}
  context.signal = null;
}

/**
 * 发送卡片。
 * 若已有打开的局域网配对，直接走该连接；否则按首选路径尝试 LAN/PUBLIC。
 * @param {Blob} cardBlob Canvas 导出的 PNG Blob。
 * @param {object} meta 卡片元数据，可含 id、roomOrCode、adapterId、lanAnswer、lanCandidates。
 * @returns {Promise<object>} 完成时的传输状态快照。
 */
export async function sendCard(cardBlob, meta = {}) {
  if (!(cardBlob instanceof Blob)) throw new TypeError('cardBlob 必须是 Blob');

  if (activePairing?.state === 'open') {
    transition(TRANSPORT_STATES.TRY_LAN, TRANSPORT_PATHS.LAN, '通过已配对的局域网连接发送');
    try {
      await activePairing.send(cardBlob, meta);
      transition(TRANSPORT_STATES.DONE, TRANSPORT_PATHS.LAN, '卡片发送完成（局域网）');
      return getTransportState();
    } catch (error) {
      transition(TRANSPORT_STATES.FAIL, TRANSPORT_PATHS.LAN, '传输失败：同一 Wi-Fi 下重试');
      throw friendlyError(error);
    }
  }

  if (activeContext) throw new Error('已有卡片正在传输');

  const context = {
    receiver: new CardReceiver(publishCard),
    peer: null,
    channel: null,
    signal: null
  };
  activeContext = context;

  try {
    let connected = false;
    const wantLan = preferredPath === TRANSPORT_PATHS.AUTO || preferredPath === TRANSPORT_PATHS.LAN;

    if (wantLan && (meta.lanAnswer || meta.onLocalDescription)) {
      transition(TRANSPORT_STATES.TRY_LAN, TRANSPORT_PATHS.LAN, '尝试局域网直连（3 秒）');
      try {
        await withTimeout(connectLan(context, meta), LAN_TIMEOUT_MS, 'LAN 连接');
        connected = true;
      } catch (error) {
        closeLan(context);
        if (preferredPath === TRANSPORT_PATHS.LAN) throw error;
        devLog('warn', `局域网直连失败，降级公共信令：${error.message}`);
      }
    } else if (preferredPath === TRANSPORT_PATHS.LAN) {
      throw new Error('未配置局域网应答码：请先在连接开发台完成配对');
    } else if (wantLan) {
      devLog('info', '未检测到局域网配对，直接尝试公共信令路径');
    }

    if (!connected) {
      transition(TRANSPORT_STATES.TRY_PUBLIC, TRANSPORT_PATHS.PUBLIC, '尝试公共信令打洞');
      await connectPublic(context, meta);
    }

    await sendPayload(context, cardBlob, meta);
    transition(TRANSPORT_STATES.DONE, currentState.path, '卡片发送完成');
    return getTransportState();
  } catch (error) {
    transition(TRANSPORT_STATES.FAIL, currentState.path, '传输失败：同一 Wi-Fi 下重试');
    throw friendlyError(error);
  } finally {
    await closeActive(context);
    activeContext = null;
  }
}

/** 注册接收回调，回调参数为 { id, blob, meta }。 */
export function onCardReceived(callback) {
  if (typeof callback !== 'function') throw new TypeError('callback 必须是函数');
  cardListeners.add(callback);
  return () => cardListeners.delete(callback);
}

/** 订阅 IDLE/TRY_LAN/TRY_PUBLIC/RELAY/DONE/FAIL。 */
export function onTransportState(callback) {
  if (typeof callback !== 'function') throw new TypeError('callback 必须是函数');
  stateListeners.add(callback);
  callback(getTransportState());
  return () => stateListeners.delete(callback);
}

export function getTransportState() {
  return {
    ...currentState,
    preferredPath,
    pairing: activePairing
      ? { id: activePairing.id, role: activePairing.role, state: activePairing.state }
      : null
  };
}

/** 手动路径只影响下一次发送；传输建立后的连接不会被切换。 */
export function setPreferredPath(path) {
  if (!Object.values(TRANSPORT_PATHS).includes(path)) throw new Error('未知传输路径');
  preferredPath = path;
  devLog('info', `首选传输路径已切换为 ${path}`);
  emitState();
}

/** 开发台诊断信息，不参与传输逻辑。 */
export function getDiagnostics() {
  return {
    secureContext: Boolean(globalThis.isSecureContext),
    webrtc: Boolean(globalThis.RTCPeerConnection),
    online: Boolean(globalThis.navigator?.online),
    protocol: globalThis.location?.protocol || '',
    state: getTransportState(),
    chunkSize: CHUNK_SIZE,
    lanTimeoutMs: LAN_TIMEOUT_MS,
    publicTimeoutMs: PUBLIC_TIMEOUT_MS
  };
}
