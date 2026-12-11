/*
 * STAR · 空白档案卡
 *
 * 职责：
 *   - 在 dev.html 中提供档案式空白卡片编辑：头像、标题、编号、标签、简介、正文、作品图。
 *   - 实时 DOM 预览 + Canvas 导出 PNG，生成后自动写入 IndexedDB。
 *   - 通过局域网配对发送给其他设备，接收方开启接收缓存后自动落库。
 *
 * 约束：
 *   - transport.js / localdb.js / publicsignal.js 全部在点击事件内动态 import。
 *   - 页面文字全部为纯文本，不使用 Emoji。
 */

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 1600;
const PAGE_PADDING = 70;
const MAX_WORKS = 3;

const state = {
  avatar: null,
  avatarUrl: '',
  works: [],
  blob: null,
  id: '',
  dirty: true,
  outputUrl: '',
  pairing: null,
  listening: false
};

/* ------------------------------ 入口 ------------------------------ */

export function initBlankCard({ onStored } = {}) {
  const dom = resolveDom();
  if (!dom.root) return null;

  bindForm(dom);
  bindActions(dom, onStored);
  syncPreview(dom);
  return { syncPreview: () => syncPreview(dom) };
}

function resolveDom() {
  const get = id => document.getElementById(id);
  return {
    root: get('blankCardPanel'),
    avatarInput: get('bcAvatarInput'),
    worksInput: get('bcWorksInput'),
    title: get('bcTitle'),
    nameEn: get('bcNameEn'),
    displayId: get('bcId'),
    rank: get('bcRank'),
    lead: get('bcLead'),
    content: get('bcContent'),
    previewAvatar: get('bcPreviewAvatar'),
    previewMono: get('bcPreviewMono'),
    previewId: get('bcPreviewId'),
    previewRank: get('bcPreviewRank'),
    previewName: get('bcPreviewName'),
    previewEn: get('bcPreviewEn'),
    previewLead: get('bcPreviewLead'),
    previewWorks: get('bcPreviewWorks'),
    previewContent: get('bcPreviewContent'),
    generate: get('bcGenerate'),
    export: get('bcExport'),
    send: get('bcSend'),
    reset: get('bcReset'),
    outputWrap: get('bcOutputWrap'),
    output: get('bcOutput'),
    outputCaption: get('bcOutputCaption'),
    hint: get('bcHint'),
    status: get('bcStatus'),
    createInvite: get('bcCreateInvite'),
    inviteCode: get('bcInviteCode'),
    copyInvite: get('bcCopyInvite'),
    answerInput: get('bcAnswerInput'),
    acceptAnswer: get('bcAcceptAnswer'),
    inviteInput: get('bcInviteInput'),
    joinInvite: get('bcJoinInvite'),
    joinAnswer: get('bcJoinAnswer'),
    copyAnswer: get('bcCopyAnswer'),
    listen: get('bcListen'),
    pairStatus: get('bcPairStatus')
  };
}

/* ------------------------------ 基础工具 ------------------------------ */

function value(element) {
  return element?.value || '';
}

function createLocalId() {
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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

function setStatus(dom, text, detail, tone) {
  dom.status.textContent = detail ? `${text} · ${detail}` : text;
  dom.status.dataset.state = tone || (text === '等待操作' ? 'idle' : 'ok');
}

function setHint(dom, text) {
  dom.hint.textContent = text;
}

function setPairStatus(dom, text) {
  dom.pairStatus.textContent = text;
}

async function copyText(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) { /* 回退到 execCommand */ }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;top:-999px;opacity:0;';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch (_) {
    return false;
  }
}

function setBusy(dom, busy) {
  ['generate', 'export', 'send', 'reset', 'createInvite', 'acceptAnswer', 'joinInvite'].forEach(key => {
    if (dom[key]) dom[key].disabled = busy;
  });
  if (dom.listen) dom.listen.disabled = busy || state.listening;
}

async function withBusy(dom, task) {
  setBusy(dom, true);
  try {
    await task();
  } catch (error) {
    setStatus(dom, '失败', error.message, 'error');
    setHint(dom, `失败：${error.message}`);
  } finally {
    setBusy(dom, false);
  }
}

/* ------------------------------ 预览 ------------------------------ */

function syncPreview(dom) {
  const title = value(dom.title).trim() || '空白档案卡';
  const nameEn = value(dom.nameEn).trim() || 'Blank Profile Card';
  const rank = value(dom.rank).trim() || '本地 · LOCAL';
  const lead = value(dom.lead).trim() || '在这里输入一句话简介。';
  const content = value(dom.content).trim() || '正文内容会显示在这里。';
  const displayId = value(dom.displayId).trim() || (state.id ? state.id.replace(/^local-/, 'LOCAL-').toUpperCase() : 'LOCAL');

  dom.previewName.textContent = title;
  dom.previewEn.textContent = nameEn;
  dom.previewRank.textContent = rank;
  dom.previewLead.textContent = lead;
  dom.previewContent.textContent = content;
  dom.previewId.textContent = displayId;
  dom.previewMono.textContent = String(title).slice(0, 1);

  if (state.avatarUrl) {
    dom.previewAvatar.src = state.avatarUrl;
    dom.previewAvatar.hidden = false;
    dom.previewMono.hidden = true;
  } else {
    dom.previewAvatar.hidden = true;
    dom.previewAvatar.removeAttribute('src');
    dom.previewMono.hidden = false;
  }

  dom.previewWorks.replaceChildren();
  if (!state.works.length) {
    const empty = document.createElement('span');
    empty.className = 'bc-works-empty';
    empty.textContent = '尚未导入作品图';
    dom.previewWorks.appendChild(empty);
    return;
  }
  state.works.forEach((work, index) => {
    const image = document.createElement('img');
    image.src = work.url;
    image.alt = `作品图 ${index + 1}`;
    dom.previewWorks.appendChild(image);
  });
}

/* ------------------------------ 表单事件 ------------------------------ */

function bindForm(dom) {
  [dom.title, dom.nameEn, dom.displayId, dom.rank, dom.lead, dom.content].forEach(input => {
    input?.addEventListener('input', () => {
      state.dirty = true;
      syncPreview(dom);
    });
  });

  dom.avatarInput?.addEventListener('change', async () => {
    const file = dom.avatarInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setHint(dom, '请选择图片文件');
      return;
    }
    try {
      const url = await readAsDataURL(file);
      const image = await loadImage(url);
      state.avatar = image;
      state.avatarUrl = url;
      state.dirty = true;
      syncPreview(dom);
      setHint(dom, `头像已载入：${file.name}`);
      setStatus(dom, '等待操作', '头像已更新');
    } catch (error) {
      setHint(dom, error.message);
    } finally {
      dom.avatarInput.value = '';
    }
  });

  dom.worksInput?.addEventListener('change', async () => {
    const files = Array.from(dom.worksInput.files || []).slice(0, MAX_WORKS);
    if (!files.length) return;
    try {
      const works = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const url = await readAsDataURL(file);
        const image = await loadImage(url);
        works.push({ url, image, name: file.name });
      }
      state.works = works;
      state.dirty = true;
      syncPreview(dom);
      const extra = (dom.worksInput.files?.length || 0) > MAX_WORKS ? '，超出部分已忽略' : '';
      setHint(dom, `已导入 ${works.length} 张作品图${extra}`);
      setStatus(dom, '等待操作', '作品图已更新');
    } catch (error) {
      setHint(dom, error.message);
    } finally {
      dom.worksInput.value = '';
    }
  });
}

/* ------------------------------ 按钮事件 ------------------------------ */

function bindActions(dom, onStored) {
  dom.generate?.addEventListener('click', () => withBusy(dom, async () => {
    setHint(dom, '正在合成并写入 IndexedDB…');
    await generateCard(dom, onStored);
  }));

  dom.export?.addEventListener('click', () => withBusy(dom, async () => {
    const blob = await ensureCard(dom, onStored);
    const { downloadBlob } = await import('./download.js');
    const target = await downloadBlob(blob, `star-blank-${state.id}.png`);
    setHint(dom, target === 'native' ? 'PNG 已交给 Android 系统保存，同时保留本地缓存' : 'PNG 下载已开始，同时保留本地缓存');
    setStatus(dom, '已存入本地', 'PNG 已导出');
  }));

  dom.send?.addEventListener('click', () => withBusy(dom, async () => {
    setHint(dom, '正在准备发送…');
    const blob = await ensureCard(dom, onStored);
    const signal = await import('./publicsignal.js');
    if (!signal.getActiveAdapterId()) signal.selectAdapter('broadcast-debug');
    const transport = await import('./transport.js');
    const pairing = transport.getActivePairing();
    if (pairing && ['waiting-answer', 'waiting-open', 'connecting'].includes(pairing.state)) {
      throw new Error('局域网连接尚未建立，请先完成配对');
    }
    transport.setPreferredPath('AUTO');

    const result = await transport.sendCard(blob, buildMeta(dom));
    setHint(dom, '已发送；接收方开启接收缓存后会自动写入本地');
    setStatus(dom, '发送成功', `${result.phase} / ${result.path}`);
  }));

  dom.reset?.addEventListener('click', () => resetForm(dom));

  dom.createInvite?.addEventListener('click', () => withBusy(dom, async () => {
    const transport = await import('./transport.js');
    if (state.pairing) {
      try { state.pairing.close(); } catch (_) { /* 忽略重复关闭 */ }
    }
    const pairing = await transport.createLanInvite();
    state.pairing = pairing;
    dom.inviteCode.value = pairing.inviteCode;
    dom.answerInput.value = '';
    pairing.onState(next => {
      setPairStatus(dom, `局域网：${next.state} · ${next.message || ''}`);
    });
    setPairStatus(dom, '邀请码已生成，等待对方应答码');
    setHint(dom, '把邀请码发给对方，再粘贴应答码完成连接');
  }));

  dom.copyInvite?.addEventListener('click', async () => {
    const ok = await copyText(dom.inviteCode.value.trim());
    setPairStatus(dom, ok ? '邀请码已复制' : '复制失败，请手动选择文本');
  });

  dom.acceptAnswer?.addEventListener('click', () => withBusy(dom, async () => {
    const code = dom.answerInput.value.trim();
    if (!code) throw new Error('请粘贴对方返回的应答码');
    if (!state.pairing) throw new Error('请先创建邀请码');
    setPairStatus(dom, '正在建立局域网连接…');
    await state.pairing.acceptAnswerCode(code);
    setPairStatus(dom, '局域网已连接，可以发送');
    setHint(dom, '连接已建立，点击发送测试卡片');
  }));

  dom.joinInvite?.addEventListener('click', () => withBusy(dom, async () => {
    const code = dom.inviteInput.value.trim();
    if (!code) throw new Error('请先粘贴邀请码');
    const transport = await import('./transport.js');
    if (state.pairing) {
      try { state.pairing.close(); } catch (_) { /* 忽略重复关闭 */ }
    }
    const pairing = await transport.joinLanInvite(code);
    state.pairing = pairing;
    dom.joinAnswer.value = pairing.answerCode;
    pairing.onState(next => {
      setPairStatus(dom, `局域网：${next.state} · ${next.message || ''}`);
    });
    setPairStatus(dom, '应答码已生成，请回传给邀请方');
    setHint(dom, '把应答码发回邀请方，等待连接建立');
  }));

  dom.copyAnswer?.addEventListener('click', async () => {
    const ok = await copyText(dom.joinAnswer.value.trim());
    setPairStatus(dom, ok ? '应答码已复制' : '复制失败，请手动选择文本');
  });

  dom.listen?.addEventListener('click', () => withBusy(dom, async () => {
    if (state.listening) return;
    const transport = await import('./transport.js');
    transport.onCardReceived(async card => {
      if (!(card?.blob instanceof Blob)) return;
      try {
        const { putCard, pruneLRU } = await import('./localdb.js');
        await putCard({ id: card.id, blob: card.blob, meta: card.meta });
        await pruneLRU(50);
        onStored?.();
        setStatus(dom, '已存入本地', `收到卡片：${card.meta?.title || card.meta?.name || card.id}`);
      } catch (error) {
        setStatus(dom, '失败', `接收缓存失败：${error.message}`, 'error');
      }
    });
    state.listening = true;
    dom.listen.textContent = '接收缓存已开启';
    dom.listen.disabled = true;
    setPairStatus(dom, '正在监听局域网与公共信令卡片');
  }));
}

/* ------------------------------ 生成与缓存 ------------------------------ */

function buildMeta(dom) {
  const title = value(dom.title).trim() || '空白档案卡';
  return {
    id: state.id,
    name: title,
    title,
    nameEn: value(dom.nameEn).trim(),
    displayId: value(dom.displayId).trim(),
    rank: value(dom.rank).trim() || '本地 · LOCAL',
    lead: value(dom.lead).trim(),
    description: value(dom.lead).trim(),
    content: value(dom.content).trim(),
    isOfficial: false,
    source: 'blank-card',
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    createdAt: Date.now()
  };
}

async function ensureCard(dom, onStored) {
  if (state.blob && !state.dirty) return state.blob;
  return generateCard(dom, onStored);
}

async function generateCard(dom, onStored) {
  const title = value(dom.title).trim() || '空白档案卡';
  const nameEn = value(dom.nameEn).trim() || 'BLANK PROFILE CARD';
  const rank = value(dom.rank).trim() || '本地 · LOCAL';
  const lead = value(dom.lead).trim();
  const content = value(dom.content).trim();

  const previousId = state.id;
  const id = createLocalId();
  const displayId = value(dom.displayId).trim() || id.replace(/^local-/, 'LOCAL-').toUpperCase();

  const blob = await composeCard({
    avatar: state.avatar,
    works: state.works,
    title,
    nameEn,
    rank,
    lead,
    content,
    displayId
  });

  const { putCard, deleteCard } = await import('./localdb.js');
  await putCard({
    id,
    blob,
    isOfficial: false,
    meta: {
      title,
      name: title,
      nameEn,
      displayId,
      rank,
      lead,
      description: lead,
      content,
      isOfficial: false,
      source: 'blank-card',
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      createdAt: Date.now()
    }
  });

  if (previousId && previousId !== id) {
    try { await deleteCard(previousId); } catch (_) { /* 旧测试卡清理失败不阻塞 */ }
  }

  state.id = id;
  state.blob = blob;
  state.dirty = false;
  showOutput(dom, blob);
  syncPreview(dom);
  setHint(dom, '已写入 IndexedDB，可导出 PNG 或发送');
  setStatus(dom, '已存入本地', `id：${id}`);
  onStored?.();
  return blob;
}

function showOutput(dom, blob) {
  if (state.outputUrl) URL.revokeObjectURL(state.outputUrl);
  state.outputUrl = URL.createObjectURL(blob);
  dom.output.src = state.outputUrl;
  dom.outputWrap.hidden = false;
  dom.outputCaption.textContent = `生成结果 · ${state.id} · ${(blob.size / 1024).toFixed(1)} KB`;
}

function resetForm(dom) {
  state.avatar = null;
  state.avatarUrl = '';
  state.works = [];
  state.blob = null;
  state.id = '';
  state.dirty = true;

  [dom.title, dom.nameEn, dom.displayId, dom.rank, dom.lead, dom.content].forEach(input => {
    if (input) input.value = '';
  });
  if (dom.outputWrap) dom.outputWrap.hidden = true;
  if (dom.output) dom.output.removeAttribute('src');
  if (state.outputUrl) {
    URL.revokeObjectURL(state.outputUrl);
    state.outputUrl = '';
  }
  syncPreview(dom);
  setHint(dom, '已重置编辑区，已缓存的本地卡片不会被删除');
  setStatus(dom, '等待操作', '已重置', 'idle');
}

/* ------------------------------ Canvas 合成 ------------------------------ */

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

function fitText(context, text, maxWidth) {
  let value = String(text || '');
  if (context.measureText(value).width <= maxWidth) return value;
  while (value.length && context.measureText(`${value}…`).width > maxWidth) {
    value = value.slice(0, -1);
  }
  return `${value}…`;
}

function roundRectPath(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  if (typeof context.roundRect === 'function') {
    context.roundRect(x, y, width, height, r);
    return;
  }
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function drawCover(context, image, x, y, width, height, radius) {
  context.save();
  roundRectPath(context, x, y, width, height, radius);
  context.clip();
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight
  );
  context.restore();
}

function composeCard(data) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('当前环境无法创建 Canvas');

  context.fillStyle = '#F7F5F0';
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  context.strokeStyle = 'rgba(20, 24, 33, 0.10)';
  context.lineWidth = 2;
  context.strokeRect(36, 36, CARD_WIDTH - 72, CARD_HEIGHT - 72);

  // 左侧头像
  const avatarSize = 300;
  if (data.avatar) {
    drawCover(context, data.avatar, PAGE_PADDING, 110, avatarSize, avatarSize, 20);
  } else {
    context.fillStyle = '#E4E0D5';
    roundRectPath(context, PAGE_PADDING, 110, avatarSize, avatarSize, 20);
    context.fill();
    context.fillStyle = '#A85E0A';
    context.font = '700 132px Georgia, "Noto Serif SC", serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(data.title || 'B').slice(0, 1), PAGE_PADDING + avatarSize / 2, 110 + avatarSize / 2);
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
  }
  context.strokeStyle = 'rgba(20, 24, 33, 0.14)';
  context.lineWidth = 1;
  roundRectPath(context, PAGE_PADDING, 110, avatarSize, avatarSize, 20);
  context.stroke();

  // 编号徽标
  context.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  const chipWidth = Math.min(avatarSize, context.measureText(data.displayId).width + 32);
  context.fillStyle = '#A85E0A';
  roundRectPath(context, PAGE_PADDING, 444, chipWidth, 44, 8);
  context.fill();
  context.fillStyle = '#FFFFFF';
  context.textBaseline = 'middle';
  context.fillText(data.displayId, PAGE_PADDING + 16, 466);
  context.textBaseline = 'alphabetic';

  // 左侧装饰线
  for (let index = 0; index < 3; index += 1) {
    context.fillStyle = 'rgba(20, 24, 33, 0.10)';
    context.fillRect(PAGE_PADDING, 524 + index * 22, avatarSize - index * 62, 6);
  }

  // 右侧头部
  const columnX = 440;
  const columnWidth = CARD_WIDTH - PAGE_PADDING - columnX;
  context.fillStyle = '#A85E0A';
  context.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  context.fillText(fitText(context, data.rank, 380), columnX, 132);

  context.textAlign = 'right';
  context.fillStyle = '#9AA1AB';
  context.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  context.fillText('DEV CARD', CARD_WIDTH - PAGE_PADDING, 132);
  context.textAlign = 'left';

  let cursorY = 240;
  context.fillStyle = '#141821';
  context.font = '700 64px Georgia, "Noto Serif SC", "Songti SC", serif';
  const titleLines = wrapText(context, data.title, columnWidth);
  const visibleTitle = titleLines.slice(0, 2);
  if (titleLines.length > 2) {
    visibleTitle[visibleTitle.length - 1] = fitText(context, `${visibleTitle[visibleTitle.length - 1]}…`, columnWidth);
  }
  visibleTitle.forEach(line => {
    context.fillText(line, columnX, cursorY);
    cursorY += 78;
  });

  context.fillStyle = '#6C7480';
  context.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  context.fillText(fitText(context, String(data.nameEn).toUpperCase(), columnWidth), columnX, cursorY);
  cursorY += 46;

  if (data.lead) {
    context.fillStyle = '#333A44';
    context.font = '400 26px system-ui, -apple-system, "Noto Sans SC", sans-serif';
    const leadLines = wrapText(context, data.lead, columnWidth).slice(0, 2);
    leadLines.forEach(line => {
      context.fillText(line, columnX, cursorY);
      cursorY += 38;
    });
    cursorY += 6;
  }

  const dividerY = Math.max(560, cursorY + 8);
  context.strokeStyle = 'rgba(20, 24, 33, 0.16)';
  context.beginPath();
  context.moveTo(columnX, dividerY);
  context.lineTo(CARD_WIDTH - PAGE_PADDING, dividerY);
  context.stroke();

  // 作品图
  let contentY = dividerY + 36;
  if (data.works.length) {
    const gap = 20;
    const workWidth = (columnWidth - gap * 2) / 3;
    const workHeight = 230;
    const workY = dividerY + 30;
    data.works.slice(0, MAX_WORKS).forEach((work, index) => {
      const workX = columnX + index * (workWidth + gap);
      drawCover(context, work.image, workX, workY, workWidth, workHeight, 10);
      context.strokeStyle = 'rgba(20, 24, 33, 0.12)';
      context.lineWidth = 1;
      roundRectPath(context, workX, workY, workWidth, workHeight, 10);
      context.stroke();
    });
    contentY = workY + workHeight + 40;
  }

  // 正文
  if (data.content && contentY < CARD_HEIGHT - 200) {
    const lineHeight = 38;
    const maxLines = Math.floor((CARD_HEIGHT - 190 - contentY) / lineHeight);
    if (maxLines > 0) {
      context.fillStyle = '#333A44';
      context.font = '400 26px system-ui, -apple-system, "Noto Sans SC", sans-serif';
      const lines = wrapText(context, data.content, columnWidth);
      const visible = lines.slice(0, maxLines);
      if (lines.length > maxLines) {
        visible[visible.length - 1] = fitText(context, `${visible[visible.length - 1]}…`, columnWidth);
      }
      visible.forEach(line => {
        context.fillText(line, columnX, contentY);
        contentY += lineHeight;
      });
    }
  }

  // 页脚
  context.strokeStyle = 'rgba(20, 24, 33, 0.16)';
  context.beginPath();
  context.moveTo(PAGE_PADDING, CARD_HEIGHT - 120);
  context.lineTo(CARD_WIDTH - PAGE_PADDING, CARD_HEIGHT - 120);
  context.stroke();

  context.fillStyle = '#A85E0A';
  context.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  context.fillText(fitText(context, data.displayId, 420), PAGE_PADDING, CARD_HEIGHT - 70);
  context.textAlign = 'right';
  context.fillStyle = '#6C7480';
  context.fillText('STAR · LOCAL PROFILE', CARD_WIDTH - PAGE_PADDING, CARD_HEIGHT - 70);
  context.textAlign = 'left';

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas 导出 PNG 失败'));
    }, 'image/png');
  });
}
