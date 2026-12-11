/* ============================================
   STAR · 卡片数据
   Stickman Author Roster / 火柴人作者档案
   ============================================ */

export const TAG_TYPES = {
  society: { name: '社团', nameEn: 'Society', tags: ['LG社团'] },
  drawStyle: {
    name: '绘画主类型',
    nameEn: 'Drawing Style',
    tags: {
      cuchai: { name: '粗柴', nameEn: 'Thick Stickman', sub: ['动画', '板绘', '手绘', '2DLive'] },
      xichai: { name: '细柴', nameEn: 'Thin Stickman', sub: ['板绘', '手绘'] },
      zuchai: { name: '组柴', nameEn: 'Group Stickman', sub: ['动画', '板绘', '手绘', '2DLive'] }
    }
  },
  clan: { name: '氏族', nameEn: 'Clan', tags: ['待扩展'] },
  system: { name: '体系', nameEn: 'System', tags: ['待扩展'] }
};

export const CARD_RANKS = ['S', 'A', 'B', 'C'];

/* =====================================================
   ★ 第一位作者：只想画个柴 / 地蛋蛇
   STAR0001 (Limited #1) 与 STARs0001 (S-Rank #1) 同属一人，
   已合并为一张档案卡：ids 同时保留两个编号，不再出现重复卡片。
   黑金配色 · blackgold 主题 · 已退出 LG社团，现为独立作者
   ===================================================== */
const author_zhxhg = {
  ids: ['STAR0001', 'STARs0001'],
  rank: 'S',
  limited: true,
  theme: 'blackgold',
  avatar: 'assets/authors/zhxhg/avatar.jpg',

  name: '只想画个柴',
  aliases: ['地蛋蛇', '地头蛇', '土豆地雷', '地蛋龙', '牢无极', '无极', '只个柴', '只柴'],
  nameEn: 'ZXHG · Zhi Xiang Hua Ge Chai',

  activePeriod: '2024 — 至今',
  society: '未归属（已退出 LG社团）',
  mentor: 'TS',
  mainDirection: '细柴板绘 · 细柴手绘',
  coreProject: 'STAR 本网页 · 养柴区',
  birthday: '11月9日',

  characters: ['无极', '亵渎 / 阿托西夫', '暨'],
  worldviews: ['五神', 'Kzm'],

  tags: ['细柴板绘', '细柴手绘', 'S级', 'Limited 001'],

  /* 账号 —— 交流链接（详情页“账号区”渲染）
     截图放在 assets/authors/zhxhg/accounts/（已统一压缩为 .jpg）：
       wechat.jpg / qq.jpg / xhs.jpg / bilibili.jpg
     缺失时自动回退为品牌色账号卡（纯 CSS，非矢量绘图） */
  accounts: [
    {
      platform: 'wechat',
      label: '微信', labelEn: 'WeChat',
      glyph: '微',
      handle: '地蛋蛇',
      note: '扫码添加好友',
      brand: '#07C160',
      img: 'assets/authors/zhxhg/accounts/wechat.jpg'
    },
    {
      platform: 'qq',
      label: 'QQ', labelEn: 'QQ',
      glyph: 'Q',
      handle: '3434645961',
      note: '只想画个柴',
      brand: '#12B7F5',
      img: 'assets/authors/zhxhg/accounts/qq.jpg'
    },
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: '49620789902',
      note: '只想画个柴 · 同名',
      brand: '#FF2442',
      img: 'assets/authors/zhxhg/accounts/xhs.jpg'
    },
    {
      platform: 'bilibili',
      label: 'B站', labelEn: 'Bilibili',
      glyph: 'B',
      handle: '只想画个柴',
      note: '6548 粉 · 91 投稿 · 9.3万 获赞',
      brand: '#FB7299',
      img: 'assets/authors/zhxhg/accounts/bilibili.jpg'
    }
  ],

  /* 代表作 / 核心项目 —— 外链 */
  links: [
    { label: '养柴区 · 核心项目', url: 'https://www.axureshow.com/project/ZLDkcW5G/', kind: 'core' },
    { label: '代表作 #1', url: 'https://b23.tv/AeBI0Mo', kind: 'work' },
    { label: '代表作 #2', url: 'https://b23.tv/IzrH20v', kind: 'work' },
    { label: 'B站主页', url: 'https://space.bilibili.com/', kind: 'bilibili' },
    { label: '小红书主页', url: 'https://www.xiaohongshu.com/', kind: 'xhs' }
  ],

  /* 代表作图片（详情页“代表作”区渲染）
     图片放在 assets/authors/zhxhg/works/ 下即可自动显示 */
  works: [
    {
      img: 'assets/authors/zhxhg/works/featured.jpg',
      label: '代表作 · Featured Work',
      caption: '作者本人提供',
      alt: '只想画个柴 代表作'
    }
  ],

  desc: '细柴板绘与手绘方向新锐作者，已退出 LG 社团，现以独立作者身份活动。师承 TS，代表角色包括无极、亵渎/阿托西夫、暨，代表世界观为五神、Kzm 等。STAR 本网页核心运营者。',

  content: `## 自我介绍

可以叫我土豆地雷，地蛋蛇，地蛋龙，牢无极，无极，只个柴，只柴，地头蛇。

正常本人认为自己还是比较好说话，只要别把我逼急了就行。客观交友，看人而定。

圈子比较杂，主要在柴圈，可能什么都沾点，但有可能不沾，其实我也不知道我啥圈的，主要还是火柴人。

三观正常，正常学生，住宿生可能没有多少时间，运营网页看情况。

## 档案记录

- **活跃时期**：2024 — 至今
- **活跃账户**：B站、小红书，同名「只想画个柴」
- **所属社团**：未归属（已退出 LG 社团）
- **师承**：TS
- **主要方向**：细柴板绘 · 细柴手绘
- **核心项目**：STAR 本网页、养柴区
- **生日**：11月9日

## 代表角色

- 无极
- 亵渎 / 阿托西夫
- 暨

## 代表世界观

- 五神
- Kzm 等

## 代表作

- https://b23.tv/AeBI0Mo
- https://b23.tv/IzrH20v
- 养柴区 · 核心项目：https://www.axureshow.com/project/ZLDkcW5G/

## 交流方式

活跃账户：B站、小红书，同名「只想画个柴」。本人比较好说话，客观交友，圈子主要在火柴人圈。`,

  meta: {
    cardColor: 'blackgold',
    featured: true,
    sortOrder: 1
  }
};

/* =====================================================
   ★ 第二位作者：ZL狼龙君
   STAR0002（常规档案）· 黑紫配色 · star002 主题
   师承：无（自学）· 生日 6月3 · 主要经营闲聊群
   ===================================================== */
const author_zlwlj = {
  ids: ['STAR0002'],
  rank: 'B',           // 普通级 002（非 A、非 S）
  limited: true,       // 前 100 名限定：前 100 个录入的作者均为限定，002 在列
  theme: 'star002',
  avatar: 'assets/authors/zlwlj/avatar.jpg',

  name: 'ZL狼龙君',
  aliases: ['ZL', '狼龙君', '牢笼', '杂K'],
  nameEn: 'ZL · Lang Long Jun',

  activePeriod: '2024 — 至今',
  society: 'LG社团',
  societyPosition: 'LG 社团成员',
  mentor: '无（自学）',
  mainDirection: '细柴手绘',
  coreProject: 'STAR 本网页',
  birthday: '6月3',

  characters: ['狼龙君', '光耀-凌'],
  worldviews: ['末年'],

  tags: ['LG社团', '细柴手绘', 'A级'],

  /* 账号 —— 交流链接（详情页“账号区”渲染）
     截图放在 assets/authors/zlwlj/accounts/ 下：
       douyin.jpg / bilibili.jpg / kuaishou.jpg / xhs.jpg */
  accounts: [
    {
      platform: 'douyin',
      label: '抖音', labelEn: 'Douyin',
      glyph: '抖',
      handle: 'ZL884712606',
      note: '抖音号 · ZL狼龙君',
      brand: '#161823',
      img: 'assets/authors/zlwlj/accounts/douyin.jpg'
    },
    {
      platform: 'bilibili',
      label: 'B站', labelEn: 'Bilibili',
      glyph: 'B',
      handle: 'ZL狼龙君',
      note: 'UID 3546785878379270',
      brand: '#FB7299',
      img: 'assets/authors/zlwlj/accounts/bilibili.jpg'
    },
    {
      platform: 'kuaishou',
      label: '快手', labelEn: 'Kuaishou',
      glyph: '快',
      handle: '5039028824',
      note: '快手号 · ZL狼龙君',
      brand: '#FF4906',
      img: 'assets/authors/zlwlj/accounts/kuaishou.jpg'
    },
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: 'ZLLLJ1153090567',
      note: '小红书号 · ZL狼龙君',
      brand: '#FF2442',
      img: 'assets/authors/zlwlj/accounts/xhs.jpg'
    }
  ],

  /* 代表作 / 核心项目 —— 外链 */
  links: [
    { label: '柴设[诞]完整版 · 小红书', url: 'https://xhslink.cn/o/5uYbFe2FFOG', kind: 'work' }
  ],

  /* 代表作图片（详情页“代表作”区渲染）
     图片放在 assets/authors/zlwlj/works/ 下即可自动显示 */
  works: [
    {
      img: 'assets/authors/zlwlj/works/work1.jpg',
      label: '空虚',
      caption: '细柴手绘 · 作品',
      alt: 'ZL狼龙君 代表作 · 空虚'
    },
    {
      img: 'assets/authors/zlwlj/works/work2.jpg',
      label: '判央殿',
      caption: '细柴手绘 · 作品',
      alt: 'ZL狼龙君 代表作 · 判央殿'
    }
  ],

  desc: '细柴手绘方向作者，LG 社团成员。代表角色：狼龙君 / 光耀-凌，代表世界观：末年。雷点较多、画技较弱，实力交友、三观正常，抄/防需说明，不定期更新。',

  content: `## 自我介绍

可以叫我 ZL、狼龙君、牢笼、杂K 等不具有侮辱性的代称。

细柴手绘方向，雷点较多、画技较弱。实力交友，三观正常，抄/防需说明，不定期更新。

## 档案记录

- **活跃时期**：2024 — 至今
- **所属社团**：LG社团
- **师承**：无（自学）
- **主要方向**：细柴手绘
- **核心项目**：STAR 本网页
- **生日**：6月3

## 代表角色

- 狼龙君
- 光耀-凌

## 代表世界观

- 末年

## 代表作

- 柴设[诞]完整版（小红书）：https://xhslink.cn/o/5uYbFe2FFOG
- 代表作图片见上方「代表作」区。`,

  meta: {
    cardColor: 'star002',
    featured: false,
    sortOrder: 2
  }
};

/* =====================================================
   ★ 第三位作者：肆火
   STAR0003 · A 级 · 前 100 限定 · 黑底红 star003 主题
   师承：TKTN痛苦童年 · 生日 4月12日 · OC 人
   ===================================================== */
const author_sihuo = {
  ids: ['STAR0003'],
  rank: 'A',
  limited: true,       // 前 100 名限定：003 在列
  theme: 'star003',
  avatar: 'assets/authors/sihuo/avatar.jpg',

  name: '肆火',
  aliases: ['龙燚', '龙姐', '肆火'],
  nameEn: 'SIHUO · Si Huo',

  activePeriod: '2022 — 至今',
  society: 'LG社团',
  societyPosition: 'LG 基层成员',
  mentor: 'TKTN痛苦童年',
  mainDirection: '粗柴',
  coreProject: '无',
  birthday: '4月12日',

  characters: ['弗雷米斯·德拉肯'],
  worldviews: ['罗格 R.O.G'],

  tags: ['LG社团', '粗柴', 'A级', '前100限定'],

  /* 账号 —— 活跃平台：B站 / 小红书 / QQ（QQ 无截图，用品牌色占位卡） */
  accounts: [
    {
      platform: 'bilibili',
      label: 'B站', labelEn: 'Bilibili',
      glyph: 'B',
      handle: 'FD龙燚',
      note: 'UID 438774439',
      brand: '#FB7299',
      img: 'assets/authors/sihuo/accounts/bilibili.jpg'
    },
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: '肆火',
      note: '小红书号 1150608190',
      brand: '#FF2442',
      img: 'assets/authors/sihuo/accounts/xhs.jpg'
    },
    {
      platform: 'qq',
      label: 'QQ', labelEn: 'QQ',
      glyph: 'Q',
      handle: '肆火',
      note: '欢迎交友',
      brand: '#12B7F5'
    }
  ],

  /* 代表作 / 核心项目 —— 外链（暂无） */
  links: [],

  /* 代表作图片（P2–P13，共 12 张） */
  works: Array.from({ length: 12 }, (_, i) => ({
    img: `assets/authors/sihuo/works/work${i + 1}.jpg`,
    label: `作品 ${String(i + 1).padStart(2, '0')}`,
    caption: '粗柴 · OC / 世界观插画',
    alt: `肆火 代表作 · 作品 ${i + 1}`
  })),

  desc: '粗柴方向作者，LG 社团基层成员，OC 人，所有产出为 OC 服务。代表角色：弗雷米斯·德拉肯，代表世界观：罗格 R.O.G。雷抄袭 OC 与世界观、AI 绘图。性格佛系、很好相处，不喜吵架。',

  content: `## 自我介绍

曾用名龙燚，目前叫肆火，熟悉她的人会叫她龙姐。性格比较佛系，很好相处，不喜欢吵架，但不代表她不会生气。

请用中性或特指女性的名称代称她。除大众雷之外，雷抄袭她的 OC 和世界观、AI 绘图、时代峰峻所有。

## 档案记录

- **活跃时期**：2022 — 至今
- **所属社团**：LG社团（基层成员）
- **师承**：TKTN痛苦童年
- **主要方向**：粗柴
- **核心项目**：无
- **生日**：4月12日

## 入坑经历

2022 年入坑细柴特效，2023 年开始转粗柴。目前主要画粗柴和人，混的圈很乱很杂，什么都能聊两句，但都不完全了解。

## OC 与世界观

OC 人，所有产出都是为 OC 服务，可以和她聊 OC 和世界观，感谢喜欢她的设定，但严禁抄袭她的设定和 OC，感谢理解。

## 平台

目前活跃的平台：B站、小红书、QQ。喜欢塞无偿练手，欢迎交友。`,

  meta: {
    cardColor: 'star003',
    featured: false,
    sortOrder: 3
  }
};

/* =====================================================
   ★ 第四位作者：YH清月
   STAR0004 · B 级 · 前 100 限定 · 青白 star004 主题
   师承：ZL狼龙君 · 生日 7.23
   ===================================================== */
const author_qingyue = {
  ids: ['STAR0004'],
  rank: 'B',
  limited: true,       // 前 100 名限定：004 在列
  theme: 'star004',
  avatar: 'assets/authors/qingyue/avatar.jpg',

  name: 'YH清月',
  aliases: ['清月', '氢化银', 'YH', 'AgCN.', '大小姐'],
  nameEn: 'YH · Qing Yue',

  activePeriod: '2025.7.23 — 至今',
  society: 'LG社团',
  societyPosition: 'LG 社团成员',
  mentor: 'ZL狼龙君',
  mainDirection: '细柴特效',
  coreProject: '無',
  birthday: '7.23',

  characters: ['清月', '-723-'],
  worldviews: ['無'],

  tags: ['LG社团', '细柴特效', 'B级', '前100限定'],

  /* 账号 —— 小红书 */
  accounts: [
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: '清月_氰化银-AgCN.',
      note: '小红书号 qingyue723',
      brand: '#FF2442',
      img: 'assets/authors/qingyue/accounts/xhs.jpg'
    }
  ],

  /* 代表作 / 核心项目 —— 外链（暂无） */
  links: [],

  /* 代表作图片（P2） */
  works: [
    {
      img: 'assets/authors/qingyue/works/work1.jpg',
      label: '代表作',
      caption: '细柴特效 · 涂鸦',
      alt: 'YH清月 代表作'
    }
  ],

  desc: '细柴特效方向作者，LG 社团成员。雷点多、画技拉，交友/互关看实力，头脑发育正常、三观正常。代表角色：清月 / -723-。',

  content: `## 自我介绍

可以叫我清月、氢化银、YH、AgCN.、大小姐等无侮辱性称呼。

细柴特效方向，雷点多、画技拉。交友/互关看实力，本人头脑发育正常、三观正常。

## 档案记录

- **活跃时期**：2025.7.23 — 至今
- **所属社团**：LG社团
- **师承**：ZL狼龙君
- **主要方向**：细柴特效
- **核心项目**：無
- **生日**：7.23

## 代表角色

- 清月
- -723-

## 代表世界观

- 無`,

  meta: {
    cardColor: 'star004',
    featured: false,
    sortOrder: 4
  }
};

/* =====================================================
   ★ 第五位作者：晟Ksylana
   STAR0005 · A 级 · 前 100 限定 · 黑黄 blackyellow 主题
   LG 社团社长秘书 · 生日 2.29 · 精神主义人士
   档案样式：simple（简版），与首位 blackgold（复杂版）同属黑黄系
   ===================================================== */
const author_ksylana = {
  ids: ['STAR0005'],
  rank: 'A',
  limited: true,
  theme: 'blackyellow',
  archStyle: 'simple',
  avatar: 'assets/authors/ksylana/avatar.jpg',

  name: '晟Ksylana',
  aliases: ['阿晟', 'Ksylana'],
  nameEn: 'SHENG · Ksylana',

  society: 'LG社团',
  societyPosition: 'LG 社团社长秘书',
  birthday: '2.29',

  characters: ['晟.克斯兰娜', '蔚特.茉希斯', '破.瓦兰德尔', '多茜莉亚', '终末.赛特斯茜', '梅菲根斯', '洛克特.莱恩特'],
  worldviews: ['终虚档案', 'ZX——ARCHIVES'],

  tags: ['LG社团', 'A级', '前100限定'],

  /* 账号 —— 小红书 */
  accounts: [
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: '3637826961',
      note: '晟Ksylana · 双鱼座 · 河南许昌 · 2178 粉丝',
      brand: '#FF2442',
      img: 'assets/authors/ksylana/accounts/xhs.jpg'
    }
  ],

  links: [],

  /* 代表作图片（P2–P6） */
  works: [
    { img: 'assets/authors/ksylana/works/work1.jpg', label: '速写 · 2026.8.9', caption: '铅笔手绘 · 角色', alt: '晟Ksylana 代表作 01' },
    { img: 'assets/authors/ksylana/works/work2.jpg', label: '人设稿 · 蓝白', caption: '铅笔手绘 · 人设', alt: '晟Ksylana 代表作 02' },
    { img: 'assets/authors/ksylana/works/work3.jpg', label: '多茜莉亚', caption: '角色设定 · 线稿与武器', alt: '晟Ksylana 代表作 03' },
    { img: 'assets/authors/ksylana/works/work4.jpg', label: '王冠与长枪', caption: '概念插画 · 战斗', alt: '晟Ksylana 代表作 04' },
    { img: 'assets/authors/ksylana/works/work5.jpg', label: '涂鸦 · 逃', caption: '速写涂鸦', alt: '晟Ksylana 代表作 05' }
  ],

  desc: 'LG 社团社长秘书，精神主义人士。性格如爱莉，代表人物集群 [ZX档案] · [ZR编队]，代表世界观：终虚档案，ZX——ARCHIVES。',

  content: `## 自我介绍

阿晟，性格如爱莉，精神主义人士。笔下角色以 [ZX档案] 与 [ZR编队] 为代表集群。

## 档案记录

- **所属社团**：LG社团
- **社团职位**：LG 社团社长秘书
- **生日**：2.29

## 代表角色（[ZX档案] · [ZR编队]）

- 晟.克斯兰娜
- 蔚特.茉希斯
- 破.瓦兰德尔
- 多茜莉亚
- 终末.赛特斯茜
- 梅菲根斯
- 洛克特.莱恩特

## 代表世界观

- 终虚档案，ZX——ARCHIVES 世界观

## 交流方式

- 小红书号：3637826961`,

  meta: {
    cardColor: 'blackyellow',
    featured: false,
    sortOrder: 5
  }
};

/* =====================================================
   ★ 第六位作者：笨拆
   STAR0006 · B 级 · 红白 redwhite 主题（浅色）
   LG 社团成员 · 笔筒柴 + 特效 · 别号 EX机械雷德王
   ===================================================== */
const author_benchai = {
  ids: ['STAR0006'],
  rank: 'B',
  limited: true,       // 前 100 名限定：统一调整为限定
  theme: 'redwhite',
  archStyle: 'simple',
  avatar: 'assets/authors/benchai/avatar.jpg',

  name: '笨拆',
  aliases: ['EX机械雷德王'],
  nameEn: 'BENCHAI · Ben Chai',

  society: 'LG社团',
  societyPosition: 'LG 社团成员',
  mentor: '无',
  activePeriod: '2023 —',
  mainDirection: '笔筒柴 + 特效',
  coreProject: '部分活动联合',
  birthday: '11月11日',

  characters: ['修斯•莉迪亚'],
  worldviews: ['幻想国度 · 一章'],

  tags: ['LG社团', '笔筒柴', '特效'],

  /* 账号 —— 小红书 */
  accounts: [
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: '42789502933',
      note: '「爱」与永恒花园',
      brand: '#FF2442',
      img: 'assets/authors/benchai/accounts/xhs.jpg'
    }
  ],

  links: [],

  /* 代表作图片 */
  works: [
    { img: 'assets/authors/benchai/works/work1.jpg', label: '几何解构', caption: '色块拼合 · 概念', alt: '笨拆 代表作 01' },
    { img: 'assets/authors/benchai/works/work2.jpg', label: '燃焰小柴', caption: '笔筒柴 · 手部特效', alt: '笨拆 代表作 02' },
    { img: 'assets/authors/benchai/works/work3.jpg', label: '烈焰旋环', caption: '火焰特效 · 碎块', alt: '笨拆 代表作 03' },
    { img: 'assets/authors/benchai/works/work4.jpg', label: '猫耳武装', caption: '修斯•莉迪亚 · 三叉戟', alt: '笨拆 代表作 04' },
    { img: 'assets/authors/benchai/works/work5.jpg', label: '赤翼斩击', caption: '红翼 · 动态斩击', alt: '笨拆 代表作 05' },
    { img: 'assets/authors/benchai/works/work6.jpg', label: '双翼礼服', caption: '白红金 · 角色立绘', alt: '笨拆 代表作 06' }
  ],

  desc: '外冷内热，较好相处，雷点较少。LG 社团成员，笔筒柴 + 特效方向，代表角色修斯•莉迪亚，代表世界观幻想国度·一章。',

  content: `## 自我介绍

外冷内热，较好相处，雷点较少。

## 档案记录

- **所属社团**：LG社团
- **社团职位**：LG 社团成员
- **师承**：无
- **活跃时期**：2023 —
- **主要方向**：笔筒柴 + 特效
- **核心项目**：部分活动联合
- **生日**：11月11日

## 别号

- EX机械雷德王

## 代表角色

- 修斯•莉迪亚

## 代表世界观

- 幻想国度 · 一章

## 交流方式

- 小红书号：42789502933`,

  meta: {
    cardColor: 'redwhite',
    featured: false,
    sortOrder: 6
  }
};

/* =====================================================
   ★ 第七位作者：星旋
   STAR0007 · A 级 · 黑底翠绿 blackgreen 主题（深色）
   LG 社团成员 · 特效 · 别号 心弦 / 旋子
   ===================================================== */
const author_xingxuan = {
  ids: ['STAR0007'],
  rank: 'A',
  limited: true,       // 前 100 名限定：统一调整为限定
  exclusive: true,
  theme: 'blackgreen',
  archStyle: 'simple',
  avatar: 'assets/authors/xingxuan/avatar.jpg',

  name: '星旋',
  aliases: ['心弦', '旋子'],
  nameEn: 'XINGXUAN · Xing Xuan',

  society: 'LG社团',
  societyPosition: 'LG 社团成员',
  mentor: '无',
  activePeriod: '2023 — 2024',
  mainDirection: '特效',
  coreProject: '无',
  birthday: '5月28日',

  characters: ['诺卡'],
  worldviews: ['璀璨之江'],

  tags: ['LG社团', '特效'],

  /* 账号 —— 小红书 */
  accounts: [
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: '3831648823',
      note: '你我都璀璨如星辰',
      brand: '#FF2442',
      img: 'assets/authors/xingxuan/accounts/xhs.jpg'
    }
  ],

  links: [],

  /* 代表作图片 */
  works: [
    { img: 'assets/authors/xingxuan/works/work1.jpg', label: '羽翼圣像', caption: '罩袍翼神 · 都市', alt: '星旋 代表作 01' },
    { img: 'assets/authors/xingxuan/works/work2.jpg', label: '翠莲法球', caption: '绿能旋环 · 概念', alt: '星旋 代表作 02' },
    { img: 'assets/authors/xingxuan/works/work3.jpg', label: '星鲸之城', caption: '极光都市 · 集体意象', alt: '星旋 代表作 03' },
    { img: 'assets/authors/xingxuan/works/work4.jpg', label: '翠光都市', caption: '绿能冲击 · 街景', alt: '星旋 代表作 04' }
  ],

  desc: '挺随和的，好打交道。LG 社团成员，特效方向，代表角色诺卡，代表世界观璀璨之江。',

  content: `## 自我介绍

挺随和的，好打交道。

## 档案记录

- **所属社团**：LG社团
- **社团职位**：LG 社团成员
- **师承**：无
- **活跃时期**：2023 — 2024
- **主要方向**：特效
- **核心项目**：无
- **生日**：5月28日

## 别号

- 心弦
- 旋子

## 代表角色

- 诺卡

## 代表世界观

- 璀璨之江

## 交流方式

- 小红书号：3831648823`,

  meta: {
    cardColor: 'blackgreen',
    featured: false,
    sortOrder: 7
  }
};

/* =====================================================
   ★ 第八位作者：lon_ya 龙牙
   STAR0008 · B 级 · 前 100 限定 · 纸白朱墨 star008 主题（浅色 / 光亮模式）
   LG社团 · 黑洞 · 零迹 成员 · 主画细柴特效，副业粗柴
   2025 年正式入圈，无师承，画风受 kai、豆浆 影响，算好说话
   ===================================================== */
const author_lonya = {
  ids: ['STAR0008'],
  rank: 'B',
  limited: true,       // 前 100 名限定
  theme: 'star008',   // 紫 + 极淡粉底色
  avatar: 'assets/authors/lonya/avatar.jpg',

  name: 'lon_ya龙牙',
  aliases: ['龙牙', 'lon_ya'],
  nameEn: 'LON_YA · Long Ya',

  society: 'LG社团',
  societyPosition: 'LG社团 · 黑洞 · 零迹 成员',
  mentor: '无（自学）· 画风受 kai、豆浆 影响',
  activePeriod: '2025 — 至今',
  mainDirection: '细柴特效 · 副业粗柴',
  coreProject: '无',

  characters: ['个人 OC（不常产出）'],
  worldviews: ['个人世界观（不常产出）'],

  tags: ['LG社团', '黑洞', '零迹静效', '细柴特效', '粗柴', 'B级', '前100限定'],

  /* 账号 —— 小红书（无截图，回退品牌账号卡） */
  accounts: [
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: 'lon_ya',
      note: '小红书搜索名称：lon_ya',
      brand: '#FF2442'
    }
  ],

  links: [
    { label: '小红书主页', url: 'https://www.xiaohongshu.com/', kind: 'xhs' }
  ],

  /* 代表作图片（P2–P6，共 5 张，均已懒加载） */
  works: [
    { img: 'assets/authors/lonya/works/work1.jpg', label: '几何碎裂', caption: '细柴特效 · 红黑手绘', alt: 'lon_ya龙牙 代表作 01' },
    { img: 'assets/authors/lonya/works/work2.jpg', label: '紫焰法球 · 蝠影', caption: '细柴特效 · 紫色手绘', alt: 'lon_ya龙牙 代表作 02' },
    { img: 'assets/authors/lonya/works/work3.jpg', label: '时之罗盘', caption: '概念手绘 · 橄榄枝与齿轮', alt: 'lon_ya龙牙 代表作 03' },
    { img: 'assets/authors/lonya/works/work4.jpg', label: '蔷薇斩击', caption: '细柴特效 · 红玫瑰', alt: 'lon_ya龙牙 代表作 04' },
    { img: 'assets/authors/lonya/works/work5.jpg', label: '赤墨速涂', caption: '粗柴 / 速写 · 笔记纸', alt: 'lon_ya龙牙 代表作 05' }
  ],

  desc: 'LG社团 · 黑洞 · 零迹成员，主画细柴特效，副业粗柴。有 OC 与世界观但不常产出相关图。2025 年正式入圈，无师承，画风受 kai、豆浆影响，为人算好说话。小红书同名 lon_ya。',

  content: `## 自我介绍

可以叫我龙牙或 lon_ya，为人算好说话。

## 档案记录

- **活跃时期**：2025 — 至今（25 年正式入圈）
- **所属社团**：LG社团 · 黑洞 · 零迹
- **师承**：无（自学），画风受 kai、豆浆 影响
- **主要方向**：细柴特效（副业粗柴）
- **核心项目**：无

## 创作说明

有自己的 OC 与世界观，但不常产出相关图，主要精力放在细柴特效上，副业粗柴。

## 交流方式

- 小红书搜索名称：lon_ya`,

  meta: {
    cardColor: 'default',
    featured: false,
    sortOrder: 8
  }
};

/* =====================================================
   ★ 第九位作者：下弧度曲线（阿曲）
   STAR0009 · B 级 · 前 100 限定 · 灰纸墨 star009 主题（浅色）
   LG社团成员 · 师承黑洞君 · 火柴人丧尸 / 猎奇手绘
   性格：腼腆、多疑、势利、神经质 · 生日 10.15
   ===================================================== */
const author_quxian = {
  ids: ['STAR0009'],
  rank: 'B',
  limited: true,       // 前 100 名限定
  theme: 'star009',
  archStyle: 'simple',
  avatar: 'assets/authors/quxian/avatar.jpg',

  name: '下弧度曲线',
  aliases: ['阿曲', '曲线', '曲子', '蛆子', '牢曲', '曲哥'],
  nameEn: 'XIAHU · Hu Du Qu Xian',

  society: 'LG社团',
  societyPosition: 'LG 社团成员',
  mentor: '黑洞君',
  activePeriod: '2023 — 2025',
  mainDirection: '火柴人丧尸 · 猎奇手绘',
  coreProject: '无',
  birthday: '10.15',

  characters: ['维斯·卡伦'],
  worldviews: ['丧尸食世史'],

  tags: ['LG社团', '猎奇手绘', '火柴人丧尸', 'B级', '前100限定'],

  /* 账号 —— 小红书主号 / 小红书小号 / B站（均有截图） */
  accounts: [
    {
      platform: 'xhs',
      label: '小红书', labelEn: 'Xiaohongshu',
      glyph: '书',
      handle: 'fbi911',
      note: '被永久禁言的阿曲 · 私信/拉群请找小号',
      brand: '#FF2442',
      img: 'assets/authors/quxian/accounts/xhs.jpg'
    },
    {
      platform: 'xhs',
      label: '小红书小号', labelEn: 'Xiaohongshu Alt',
      glyph: '曲',
      handle: 'xvx81tv',
      note: '小号 @曲子抽了',
      brand: '#FF2442',
      img: 'assets/authors/quxian/accounts/xhs2.jpg'
    },
    {
      platform: 'bilibili',
      label: 'B站', labelEn: 'Bilibili',
      glyph: 'B',
      handle: '下弧度曲线',
      note: '18 粉 · 6 投稿 · 64 获赞',
      brand: '#FB7299',
      img: 'assets/authors/quxian/accounts/bilibili.jpg'
    }
  ],

  links: [],

  /* 代表作图片（P5–P8，共 4 张，已懒加载） */
  works: [
    { img: 'assets/authors/quxian/works/work1.jpg', label: '找到你了呀', caption: '黑白漫画分镜 · 手绘', alt: '下弧度曲线 代表作 01' },
    { img: 'assets/authors/quxian/works/work2.jpg', label: '黄色生物', caption: '猎奇角色 · 全身设定', alt: '下弧度曲线 代表作 02' },
    { img: 'assets/authors/quxian/works/work3.jpg', label: '行く万 · 弱い土', caption: '丧尸士兵 · 红调氛围', alt: '下弧度曲线 代表作 03' },
    { img: 'assets/authors/quxian/works/work4.jpg', label: '机械颈', caption: '线稿 · 人设头胸', alt: '下弧度曲线 代表作 04' }
  ],

  desc: 'LG 社团成员，师承黑洞君。主画火柴人丧尸与猎奇手绘，代表角色维斯·卡伦、代表世界观丧尸食世史。性格腼腆、多疑、势利、神经质。小红书主号 fbi911（被永久禁言），小号 @曲子抽了，B站同名。',

  content: `## 自我介绍

可以叫我阿曲、曲线、曲子、蛆子、牢曲、曲哥。性格腼腆、多疑、势利、神经质。

## 档案记录

- **活跃时期**：2023 — 2025
- **所属社团**：LG社团
- **社团职位**：LG 社团成员
- **师承**：黑洞君
- **主要方向**：火柴人丧尸 · 猎奇手绘
- **核心项目**：无
- **生日**：10.15

## 代表角色

- 维斯·卡伦

## 代表世界观

- 丧尸食世史

## 交流方式

- 小红书主号：fbi911（已被永久禁言，私信/拉群请找小号）
- 小红书小号：@曲子抽了（xvx81tv）
- B站：下弧度曲线`,

  meta: {
    cardColor: 'star009',
    featured: false,
    sortOrder: 9
  }
};

/* =====================================================
   ★ 第十位作者：偷懒君
   STAR0010 · B 级 · 前 100 限定 · 淡黄 star010 主题（黄 + 淡黄底色）
   LG社团成员 · 姜小白火柴人漫画团管理员
   个人漫画短篇 / 游戏视频 · 生日 2013.11.28
   ===================================================== */
const author_toulan = {
  ids: ['STAR0010'],
  rank: 'B',
  limited: true,       // 前 100 名限定
  theme: 'star010',
  archStyle: 'simple',
  avatar: 'assets/authors/toulan/avatar.jpg',

  name: '偷懒君',
  aliases: ['叶', '亚当'],
  nameEn: 'TOULAN · Tou Lan Jun',

  society: 'LG社团',
  societyPosition: '姜小白火柴人漫画团 管理员',
  activePeriod: '2024 — 2025，2026 — 至今',
  mainDirection: '个人绘画（漫画）· 短篇漫画 · 游戏视频',
  coreProject: '完善设定世界观',
  birthday: '2013.11.28',

  characters: [],
  worldviews: ['就这颗星球', '亚兰蒂斯'],

  tags: ['LG社团', '漫画', '游戏视频', 'B级', '前100限定'],

  /* 账号 —— 微信（无截图，回退品牌账号卡） */
  accounts: [
    {
      platform: 'wechat',
      label: '微信', labelEn: 'WeChat',
      glyph: '微',
      handle: 'Lty_103',
      note: '微信 Lty_103',
      brand: '#07C160'
    }
  ],

  links: [],

  /* 代表作图片（P2–P6，共 5 张，已懒加载） */
  works: [
    { img: 'assets/authors/toulan/works/work1.jpg', label: '简风', caption: '黑白建筑 · 简风手绘', alt: '偷懒君 代表作 01' },
    { img: 'assets/authors/toulan/works/work2.jpg', label: '找到他们…', caption: '黄色调短篇漫画分镜', alt: '偷懒君 代表作 02' },
    { img: 'assets/authors/toulan/works/work3.jpg', label: '蓝光4K', caption: '蓝色涂鸦 · 网格纸', alt: '偷懒君 代表作 03' },
    { img: 'assets/authors/toulan/works/work4.jpg', label: '破碎三号船01', caption: '蓝红战争 · 场景手绘', alt: '偷懒君 代表作 04' },
    { img: 'assets/authors/toulan/works/work5.jpg', label: '凯尔希', caption: '铅笔人设 · 狼耳少女', alt: '偷懒君 代表作 05' }
  ],

  desc: 'LG社团成员，姜小白火柴人漫画团管理员。主做个人漫画、短篇漫画与游戏视频，完善自设世界观。代表世界观：就这颗星球、亚兰蒂斯。性格抽象、阳光，偶尔悲观抱怨。微信 Lty_103。',

  content: `## 自我介绍

可以叫我偷懒君、叶、亚当。性格抽象、阳光，但有时也会有点悲观和抱怨。

## 档案记录

- **活跃时期**：2024 — 2025，2026 — 至今
- **所属社团**：LG社团
- **社团职位**：姜小白火柴人漫画团 管理员
- **主要方向**：个人绘画（漫画）· 短篇漫画 · 游戏视频
- **核心项目**：完善设定世界观
- **生日**：2013.11.28

## 代表世界观

- 就这颗星球
- 亚兰蒂斯

## 交流方式

- 微信：Lty_103`,

  meta: {
    cardColor: 'star010',
    featured: false,
    sortOrder: 10
  }
};

/* =====================================================
   ★ 第十一位作者：热emm
   STAR0011 · B 级 · 前 100 限定 · 绿白 greenwhite 主题（浅色）
   LG 社团成员 · 主要方向 AB柴特效 / 线下细柴纸绘特效
   活跃 2021 末 — 至今 · 生日 1月16日 · 性格开朗好相处
   ===================================================== */
const author_remm = {
  ids: ['STAR0011'],
  rank: 'B',
  limited: true,       // 前 100 名限定
  theme: 'greenwhite', // 绿白主题（前 100 限定 · 专属绿白档案）
  archStyle: 'simple',
  avatar: 'assets/authors/remm/avatar.jpg',

  name: '热emm',
  aliases: [],
  nameEn: 'RE EMM · Re emm',

  society: 'LG社团',
  societyPosition: 'LG 社团成员',
  mentor: '无',
  activePeriod: '2021 末 — 至今',
  mainDirection: 'AB柴特效 · 线下细柴纸绘特效',
  coreProject: '无（暂时）',
  birthday: '1月16日',

  characters: [],
  worldviews: [],

  tags: ['LG社团', 'AB柴特效', '细柴纸绘', 'B级', '前100限定'],

  /* 账号 —— 交流方式：QQ / 微信（均有二维码截图） */
  accounts: [
    {
      platform: 'qq',
      label: 'QQ', labelEn: 'QQ',
      glyph: 'Q',
      handle: '2047474556',
      note: '扫码添加好友',
      brand: '#12B7F5',
      img: 'assets/authors/remm/accounts/qq.jpg'
    },
    {
      platform: 'wechat',
      label: '微信', labelEn: 'WeChat',
      glyph: '微',
      handle: '冰岛',
      note: '扫码添加好友',
      brand: '#07C160',
      img: 'assets/authors/remm/accounts/wechat.jpg'
    }
  ],

  links: [],

  /* 代表作图片（P2–P5，共 4 张，已懒加载） */
  works: [
    { img: 'assets/authors/remm/works/work1.jpg', label: '螺旋特效 · 请勿使用', caption: '细柴特效 · 笔刷旋环', alt: '热emm 代表作 01' },
    { img: 'assets/authors/remm/works/work2.jpg', label: '赤刃斩击', caption: '细柴特效 · 战斗场面', alt: '热emm 代表作 02' },
    { img: 'assets/authors/remm/works/work3.jpg', label: '傲慢 · Haughtiness', caption: '角色设定 · 金色特效', alt: '热emm 代表作 03' },
    { img: 'assets/authors/remm/works/work4.jpg', label: '蓝电旋环 · emm', caption: '细柴特效 · 雷电', alt: '热emm 代表作 04' }
  ],

  desc: 'LG 社团成员，主攻 AB柴特效与线下细柴纸绘特效。性格开朗、很好相处。目前暂无代表角色与代表世界观。QQ 2047474556，微信「冰岛」。',

  content: `## 自我介绍

可以叫我热emm，性格开朗、很好相处。

## 档案记录

- **活跃时期**：2021 末 — 至今
- **所属社团**：LG社团
- **社团职位**：LG 社团成员
- **师承**：无
- **主要方向**：AB柴特效 · 线下细柴纸绘特效
- **核心项目**：无（暂时）
- **生日**：1月16日

## 代表角色与世界观

- 暂时无代表角色
- 暂时无世界观

## 交流方式

- QQ：2047474556
- 微信：冰岛`,

  meta: {
    cardColor: 'greenwhite',
    featured: false,
    sortOrder: 11
  }
};

const author_laeye = {
  ids: ['STAR0012'],
  rank: 'B',
  limited: true,       // 前 100 名限定
  theme: 'star012',
  avatar: 'assets/authors/laeye/avatar.jpg',

  name: 'LA夜影',
  aliases: [],
  nameEn: 'LA · YE YING',

  society: 'LG社团',
  societyPosition: 'LG 社团抖音分布部长',
  mentor: '海鸽',
  activePeriod: '2025 — 至今',
  mainDirection: '',
  coreProject: '',
  birthday: '10月30日',

  characters: ['夜影'],
  worldviews: [],

  relations: [
    { target: '', name: '海鸽', label: '师承', note: '非站内成员 · 师承关系' },
    { target: 'STAR0005', label: '同社团', note: 'LG 社团 · 社长秘书' },
    { target: 'STAR0011', label: '同社团', note: 'LG 社团 · 同社成员' }
  ],

  tags: ['LG社团', '抖音分布', '黑紫', 'B级', '前100限定'],

  /* 账号 —— 交流方式：QQ（二维码截图） */
  accounts: [
    {
      platform: 'qq',
      label: 'QQ', labelEn: 'QQ',
      glyph: 'Q',
      handle: '3683969418',
      note: '扫码添加好友',
      brand: '#12B7F5',
      img: 'assets/authors/laeye/accounts/qq.jpg'
    }
  ],

  links: [],

  /* 代表作图片（P2 / P3） */
  works: [
    { img: 'assets/authors/laeye/works/work1.jpg', label: '紫焰战装 · 夜影', caption: '特效插画 · 紫焰环绕', alt: 'LA夜影 代表作 01' },
    { img: 'assets/authors/laeye/works/work2.jpg', label: '白线冰晶 · Wings', caption: '纸绘特写 · 高对比线稿', alt: 'LA夜影 代表作 02' }
  ],

  desc: 'LG 社团抖音分布部长，师承海鸽，2025 年起活跃，代表角色「夜影」。QQ 3683969418。',

  content: `## 自我介绍

LG 社团抖音分布部长，师承海鸽。代表角色「夜影」。

## 档案记录

- **活跃时期**：2025 — 至今
- **所属社团**：LG社团
- **社团职位**：LG 社团抖音分布部长
- **师承**：海鸽
- **生日**：10月30日

## 代表角色

- 夜影

## 交流方式

- QQ：3683969418（扫码添加）`,

  meta: {
    cardColor: 'star012',
    featured: false,
    sortOrder: 12
  }
};

// 同属一位作者的两个编号合并为一张卡片；首位保留，随后新增作者
export const CARDS = [
  { ...author_zhxhg, id: author_zhxhg.ids[0] },
  { ...author_zlwlj, id: author_zlwlj.ids[0] },
  { ...author_sihuo, id: author_sihuo.ids[0] },
  { ...author_qingyue, id: author_qingyue.ids[0] },
  { ...author_ksylana, id: author_ksylana.ids[0] },
  { ...author_benchai, id: author_benchai.ids[0] },
  { ...author_xingxuan, id: author_xingxuan.ids[0] },
  { ...author_lonya, id: author_lonya.ids[0] },
  { ...author_quxian, id: author_quxian.ids[0] },
  { ...author_toulan, id: author_toulan.ids[0] },
  { ...author_remm, id: author_remm.ids[0] },
  { ...author_laeye, id: author_laeye.ids[0] }
];

/* ---------- 搜索/筛选 API ---------- */
export function cardIds(card) {
  if (!card) return [];
  return (card.ids && card.ids.length ? card.ids : [card.id]).filter(Boolean);
}

export function cardIdsLabel(card) {
  return cardIds(card).join(' · ');
}

export function findById(id) {
  if (!id) return undefined;
  return CARDS.find(c => c.id === id || cardIds(c).includes(id));
}

export function searchCards(query, type = 'name') {
  if (!query || !query.trim()) return CARDS;
  const q = query.trim().toUpperCase();
  const qc = query.trim();
  return CARDS.filter(card => {
    const ids = cardIds(card).map(i => i.toUpperCase());
    if (type === 'id') return ids.some(i => i.includes(q));
    if (type === 'tag') {
      return (card.tags || []).some(t => t.includes(qc)) ||
             card.society?.includes(qc) ||
             card.mainDirection?.includes(qc) ||
             (card.characters || []).some(ch => ch.includes(qc));
    }
    return (card.name || '').includes(qc) ||
           (card.nameEn || '').toLowerCase().includes(q.toLowerCase()) ||
           ids.some(i => i.includes(q)) ||
           (card.aliases || []).some(a => a.includes(qc)) ||
           (card.characters || []).some(ch => ch.includes(qc)) ||
           (card.worldviews || []).some(w => w.includes(qc)) ||
           (card.desc || '').includes(qc);
  });
}

export function filterByRank(rank) {
  if (rank === 'all') return CARDS;
  return CARDS.filter(c => c.rank === rank);
}

export function getLimitedCards() {
  return CARDS.filter(c => c.limited);
}

export function filterByTag(tag) {
  if (!tag || tag === 'all') return CARDS;
  return CARDS.filter(c =>
    c.society === tag ||
    c.drawStyle === tag ||
    (c.tags || []).includes(tag) ||
    c.mainDirection?.includes(tag)
  );
}