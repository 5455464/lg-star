/*
 * STAR · dev.html 交互脚本
 *
 * 职责：
 *   - 环境检测：HTTPS / Web Bluetooth / WebRTC / 网络，纯文本 [通过] / [失败]。
 *   - 卡片制作：FileReader 读取本地图片 → Canvas 合成 → 写入 IndexedDB。
 *   - 发送：调用 transport.sendCard() 发送刚生成的卡片。
 *   - 缓存列表：显示 IndexedDB 卡片总数与最近 5 条标题、id。
 *
 * 硬性约束：localdb.js 与 transport.js 只在点击事件内部动态 import，禁止顶部静态引入。
 * 界面与状态全部使用纯文本，不使用任何 Emoji。
 */

const CARD_WIDTH = 900;
const CARD_HEIGHT = 1200;
const DEBUG_ROOM = 'star-dev-console';

const dom = {
  scanEnv: document.getElementById('scanEnv'),
  envList: document.getElementById('envList'),
  imageInput: document.getElementById('imageInput'),
  previewWrap: document.getElementById('previewWrap'),
  previewImage: document.getElementById('previewImage'),
  previewCaption: document.getElementById('previewCaption'),
  cardTitle: document.getElementById('cardTitle'),
  cardDesc: document.getElementById('cardDesc'),
  generateCard: document.getElementById('generateCard'),
  makerHint: document.getElementById('makerHint'),
  cardPreviewWrap: document.getElementById('cardPreviewWrap'),
  cardPreview: document.getElementById('cardPreview'),
  cardCaption: document.getElementById('cardCaption'),
  sendCard: document.getElementById('sendCard'),
  sendStatus: document.getElementById('sendStatus'),
  sendHint: document.getElementById('sendHint'),
  cacheCount: document.getElementById('cacheCount'),
  cacheList: document.getElementById('cacheList'),
  refreshCache: document.getElementById('refreshCache')
};

const state = {
  file: null,
  dataUrl: '',
  image: null,
  cardBlob: null,
  cardId: '',
  cardTitle: '',
  cardDescription: '',
  cardPreviewUrl: ''
};

/* ------------------------------ 基础工具 ------------------------------ */

function setSendStatus(text, hint) {
  const stateMap = {
    '等待操作': 'idle',
    '正在发送': 'busy',
    '已存入本地': 'ok',
    '发送成功': 'ok',
    '失败': 'error'
  };
  dom.sendStatus.textContent = text;
  dom.sendStatus.dataset.state = stateMap[text] || 'idle';
  if (typeof hint === 'string') dom.sendHint.textContent = hint;
}

function createLocalId() {
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `local-${time}-${random}`;
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('图片解码失败'));
    image.src = src;
  });
}

function wrapText(context, text, maxWidth) {
  const lines = [];
  String(text || '').split('\n').forEach(paragraph => {
    if (!paragraph) {
      lines.push('');
      return;
    }
    let line = '';
    for (const char of paragraph) {
      const next = line + char;
      if (context.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = char;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  });
  return lines;
}

/* ------------------------------ 环境检测 ------------------------------ */

function collectEnvironment() {
  return [
    {
      label: 'HTTPS',
      pass: Boolean(window.isSecureContext),
      detail: window.isSecureContext ? '当前为安全上下文，可使用剪贴板与 Service Worker' : '需要 HTTPS 或 localhost，file:// 不属于安全上下文'
    },
    {
      label: 'Web Bluetooth',
      pass: Boolean(navigator.bluetooth),
      detail: navigator.bluetooth ? '浏览器提供蓝牙接口' : '当前浏览器不支持，iOS Safari 同样不支持'
    },
    {
      label: 'WebRTC',
      pass: Boolean(window.RTCPeerConnection),
      detail: window.RTCPeerConnection ? '可使用 RTCPeerConnection 与 DataChannel' : '当前浏览器不支持 WebRTC'
    },
    {
      label: '网络',
      pass: Boolean(navigator.onLine),
      detail: navigator.onLine ? '设备当前报告为在线' : '设备当前报告为离线'
    }
  ];
}

function renderEnvironment(results) {
  dom.envList.replaceChildren();
  results.forEach(result => {
    const item = document.createElement('li');
    const info = document.createElement('div');
    const label = document.createElement('span');
    const detail = document.createElement('span');
    const value = document.createElement('span');

    label.className = 'dev-env-label';
    label.textContent = result.label;
    detail.className = 'dev-env-detail';
    detail.textContent = result.detail;
    value.className = `dev-env-state ${result.pass ? 'pass' : 'fail'}`;
    value.textContent = result.pass ? '[通过]' : '[失败]';

    info.append(label, detail);
    item.append(info, value);
    dom.envList.appendChild(item);
  });
}

function handleScanEnvironment() {
  dom.scanEnv.disabled = true;
  dom.scanEnv.textContent = '扫描中…';
  try {
    renderEnvironment(collectEnvironment());
  } finally {
    dom.scanEnv.disabled = false;
    dom.scanEnv.textContent = '扫描环境';
  }
}

/* ------------------------------ 图片与卡片 ------------------------------ */

function resetGeneratedCard() {
  state.cardBlob = null;
  state.cardId = '';
  state.cardTitle = '';
  state.cardDescription = '';
  dom.cardPreviewWrap.hidden = true;
  if (state.cardPreviewUrl) {
    URL.revokeObjectURL(state.cardPreviewUrl);
    state.cardPreviewUrl = '';
  }
  dom.cardPreview.removeAttribute('src');
  dom.sendHint.textContent = '请先生成一张本地卡片';
  setSendStatus('等待操作');
}

async function handleImageChange() {
  const file = dom.imageInput.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    dom.makerHint.textContent = '请选择图片文件（JPG / PNG / WebP）';
    return;
  }

  dom.makerHint.textContent = '正在读取图片…';
  try {
    const dataUrl = await readAsDataURL(file);
    const image = await loadImage(dataUrl);

    state.file = file;
    state.dataUrl = dataUrl;
    state.image = image;

    dom.previewImage.src = dataUrl;
    dom.previewWrap.hidden = false;
    dom.previewCaption.textContent = `${file.name} · ${image.naturalWidth} x ${image.naturalHeight}`;

    resetGeneratedCard();
    dom.makerHint.textContent = '图片已就绪，可以生成卡片';
  } catch (error) {
    dom.makerHint.textContent = error.message;
  }
}

function composeCardBlob(image, title, description, id) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('当前环境无法创建 Canvas');

  context.fillStyle = '#0D0C0A';
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // 等比覆盖裁剪，保证底图铺满卡片。
  const scale = Math.max(CARD_WIDTH / image.naturalWidth, CARD_HEIGHT / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.drawImage(
    image,
    (CARD_WIDTH - drawWidth) / 2,
    (CARD_HEIGHT - drawHeight) / 2,
    drawWidth,
    drawHeight
  );

  const gradient = context.createLinearGradient(0, CARD_HEIGHT * 0.30, 0, CARD_HEIGHT);
  gradient.addColorStop(0, 'rgba(8, 7, 5, 0)');
  gradient.addColorStop(0.52, 'rgba(8, 7, 5, 0.62)');
  gradient.addColorStop(1, 'rgba(8, 7, 5, 0.94)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.fillStyle = 'rgba(227, 199, 122, 0.92)';
  context.font = '600 18px system-ui, -apple-system, sans-serif';
  context.fillText('STAR · LOCAL CARD', 56, 68);

  context.fillStyle = '#F6F0E2';
  context.font = '700 58px "Noto Serif SC", Georgia, serif';
  const titleLines = wrapText(context, title, CARD_WIDTH - 112).slice(0, 2);
  let titleY = CARD_HEIGHT - 330;
  titleLines.forEach(line => {
    context.fillText(line, 56, titleY);
    titleY += 70;
  });

  if (description) {
    context.fillStyle = 'rgba(240, 233, 217, 0.84)';
    context.font = '400 28px system-ui, -apple-system, sans-serif';
    const descLines = wrapText(context, description, CARD_WIDTH - 112).slice(0, 3);
    let descY = titleY + 14;
    descLines.forEach(line => {
      context.fillText(line, 56, descY);
      descY += 40;
    });
  }

  context.strokeStyle = 'rgba(227, 199, 122, 0.45)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(56, CARD_HEIGHT - 92);
  context.lineTo(CARD_WIDTH - 56, CARD_HEIGHT - 92);
  context.stroke();

  context.fillStyle = 'rgba(227, 199, 122, 0.86)';
  context.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  context.fillText(id, 56, CARD_HEIGHT - 56);
  context.textAlign = 'right';
  context.fillText('STAR DEV', CARD_WIDTH - 56, CARD_HEIGHT - 56);
  context.textAlign = 'left';

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas 导出 PNG 失败'));
    }, 'image/png');
  });
}

async function handleGenerate() {
  if (!state.image) {
    dom.makerHint.textContent = '请先选择一张本地图片';
    setSendStatus('等待操作');
    return;
  }

  dom.generateCard.disabled = true;
  dom.generateCard.textContent = '生成中…';
  dom.makerHint.textContent = '正在合成卡片并写入 IndexedDB…';

  try {
    const title = dom.cardTitle.value.trim() || '未命名卡片';
    const description = dom.cardDesc.value.trim();
    const id = createLocalId();
    const blob = await composeCardBlob(state.image, title, description, id);

    // 硬性约束：只在点击事件内部动态加载数据库模块。
    const { putCard } = await import('./localdb.js');
    await putCard({
      id,
      blob,
      isOfficial: false,
      meta: {
        title,
        name: title,
        description,
        isOfficial: false,
        createdAt: Date.now(),
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        source: 'dev.html'
      }
    });

    state.cardBlob = blob;
    state.cardId = id;
    state.cardTitle = title;
    state.cardDescription = description;

    if (state.cardPreviewUrl) URL.revokeObjectURL(state.cardPreviewUrl);
    state.cardPreviewUrl = URL.createObjectURL(blob);
    dom.cardPreview.src = state.cardPreviewUrl;
    dom.cardPreviewWrap.hidden = false;
    dom.cardCaption.textContent = `已生成 · ${id} · ${(blob.size / 1024).toFixed(1)} KB`;

    setSendStatus('已存入本地', '已写入 IndexedDB，可以发送');
    dom.makerHint.textContent = '生成完成';
    await refreshCache();
  } catch (error) {
    setSendStatus('失败', `生成失败：${error.message}`);
    dom.makerHint.textContent = `生成失败：${error.message}`;
  } finally {
    dom.generateCard.disabled = false;
    dom.generateCard.textContent = '生成并存入本地';
  }
}

/* ------------------------------ 发送 ------------------------------ */

async function handleSend() {
  if (!state.cardBlob) {
    setSendStatus('等待操作', '请先选择图片并点击“生成并存入本地”');
    return;
  }

  dom.sendCard.disabled = true;
  setSendStatus('正在发送', '正在准备传输路径…');

  try {
    // 没有注册真实公共信令时，使用同源调试适配器验证完整发送流程。
    const signal = await import('./publicsignal.js');
    if (!signal.getActiveAdapterId()) {
      signal.selectAdapter('broadcast-debug');
    }

    const transport = await import('./transport.js');
    transport.setPreferredPath('PUBLIC');

    const result = await transport.sendCard(state.cardBlob, {
      id: state.cardId,
      name: state.cardTitle,
      title: state.cardTitle,
      description: state.cardDescription,
      isOfficial: false,
      roomOrCode: DEBUG_ROOM
    });

    setSendStatus('发送成功', `传输状态：${result.phase} / ${result.path}`);
    await refreshCache();
  } catch (error) {
    setSendStatus('失败', `失败：${error.detail || error.message}`);
  } finally {
    dom.sendCard.disabled = false;
  }
}

/* ------------------------------ 缓存列表 ------------------------------ */

async function refreshCache() {
  dom.cacheCount.textContent = '本地卡片：读取中…';
  try {
    const { listCards } = await import('./localdb.js');
    const cards = await listCards();
    const sorted = cards.slice().sort((left, right) => {
      const leftTime = Number(left.createdAt || left.meta?.createdAt) || 0;
      const rightTime = Number(right.createdAt || right.meta?.createdAt) || 0;
      return rightTime - leftTime;
    });

    dom.cacheCount.textContent = `本地卡片：${cards.length} 张`;
    dom.cacheList.replaceChildren();

    if (!cards.length) {
      const empty = document.createElement('li');
      empty.className = 'dev-empty';
      empty.textContent = '暂无本地卡片。';
      dom.cacheList.appendChild(empty);
      return;
    }

    sorted.slice(0, 5).forEach(card => {
      const item = document.createElement('li');
      const title = document.createElement('strong');
      const id = document.createElement('code');

      title.textContent = card.meta?.title || card.meta?.name || '未命名卡片';
      id.textContent = card.id;
      item.append(title, id);
      dom.cacheList.appendChild(item);
    });
  } catch (error) {
    dom.cacheCount.textContent = `本地卡片：读取失败`;
    dom.cacheList.replaceChildren();
    const empty = document.createElement('li');
    empty.className = 'dev-empty';
    empty.textContent = error.message;
    dom.cacheList.appendChild(empty);
  }
}

/* ------------------------------ 初始化 ------------------------------ */

function bindEvents() {
  dom.scanEnv.addEventListener('click', handleScanEnvironment);
  dom.imageInput.addEventListener('change', handleImageChange);
  dom.generateCard.addEventListener('click', handleGenerate);
  dom.sendCard.addEventListener('click', handleSend);
  dom.refreshCache.addEventListener('click', refreshCache);
}

bindEvents();
setSendStatus('等待操作');
refreshCache();

// 空白档案卡按需挂载；内部对 transport/localdb 仍使用点击时动态 import。
import('./blankcard.js')
  .then(({ initBlankCard }) => initBlankCard({ onStored: refreshCache }))
  .catch(error => console.warn('空白档案卡初始化失败：', error));
