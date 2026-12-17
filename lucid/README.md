# 条理 · 自用效率 App（lucid）

> 纯前端、数据只存在自己浏览器里的「记 → 看 → 搜 → 导」小工具：随手记笔记与点子、把事排进日程、把目标拆成项目步骤。
> 15 天 MVP 的本地可用版（v1.0，2026-12-22）。

## 功能

| 页面 | 能做什么 |
|------|----------|
| 概览 | 快速记（记笔记 / 记日程）、今日待办（可滚动、逾期顺延标红）、周完成折线、时段分析、↓ 导出备份、🔍 进搜索 |
| 笔记 | 新建 / 编辑 / 删除；大类小类滑动筛选 + 时间筛选 |
| 日程 | 新建 / 编辑 / 完成；月历翻月点日出明细；大类 / 时间 / 状态筛选 |
| 项目 | 新建项目（一行一步）；步骤选日期「排入日程」；步骤可勾选、可改标题 / 日期 |
| 搜索 | 按关键词搜笔记与日程；← 返回概览 |

## 技术栈

- React 19 + Vite 8（@vitejs/plugin-react），纯前端、无后端、无路由库
- 业务代码集中在 src/App.jsx（一个文件）；样式对象 S 内联在文件末尾
- 数据存在浏览器的 localStorage（五把钥匙，见下）

## 本地运行

```bash
npm install        # 第一次拉代码后装依赖
npm run dev        # 开发：http://localhost:5173/ （已配 host:true，手机可访问）
npm run build      # 打包：产出 dist/（index.html + assets/*.js + assets/*.css + public 里的图标）
npm run preview    # 预览打包产物：http://localhost:4173/
```

手机访问：和 Mac 连同一个 Wi-Fi → `ipconfig getifaddr en0` 查 Mac 的 IP → 手机浏览器打开 `http://<IP>:5173/`（开发）或 `http://<IP>:4173/`（预览）。

## 目录结构

```
lucid/
├─ src/
│  ├─ App.jsx        # 全部页面 + 状态 + 样式对象 S（唯一的业务文件）
│  ├─ index.css      # 全局基础样式（D13 清掉了 Vite 模板残留）
│  ├─ main.jsx       # 入口：把 App 挂到 #root
│  ├─ App.css        # Vite 模板遗留，未被引用（可删）
│  └─ assets/        # 模板遗留图片
├─ public/           # favicon.svg / icons.svg，打包时原样拷进 dist
├─ index.html        # 页面壳：<div id="root"> + 引入 /src/main.jsx
├─ vite.config.js    # Vite 配置（server / preview host:true）
├─ BUGS.md           # D12 真机自测记录
├─ README.md         # 本文件
└─ dist/             # npm run build 产物（.gitignore 已忽略，不进 git）
```

## 数据存储（localStorage 五把钥匙）

没有后端、没有账号：所有数据存在当前浏览器的 localStorage 里，按「协议://域名:端口」隔离——换浏览器、换设备、开发(5173) 和预览(4173) 各存各的，互相看不到。

| 钥匙 | 内容 | 结构 |
|------|------|------|
| `myapp-notes-v1` | 笔记数组 | `[{ id, title, content, cat, sub, createdAt }]` |
| `myapp-schedules-v1` | 日程数组 | `[{ id, title, plan, done, doneAt, cat, sub, fromProject }]` |
| `myapp-projects-v1` | 项目数组 | `[{ id, title, createdAt, steps: [{ id, title, done, plan, schId? }] }]` |
| `myapp-notecats-v1` | 笔记分类 | `[{ id, name, color, enabled, subs: [{ id, name, enabled }] }]` |
| `myapp-schcats-v1` | 日程分类 | 同上 |

字段说明：

- `plan`：原计划完成时间（`YYYY-MM-DDTHH:mm`；项目步骤还没排期时为 `null`）——定稿后不改
- `doneAt`：实际完成时间（ISO 字符串），只记录、不参与统计
- `cat` / `sub`：大类 id / 子类名
- 步骤的 `schId`：排入日程后关联的那条日程 id（改步骤日期会同步改那条日程）
- `fromProject`：由项目步骤排入的日程会记上项目名
- `createdAt`：创建时间（ISO 字符串）

## 统计口径（铁律）

1. 完成率 / 日程数一律按 `plan` 的日期归集；
2. `doneAt` 只记录实际完成日，不参与统计；
3. 逾期未完成顺延到今天，只影响「今天该做什么」的展示，不改历史统计。

## 备份与恢复

### 备份（一键导出）

概览页点「↓ 导出备份」→ 浏览器下载 `myapp-backup-YYYY-MM-DD.json`。文件内容：

```json
{ "version": 1, "exportedAt": "…", "notes": [], "schedules": [], "projects": [], "schCats": [], "noteCats": [] }
```

把文件存到安全的地方（iCloud / 网盘 / 桌面）。建议每个里程碑导出一次。

### 恢复（整份写回）

目前没有「导入」按钮，恢复用浏览器控制台的一次性脚本：打开 App → 右键「检查」→ Console → 粘贴下面整段回车 → 在弹出的小窗口里选你的备份 json → 确认覆盖 → 页面自动刷新。

```js
const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json'
inp.onchange = async () => {
  const b = JSON.parse(await inp.files[0].text())
  const map = { notes:'myapp-notes-v1', schedules:'myapp-schedules-v1', projects:'myapp-projects-v1', schCats:'myapp-schcats-v1', noteCats:'myapp-notecats-v1' }
  if (!confirm('用备份覆盖当前数据？当前笔记 ' + (JSON.parse(localStorage.getItem(map.notes)||'[]').length) + ' 条 → 备份 ' + (b.notes||[]).length + ' 条')) return
  Object.keys(map).forEach(k => localStorage.setItem(map[k], JSON.stringify(b[k] || [])))
  location.reload()
}
inp.click()
```

注意：

- 恢复是整份覆盖，动手前先导出一份当前数据；
- 只能在要恢复数据的那台设备 / 浏览器里操作（localStorage 各存各的）；
- Chrome 第一次在 Console 粘贴代码，可能要求先输入 `allow pasting` 回车确认。

## 版本与里程碑

| 版本 | 日期 | 内容 |
|------|------|------|
| v0.1 | 12/11 | D7 五页面骨架 + 底部导航 |
| v0.5 | 12/16 | D11 统计面板 + 可编辑 + 快速记 + 搜索 |
| v1.0 | 12/22 | D14 构建打包 + README + 备份恢复，本地可用版 |

## 已知限制 / 下一步

- 只有本地 localStorage，换设备不同步 → D16 接入 Supabase 云同步；
- 恢复备份暂用手动脚本 → 云同步后自动；
- 未做 PWA / 推送；安卓桌面图标 → D17。
