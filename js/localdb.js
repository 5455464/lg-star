/*
 * STAR · 本地卡片数据库（IndexedDB 骨架）
 *
 * stores：cards（keyPath: id）与 meta（keyPath: key）。
 * 卡片 Blob 只允许存入 IndexedDB，严禁使用 Cache Storage 保存卡片。
 * 数据可能因用户清理浏览器缓存而丢失，不作为关键业务备份。
 *
 * TODO：增加容量估算、写入失败提示、数据库升级和跨标签页同步。
 */

const DB_NAME = 'star-card-transfer';
const DB_VERSION = 1;
const CARD_STORE = 'cards';
const META_STORE = 'meta';
let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  if (!globalThis.indexedDB) return Promise.reject(new Error('当前环境不支持 IndexedDB'));

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CARD_STORE)) {
        const cards = db.createObjectStore(CARD_STORE, { keyPath: 'id' });
        cards.createIndex('lastAccessed', 'lastAccessed', { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      // TODO：提示用户关闭其他旧版本页面；当前不强制中断其他连接。
    };
  });

  return dbPromise;
}

function asPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function store(mode, name = CARD_STORE) {
  const db = await openDB();
  return db.transaction(name, mode).objectStore(name);
}

/** 保存 { id, blob, meta, createdAt?, lastAccessed? }。 */
export async function putCard(card) {
  if (!card || card.id == null) throw new TypeError('卡片记录必须包含 id');
  const now = Date.now();
  const record = {
    ...card,
    id: String(card.id),
    createdAt: card.createdAt || now,
    lastAccessed: now
  };
  const cards = await store('readwrite');
  await asPromise(cards.put(record));
  return record.id;
}

export async function getCard(id) {
  const cards = await store('readonly');
  const record = await asPromise(cards.get(String(id)));
  // TODO：读取后异步更新 lastAccessed，以便 pruneLRU 反映真实访问时间。
  return record || null;
}

export async function listCards() {
  const cards = await store('readonly');
  const records = await asPromise(cards.getAll());
  return records.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function deleteCard(id) {
  const cards = await store('readwrite');
  await asPromise(cards.delete(String(id)));
  return String(id);
}

/** 超出数量时从最久未使用记录开始删除，返回本次删除的 id 列表。 */
export async function pruneLRU(maxCards = 50) {
  const limit = Math.max(0, Number(maxCards) || 0);
  const records = await listCards();
  if (records.length <= limit) return [];

  const expired = records
    .slice()
    .sort((a, b) => (a.lastAccessed || 0) - (b.lastAccessed || 0))
    .slice(0, records.length - limit);

  for (const record of expired) {
    // TODO：数据量增大后改为单事务 + lastAccessed 索引游标批量清理。
    await deleteCard(record.id);
  }
  return expired.map(record => record.id);
}
