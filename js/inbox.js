/*
 * STAR · 本地收件箱
 *
 * 将 localdb.listCards() 追加到现有官方卡片网格，不改官方 CARDS 渲染逻辑。
 * 本地卡片带 data-source="local" 与“本地”角标。
 * 图片进入视口才 createObjectURL，离开视口立即 revoke，避免长期占用内存。
 *
 * 接收链路：transport.onCardReceived → 写入 IndexedDB → 增量追加到网格。
 *
 * TODO：官方筛选重绘后恢复本地卡片，并补充删除与空状态。
 */

import { listCards, putCard, pruneLRU } from './localdb.js';

const MAX_LOCAL_CARDS = 50;
const mountedGrids = new WeakMap();

export async function mountInbox(gridEl) {
  if (!(gridEl instanceof Element)) throw new TypeError('mountInbox 需要卡片网格元素');
  if (mountedGrids.has(gridEl)) return mountedGrids.get(gridEl);

  const objectUrls = new Map();
  const imageRecords = new WeakMap();
  const localNodes = new Set();
  const cardIds = new Set();

  const showImage = image => {
    if (objectUrls.has(image)) return;
    const record = imageRecords.get(image);
    if (!(record?.blob instanceof Blob)) return;
    const url = URL.createObjectURL(record.blob);
    objectUrls.set(image, url);
    image.src = url;
  };

  const hideImage = image => {
    const url = objectUrls.get(image);
    if (!url) return;
    URL.revokeObjectURL(url);
    objectUrls.delete(image);
    image.removeAttribute('src');
  };

  const observer = 'IntersectionObserver' in globalThis
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) showImage(entry.target);
          else hideImage(entry.target);
        });
      }, { rootMargin: '120px' })
    : null;

  function appendCard(record) {
    const id = String(record.id);
    if (cardIds.has(id)) return;
    cardIds.add(id);

    const meta = record.meta || {};
    const article = document.createElement('article');
    article.className = 'author-card card local-card';
    article.dataset.source = 'local';
    article.dataset.id = id;
    article.tabIndex = 0;
    article.setAttribute('role', 'link');
    article.setAttribute('aria-label', `打开本地档案：${meta.name || meta.title || id}`);
    article.innerHTML = `
      <div class="card-number-bar">
        <span class="card-number"></span>
        <span class="local-card-badge">本地</span>
      </div>
      <div class="card-body">
        <div class="card-avatar-area"><img alt="" decoding="async"></div>
        <h3 class="card-name"></h3>
        <div class="card-name-en">LOCAL INBOX</div>
        <p class="card-desc"></p>
      </div>
    `;

    const badge = article.querySelector('.local-card-badge');
    badge.style.cssText = 'padding:2px 7px;border:1px solid currentColor;border-radius:4px;font-size:11px;';
    article.querySelector('.card-number').textContent = String(record.id);
    article.querySelector('.card-name').textContent = meta.name || '本地卡片';
    article.querySelector('.card-desc').textContent = meta.lead || meta.description || '接收并保存在此设备的卡片';

    const image = article.querySelector('img');
    image.alt = meta.name ? `${meta.name}的本地卡片` : '本地卡片';
    imageRecords.set(image, record);
    if (observer) observer.observe(image);
    else showImage(image); // 老浏览器兜底；cleanup 时统一 revoke。

    const openCard = () => {
      sessionStorage.setItem('currentCardId', id);
      window.location.href = `detail.html?local=1&id=${encodeURIComponent(id)}`;
    };
    article.addEventListener('click', openCard);
    article.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      openCard();
    });

    localNodes.add(article);
    gridEl.appendChild(article);
  }

  let offReceive = null;

  function cleanup() {
    try { offReceive?.(); } catch (_) {}
    offReceive = null;
    observer?.disconnect();
    objectUrls.forEach(url => URL.revokeObjectURL(url));
    objectUrls.clear();
    localNodes.forEach(node => node.remove());
    localNodes.clear();
    cardIds.clear();
    mountedGrids.delete(gridEl);
  }

  mountedGrids.set(gridEl, cleanup);
  const records = await listCards();
  records.forEach(appendCard);

  try {
    const { onCardReceived } = await import('./transport.js');
    offReceive = onCardReceived(async card => {
      if (!(card?.blob instanceof Blob)) return;
      try {
        await putCard({ id: card.id, blob: card.blob, meta: card.meta });
        await pruneLRU(MAX_LOCAL_CARDS);
      } catch (error) {
        console.warn('本地卡片写入失败：', error);
      }
      appendCard({ id: card.id, blob: card.blob, meta: card.meta });
    });
  } catch (error) {
    console.warn('接收订阅初始化失败：', error);
  }

  return cleanup;
}
