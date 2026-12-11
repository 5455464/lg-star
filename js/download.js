/*
 * STAR · PNG 下载
 * 浏览器使用 Object URL；Android WebView 通过原生桥保存 Blob，避免 blob: 下载被静默忽略。
 */

function readAsDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('卡片数据读取失败'));
    reader.readAsDataURL(blob);
  });
}

export async function downloadBlob(blob, filename) {
  if (!(blob instanceof Blob)) throw new TypeError('导出内容不是有效的 Blob');
  const safeFilename = String(filename || 'star-author-card.png');

  const nativeBridge = globalThis.AndroidDownload;
  if (nativeBridge && typeof nativeBridge.saveBase64 === 'function') {
    const dataUrl = await readAsDataURL(blob);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const accepted = nativeBridge.saveBase64(safeFilename, blob.type || 'image/png', base64);
    if (!accepted) throw new Error('Android 系统保存失败，请检查存储空间后重试');
    return 'native';
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'browser';
}
