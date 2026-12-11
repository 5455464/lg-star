/*
 * STAR · 环境扫描与开发者入口
 * 全部 UI 由 JavaScript 动态创建，不修改 HTML，不引入第三方库。
 * 界面只使用纯文本与 CSS 颜色，不使用 Emoji。
 * 检测项覆盖安全上下文、WebRTC、蓝牙、IndexedDB、Service Worker、剪贴板与调试信令。
 *
 * 入口按钮 `[ 环境自检与调试 ]` 由浏览页动态插入；检测完成后可进入连接开发台。
 * TODO：需要时再补充网络质量、存储配额与局域网权限探测。
 */

function probeIndexedDB() {
  return new Promise(resolve => {
    if (!globalThis.indexedDB) {
      resolve(false);
      return;
    }
    let settled = false;
    const settle = value => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    try {
      const request = indexedDB.open('star-probe-db', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('probe');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.close();
        try { indexedDB.deleteDatabase('star-probe-db'); } catch (_) {}
        settle(true);
      };
      request.onerror = () => settle(false);
      request.onblocked = () => settle(true);
    } catch (_) {
      settle(false);
    }
  });
}

/** 执行环境自检，返回 [{ label, pass, detail }]。 */
export async function checkEnvironment() {
  const indexedDBReady = await probeIndexedDB();
  return [
    {
      label: '安全上下文（HTTPS）',
      pass: Boolean(window.isSecureContext),
      detail: window.isSecureContext ? '当前为安全上下文' : '需要 HTTPS 或 localhost'
    },
    {
      label: 'WebRTC 数据通道',
      pass: Boolean(window.RTCPeerConnection),
      detail: window.RTCPeerConnection ? '浏览器提供 RTCPeerConnection' : '当前浏览器不支持 WebRTC'
    },
    {
      label: 'Web Bluetooth',
      pass: Boolean(navigator.bluetooth),
      detail: navigator.bluetooth ? '浏览器提供蓝牙接口' : '当前浏览器不支持 Web Bluetooth'
    },
    {
      label: 'IndexedDB 本地卡片库',
      pass: indexedDBReady,
      detail: indexedDBReady ? '可读写 IndexedDB' : 'IndexedDB 不可用，本地卡片无法保存'
    },
    {
      label: 'Service Worker 离线壳',
      pass: Boolean(navigator.serviceWorker),
      detail: navigator.serviceWorker ? '支持离线缓存与静态资源更新' : '当前环境不支持 Service Worker'
    },
    {
      label: '剪贴板写入',
      pass: Boolean(navigator.clipboard?.writeText),
      detail: navigator.clipboard?.writeText ? '可一键复制连接码' : '需手动选择连接码文本'
    },
    {
      label: 'BroadcastChannel 调试信令',
      pass: typeof BroadcastChannel === 'function',
      detail: typeof BroadcastChannel === 'function' ? '可用于同源标签页调试路径 B' : '调试适配器不可用'
    },
    {
      label: '网络连接状态',
      pass: Boolean(navigator.onLine),
      detail: navigator.onLine ? '设备当前报告为在线' : '设备当前报告为离线'
    }
  ];
}

function createButton(text, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  return button;
}

function renderResults(list, results) {
  list.replaceChildren();
  results.forEach(result => {
    const item = document.createElement('li');
    const text = document.createElement('div');
    const label = document.createElement('strong');
    const detail = document.createElement('div');
    const state = document.createElement('span');

    item.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:11px 0;border-bottom:1px solid #eaecf0;';
    label.textContent = result.label;
    label.style.cssText = 'display:block;font-size:14px;line-height:1.5;';
    detail.textContent = result.detail;
    detail.style.cssText = 'margin-top:3px;color:#667085;font-size:12px;line-height:1.5;';
    state.textContent = result.pass ? '[ 通过 ]' : '[ 失败 ]';
    state.style.cssText = `flex:none;font-size:13px;font-weight:700;color:${result.pass ? '#067647' : '#b42318'};`;
    text.append(label, detail);
    item.append(text, state);
    list.appendChild(item);
  });
}

function showEnvironmentDialog() {
  const previousFocus = document.activeElement;
  const overlay = document.createElement('div');
  const dialog = document.createElement('section');
  const title = document.createElement('h2');
  const description = document.createElement('p');
  const list = document.createElement('ul');
  const scanButton = createButton('[ 重新扫描 ]', 'star-discovery-scan');
  const status = document.createElement('p');
  const actions = document.createElement('div');
  const cancelButton = createButton('取消', 'star-discovery-cancel');
  const developerButton = createButton('进入连接开发台', 'star-discovery-developer');
  const titleId = `starDiscoveryTitle-${Date.now()}`;

  overlay.className = 'star-discovery-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10020;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.68);';
  dialog.className = 'star-discovery-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', titleId);
  dialog.style.cssText = 'width:min(540px,100%);max-height:86vh;overflow:auto;padding:24px;border:1px solid #d0d5dd;border-radius:12px;background:#fff;color:#101828;box-shadow:0 20px 50px rgba(0,0,0,.28);font-family:system-ui,sans-serif;';
  title.id = titleId;
  title.textContent = '环境自检与连接开发台';
  title.style.cssText = 'margin:0 0 8px;font-size:20px;line-height:1.4;';
  description.textContent = '检测浏览器是否具备卡片传输所需能力，检测完成后可进入连接开发台。';
  description.style.cssText = 'margin:0 0 16px;color:#475467;font-size:14px;line-height:1.6;';
  list.style.cssText = 'margin:16px 0;padding:0;list-style:none;border-top:1px solid #eaecf0;';
  scanButton.style.cssText = 'padding:9px 14px;border:1px solid #344054;border-radius:6px;background:#fff;color:#101828;cursor:pointer;';
  status.style.cssText = 'min-height:20px;margin:8px 0 0;color:#b42318;font-size:13px;';
  status.setAttribute('role', 'status');
  actions.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;margin-top:20px;';
  cancelButton.style.cssText = 'padding:9px 16px;border:1px solid #98a2b3;border-radius:6px;background:#fff;color:#344054;cursor:pointer;';
  developerButton.style.cssText = 'padding:9px 16px;border:1px solid #175cd3;border-radius:6px;background:#175cd3;color:#fff;cursor:pointer;';

  async function runScan() {
    scanButton.disabled = true;
    scanButton.textContent = '[ 扫描中 ]';
    status.style.color = '#475467';
    status.textContent = '正在检测浏览器能力…';
    list.replaceChildren();
    const loading = document.createElement('li');
    loading.textContent = '检测中…';
    loading.style.cssText = 'padding:14px 0;color:#667085;font-size:13px;';
    list.appendChild(loading);
    try {
      const results = await checkEnvironment();
      if (!overlay.isConnected) return;
      renderResults(list, results);
      const failed = results.filter(result => !result.pass).length;
      status.style.color = failed ? '#b42318' : '#067647';
      status.textContent = failed
        ? `检测完成：${failed} 项不可用，缺少的能力会影响部分路径。`
        : '检测完成：全部基础能力可用。';
    } catch (error) {
      if (!overlay.isConnected) return;
      status.style.color = '#b42318';
      status.textContent = `检测失败：${error.message}`;
    } finally {
      scanButton.disabled = false;
      scanButton.textContent = '[ 重新扫描 ]';
    }
  }

  function closeDialog() {
    document.removeEventListener('keydown', handleKeydown);
    overlay.remove();
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') closeDialog();
  }

  scanButton.addEventListener('click', runScan);
  cancelButton.addEventListener('click', closeDialog);
  overlay.addEventListener('click', event => {
    if (event.target === overlay) closeDialog();
  });

  developerButton.addEventListener('click', async () => {
    developerButton.disabled = true;
    status.style.color = '#475467';
    status.textContent = '正在加载连接开发台…';
    try {
      // 所有模块导入都放在点击事件内部，禁止在文件顶部静态引入。
      const { openDevPanel } = await import('./devpanel.js');
      openDevPanel('overview');
      closeDialog();
    } catch (error) {
      status.style.color = '#b42318';
      status.textContent = `连接开发台加载失败：${error.message}`;
      developerButton.disabled = false;
    }
  });

  actions.append(cancelButton, developerButton);
  dialog.append(title, description, scanButton, list, status, actions);
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', handleKeydown);
  cancelButton.focus();
  runScan();
  return overlay;
}

/** 外部接入可直接打开自检弹层。 */
export function openDiscovery() {
  return showEnvironmentDialog();
}

export function initDiscoveryButton(containerId) {
  const container = document.getElementById(containerId);
  if (!container) throw new Error(`找不到环境自检容器：${containerId}`);

  const button = createButton('[ 环境自检与调试 ]', 'star-discovery-entry');
  button.style.cssText = 'display:block;margin:18px auto;padding:10px 18px;border:1px solid #667085;border-radius:6px;background:transparent;color:inherit;font:inherit;cursor:pointer;';
  button.addEventListener('click', () => {
    showEnvironmentDialog();
  });
  container.replaceChildren(button);
  return button;
}
