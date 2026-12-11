# LG · STAR — LG 火柴人作者档案（v3.9 · LG 专属版）

纯静态前端 + 可选自建后端（Python 标准库 + SQLite）。前端零依赖、可离线；后端零第三方依赖，一条命令起服务。

---

## 一、这一版是什么

在原 STAR 档案库基础上收敛出来的 **LG 社团专属版本**，单独成包，与融合版互不影响。

包含：
- 作者档案库：12 位（LG 社团 11 位 + 只想画个柴，已退出 LG，标为未归属）
- 详情页 + LA夜影（STAR0012，黑紫星轨 star012）
- 卡片工坊：专属 / 普通记录卡片导出、局域网分享传输、3D 陀螺仪预览
- 关系网：作者 / 师承 / 社团图谱（只画 LG 内部关系）
- 开发台、本地收件箱、离线 Service Worker

已移除：养柴区（含 AI 层、wllama、世界书、摸头、时装库）、社团标签索引、非 LG 社团的关系与标签。

## 二、品牌与配色

- 站点名 **LG STAR**，标题 / LOGO / 页脚 / 各页 title 统一
- 新 LOGO 已替换：`assets/logo.png`（完整徽标，透明底）、`assets/logo-mark.png`（奔跑小人，小尺寸用）、`assets/icon.png`（站点图标）
- 默认主题由蓝色系改为 **橙黄 · 琥珀**：
  - 底色暖纸米白 `#FAF4E6`，文字暖灰黑 `#1C1710`
  - 主色阶 `--brand-050 → --brand-700`（`#FDF5E6 → #7C4405`）
  - 历史变量名 `--blue-*` 全部指向品牌色阶（`--blue-deep = --brand-600`），旧样式不改也跟着变
  - 各作者专属卡主题（黑金 / 黑紫 / 青白 / 绿白…）保持原样，只统一站点外壳

## 三、直接预览（不要后端）

```bash
cd LGSTAR
python3 -m http.server 8000
# 打开 http://127.0.0.1:8000/index.html
```

`file://` 直接打开也能用，但 Service Worker / 分享传输等能力会降级。

## 四、带服务器数据库运行（推荐）

一个进程同时提供 **前端站点 + REST API**，只需 Python 3.10+，不用 pip 装任何东西。

```bash
cd LGSTAR
python3 server/app.py                                # 默认 127.0.0.1:8000
python3 server/app.py --host 0.0.0.0 --port 8080     # 对外提供
LGSTAR_ADMIN_TOKEN=换成你自己的口令 python3 server/app.py
```

打开 `http://127.0.0.1:8000/`。首次启动自动建库，并从 `server/seed/cards.json` 灌入 12 张卡。

档案库页左侧栏底部的圆点就是连接状态：
- 绿点「服务器数据 · 12 张」→ 已连上后端
- 灰点「本地数据 · 12 张」→ 后端不可达，自动回退包内静态数据（页面功能不受影响），点一下重连

### 接口一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 存活 + 卡片数 + 更新时间 |
| GET | `/api/cards` | 列表，支持 `rank` / `society` / `drawStyle` / `q` / `limited` / `limit` / `offset` |
| GET | `/api/cards/{id}` | 单张（`STAR0012`） |
| GET | `/api/stats` | 总数、分级分布、限定数、社团分布 |
| GET | `/api/network` | 关系图节点与连线（作者 / 社团 / 师承） |
| GET | `/api/events` | 最近写入审计日志 |
| POST | `/api/cards` | 新增或覆盖（需 `X-Admin-Token`） |
| PUT | `/api/cards/{id}` | 更新（需 `X-Admin-Token`） |
| DELETE | `/api/cards/{id}` | 删除（需 `X-Admin-Token`） |

写接口示例：

```bash
curl -X POST http://127.0.0.1:8000/api/cards \
  -H 'Content-Type: application/json' \
  -H 'X-Admin-Token: lgstar-dev-token' \
  -d '{"id":"STAR0013","name":"新作者","rank":"B","society":"LG社团","theme":"star008","limited":true}'
```

### 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `LGSTAR_ADMIN_TOKEN` | `lgstar-dev-token` | 写接口口令，上线必须改 |
| `LGSTAR_DB` | `server/data/lgstar.db` | SQLite 文件位置 |
| `LGSTAR_CORS_ORIGIN` | `*` | 允许跨域来源，前后端分域部署时收紧 |
| `PORT` | `8000` | 端口（也可用 `--port`） |

### 前后端分开部署

前端放静态托管、后端另起一台时，在页面里指定 API 地址：

```html
<script>window.LGSTAR_API_BASE = 'https://api.example.com/api';</script>
```

或在浏览器控制台执行 `localStorage.setItem('lgstar_api_base','https://api.example.com/api')`，刷新即生效。

### 目录

```
server/
  app.py            HTTP 服务：REST + 静态托管
  store.py          SQLite 数据层（卡片 / 元信息 / 写入审计）
  schema.sql        表结构 + RLS + 审核函数
  admin.html        审核台（不公开链接）
  seed/cards.json   初始 12 张卡（从 js/data.js 导出）
  data/lgstar.db    运行时生成
```

## 五、社区作者档案（Supabase）

`join.html` 是公开投稿入口。用户填写后，头像/代表作先上传到 Supabase Storage，档案写入 `lg_profiles`，状态为 `pending`；管理员审核为 `approved` 后才会出现在档案库。

### 1. 建表与存储桶

在 Supabase 项目的 **SQL Editor** 里执行：

```sql
-- 文件内容与 supabase/schema.sql 相同
```

`schema.sql` 会创建：

- 表 `public.lg_profiles`：`id`（COM0001 起）、`status`、`name`、`data jsonb`、`created_at`、`reviewed_at`
- RLS：匿名只能读 `approved`，只能插入 `pending`，不能改/删
- Storage 桶 `author-media`：公开读、匿名上传、单文件 3MB、仅 jpeg/png/webp
- 审核函数：`lg_admin_state / setup / login / list / review / stats`，密码哈希存在 `lg_admin_config`（RLS 保护，前端读不到）

### 2. 填 anon key

打开 **Project Settings → API**，复制 `anon public` key，填到 `js/supabase-config.js`：

```js
window.LGSTAR_SUPABASE = {
  url: 'https://ejczfijzdftkacgwnluv.supabase.co',
  anonKey: 'eyJ...',
  bucket: 'author-media',
  table: 'lg_profiles'
};
```

anon key 本来就是公开给浏览器的；真正的权限由 RLS 控制。**不要把 service_role key 放进前端。**

### 3. 审核台（admin.html）

`schema.sql` 同时创建了审核用的数据库函数。打开：

```text
https://<你的用户名>.github.io/lg-star/admin.html
```

第一次打开会要求设置管理员密码（至少 10 位，只以 bcrypt 哈希保存）。设置后：

- 「待审核」里是用户刚提交的档案，点「查看」看完整内容；
- 「通过」立即公开，刷新档案库就能看到；
- 「拒绝」只改状态，不删除记录；
- 「已通过 / 已拒绝 / 全部」可以回看，也可以把档案退回待审核。

密码只放在 `sessionStorage`，关掉标签页就失效。审核台没有公开入口，也不建议在公开页面链接它。

**忘记密码**：在 SQL Editor 执行 `delete from public.lg_admin_config;`，再打开审核台重新设置。

### 3.1 审核台 APK（推荐）

Release 里有两个 APK：

- `LGSTAR-1.0.0.apk`：前台档案 App，打开线上档案库，也支持投稿；
- `LGSTAR-Admin-1.0.0.apk`：审核台 App，**打开即进入**，不用每次输密码。

审核台 App 内置一个私有入口密钥（`admin.html#k=...`）；密钥只存在本地 `.admin-key` 和 APK 里，不在公开仓库中。首次打开时如果数据库还没配置，它会自动用这个密钥完成初始化，然后直接进审核队列。

两个 App 启动时都会读仓库根目录的 `version.json` / `admin-version.json`；发现 `versionCode` 比当前大，就弹窗引导去 Release 下载新 APK。以后换版本时：

1. 改 APK 源码里的 `VERSION_CODE` / `VERSION_NAME` 重新打包；
2. 把新 APK 传到 Release；
3. 更新对应的 `version.json` / `admin-version.json`；
4. 用户下次打开 App 就会收到更新提示。

> 首次安装前仍要先执行 `supabase/schema.sql`，否则审核台会提示“后台函数还没安装”。

### 4. 不用审核台时

也可以直接在 SQL Editor 里改：

```sql
-- 通过
update public.lg_profiles
set status = 'approved', reviewed_at = now()
where id = 'COM0001';

-- 拒绝
update public.lg_profiles
set status = 'rejected', reviewed_at = now()
where id = 'COM0001';
```

通过后刷新档案库即可看到，卡片等级固定为 **C 级 · 社区投稿**，编号从 `COM0001` 开始。

### 4. 目录

```
supabase/schema.sql        建表 + RLS + Storage 策略
js/supabase-config.js      Supabase URL / anon key / 桶名
js/community.js            读取 approved、投稿上传
js/safe.js                 HTML 转义与 URL 白名单
js/join.js                 投稿表单逻辑
join.html / css/join.css   投稿页
```

## 六、常见问题

- **改了文案/样式不生效**：站点带 Service Worker 离线缓存，版本号在 `sw.js` 的 `CACHE`（当前 `lgstar-v4`）。每次发版把它 +1，用户刷新即更新。
- **后端连不上**：确认端口没被占；`curl http://host:port/api/health` 返回 JSON 即正常。前端会自动退回本地数据，不会白屏。
- **数据库想重置**：删掉 `server/data/lgstar.db` 重启，会按种子文件重新灌一次。

## 七、修复记录

- 修掉上游 v3.9-fix 样式表里的 7 处损坏（6 个孤立声明块 + 1 个断头注释），此前导致 LA夜影 `star012` 黑紫主题整段失效；现已配平（775/775）并实测生效
- 补齐 LA夜影专属记录卡配色（`star012`）：详情页此前只出普通卡、不出专属卡
- 修掉账号缺截图时请求 `src="undefined"` 的 404，改为直接渲染品牌账号卡
- 详情页 `<title>` 结尾品牌由 `STAR` 更正为 `LG STAR`
- 关系网统计口径修正：作者数只算入图作者，社团 / 师承按实际节点计
- 关系图连线由绿色改回琥珀色系，与默认主题统一
- 补回移动端入口按钮的竖排居中规则（删养柴区样式时误伤）
- 清掉重复的「分级 · RANKS」侧栏空壳，分级筛选统一走顶部一排