# 验收工作台

面向多业务的验收与测试工作台：**环境 / 角色 / 模块 / 用例可配置**，支持执行编排、证据留存、报告生成与问题归因。

- **执行**：选用例 + 环境 + 账号 → 生成可交给 AI 执行的任务
- **证据**：报告/快照/录屏/网络/控制台按步骤留存
- **归因**：先按证据规则给出「前端 / 后端 / 数据 / 环境 / 用例」建议，再支持按接口与堆栈定位到代码行

![概览](docs/screenshots/overview.png)

## 接入一门新业务
1. `data/envs.json`：加端与角色（`id/name/baseUrl/roles`）。
2. `data/accounts.json`：按 `envId.roleId` 填令牌（只本机保存；接口只返回是否已配置）。
3. `/settings.html`：加模块与二级模块。
4. `/cases.html`：在二级模块下建用例（步骤=识别目标/动作/断言）。
5. 证据执行器 `tools/run_with_evidence.mjs` 的 `flow` 分支按业务补（示例为街区体验）。

> 报告、运行、诊断、证据、归因与业务无关，可复用。

## 快速开始
```bat
git clone <repo> acceptance-workbench && cd acceptance-workbench
copy data\accounts.example.json data\accounts.json   :: 填真实令牌（不入库）
copy data\config.example.json  data\config.json      :: 填本机代码根路径（不入库）
start-console.cmd
```
或 `node server.js`（默认 http://127.0.0.1:18090 ，`PORT` 可改）。

> 仓库只包含代码、文档与用例数据；`data/accounts.json`、`data/config.json` 与 `runs/` 运行产物被 `.gitignore` 排除。

## 页面结构（统一壳层）
所有页面共用 `public/app.css` + `public/app.js` 注入的左侧导航、面包屑与全局搜索（⌘/Ctrl+K）；
新增页面只需写内容区，导航自动继承。结构与增量策略见 [`docs/IA.md`](docs/IA.md)。

| 页面 | 职责 |
|------|------|
| `/` 概览 | KPI（用例/待执行/通过率/步骤）+ 最近运行 + 模块覆盖 + 快捷入口 |
| `/cases.html` 用例库 | 目录树（过滤/折叠/计数）+ 列表（范围/排序/关键字/分页）+ 详情抽屉；`?sub=&case=` 可分享 |
| `/runs.html` 运行记录 | 状态/模块/排序/关键字筛选，按日分组分页；`?status=&mod=&page=` |
| `/new-run.html` 新建运行 | 勾选用例 + 环境 + 账号 + 目标 → 生成 `task.md` |
| `/run.html?id=` 运行详情 | 报告 / 证据 / 归因 / 代码定位 |
| `/settings.html` 模块与目录 | 维护「模块 → 二级模块」 |

## 用例结构
- 模块 → 二级模块 → 用例（`/settings.html` 维护模块；`/cases.html` 管理用例）。
- 用例步骤按「识别目标 / 动作 / 断言」查看和编辑，不再直接编辑 JSON。
- 列表按 20 条/页分页；用例详情在右侧抽屉，可深链到单条用例。
- 新建运行按模块分组勾选。

| 用例库 | 运行记录 |
|---|---|
| ![用例库](docs/screenshots/cases.png) | ![运行记录](docs/screenshots/runs.png) |

| 用例详情抽屉 | 全局搜索（⌘K） |
|---|---|
| ![用例详情](docs/screenshots/case-detail.png) | ![全局搜索](docs/screenshots/global-search.png) |

运行详情：报告为主区（新窗口 / 刷新 / 内嵌），诊断常驻右侧（系统建议、代码定位、人工归因、关联证据），
证据文件按类型出缩略图/文件卡，任务说明可折叠。

![运行详情](docs/screenshots/run-detail.png)

## 报告样式（统一）
所有报告共用 `public/report.css`，色板与控制台一致（白底卡片 + 靛蓝主色 + 绿/红状态），
不再是各报告各自内联一套样式：

- 历史报告：只保留 `<link rel="stylesheet" href="/report.css">`，早期手工模板用到的
  `.resRow / .exec / .thead / .jrow` 等类在样式表兼容层里统一了外观；
- 新报告：`tools/build_report.py` 生成时同样只引用该样式表；
- 报告在控制台内嵌（约 630px 宽）时自动改为上下堆叠，不再横向溢出。

![报告](docs/screenshots/report.png)

## 证据采集与归因（P2）
- `tools/run_with_evidence.mjs --run <id> --flow closed|browse`：真实执行并采集
  `network.json`、`console.json`、`requestfailed.json`、`pageerrors.json`、`steps.json` + 截图。
- 归因规则（简）：5xx→后端；业务错误码/状态码→按码判断（闭馆/无权限→环境）；
  无接口异常但控制台报错→前端；执行器超时/元素找不到→用例问题。
- 运行详情可「分析代码」：按接口/堆栈在 `data/config.json` 的 `codeRoots` 中定位到文件行。
- 账号令牌在 `data/accounts.json`（会过期，执行前需更新）。

## 管理能力（P1）
- **用例库** `/cases.html`：场景 + 步骤（动态识别目标→动作→断言）、标签、启停、增删改；
  目录树过滤、范围筛选片、排序、分页、详情抽屉、URL 深链。
- **运行记录** `/runs.html`：全部运行的状态/模块/时间/关键字视图，按日分组、分页，直达报告或详情。
- **新建运行** `/new-run.html`：勾选用例 + 环境 + 账号 + 目标 → 生成待执行任务
  （写入 `runs/<id>/task.md`，含执行要求/命令提示），交给 AI 执行。
- **运行详情** `/run.html?id=<id>`：
  - 状态（待执行/执行中/完成/失败）与一键回写；
  - 内嵌测试报告；
  - **诊断栏**：归因（前端/后端/数据/环境/用例）、步骤序号、说明、关联证据；
  - 证据文件（截图/录屏/网络/控制台）与**系统建议归因**（依据 `network.json`/`console.json` 规则）。
- API：`/api/cases`、`/api/runs`、`/api/runs/:id`、`/api/runs/:id/task`、`/api/runs/:id/diagnosis`。
- 产品定位与归因模型详见 [`docs/PLATFORM.md`](docs/PLATFORM.md)。

## 目录
```
acceptance-workbench/
  server.js                  # 零依赖 HTTP 服务（/api/runs、/report/<id>/）
  public/
    app.css / app.js         # 统一壳层：左侧导航、面包屑、全局搜索、通用组件
    index.html               # 概览
    cases.html               # 用例库（目录树 + 列表 + 详情抽屉）
    runs.html                # 运行记录
    new-run.html             # 新建运行
    run.html                 # 运行详情
    settings.html            # 模块与目录
  docs/IA.md                 # 页面结构与增量设计
  start-console.cmd
  runs/
    _模板/                   # 新增运行模板
    <运行ID>/{meta.json,index.html,...}
  tools/
    build_report.py          # manifest → Airtest 报告（快照 + 快照旁小窗录屏）
    record_playwright.mjs    # 真实连续录屏（Playwright recordVideo）
    make_video_mediarecorder.mjs  # 备选：截帧合成 webm（真实时间轴可用）
```

## 新增一次运行
1. 在 `runs/<运行ID>/` 放 `meta.json`（套件/环境/时间/步骤/结论/备注）。
2. 放 `index.html`。也可以放一份 `manifest.json` 用生成器生成：
```bat
python tools/build_report.py --manifest runs/<运行ID>/manifest.json --out runs/<运行ID>
```
manifest 示例见 `runs/20261208-1620-flow-video/manifest.json`（快照 + `video` + `videoAt`）。
3. 刷新报告台即可。

## 真实录屏
`tools/record_playwright.mjs`：用 Playwright `recordVideo` 录**真实时间轴**（含真实加载等待）。
- 依赖：`playwright-core`、`ms-playwright` 的 chromium 与 **匹配版本的 ffmpeg**（缺失时执行
  `node <playwright-core>/cli.js install ffmpeg`）。
- 使用：改脚本里的 `tokens.json`（学生/教师令牌）、venue/流程步骤，运行：
```bat
node tools/record_playwright.mjs
```
产物为 webm，放到 `runs/<运行ID>/` 后在 manifest 里以 `video` 引用（详情内与快照并排、小尺寸）。

## 依赖
- Node ≥ 18（服务与录制）
- Python 3 + Pillow（`build_report.py` 内嵌截图时需要）

## 局域网
服务默认监听 `0.0.0.0`，启动日志会打印局域网地址。外部电脑访问需管理员放行端口：
```bat
netsh advfirewall firewall add rule name="acceptance-workbench 18090" dir=in action=allow protocol=TCP localport=18090
```
