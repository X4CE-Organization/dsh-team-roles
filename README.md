# dsh-team-roles · 工程团队角色

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![version](https://img.shields.io/badge/version-0.0.3-blue)

把六个工程角色带进 DSH（DeepSeek Harness）的 Agent 会话：Agent 可以按角色发起讨论、单独派活，或把一个总体需求拆成分工并让各角色并行实现。**团队工作台（Team Workbench）** 是一个像微信、支持 Markdown 的聊天面板——你直接说需求，**AI 负责挑选参与的工程师**，然后讨论、分工、开发；谁说了什么都会实时出现在同一个聊天流里。

## 六个角色

| id | 角色 | 关注点 |
| --- | --- | --- |
| `frontend` | 前端工程师 | 组件与状态、数据流、样式、可访问性、客户端性能 |
| `backend` | 后端工程师 | API 契约、领域逻辑、鉴权、错误处理、服务性能 |
| `algorithm` | 算法工程师 | 模型与数据管线、评估、指标、数值正确性 |
| `database` | 数据库工程师 | Schema、迁移、索引、查询计划、事务与数据完整性 |
| `test` | 测试工程师 | 测试策略、单元/集成/端到端、边界与回归 |
| `devops` | DevOps 工程师 | 构建与 CI、打包、部署、可观测性、密钥卫生、回滚 |

## 工具

### `team_roles`
列出角色及团队工具的用法。无需参数，适合在分派工作前确认谁负责什么。

### `team_auto`
让一个 AI 选人子代理根据需求挑选参与角色，并判断该「讨论」还是「开发」；随后自动调用 `team_discuss` 或 `team_build`。工作台聊天默认走这个工具，用户不需要自己选人。

```json
{
  "requirement": "给订单列表加筛选和 CSV 导出，并补测试。",
  "mode": "auto",
  "planOnly": false
}
```

### `team_discuss`
让选中的角色就一个议题给出专业立场；`rounds` 大于 1 时，后一轮会读到前几轮发言并互相回应。

```json
{
  "topic": "订单列表的筛选应该放在前端还是后端？",
  "context": "现有 React + Node 服务，订单表 200 万行，需要按状态/时间/金额筛选。",
  "roles": ["frontend", "backend", "database"],
  "rounds": 2
}
```

### `team_dispatch`
把一件边界清晰的任务派给单个角色，等待其完成并返回报告。

```json
{
  "role": "database",
  "task": "为 orders 表增加 (status, created_at) 复合索引，并给出 EXPLAIN 前后对比。",
  "context": "迁移文件在 db/migrations，使用 PostgreSQL 15。"
}
```

### `team_build`
总体需求 → 规划 → 分工 → 并行实现。规划由一个内部技术负责人子代理产出严格 JSON（分工、接口约定、风险、验收），随后各角色在**同一个工作区**里并行实现自己的部分，最后汇总所有人的报告。

```json
{
  "requirement": "实现一个可筛选、可分页的订单列表页面，并补齐后端接口、索引和测试。",
  "context": "React + Node + PostgreSQL，遵循 AGENTS.md。",
  "roles": ["frontend", "backend", "database", "test"]
}
```

`roles` 可省略；省略时由规划子代理只给真正有工作的角色分工。`planOnly: true` 只产出分工计划，不启动实现。

## 团队工作台：AI 选人 + 聊天

- **右侧栏**：侧边栏的页面入口里打开「团队工作台」，或点击输入框上方团队条上的「打开工作台」。
- **选择的工程师**：面板顶部不再手动勾选，也不放醒目大标识；标题下方直接列出 AI 最近挑选的参与角色（只读）。直接发需求，Agent 调用 `team_auto`，由 AI 选人子代理决定参与角色（1–6 位）和模式（讨论 / 开发），然后开始工作。你也可以在消息里直接点名，Agent 会尊重你的指定。
- **微信式聊天 + Markdown**：角色消息在左侧，带头像、角色色和轮次；你自己的消息在右侧绿色气泡。消息正文用 DSH 的 `MarkdownText` 渲染，支持标题、列表、表格、代码块、链接等；超过 6 分钟插入时间分隔；分工计划显示为任务卡，任务带待处理 / 已完成 / 未完成状态。
- **直接发消息**：面板底部输入框 Enter 发送、Shift+Enter 换行。消息进入当前会话，Agent 必须**先**调用 `team_auto`（纯问题则用 `team_discuss`）再动项目；发出后聊天里立即出现「AI 正在选人并安排工程师…」。
- **选人卡片**：AI 选完后聊天里插入「选择的工程师」卡片，列出本次参与角色和选人理由；`team_dispatch` / `team_build` / `team_discuss` 也会生成这张卡片（理由分别为「直接派发给…」「分工计划」「讨论…」）。
- **完成后有总结**：角色结束或回报后，主 AI 会在聊天里发一条「主 AI」总结（交付内容、文件、验证结果、未完成项），不会静默结束。
- **任务状态回写**：任务开始时干净无标记，角色成功完成后自动打上绿色 ✓；受阻只写文字，不显示难看的叉号。
- **标题样式**：面板顶部与选人卡片统一为渐变标题「✦ 选择的工程师」+ 角色标签，不再重复显示角色名。
- **实时协作**：角色在工作过程中会通过 subagent 消息发回短进度，工作台一收到就显示，不用等整轮结束；要求至少三条（开工、关键进展/决定/阻塞、完成），你可以边看边判断、随时插话。AI 选人和分工完成后，各角色在后台继续实现，完成报告再回到聊天流。
- **消息是唯一通道**：角色只能依据工作台聊天记录、自己的任务和代码仓库工作，看不到其他角色的消息、你的推理或工具输出；跨角色信息由 lead 用 `send_message` 转达，所有进展必须先发消息，团队才知道。
- 数据来自 `tool/result` 的 presentation metadata 和真实的 `user/message` 事件，通过 `dshTeamRoles` session projection 实时更新，不额外写会话事件。消息会持久化在会话日志里；刷新页面后仍在。
- **输入框上方团队条**：显示最近一条团队消息，一键打开工作台。

## 网页版工作台

除了 DSH 右侧栏，团队工作台还有一个独立的网页版，安装插件并启用后会自动在本机启动：

```text
http://127.0.0.1:15656

浏览器会记住你上次查看的会话（存在 `localStorage`），关掉浏览器再打开会直接回到那个会话；想临时看别的会话，用右上角下拉框切换，或加 `?session=<id>`。
```

- 页面顶部可以用下拉框切换工作台会话；聊天内容与右侧栏来自同一份会话数据（`dshTeamRoles` projection），每 2 秒自动刷新。
- 打开页面时默认落在**最近一个空闲的团队会话**上；某个会话正在生成时，下拉框会标「生成中」，避免把消息排到长任务后面。
- 发布后立即出现你自己的气泡和 **「AI 正在选人并安排工程师… 已等待 Ns」** 卡片；选完人后换成「选择的工程师」卡片和分工计划。派发后、角色还未开口时显示 **「已派发，等待工程师发来消息…」**。页面打开和发送后都会自动滚到底部。
- 你在网页里发的消息会进入当前会话，和右侧栏发消息效果一致（自动带上「（团队工作台）」标记，Agent 会先调用 `team_auto`）。
- lead 如果直接用文字回复（例如你只发了一个「？」），这条回复也会以「主 AI」气泡出现在工作台里，不会让「AI 正在选人」一直挂着。
- 会话正在生成上一轮时，下拉框和底部状态会显示「生成中」，输入框提示「发送会排队…」。此时发送的消息要等这一轮结束才会交给团队选人，所以「选人」看起来会慢；想立刻开工就切到一个没有「生成中」的会话，或在 DSH 里新开一个对话。页面不会再假装在选人——排队、已发送、AI 正在选人、已派发等待消息分别是四种状态。
- 支持 Markdown、选人卡片、分工计划、绿色 ✓ 完成状态，以及 `© 2026 X4CE`。
- 服务只监听 `127.0.0.1`，默认端口 `15656`；如需改端口，在 bundle 的 Cordis 行里配置：

```yaml
- id: dsh-team-roles
  name: dsh-team-roles
  config:
    webPort: 15656
    webEnabled: true
```

- 关闭网页版：把 `webEnabled` 设为 `false`，或禁用插件。

## 安装

1. 打开 DSH 的 **插件（Plugins）** 页面，选择 **添加插件 / Add plugin**，选中本目录。
2. 或由 Agent 调用 `plugin_manager`：

```text
action: install_bundle
target: /absolute/path/to/dsh-team-roles
```

3. 安装后在**新会话**中生效（已打开的会话保留旧插件版本）。输入框上方应出现团队条，右侧栏页面入口里应有「团队工作台」。

### 从旧版本更新到 0.0.3 / 重载 15656

0.0.3 只改插件代码与文档，不涉及数据迁移，也不需要改 profile。本地目录安装会直接链接这份 checkout，文件本身已是最新。重载方式：

1. 在 **Plugins** 里把 `dsh-team-roles` 禁用再启用（或重新安装本地目录）。这会重新加载宿主侧 `index.js`，15656 的网页服务也会随插件的 effect 重建，读到最新的 `web/index.html`。
2. **刷新浏览器页面**（`Cmd+Shift+R`），让页面重新加载 `client.js` 与网页版 HTML；正在打开的旧页面仍执行旧模块。
3. 终端确认 15656 由新进程接管：

```text
curl -s http://127.0.0.1:15656/api/health
# {"ok":true,"port":15656}
```

4. 如果端口没有响应，用 `lsof -nP -iTCP:15656 -sTCP:LISTEN` 查看占用。旧 DSH 进程占着就完全退出重开；被其他程序占用时按上一节把 `webPort` 改成空闲端口（例如 15657）再重载。

## 运行要求

- 宿主需要提供 `tools`、`subagents`、`sessionProjections`、`systemPrompt` 服务（desktop 内置的 standard preset 已全部挂载）。网页版额外使用 `sessions` 和 `sessionController` 服务。
- 默认使用 `spawn` 子代理 provider。若你的 preset 使用其它 provider，在 bundle 的 Cordis 行里配置：

```yaml
- id: dsh-team-roles
  name: dsh-team-roles
  config:
    provider: fork   # 或其它已注册的 provider
```

- `team_discuss` / `team_build` 会并行启动多个子代理。默认 `maxActiveSubagents` 为 8，六个角色刚好能同时运行；如果会话里已有其它子代理，可能会收到容量不足的提示，等它们结束再重试即可。
- 角色在**当前工作区**里真实修改文件，因此 `team_build` 适合在干净的 git 工作区里使用；完成后请检查 `git diff` 并运行项目检查。

## 开发

```text
dsh-team-roles/
├── package.json        # bundle 清单 + dsh.client
├── cordis.patch.yml    # 插入宿主插件行
├── index.js            # 宿主：五个工具 + 系统提示 + dshTeamRoles 投影 + 网页版服务
├── client.js           # Web：AI 选人 + Markdown 聊天工作台 + 输入框团队条
├── web/index.html      # 浏览器版工作台（端口 15656）
├── locale/{zh,en}.json # 插件页标题/描述
├── icon.svg
└── docs/               # DETAIL.md + preview.svg
```

`index.js` 刻意不 import 任何包：工具定义是普通的 JSON-Schema `ToolDefinition`，参数在 `execute` 里自行校验，避免 bundle 安装时的依赖解析问题。

修改后重启 DSH（替换已安装包时先重新安装 bundle），然后在新会话中验证。

## 开源与许可

- 许可证：[MIT](LICENSE)；可自由使用、修改、分发，保留版权与许可声明即可。
- 版权：© 2026 X4CE。
- 当前版本：`0.0.3`。
- 运行时零第三方依赖：宿主侧 `index.js` 不 import 任何包；浏览器侧只用 DSH 宿主模块表提供的 React / primitives。
- 欢迎 issue / PR。提交前请确认 `node --check index.js && node --check client.js` 通过，并尽量附上宿主侧与浏览器侧的冒烟测试结果。

---

© 2026 X4CE
