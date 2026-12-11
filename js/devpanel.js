/*
 * STAR · 连接开发台
 *
 * 纯 JavaScript 动态创建，不修改 HTML；包含：概览、局域网配对、公共信令、接入接口、日志。
 * 所有重模块（transport / publicsignal / localdb / discovery）均在交互时按需 import。
 * 界面只使用纯文本，不使用任何 Emoji。
 *
 * 局域网配对不做自动发现：邀请方生成邀请码，加入方回传应答码，双方各粘贴一次。
 * 公共路径依赖宿主注册的适配器；内置 broadcast-debug 仅用于同源标签页调试。
 *
 * TODO：需要多卡片并发时补充队列视图；当前一次只发送一张。
 */

import { log, onLog, getLogs, clearLogs, formatLogTime } from './devlog.js';

let panel = null;
let activeTab = 'overview';
let clickCount = 0;
let clickTimer = null;
let currentPairing = null;
let unsubscribeState = null;
let unsubscribeLog = null;
let unsubscribeCards = null;
let unsubscribeSignal = null;
let unsubscribeSignalStatus = null;
const previews = [];

const TABS = [
  { id: 'overview', label: '概览' },
  { id: 'lan', label: '局域网配对' },
  { id: 'public', label: '公共信令' },
  { id: 'api', label: '接入接口' },
  { id: 'log', label: '日志' }
];

const API_TEXT = [
  'window.STAR',
  '  .version                       // 接口版本',
  '  .openDevPanel(tab?)            // 打开连接开发台：overview | lan | public | api | log',
  '  .openDiscovery()               // 打开环境自检',
  '  .checkEnvironment()            // 返回检测结果数组',
  '  .sendCard(blob, meta)          // 发送卡片（已配对时优先走局域网）',
  '  .onCardReceived(cb)            // 订阅接收，返回取消函数（Promise）',
  '  .onTransportState(cb)          // 订阅传输状态',
  '  .registerSignalAdapter(adapter)// 注册公共信令适配器',
  '  .listSignalAdapters()          // 列出已注册适配器',
  '  .transport()                   // 完整 transport 模块',
  '  .publicsignal()                // 完整 publicsignal 模块',
  '  .db()                          // localdb 模块',
  '  .share()                       // share 模块',
  '  .log(level, message)           // 写入开发日志',
  '  .onLog(cb)                     // 订阅日志',
  '',
  '适配器形状：',
  '{',
  "  id: 'my-signal',",
  "  label: '我的公共信令',",
  '  async connect(room, { onData, onEvent }) {',
  '    return {',
  '      async send(data) {},',
  '      async requestRelay() {},',
  '      async close() {}',
  '    };',
  '  }',
  '}'
].join('\n');

const STYLE = `
#starDevPanel, #starDevPanel * { box-sizing: border-box; }
#starDevPanel {
  position: fixed; right: 12px; bottom: 12px; z-index: 10030;
  width: min(580px, calc(100vw - 20px)); max-height: 86vh; overflow: auto;
  padding: 14px; border: 1px solid #8b6f35; border-radius: 12px;
  background: rgba(10, 10, 10, .97); color: #ece6d6;
  font: 12px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace;
  box-shadow: 0 12px 44px rgba(0, 0, 0, .62);
}
#starDevPanel button {
  padding: 5px 9px; border: 1px solid #4a4436; border-radius: 5px;
  background: #1b1a15; color: #e6dfcc; font: inherit; cursor: pointer;
}
#starDevPanel button:hover { border-color: #8b6f35; }
#starDevPanel button.primary { border-color: #8b6f35; background: #2a2417; color: #f0dda4; }
#starDevPanel button:disabled { opacity: .5; cursor: not-allowed; }
#starDevPanel button.active { border-color: #8b6f35; background: #2a2417; color: #f0dda4; }
#starDevPanel textarea {
  width: 100%; min-height: 62px; resize: vertical; padding: 8px;
  border: 1px solid #3a382f; border-radius: 6px; background: #12110e;
  color: #e6dfcc; font: 11px/1.5 ui-monospace, monospace; word-break: break-all;
}
#starDevPanel input[type="text"], #starDevPanel select {
  padding: 6px 8px; border: 1px solid #3a382f; border-radius: 6px;
  background: #12110e; color: #e6dfcc; font: inherit;
}
#starDevPanel input[type="text"] { width: 100%; }
#starDevPanel h3 { margin: 0 0 8px; font-size: 12px; color: #e3c77a; }
#starDevPanel .sdp-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
#starDevPanel .sdp-section[hidden] { display: none !important; }
#starDevPanel .sdp-card {
  border: 1px solid #2c2a22; border-radius: 8px; padding: 10px;
  margin-bottom: 10px; background: #141310;
}
#starDevPanel .sdp-muted { color: #a9a493; font-size: 11px; line-height: 1.65; }
#starDevPanel .sdp-status {
  padding: 8px 10px; border: 1px solid #3a382f; border-radius: 6px;
  margin-bottom: 8px; color: #e3c77a; word-break: break-all;
}
#starDevPanel .sdp-row { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; align-items: center; }
#starDevPanel .sdp-pre {
  margin: 0; padding: 8px; border: 1px solid #2c2a22; border-radius: 6px;
  background: #0e0d0b; color: #b9b3a3; font: 11px/1.55 ui-monospace, monospace;
  white-space: pre-wrap; word-break: break-word; max-height: 240px; overflow: auto;
}
#starDevPanel .sdp-preview { display: grid; grid-template-columns: repeat(auto-fill, minmax(108px, 1fr)); gap: 8px; }
#starDevPanel .sdp-preview figure { margin: 0; border: 1px solid #2c2a22; border-radius: 6px; overflow: hidden; background: #0e0d0b; }
#starDevPanel .sdp-preview img { display: block; width: 100%; height: auto; }
#starDevPanel .sdp-preview figcaption { padding: 4px 6px; color: #a9a493; font-size: 10px; word-break: break-all; }
`;

/* ------------------------------ 基础工具 ------------------------------ */

function setText(name, value) {
  const target = panel?.querySelector(`[data-dev="${name}"]`);
  if (target) target.textContent = value;
}

function setField(name, value) {
  const target = panel?.querySelector(`[data-dev="${name}"]`);
  if (target) target.value = value;
}

function getField(name) {
  const target = panel?.querySelector(`[data-dev="${name}"]`);
  return target ? String(target.value || '').trim() : '';
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) { /* 无剪贴板权限时退回 execCommand */ }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0;';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch (_) {
    return false;
  }
}

async function copyFrom(name, label) {
  const value = getField(name);
  if (!value) throw new Error(`${label}为空`);
  const ok = await copyText(value);
  log(ok ? 'success' : 'warn', ok ? `${label}已复制` : `${label}复制失败，请手动选择文本`);
}

async function makeTestCard(label = 'STAR TRANSPORT TEST') {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 200;
  const context = canvas.getContext('2d');
  context.fillStyle = '#15130d';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#8b6f35';
  context.lineWidth = 2;
  context.strokeRect(10, 10, 340, 180);
  context.fillStyle = '#e3c77a';
  context.font = '20px sans-serif';
  context.fillText(label, 24, 92);
  context.fillStyle = '#a9a493';
  context.font = '12px monospace';
  context.fillText(new Date().toLocaleString(), 24, 122);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('测试卡片生成失败');
  return blob;
}

function logText() {
  return getLogs()
    .map(entry => `${formatLogTime(entry.time)} [${entry.level.toUpperCase()}] ${entry.message}`)
    .join('\n');
}

/* ------------------------------ 面板结构 ------------------------------ */

function buildOverviewSection() {
  const section = document.createElement('section');
  section.className = 'sdp-section';
  section.dataset.section = 'overview';
  section.innerHTML = `
    <div class="sdp-status" data-dev="status">IDLE / NONE · 等待传输</div>
    <div class="sdp-row">
      <button type="button" data-path="AUTO" class="primary">自动</button>
      <button type="button" data-path="LAN">仅局域网</button>
      <button type="button" data-path="PUBLIC">仅公共信令</button>
      <button type="button" data-path="RELAY">强制中转</button>
    </div>
    <div class="sdp-muted">路径顺序：局域网直连优先，失败后公共信令打洞，再失败由公共信令库自动中转。中转数据会经过公共节点，请勿发送未确认的敏感内容。</div>
    <pre class="sdp-pre" data-dev="diag" style="margin-top:8px;">读取诊断信息…</pre>
    <div class="sdp-row">
      <button type="button" data-dev="env">运行环境自检</button>
      <button type="button" data-dev="copy-diag">复制诊断信息</button>
    </div>
    <div class="sdp-muted" data-dev="env-result">尚未运行环境自检。</div>
  `;
  return section;
}

function buildLanSection() {
  const section = document.createElement('section');
  section.className = 'sdp-section';
  section.dataset.section = 'lan';
  section.innerHTML = `
    <div class="sdp-card">
      <h3>配对角色</h3>
      <div class="sdp-row">
        <button type="button" data-lan-role="host" class="primary">我是接收方（创建邀请）</button>
        <button type="button" data-lan-role="guest">我是发送方（加入邀请）</button>
        <button type="button" data-dev="loopback">本机回环自测</button>
      </div>
      <div class="sdp-muted">不依赖自动发现：邀请方生成邀请码，加入方回传应答码，双向各粘贴一次即可建立 DataChannel。全流程不经过任何服务器。</div>
    </div>

    <div class="sdp-card" data-lan-panel="host">
      <h3>邀请方</h3>
      <div class="sdp-row">
        <button type="button" data-dev="create-invite" class="primary">创建邀请码</button>
        <button type="button" data-dev="copy-invite">复制邀请码</button>
      </div>
      <textarea data-dev="invite-code" readonly placeholder="邀请码会显示在这里，形如 STARLAN1:..."></textarea>
      <div class="sdp-muted" style="margin:8px 0 4px;">把邀请码发给对方，再粘贴对方回传的应答码：</div>
      <textarea data-dev="answer-input" placeholder="粘贴应答码 STARLAN1:..."></textarea>
      <div class="sdp-row">
        <button type="button" data-dev="accept-answer" class="primary">接受应答码并连接</button>
      </div>
    </div>

    <div class="sdp-card" data-lan-panel="guest" hidden>
      <h3>加入方</h3>
      <textarea data-dev="invite-input" placeholder="粘贴对方的邀请码 STARLAN1:..."></textarea>
      <div class="sdp-row">
        <button type="button" data-dev="join-invite" class="primary">生成应答码</button>
        <button type="button" data-dev="copy-answer">复制应答码</button>
      </div>
      <textarea data-dev="answer-code" readonly placeholder="应答码会显示在这里"></textarea>
      <div class="sdp-muted">把应答码回传给邀请方后，双方会自动完成局域网握手。</div>
    </div>

    <div class="sdp-card">
      <div class="sdp-status" data-dev="lan-status">未建立局域网连接</div>
      <div class="sdp-row">
        <button type="button" data-dev="lan-send" class="primary">发送测试卡片</button>
        <button type="button" data-dev="lan-close">断开连接</button>
      </div>
      <div class="sdp-muted" style="margin-bottom:6px;">收到的卡片（同时写入 IndexedDB）</div>
      <div class="sdp-preview" data-dev="lan-cards"></div>
    </div>
  `;
  return section;
}

function buildPublicSection() {
  const section = document.createElement('section');
  section.className = 'sdp-section';
  section.dataset.section = 'public';
  section.innerHTML = `
    <div class="sdp-card">
      <h3>适配器与房间</h3>
      <div class="sdp-row">
        <select data-dev="adapter" style="flex:1;min-width:180px;"></select>
        <button type="button" data-dev="refresh-adapters">刷新适配器</button>
      </div>
      <div class="sdp-row">
        <input type="text" data-dev="room" placeholder="房间号（留空自动生成）">
      </div>
      <div class="sdp-row">
        <button type="button" data-dev="public-connect" class="primary">连接</button>
        <button type="button" data-dev="public-close">断开</button>
        <button type="button" data-dev="public-relay">请求中转</button>
      </div>
      <div class="sdp-status" data-dev="public-status">公共信令未连接</div>
      <div class="sdp-muted">内置 broadcast-debug 只用于同源标签页验证路径 B，不是公共节点。真实跨网络接入请注册第三方适配器。</div>
      <div class="sdp-row">
        <button type="button" data-dev="public-send" class="primary">发送测试卡片（公共路径）</button>
      </div>
    </div>
    <div class="sdp-card">
      <h3>信令事件</h3>
      <pre class="sdp-pre" data-dev="public-events">暂无事件</pre>
    </div>
  `;
  return section;
}

function buildApiSection() {
  const section = document.createElement('section');
  section.className = 'sdp-section';
  section.dataset.section = 'api';
  section.innerHTML = `
    <div class="sdp-card">
      <h3>window.STAR 接入接口</h3>
      <div class="sdp-muted" data-dev="api-state">检测中…</div>
      <pre class="sdp-pre" data-dev="api-list" style="margin-top:8px;"></pre>
      <div class="sdp-row">
        <button type="button" data-dev="copy-api">复制接口清单</button>
        <button type="button" data-dev="test-api" class="primary">通过接口发送测试卡片</button>
      </div>
      <div class="sdp-muted">通过接口发送时会使用当前已打开的局域网配对；没有配对时按首选路径尝试公共信令。</div>
    </div>
    <div class="sdp-card">
      <h3>注册公共信令适配器</h3>
      <div class="sdp-muted" style="margin-bottom:6px;">在控制台或接入脚本中调用，库由宿主自行加载，本项目不打包第三方源码。</div>
      <pre class="sdp-pre">STAR.registerSignalAdapter({
  id: 'my-signal',
  label: '我的公共信令',
  async connect(room, { onData, onEvent }) {
    return {
      async send(data) {},
      async requestRelay() {},
      async close() {}
    };
  }
});</pre>
    </div>
  `;
  return section;
}

function buildLogSection() {
  const section = document.createElement('section');
  section.className = 'sdp-section';
  section.dataset.section = 'log';
  section.innerHTML = `
    <div class="sdp-row">
      <button type="button" data-dev="log-clear">清空日志</button>
      <button type="button" data-dev="log-copy">复制日志</button>
    </div>
    <pre class="sdp-pre" data-dev="log" style="max-height:360px;">暂无日志</pre>
  `;
  return section;
}

function buildPanel() {
  const element = document.createElement('aside');
  element.id = 'starDevPanel';
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'STAR 连接开发台');
  element.style.display = 'none';

  const style = document.createElement('style');
  style.textContent = STYLE;

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;';
  header.innerHTML = `
    <strong style="font-size:13px;letter-spacing:.5px;color:#e3c77a;">STAR 连接开发台</strong>
    <button type="button" data-dev="close">关闭</button>
  `;

  const subtitle = document.createElement('div');
  subtitle.className = 'sdp-muted';
  subtitle.style.margin = '2px 0 10px';
  subtitle.textContent = '局域网配对 / 公共信令 / 接入接口 / 开发日志';

  const tabs = document.createElement('div');
  tabs.className = 'sdp-tabs';
  TABS.forEach(tab => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.tab = tab.id;
    button.textContent = tab.label;
    if (tab.id === activeTab) button.classList.add('active');
    tabs.appendChild(button);
  });

  element.append(style, header, subtitle, tabs,
    buildOverviewSection(), buildLanSection(), buildPublicSection(), buildApiSection(), buildLogSection());
  return element;
}

/* ------------------------------ 渲染与状态 ------------------------------ */

function renderState(state) {
  setText('status', `${state.phase} / ${state.path} · ${state.message || '就绪'} · 首选：${state.preferredPath}`);
  panel?.querySelectorAll('[data-path]').forEach(button => {
    button.classList.toggle('primary', button.dataset.path === state.preferredPath);
  });
  if (activeTab === 'overview') refreshDiagnostics().catch(() => {});
}

function refreshLogView(entries = getLogs()) {
  const pre = panel?.querySelector('[data-dev="log"]');
  if (!pre) return;
  pre.textContent = entries.length
    ? entries.map(entry => `${formatLogTime(entry.time)} [${entry.level.toUpperCase()}] ${entry.message}`).join('\n')
    : '暂无日志';
  pre.scrollTop = pre.scrollHeight;
}

async function refreshDiagnostics() {
  const target = panel?.querySelector('[data-dev="diag"]');
  if (!target) return;
  const transport = await import('./transport.js');
  const diagnostics = transport.getDiagnostics();
  const pairing = transport.getActivePairing();
  target.textContent = [
    `安全上下文：${diagnostics.secureContext ? '是' : '否（需要 HTTPS 或 localhost）'}`,
    `WebRTC：${diagnostics.webrtc ? '可用' : '不可用'}`,
    `网络：${diagnostics.online ? '在线' : '离线'}`,
    `页面协议：${diagnostics.protocol || '未知'}`,
    `传输状态：${diagnostics.state.phase} / ${diagnostics.state.path} · 首选 ${diagnostics.state.preferredPath}`,
    `局域网配对：${pairing ? `${pairing.role} / ${pairing.state}` : '未创建'}`,
    `分片大小：${diagnostics.chunkSize} 字节 · LAN ${diagnostics.lanTimeoutMs}ms · PUBLIC ${diagnostics.publicTimeoutMs}ms`
  ].join('\n');
}

function refreshApiInfo() {
  const pre = panel?.querySelector('[data-dev="api-list"]');
  if (pre) pre.textContent = API_TEXT;
  const state = panel?.querySelector('[data-dev="api-state"]');
  if (state) {
    state.textContent = globalThis.STAR
      ? `window.STAR 已注入 · v${globalThis.STAR.version || '未知'}`
      : 'window.STAR 尚未注入；可执行 import("./js/api.js").then(m => m.installStarAPI())。';
  }
}

async function refreshAdapterOptions() {
  const select = panel?.querySelector('[data-dev="adapter"]');
  if (!select) return;
  const { listAdapters, getActiveAdapterId } = await import('./publicsignal.js');
  const adapters = listAdapters();
  const current = select.value || getActiveAdapterId();
  select.replaceChildren();
  adapters.forEach(adapter => {
    const option = document.createElement('option');
    option.value = adapter.id;
    option.textContent = adapter.label;
    select.appendChild(option);
  });
  if (!adapters.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = '未注册适配器';
    select.appendChild(option);
  } else if (adapters.some(adapter => adapter.id === current)) {
    select.value = current;
  }
}

function switchTab(tabId) {
  if (!TABS.some(tab => tab.id === tabId)) return;
  activeTab = tabId;
  panel.querySelectorAll('[data-tab]').forEach(button => {
    button.classList.toggle('active', button.dataset.tab === tabId);
  });
  panel.querySelectorAll('[data-section]').forEach(section => {
    section.hidden = section.dataset.section !== tabId;
  });
  if (tabId === 'overview') refreshDiagnostics().catch(() => {});
  if (tabId === 'public') refreshAdapterOptions().catch(() => {});
  if (tabId === 'api') refreshApiInfo();
  if (tabId === 'log') refreshLogView();
}

function setLanRole(role) {
  panel.querySelectorAll('[data-lan-role]').forEach(button => {
    button.classList.toggle('primary', button.dataset.lanRole === role);
  });
  panel.querySelectorAll('[data-lan-panel]').forEach(section => {
    section.hidden = section.dataset.lanPanel !== role;
  });
}

function appendPreview(card) {
  const box = panel?.querySelector('[data-dev="lan-cards"]');
  if (!box) return;
  const figure = document.createElement('figure');
  const image = document.createElement('img');
  const url = URL.createObjectURL(card.blob);
  image.src = url;
  image.alt = card.meta?.name || '收到的卡片';
  const caption = document.createElement('figcaption');
  caption.textContent = card.meta?.name || '收到的卡片';
  figure.append(image, caption);
  box.appendChild(figure);
  previews.push({ figure, url });
  while (previews.length > 6) {
    const old = previews.shift();
    URL.revokeObjectURL(old.url);
    old.figure.remove();
  }
}

async function handleIncomingCard(card) {
  appendPreview(card);
  try {
    const { putCard, pruneLRU } = await import('./localdb.js');
    await putCard({ id: card.id, blob: card.blob, meta: card.meta });
    await pruneLRU(50);
    log('success', `卡片已写入本地库：${card.id}`);
  } catch (error) {
    log('warn', `本地保存失败：${error.message}`);
  }
}

async function ensureSubscriptions() {
  if (!unsubscribeState) {
    const transport = await import('./transport.js');
    unsubscribeState = transport.onTransportState(renderState);
  }
  if (!unsubscribeCards) {
    const transport = await import('./transport.js');
    unsubscribeCards = transport.onCardReceived(handleIncomingCard);
  }
  if (!unsubscribeLog) {
    unsubscribeLog = onLog(refreshLogView);
  }
  if (!unsubscribeSignal) {
    const signal = await import('./publicsignal.js');
    unsubscribeSignal = signal.onSignalEvent(event => {
      const box = panel?.querySelector('[data-dev="public-events"]');
      if (!box) return;
      const line = `${formatLogTime(Date.now())} · ${event?.type || JSON.stringify(event)}${event?.simulated ? '（模拟）' : ''}`;
      box.textContent = box.textContent === '暂无事件' ? line : `${box.textContent}\n${line}`;
      box.scrollTop = box.scrollHeight;
    });
    unsubscribeSignalStatus = signal.onStatus(status => {
      const text = `公共信令：${status.state}${status.message ? ` · ${status.message}` : ''}${status.adapterId ? ` · ${status.adapterId}` : ''}`;
      setText('public-status', text);
    });
  }
}

/* ------------------------------ 交互动作 ------------------------------ */

function bindPairingState(pairing) {
  pairing.onState(state => {
    setText('lan-status', `配对 ${state.role} · ${state.state}${state.message ? ` · ${state.message}` : ''}`);
  });
}

async function handleCreateInvite(button) {
  button.disabled = true;
  try {
    if (currentPairing) {
      try { currentPairing.close(); } catch (_) {}
      currentPairing = null;
    }
    const transport = await import('./transport.js');
    currentPairing = await transport.createLanInvite();
    setField('invite-code', currentPairing.inviteCode);
    setField('answer-input', '');
    bindPairingState(currentPairing);
    log('success', '邀请码已生成，请发送给对方');
  } finally {
    button.disabled = false;
  }
}

async function handleAcceptAnswer(button) {
  if (!currentPairing) throw new Error('请先创建邀请码');
  const code = getField('answer-input');
  if (!code) throw new Error('请粘贴对方回传的应答码');
  button.disabled = true;
  button.textContent = '连接中…';
  try {
    await currentPairing.acceptAnswerCode(code);
    log('success', '局域网连接已建立');
  } finally {
    button.disabled = false;
    button.textContent = '接受应答码并连接';
  }
}

async function handleJoinInvite(button) {
  const code = getField('invite-input');
  if (!code) throw new Error('请粘贴邀请码');
  button.disabled = true;
  try {
    if (currentPairing) {
      try { currentPairing.close(); } catch (_) {}
      currentPairing = null;
    }
    const transport = await import('./transport.js');
    currentPairing = await transport.joinLanInvite(code);
    setField('answer-code', currentPairing.answerCode);
    bindPairingState(currentPairing);
    currentPairing.waitForOpen(60000)
      .then(() => log('success', '局域网连接已建立'))
      .catch(error => log('warn', error.message));
    log('success', '应答码已生成，请回传给邀请方');
  } finally {
    button.disabled = false;
  }
}

async function handleLoopback(button) {
  button.disabled = true;
  button.textContent = '回环测试中…';
  const transport = await import('./transport.js');
  let guest = null;
  let received = null;
  const off = transport.onCardReceived(card => { received = card; });
  try {
    if (currentPairing) {
      try { currentPairing.close(); } catch (_) {}
      currentPairing = null;
    }
    const host = await transport.createLanInvite();
    try {
      guest = await transport.joinLanInvite(host.inviteCode);
      await host.acceptAnswerCode(guest.answerCode);
      await guest.waitForOpen(15000);

      const blob = await makeTestCard('LOOPBACK TEST');
      await host.send(blob, { name: '回环自测卡片', id: `loopback-${Date.now()}` });

      const started = Date.now();
      while (!received && Date.now() - started < 5000) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (!received) throw new Error('5 秒内未收到回环卡片');
      if (received.blob.size !== blob.size) {
        throw new Error(`回环大小不一致：${received.blob.size}/${blob.size}`);
      }
      setText('lan-status', `回环自测通过 · ${received.blob.size} 字节`);
      log('success', `回环自测通过：${received.blob.size} 字节`);
    } finally {
      try { host.close(); } catch (_) {}
    }
  } finally {
    off();
    try { guest?.close(); } catch (_) {}
    button.disabled = false;
    button.textContent = '本机回环自测';
  }
}

async function handleLanSend(button) {
  if (!currentPairing || currentPairing.state !== 'open') {
    throw new Error('请先完成局域网配对并等待连接建立');
  }
  button.disabled = true;
  try {
    const blob = await makeTestCard('LAN TEST');
    await currentPairing.send(blob, {
      name: '局域网测试卡片',
      source: 'devpanel',
      role: currentPairing.role
    });
    log('success', `局域网测试卡片已发出：${blob.size} 字节`);
  } finally {
    button.disabled = false;
  }
}

function handleLanClose() {
  if (!currentPairing) throw new Error('当前没有局域网配对');
  currentPairing.close();
  currentPairing = null;
  setText('lan-status', '未建立局域网连接');
  log('info', '局域网配对已断开');
}

async function handlePublicConnect(button) {
  const adapterId = panel.querySelector('[data-dev="adapter"]').value;
  if (!adapterId) throw new Error('没有可用的公共信令适配器');
  let room = getField('room');
  if (!room) {
    room = `star-dev-${Date.now().toString(36)}`;
    setField('room', room);
  }
  button.disabled = true;
  try {
    const signal = await import('./publicsignal.js');
    await signal.connect(room, { adapterId });
    setText('public-status', `公共信令已连接 · ${adapterId} · 房间 ${room}`);
  } finally {
    button.disabled = false;
  }
}

async function handlePublicClose() {
  const signal = await import('./publicsignal.js');
  await signal.close();
  setText('public-status', '公共信令未连接');
}

async function handlePublicRelay() {
  const signal = await import('./publicsignal.js');
  await signal.requestRelay();
  log('warn', '已请求中转，数据将经过公共节点');
}

async function handlePublicSend(button) {
  const adapterId = panel.querySelector('[data-dev="adapter"]').value;
  const room = getField('room') || `star-dev-${Date.now().toString(36)}`;
  button.disabled = true;
  try {
    const transport = await import('./transport.js');
    transport.setPreferredPath('PUBLIC');
    const blob = await makeTestCard('PUBLIC TEST');
    await transport.sendCard(blob, {
      roomOrCode: room,
      adapterId,
      name: '公共路径测试卡片',
      source: 'devpanel'
    });
    log('success', `公共路径测试卡片已发出：${blob.size} 字节`);
  } finally {
    button.disabled = false;
  }
}

async function handleApiSend(button) {
  button.disabled = true;
  try {
    const blob = await makeTestCard('STAR API TEST');
    if (globalThis.STAR?.sendCard) {
      await globalThis.STAR.sendCard(blob, { name: 'STAR 接入接口测试卡片', source: 'window.STAR' });
    } else {
      const transport = await import('./transport.js');
      await transport.sendCard(blob, { name: 'STAR 接入接口测试卡片', source: 'transport' });
    }
    log('success', '已通过接入接口发送测试卡片');
  } finally {
    button.disabled = false;
  }
}

async function handleEnvironment() {
  const box = panel.querySelector('[data-dev="env-result"]');
  box.textContent = '检测中…';
  const { checkEnvironment } = await import('./discovery.js');
  const results = await checkEnvironment();
  box.replaceChildren();
  results.forEach(result => {
    const line = document.createElement('div');
    line.style.cssText = 'padding:3px 0;border-bottom:1px solid #22201a;';
    const state = document.createElement('span');
    state.textContent = result.pass ? '[ 通过 ]' : '[ 失败 ]';
    state.style.cssText = `color:${result.pass ? '#7bd88f' : '#f08a7a'};font-weight:700;margin-right:6px;`;
    line.append(state, `${result.label} · ${result.detail}`);
    box.appendChild(line);
  });
}

function handleClosePanel() {
  hidePanel();
  log('info', '连接开发台已关闭；已建立的配对不会被自动断开');
}

/* ------------------------------ 事件绑定与生命周期 ------------------------------ */

function bindEvents() {
  const handlers = {
    close: handleClosePanel,
    env: handleEnvironment,
    'copy-diag': async () => {
      const text = panel.querySelector('[data-dev="diag"]')?.textContent || '';
      const ok = await copyText(text);
      log(ok ? 'success' : 'warn', ok ? '诊断信息已复制' : '诊断信息复制失败');
    },
    'create-invite': handleCreateInvite,
    'copy-invite': () => copyFrom('invite-code', '邀请码'),
    'accept-answer': handleAcceptAnswer,
    'join-invite': handleJoinInvite,
    'copy-answer': () => copyFrom('answer-code', '应答码'),
    loopback: handleLoopback,
    'lan-send': handleLanSend,
    'lan-close': handleLanClose,
    'refresh-adapters': async () => {
      await refreshAdapterOptions();
      log('info', '适配器列表已刷新');
    },
    'public-connect': handlePublicConnect,
    'public-close': handlePublicClose,
    'public-relay': handlePublicRelay,
    'public-send': handlePublicSend,
    'copy-api': async () => {
      const ok = await copyText(API_TEXT);
      log(ok ? 'success' : 'warn', ok ? '接口清单已复制' : '接口清单复制失败');
    },
    'test-api': handleApiSend,
    'log-clear': () => {
      clearLogs();
      log('info', '日志已清空');
    },
    'log-copy': async () => {
      const ok = await copyText(logText());
      log(ok ? 'success' : 'warn', ok ? '日志已复制' : '日志复制失败');
    }
  };

  panel.addEventListener('click', event => {
    const tabButton = event.target.closest('[data-tab]');
    if (tabButton) {
      switchTab(tabButton.dataset.tab);
      return;
    }

    const pathButton = event.target.closest('[data-path]');
    if (pathButton) {
      Promise.resolve(import('./transport.js'))
        .then(({ setPreferredPath }) => setPreferredPath(pathButton.dataset.path))
        .catch(error => log('error', `切换路径失败：${error.message}`));
      return;
    }

    const roleButton = event.target.closest('[data-lan-role]');
    if (roleButton) {
      setLanRole(roleButton.dataset.lanRole);
      return;
    }

    const actionButton = event.target.closest('[data-dev]');
    if (!actionButton || actionButton.disabled) return;
    const handler = handlers[actionButton.dataset.dev];
    if (!handler) return;
    Promise.resolve(handler(actionButton)).catch(error => {
      log('error', `${actionButton.textContent.trim()}失败：${error.message}`);
    });
  });

  // 连点 logo 5 次仍可打开开发台，保留原有隐藏入口。
  document.addEventListener('click', event => {
    const logo = event.target.closest('.sidebar-logo, .landing-logo, .site-logo, .logo, img[alt="STAR"], img[alt="STAR Logo"]');
    if (!logo) {
      clickCount = 0;
      return;
    }
    clearTimeout(clickTimer);
    clickCount += 1;
    if (clickCount >= 5) {
      clickCount = 0;
      openDevPanel('overview');
      return;
    }
    clickTimer = setTimeout(() => { clickCount = 0; }, 1800);
  });
}

function showPanel() {
  if (!panel) return;
  panel.hidden = false;
  panel.style.display = 'block';
  ensureSubscriptions().catch(error => log('error', `开发台初始化失败：${error.message}`));
  refreshApiInfo();
  refreshAdapterOptions().catch(() => {});
  refreshLogView();
  switchTab(activeTab);
}

function hidePanel() {
  if (!panel) return;
  panel.hidden = true;
  panel.style.display = 'none';
}

/** 创建（或复用）开发台；命中 ?dev=1 时自动显示。 */
export function initDevPanel() {
  if (!panel) {
    panel = buildPanel();
    document.body.appendChild(panel);
    bindEvents();
    setLanRole('host');
    switchTab(activeTab);
  }
  if (new URLSearchParams(location.search).get('dev') === '1') showPanel();
  return panel;
}

/** 外部接入与发现组件统一入口：打开指定标签页并显示。 */
export function openDevPanel(tabId = 'overview') {
  const element = initDevPanel();
  if (tabId) switchTab(tabId);
  showPanel();
  return element;
}

export function showDevPanel(tabId = 'overview') {
  return openDevPanel(tabId);
}

export function hideDevPanel() {
  hidePanel();
}
