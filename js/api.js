/*
 * STAR · 对外接入接口（window.STAR）
 *
 * 供外部脚本、宿主页面和第三方公共信令库接入：
 *   STAR.registerSignalAdapter(adapter)
 *   STAR.sendCard(blob, meta)
 *   STAR.onCardReceived(callback)
 *   STAR.openDevPanel('lan')
 *
 * 所有模块按需动态 import，未调用时不会加载传输、数据库或开发台代码。
 * 不依赖 npm、CDN 或构建步骤；接口本身不改变现有静态站点结构。
 *
 * TODO：如需跨标签页共享状态，再增加 BroadcastChannel 同步而不是轮询。
 */

import { log, onLog } from './devlog.js';

const VERSION = '3.9.0';
const modules = new Map();

function load(name, path) {
  if (!modules.has(name)) modules.set(name, import(path));
  return modules.get(name);
}

export function createStarAPI() {
  return Object.freeze({
    version: VERSION,

    transport: () => load('transport', './transport.js'),
    publicsignal: () => load('publicsignal', './publicsignal.js'),
    db: () => load('localdb', './localdb.js'),
    share: () => load('share', './share.js'),
    devpanel: () => load('devpanel', './devpanel.js'),
    discovery: () => load('discovery', './discovery.js'),

    openDevPanel: async (tab = 'overview') => {
      const module = await load('devpanel', './devpanel.js');
      return module.openDevPanel(tab);
    },
    openDiscovery: async () => {
      const module = await load('discovery', './discovery.js');
      return module.openDiscovery();
    },
    checkEnvironment: async () => {
      const module = await load('discovery', './discovery.js');
      return module.checkEnvironment();
    },

    sendCard: async (blob, meta) => {
      const module = await load('transport', './transport.js');
      return module.sendCard(blob, meta);
    },
    onCardReceived: async callback => {
      const module = await load('transport', './transport.js');
      return module.onCardReceived(callback);
    },
    onTransportState: async callback => {
      const module = await load('transport', './transport.js');
      return module.onTransportState(callback);
    },

    registerSignalAdapter: async adapter => {
      const module = await load('publicsignal', './publicsignal.js');
      return module.registerAdapter(adapter);
    },
    listSignalAdapters: async () => {
      const module = await load('publicsignal', './publicsignal.js');
      return module.listAdapters();
    },

    log: (level, message) => log(level, message),
    onLog: callback => onLog(callback)
  });
}

/** 注入 window.STAR；重复调用返回同一实例。 */
export function installStarAPI(target = globalThis.window) {
  if (!target) return null;
  if (target.STAR) return target.STAR;
  target.STAR = createStarAPI();
  log('success', `window.STAR 接入接口已就绪（v${VERSION}）`);
  return target.STAR;
}
