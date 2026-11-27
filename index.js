/**
 * dsh-team-roles — six engineering roles for DSH Agent sessions.
 *
 * Host side: registers five model-facing tools (`team_roles`, `team_auto`,
 * `team_discuss`, `team_dispatch`, `team_build`), a short system-prompt section,
 * and the `dshTeamRoles` session projection that feeds the Team Workbench panel.
 *
 * Every tool result carries a compact workbench entry through `presentationMeta`
 * so the client can render the discussion / assignment without replaying the
 * (potentially long) rendered text.
 */

import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

/** Marker stored in `tool/result` presentation metadata. */
const TEAM_MARKER = 'dshTeamRoles'
const WORKBENCH_PREFIX = '（团队工作台'
/**
 * The only tools allowed while a workbench message is still unanswered: the
 * lead must first run the staffing entry point (`team_auto`) or a pure-question
 * discussion (`team_discuss`), so every other tool — including the other team
 * tools — is denied by the workbench guard below.
 */
const WORKBENCH_ENTRY_TOOLS = new Set(['team_auto', 'team_discuss'])
const WORKBENCH_HTML_URL = new URL('./web/index.html', import.meta.url)
const WORKBENCH_ICON_URL = new URL('./icon.svg', import.meta.url)
const DEFAULT_WEB_PORT = 15656

const ROLES = [
  {
    id: 'frontend',
    name: '前端工程师',
    nameEn: 'Frontend Engineer',
    short: 'team-fe',
    color: '#3b82f6',
    focus: 'UI architecture, components, state and data flow, styling, accessibility, client performance',
    charter:
      'You own the user-facing layer: component structure, state and data flow, styling, accessibility, '
      + 'responsive behaviour and client performance. Follow the existing design primitives, routing and '
      + 'state patterns in the repository. Verify with the project build, typecheck, lint and tests when they exist.',
  },
  {
    id: 'backend',
    name: '后端工程师',
    nameEn: 'Backend Engineer',
    short: 'team-be',
    color: '#10b981',
    focus: 'API contracts, domain logic, auth, error handling, service performance',
    charter:
      'You own server-side behaviour: API contracts, domain logic, validation, auth, error handling, '
      + 'background work and service performance. Keep contracts explicit and backwards compatible where '
      + 'the repository requires it. Verify with the existing server tests and a real request when possible.',
  },
  {
    id: 'algorithm',
    name: '算法工程师',
    nameEn: 'Algorithm Engineer',
    short: 'team-algo',
    color: '#a855f7',
    focus: 'Models, data pipelines, evaluation, metrics, numerical correctness',
    charter:
      'You own algorithmic behaviour: model and data pipelines, feature or prompt design, evaluation, '
      + 'metrics, experiment design and numerical correctness. Prefer measurable baselines over intuition, '
      + 'state the evaluation method, and keep results reproducible.',
  },
  {
    id: 'database',
    name: '数据库工程师',
    nameEn: 'Database Engineer',
    short: 'team-db',
    color: '#f59e0b',
    focus: 'Schema design, migrations, indexes, query plans, transactions, data integrity',
    charter:
      'You own persistence: schema design, migrations, indexes, query plans, transactions, constraints '
      + 'and data integrity. Read the existing schema before changing it, keep migrations reversible where '
      + 'the project supports that, and explain the access patterns behind each index.',
  },
  {
    id: 'test',
    name: '测试工程师',
    nameEn: 'Test Engineer',
    short: 'team-qa',
    color: '#ef4444',
    focus: 'Test strategy, unit / integration / end-to-end coverage, edge cases, regression, release checks',
    charter:
      'You own quality: test strategy, unit / integration / end-to-end coverage, edge cases, regression '
      + 'protection and release checks. Reproduce failures before fixing them, write the smallest test that '
      + 'proves the behaviour, and report exact commands and outcomes.',
  },
  {
    id: 'devops',
    name: 'DevOps 工程师',
    nameEn: 'DevOps Engineer',
    short: 'team-ops',
    color: '#06b6d4',
    focus: 'Build and CI, packaging, deployment, observability, secrets hygiene, rollback',
    charter:
      'You own delivery: build and CI, packaging, containers, deployment configuration, observability, '
      + 'secrets hygiene and rollback. Prefer reproducible, least-privilege changes; never print secrets; '
      + 'call out operational risk and the rollback path.',
  },
]

const ROLE_MAP = new Map(ROLES.map((role) => [role.id, role]))
const ROLE_IDS = ROLES.map((role) => role.id)

/** Map an agent name (`team-fe`, `team-fe-ab12`, ...) back to its role id. */
function roleForAgentName(name) {
  const lower = String(name ?? '').toLowerCase()
  for (const role of ROLES) {
    if (lower === role.short || lower.startsWith(role.short + '-')) return role.id
  }
  return undefined
}

const DEFAULT_CONFIG = {
  provider: 'spawn',
  maxEntries: 20,
  maxChat: 200,
  maxMessageChars: 4000,
  maxToolChars: 24000,
  webEnabled: true,
  webPort: DEFAULT_WEB_PORT,
}

/** Services this host plugin needs; all are mounted by the shipped desktop presets. */
export const inject = ['tools', 'subagents', 'sessionProjections', 'systemPrompt', 'sessions']

const SYSTEM_PROMPT_SECTION = `## Engineering team roles
You lead a six-role engineering team: frontend engineer, backend engineer, algorithm engineer, database engineer, test engineer and DevOps engineer. Only the lead uses the team tools; a role worker that receives a role task must never call them.
- \`team_roles\` reviews each role's remit and the available team tools.
- \`team_auto\` lets an AI staffing lead choose which engineers to involve, then plans the work and dispatches the selected roles (or runs a discussion). Prefer it when the user has not named roles.
- \`team_discuss\` collects professional positions from several roles on a design, tradeoff or risk. It is not for simple questions.
- \`team_dispatch\` assigns one scoped task to one role and returns that role's result.
- \`team_build\` splits an overall requirement into role assignments, then has the roles implement their parts in parallel (use \`planOnly\` to stop after planning).
Keep the lead role yourself: clarify the goal, choose the tool, integrate the results and verify the final state. The user can open the "Team Workbench" panel in the right sidebar to review discussions, assignments and implementation reports, and to chat with the team directly.
A user message that begins with "（团队工作台）" comes from the workbench. For such a message your FIRST action must be a team tool call — \`team_auto\` (or \`team_discuss\` for a pure question) — before any read, search, bash, write or other tool. The host enforces this: while the workbench message is unanswered, every call except \`team_auto\` and \`team_discuss\` is rejected with 「请先调用 team_auto」, and normal tools are allowed again once that tool returns. Do not inspect or edit the project yourself first, and do not ask the user to choose engineers: the staffing AI picks the roles, and the chosen roles do the implementation; you only coordinate, integrate and verify. Do not echo the marker. Messages typed in the workbench chat are normal user requests. This rule also applies to a bare "？", a tiny check or a test message: never answer a workbench message with plain text, never run bash or inspect files for it yourself, and never leave it without a team tool result. After \`team_auto\` returns a dispatched plan, the roles send their reports back as completion notices: do not re-run \`team_auto\` or duplicate the work, wait for the reports and then summarize them once. Roles also send short live progress notes, which arrive as "Agent team-X sent a message: ..."; the workbench displays them immediately and you should not reply to each note — keep coordinating and continue when the actual reports arrive. Do not send secrets or credentials to a role. The team chat is the only shared information channel: roles cannot see each other's messages, your reasoning or your tool output. Questions, progress notes and reports from a role appear only in the workbench; anything another role must know, you relay with send_message to that agent (the agent name is the team-xxx shown in the note). When a role finishes (a subagent-settled notice or a completion report), post a short completion summary in the workbench: what was delivered, which files, the verification result and anything still open. It appears as a 项目经理 bubble — do not stay silent after the team finishes. If a role goes quiet for a long time, send it a send_message asking for a one-line update.`

function isZh(text) {
  return /[\u3400-\u9fff]/u.test(String(text))
}

const LABELS = {
  zh: {
    discussion: '团队讨论',
    dispatch: '任务派发',
    build: '分工实现',
    plan: '分工计划',
    round: '第 {n} 轮',
    participants: '参与角色',
    topic: '议题',
    context: '背景',
    noRoles: '没有选择任何角色。',
    failed: '未完成',
    done: '完成',
    blocked: '失败',
    pending: '待处理',
    planSummary: '计划摘要',
    interfaces: '接口约定',
    risks: '风险',
    assignments: '分工',
    results: '实现结果',
    acceptance: '验收',
    files: '涉及文件',
    requirement: '总体需求',
    noFinalText: '（角色没有给出最终文字回复）',
    buildPlanFailed: '规划阶段没有产出可执行的 JSON 分工。负责人的规划原文如下，请据此改用 team_dispatch 手动分派，或重试 team_build。',
    role: '角色',
    task: '任务',
    status: '状态',
    planOnlyHint: '仅规划，未执行实现。',
    dispatched: '已派发',
    dispatchedHint: '角色会在后台执行，各自完成后把结果发回来，我再汇总。',
    auto: 'AI 智能分工',
    selectedByAi: 'AI 选人',
    selectorReason: '选人理由',
    workbenchGuard: '请先调用 team_auto 选择工程师并派发任务（纯问题可用 team_discuss），再使用其它工具。',
  },
  en: {
    discussion: 'Team discussion',
    dispatch: 'Task dispatch',
    build: 'Planned delivery',
    plan: 'Work plan',
    round: 'Round {n}',
    participants: 'Participants',
    topic: 'Topic',
    context: 'Context',
    noRoles: 'No roles were selected.',
    failed: 'not completed',
    done: 'done',
    blocked: 'failed',
    pending: 'pending',
    planSummary: 'Plan summary',
    interfaces: 'Interfaces',
    risks: 'Risks',
    assignments: 'Assignments',
    results: 'Implementation reports',
    acceptance: 'Acceptance',
    files: 'Files',
    requirement: 'Overall requirement',
    noFinalText: '(the role produced no final text)',
    buildPlanFailed: 'The planning step did not produce executable JSON assignments. The planner output is below; use team_dispatch to assign the work manually, or retry team_build.',
    role: 'Role',
    task: 'Task',
    status: 'Status',
    planOnlyHint: 'Plan only; no implementation was started.',
    dispatched: 'Dispatched',
    dispatchedHint: 'The roles run in the background and send their reports back separately; I will summarize them.',
    auto: 'AI staffing',
    selectedByAi: 'AI selected',
    selectorReason: 'Why these roles',
    workbenchGuard: 'Call team_auto first to choose engineers and dispatch the work (use team_discuss for pure questions), then use other tools. (请先调用 team_auto)',
  },
}

function labelsFor(...texts) {
  return isZh(texts.filter(Boolean).join(' ')) ? LABELS.zh : LABELS.en
}

function format(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    const value = values[key]
    return value === undefined ? match : String(value)
  })
}

function truncate(value, limit) {
  const text = String(value ?? '')
  if (text.length <= limit) return text
  return `${text.slice(0, Math.max(0, limit - 12))}\n…[truncated]`
}

function messageOf(error) {
  if (error instanceof Error) return error.message
  return String(error)
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

/* --------------------------- browser workbench ---------------------------- */

function clip(value, limit) {
  const text = String(value ?? '').trim()
  if (text.length <= limit) return text
  return `${text.slice(0, Math.max(0, limit - 1))}…`
}

/** Subagent sessions never appear in the browser workbench and never accept web prompts. */
function isSubagentSession(session) {
  const header = (session && session.header) || {}
  return header.origin === 'subagent' || !!header.parentSessionId
}

/** Compact session row for the browser session picker. */
function summarizeWorkbenchSession(session, state) {
  const header = session.header || {}
  const chat = state && Array.isArray(state.chat) ? state.chat : []
  const entries = state && Array.isArray(state.entries) ? state.entries : []
  const firstUser = chat.find((item) => item && item.kind === 'user')
  const title = firstUser
    ? clip(String(firstUser.text || '').replace(/^（团队工作台[^\n]*）\n?/, '').replace(/[*_`#>]/g, ''), 40)
    : ''
  const cwdName = header.cwd ? String(header.cwd).split(/[\\/]/).filter(Boolean).pop() : ''
  const last = chat.length ? chat[chat.length - 1] : undefined
  return {
    id: String(session.id),
    title: title || cwdName || '新会话',
    cwd: header.cwd || '',
    teamEntries: entries.length,
    running: entries.some((entry) => Array.isArray(entry.tasks) && entry.tasks.some((task) => task.status === 'running')),
    busy: !!(state && state.busy),
    updatedAt: (last && Number.isFinite(last.at) ? last.at : 0) || header.createdAt || 0,
  }
}

/** Live top-level sessions known to the host, newest first. */
function listWorkbenchSessions(ctx, projection) {
  const rows = []
  for (const session of ctx.sessions.list()) {
    if (isSubagentSession(session)) continue
    let state
    try {
      state = projection.stateOf(session)
    } catch {
      continue
    }
    rows.push(summarizeWorkbenchSession(session, state))
  }
  rows.sort((left, right) => right.updatedAt - left.updatedAt)
  return rows
}

function workbenchPayload(ctx, projection, sessionId) {
  const session = sessionId ? ctx.sessions.get(sessionId) : undefined
  if (!session || isSubagentSession(session)) return undefined
  const state = projection.stateOf(session) || {}
  return {
    session: summarizeWorkbenchSession(session, state),
    chat: Array.isArray(state.chat) ? state.chat : [],
    entries: Array.isArray(state.entries) ? state.entries : [],
    busy: !!state.busy,
  }
}

function jsonResponse(res, status, value) {
  if (res.headersSent) {
    res.end()
    return
  }
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

/** An error that maps onto an HTTP status instead of the generic 500. */
function httpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function readJsonBody(req, limit = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    let tooLarge = false
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        // Keep draining the request instead of destroying the socket: the
        // browser must still receive the 413 JSON response. Only the bytes
        // already counted are buffered, then dropped.
        tooLarge = true
        chunks.length = 0
        return
      }
      if (!tooLarge) chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(httpError(413, `request body is too large (limit ${limit} bytes)`))
        return
      }
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {})
      } catch {
        reject(httpError(400, 'invalid JSON body'))
      }
    })
    req.on('error', reject)
  })
}

/**
 * Serve the standalone Team Workbench at http://127.0.0.1:<port>.
 * The page polls the live `dshTeamRoles` projection and can post prompts back
 * into the Session through the host session controller.
 */
function startWorkbenchWeb(ctx, projection, settings) {
  const port = Number.isFinite(settings.webPort) && settings.webPort > 0
    ? Math.trunc(settings.webPort)
    : DEFAULT_WEB_PORT
  let html
  let icon = ''
  try {
    icon = readFileSync(WORKBENCH_ICON_URL, 'utf8')
  } catch {
    icon = ''
  }
  try {
    html = readFileSync(WORKBENCH_HTML_URL, 'utf8')
  } catch (error) {
    html = '<!doctype html><meta charset="utf-8"><title>团队工作台</title>'
      + '<h1>团队工作台页面缺失</h1><p>web/index.html 未随插件安装：'
      + String(error && error.message ? error.message : error) + '</p>'
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`)
    try {
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        res.end(html)
        return
      }
      if (req.method === 'GET' && url.pathname === '/icon.svg') {
        if (!icon) {
          res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
          res.end('icon.svg missing')
          return
        }
        res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' })
        res.end(icon)
        return
      }
      if (req.method === 'GET' && url.pathname === '/favicon.ico') {
        res.writeHead(302, { location: '/icon.svg' })
        res.end()
        return
      }
      if (req.method === 'GET' && url.pathname === '/api/health') {
        jsonResponse(res, 200, { ok: true, port })
        return
      }
      if (req.method === 'GET' && url.pathname === '/api/config') {
        jsonResponse(res, 200, {
          roles: ROLES.map((role) => ({ id: role.id, name: role.name, nameEn: role.nameEn, short: role.short, color: role.color })),
          copyright: '© 2026 X4CE',
        })
        return
      }
      if (req.method === 'GET' && url.pathname === '/api/sessions') {
        const sessions = listWorkbenchSessions(ctx, projection)
        const preferred =
          sessions.find((session) => session.teamEntries > 0 && !session.busy) ||
          sessions.find((session) => session.teamEntries > 0) ||
          sessions[0]
        jsonResponse(res, 200, { sessions, default: preferred ? preferred.id : '' })
        return
      }
      if (req.method === 'GET' && url.pathname === '/api/state') {
        const payload = workbenchPayload(ctx, projection, url.searchParams.get('session') || '')
        if (!payload) {
          jsonResponse(res, 404, { error: 'session is not open in DSH' })
          return
        }
        jsonResponse(res, 200, payload)
        return
      }
      if (req.method === 'POST' && url.pathname === '/api/send') {
        const body = await readJsonBody(req)
        const sessionId = typeof body.session === 'string' ? body.session : ''
        const text = typeof body.text === 'string' ? body.text.trim() : ''
        if (!sessionId || !text) {
          jsonResponse(res, 400, { error: 'session and text are required' })
          return
        }
        const session = ctx.sessions.get(sessionId)
        if (!session || isSubagentSession(session)) {
          jsonResponse(res, 404, { error: 'session is not open in DSH' })
          return
        }
        const controller = typeof ctx.get === 'function' ? ctx.get('sessionController') : undefined
        if (!controller || typeof controller.prompt !== 'function') {
          jsonResponse(res, 503, { error: 'session controller is unavailable in this profile' })
          return
        }
        const content = text.startsWith(WORKBENCH_PREFIX) ? text : `（团队工作台）\n${text}`
        const requestId = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
        let clientTimeZone
        try {
          clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
        } catch {
          clientTimeZone = undefined
        }
        await controller.prompt({
          requestId,
          sessionId,
          mode: 'queue',
          content: [{ type: 'text', text: content }],
          ...(clientTimeZone ? { clientTimeZone } : {}),
        }, new AbortController().signal)
        jsonResponse(res, 200, { ok: true, requestId })
        return
      }
      jsonResponse(res, 404, { error: 'not found' })
    } catch (error) {
      const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500
      jsonResponse(res, status, { error: messageOf(error) })
    }
  })

  server.on('error', (error) => {
    console.error(`[dsh-team-roles] workbench web server on 127.0.0.1:${port} failed: ${messageOf(error)}`)
  })
  server.listen(port, '127.0.0.1', () => {
    console.log(`[dsh-team-roles] Team Workbench web: http://127.0.0.1:${port}`)
  })
  return server
}

function textOf(blocks) {
  if (!Array.isArray(blocks)) return ''
  return blocks
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim()
}

function requireString(value, field, maxLength) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${field} must be a non-empty string`)
  }
  if (value.length > maxLength) {
    throw new Error(`${field} is too long (${value.length} > ${maxLength} characters)`)
  }
  return value.trim()
}

function optionalString(value, field, maxLength) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string') throw new Error(`${field} must be a string`)
  if (value.length > maxLength) throw new Error(`${field} is too long (${value.length} > ${maxLength} characters)`)
  return value.trim()
}

function normalizeRoles(value) {
  if (value === undefined) return ROLES.slice()
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('roles must be a non-empty array of role ids')
  }
  const wanted = new Set()
  for (const item of value) {
    const id = typeof item === 'string' ? item.trim() : ''
    if (!ROLE_MAP.has(id)) {
      throw new Error(`unknown role ${JSON.stringify(item)}; available roles: ${ROLE_IDS.join(', ')}`)
    }
    wanted.add(id)
  }
  return ROLES.filter((role) => wanted.has(role.id))
}

function clampInt(value, min, max, fallback) {
  if (value === undefined || value === null) return fallback
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) throw new Error(`expected an integer between ${min} and ${max}`)
  return Math.min(max, Math.max(min, Math.trunc(number)))
}

function roleTitle(role) {
  return `${role.name} (${role.nameEn})`
}

function teamTable() {
  return ROLES.map((role) => `- \`${role.id}\` — ${roleTitle(role)}: ${role.focus}`).join('\n')
}

/** One compact workbench entry; must stay JSON-serializable. */
function makeEntry(kind, title, participants, options = {}) {
  const entry = {
    id: makeId(kind),
    kind,
    title: truncate(title, 160),
    createdAt: Date.now(),
    participants: participants.map((role) => role.id),
    summary: truncate(options.summary ?? '', 600),
    messages: (options.messages ?? []).map((message) => ({
      role: message.role,
      round: Number.isFinite(message.round) ? message.round : 0,
      text: truncate(message.text ?? '', 1400),
    })),
    tasks: (options.tasks ?? []).map((task) => ({
      role: task.role,
      title: truncate(task.title ?? '', 240),
      status: task.status ?? 'pending',
      ...(task.note ? { note: truncate(task.note, 400) } : {}),
    })),
  }
  return entry
}

function outputSchema() {
  return {
    type: 'object',
    properties: {
      markdown: { type: 'string' },
    },
    required: ['markdown'],
    additionalProperties: true,
  }
}

function toolOutput(markdown, entry) {
  return entry ? { markdown, entry } : { markdown }
}

function baseTool(name, description, parameters, workbench = true) {
  const output = {
    schema: outputSchema(),
    render: (_args, value) => [{ type: 'text', text: String(value.markdown ?? '') }],
  }
  if (workbench) {
    // The host reads `output.presentationMeta` (not a top-level property) and
    // snapshots its result as lossless JSON, so it must never return undefined.
    output.presentationMeta = (_args, value) => entryMeta(value && value.entry)
  }
  return {
    name,
    description,
    parameters,
    output,
    isConcurrencySafe: () => false,
  }
}

function entryMeta(entry) {
  return { [TEAM_MARKER]: 1, entry: entry ?? null }
}

/** Map a subagent startup failure to an actionable message. */
function describeStartFailure(error) {
  const code = error && typeof error === 'object' ? error.code : undefined
  const message = messageOf(error)
  if (code === 'ACTIVATION_LIMIT_REACHED' || /capacity|limit reached/i.test(message)) {
    return `Subagent capacity is full. Wait for a running subagent to finish, then retry. (${message})`
  }
  if (code === 'DUPLICATE_AGENT_NAME') {
    return `A subagent with this role name already exists; retry the call. (${message})`
  }
  if (/maxDepth|depth/i.test(message)) {
    return `The calling agent cannot delegate further because the delegation depth limit was reached. Run team tools from the lead agent instead. (${message})`
  }
  if (/provider|not registered/i.test(message)) {
    return `Subagent provider unavailable: ${message}. Choose a registered provider in the dsh-team-roles plugin config (for example "spawn" or "fork").`
  }
  return message
}

/**
 * Register the host contribution.
 * @param ctx Cordis context of the bundle row.
 * @param config optional plugin config.
 */
export async function apply(ctx, config) {
  const settings = { ...DEFAULT_CONFIG, ...(config && typeof config === 'object' ? config : {}) }
  const provider = typeof settings.provider === 'string' && settings.provider ? settings.provider : 'spawn'

  const projection = await ctx.sessionProjections.register(createProjection(settings))

  /** Pick the guard message language from the chat that triggered this turn. */
  function guardLabels(state) {
    const chat = state && Array.isArray(state.chat) ? state.chat : []
    for (let index = chat.length - 1; index >= 0; index -= 1) {
      const item = chat[index]
      if (item && item.kind === 'user') return isZh(item.text) ? LABELS.zh : LABELS.en
    }
    return LABELS.zh
  }

  /**
   * Hard execution guard (not a prompt instruction): a workbench message that
   * the lead has not answered yet leaves `pendingWorkbench` set, and until
   * `team_auto` or `team_discuss` runs every other tool is denied. Subagent
   * sessions and ordinary user messages are untouched; once the entry tool
   * returns, the projection clears the flag and normal verification tools pass
   * again.
   */
  function workbenchGuard(execution) {
    const name = execution && execution.name
    if (!name || WORKBENCH_ENTRY_TOOLS.has(name)) return undefined
    const agentId = execution.agent && execution.agent.id
    if (!agentId) return undefined
    let session
    let state
    try {
      session = ctx.sessions.get(agentId)
      if (!session || isSubagentSession(session)) return undefined
      state = projection.stateOf(session)
    } catch {
      return undefined
    }
    if (!state || !(Number(state.pendingWorkbench) > 0)) return undefined
    const labels = guardLabels(state)
    return {
      reason: labels.workbenchGuard,
      info: { name: 'dsh-team-roles', code: 'TEAM_TOOL_REQUIRED', reason: labels.workbenchGuard },
    }
  }

  ctx.effect(() => ctx.tools.guard(workbenchGuard))

  if (settings.webEnabled !== false) {
    ctx.effect(() => {
      const server = startWorkbenchWeb(ctx, projection, settings)
      return () => {
        try {
          server.close()
        } catch {
          // already closed
        }
      }
    })
  }

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'tool:team-roles',
    order: 600,
    text: SYSTEM_PROMPT_SECTION,
  }))

  const nameCounters = new WeakMap()

  function nextName(parent, base) {
    let counters = nameCounters.get(parent)
    if (!counters) {
      counters = new Map()
      nameCounters.set(parent, counters)
    }
    const count = (counters.get(base) ?? 0) + 1
    counters.set(base, count)
    return count === 1 ? base : `${base}-${count}`
  }

  /** Compact transcript of the shared team chat: the role workers' only shared channel. */
  function teamChatFor(exec, lang, limit = 24) {
    try {
      const id = exec && exec.agent && exec.agent.id
      const session = id ? ctx.sessions.get(id) : undefined
      if (!session) return ''
      const state = projection.stateOf(session)
      const chat = state && Array.isArray(state.chat) ? state.chat.slice(-limit) : []
      const rows = []
      for (const item of chat) {
        if (!item) continue
        if (item.kind === 'user') {
          rows.push(`${lang === 'zh' ? '用户' : 'User'}: ${truncate(item.text || '', 260)}`)
        } else if (item.kind === 'role') {
          const role = ROLE_MAP.get(item.role)
          rows.push(`${role ? (lang === 'zh' ? role.name : role.nameEn) : item.role}: ${truncate(item.text || '', 260)}`)
        } else if (item.kind === 'plan') {
          rows.push(`${lang === 'zh' ? '[分工计划]' : '[Plan]'} ${truncate(item.summary || item.title || '', 180)}`)
        } else if (item.notice === 'auto') {
          const names = (item.roles || []).map((rid) => {
            const role = ROLE_MAP.get(rid)
            return role ? (lang === 'zh' ? role.name : role.nameEn) : rid
          })
          rows.push(`${lang === 'zh' ? '[选人]' : '[Staffing]'} ${names.join('、')}${item.reason ? ' — ' + truncate(item.reason, 120) : ''}`)
        } else if (item.notice === 'discussion') {
          rows.push(`${lang === 'zh' ? '[讨论]' : '[Discussion]'} ${truncate(item.title || '', 140)}`)
        } else if (item.notice === 'dispatch') {
          const role = ROLE_MAP.get(item.role)
          const name = role ? (lang === 'zh' ? role.name : role.nameEn) : (item.role || '')
          rows.push(`${lang === 'zh' ? '[分派]' : '[Dispatch]'} ${name}${item.title ? ' — ' + truncate(item.title, 120) : ''}`)
        }
      }
      return rows.join('\n')
    } catch {
      return ''
    }
  }

  function teamChatBlock(exec, lang) {
    const log = teamChatFor(exec, lang)
    return [
      '',
      lang === 'zh'
        ? '团队消息记录（工作台是团队唯一的共享信息通道；以下是最近的消息）：'
        : 'Team chat log (the workbench is the team\'s only shared information channel; recent messages):',
      log || (lang === 'zh' ? '（暂无）' : '(none yet)'),
      '',
      lang === 'zh'
        ? '信息规则：你只能依据上面这段团队消息、本次任务和仓库本身工作；不要假设其他工程师能看到你的终端输出或临时文件。任何需要别人知道的事，必须用 send_message 发出来；需要别人提供信息时，发消息给 lead，由 lead 转达。'
        : 'Information rule: work only from the team chat above, this task and the repository itself. Never assume another engineer can see your terminal output or scratch files. Anything others must know HAS to be sent with send_message; if you need information from someone, message the lead and the lead will relay it.',
    ]
  }

  async function startChild(exec, options) {
    const parent = exec && exec.agent
    if (!parent) {
      throw new Error('team tools must be called by an Agent (exec.agent is unavailable)')
    }
    const base = options.baseName
    const signal = exec.signal ?? new AbortController().signal
    const request = {
      provider,
      label: truncate(options.label ?? base, 80),
      name: nextName(parent, base),
      prompt: [{ type: 'text', text: options.prompt }],
      parent,
      signal,
      delivery: 'caller',
    }

    let started
    try {
      started = await ctx.subagents.startActivation(request)
    } catch (error) {
      if (!/already used by another subagent/i.test(messageOf(error))) {
        throw new Error(describeStartFailure(error))
      }
      started = await ctx.subagents.startActivation({
        ...request,
        name: `${base}-${Math.random().toString(36).slice(2, 5)}`,
      })
    }

    const result = await started.result
    return {
      name: started.name,
      text: textOf(result.output),
      ok: result.stopReason === 'completed',
      stopReason: result.stopReason,
      diagnostic: result.diagnostic ?? '',
    }
  }

  async function startChildDetached(exec, options) {
    const parent = exec && exec.agent
    if (!parent) {
      throw new Error('team tools must be called by an Agent (exec.agent is unavailable)')
    }
    const base = options.baseName
    const request = {
      provider,
      label: truncate(options.label ?? base, 80),
      name: nextName(parent, base),
      prompt: [{ type: 'text', text: options.prompt }],
      parent,
      signal: new AbortController().signal,
      delivery: 'parent',
    }

    let started
    try {
      started = await ctx.subagents.startActivation(request)
    } catch (error) {
      if (!/already used by another subagent/i.test(messageOf(error))) {
        throw new Error(describeStartFailure(error))
      }
      started = await ctx.subagents.startActivation({
        ...request,
        name: `${base}-${Math.random().toString(36).slice(2, 5)}`,
      })
    }

    // The result is delivered to the parent as a completion notice; keep a
    // rejection handler so a background failure never becomes unhandled.
    Promise.resolve(started.result).catch(() => {})
    return { name: started.name }
  }

  async function runRole(exec, role, prompt, label) {
    return startChild(exec, {
      baseName: role.short,
      label,
      prompt,
    })
  }

  function discussionPrompt(role, input) {
    const { topic, context, round, rounds, prior, lang } = input
    const lines = [
      `You are the ${role.name} (${role.nameEn}) on a six-person engineering team.`,
      `Remit: ${role.focus}`,
      role.charter,
      'Team tool access: you are a role worker, not the lead. Do not call team_auto, team_discuss, team_dispatch, team_build or team_roles; only do the task you were given and report back.',
      '',
      `${lang === 'zh' ? '团队讨论' : 'Team discussion'} — ${format(lang === 'zh' ? '第 {n} 轮，共 {total} 轮' : 'round {n} of {total}', { n: round, total: rounds })}.`,
      `${lang === 'zh' ? '议题' : 'Topic'}: ${topic}`,
    ]
    if (context) lines.push(`${lang === 'zh' ? '项目背景' : 'Project context'}: ${context}`)
    if (prior) {
      lines.push(
        '',
        lang === 'zh'
          ? '前几轮的发言（请认真回应，而不仅仅是复述自己的观点）：'
          : 'Earlier statements (respond to them seriously; do not just restate your own view):',
        prior,
      )
    }
    if (input.teamChat && input.teamChat.length) lines.push(...input.teamChat)
    lines.push(
      '',
      lang === 'zh'
        ? '请给出你的专业立场：关键判断、具体方案、风险与依赖，以及对其他角色的明确请求或质疑。'
        : 'Give your professional position: key judgement, concrete proposal, risks and dependencies, and explicit questions or challenges to other roles.',
      lang === 'zh'
        ? '要求：具体、可执行；反对时说明反对谁、为什么；最后给出 1-3 条建议或待决问题。控制在 220 字以内。'
        : 'Rules: be specific and actionable; when you disagree, name whom and why; end with 1-3 recommendations or open questions. Keep it under 220 words.',
      lang === 'zh'
        ? '积极发言：写好这段立场后，先用 send_message 发给 lead（agent "lead"），工作台会立即显示；然后再返回同样内容作为最终结果。讨论过程中如果想到补充或要质疑别人，也直接用消息发给 lead，不要憋到最后。'
        : 'Post actively: after composing this position, send it to the lead with send_message (agent "lead") so the workbench shows it immediately; then return the same text as your final answer. If you have a follow-up or want to challenge someone mid-discussion, send it as a message right away instead of saving it for the end.',
      lang === 'zh' ? '请用议题所用的语言回答。' : 'Reply in the language of the topic.',
    )
    return lines.join('\n')
  }

  function dispatchPrompt(role, input) {
    const { task, context, lang } = input
    const lines = [
      `You are the ${role.name} (${role.nameEn}) on a six-person engineering team.`,
      `Remit: ${role.focus}`,
      role.charter,
      'Team tool access: you are a role worker, not the lead. Do not call team_auto, team_discuss, team_dispatch, team_build or team_roles; only do the task you were given and report back.',
      '',
      `${lang === 'zh' ? '负责人分配给你的任务' : 'Task assigned by the lead'}:`,
      task,
    ]
    if (context) lines.push('', `${lang === 'zh' ? '背景' : 'Context'}:`, context)
    if (input.teamChat && input.teamChat.length) lines.push(...input.teamChat)
    lines.push(
      '',
      lang === 'zh'
        ? '请直接开始工作：先阅读相关代码，再完成实现或分析，并运行你能运行的检查。'
        : 'Start working directly: read the relevant code first, then implement or analyse, and run the checks you can run.',
      lang === 'zh'
        ? '实时同步（必须，至少三条）：你的第一个动作就是调用 send_message 给 lead（agent "lead"）发一条 1-2 句的开工进度，之后才开始读代码或改文件；每完成一个关键步骤、做出关键决定、发现阻塞或需要别人信息时再发一条；完成时发最后一条。工作台会立即显示，不要把三条攒到最后当完整报告发。'
        : 'Live updates (required, at least three): your FIRST action must be a send_message to the lead (agent "lead") with a 1-2 sentence start note; only then read code or edit files. Send another note for each key step, decision, blocker or request for someone else\'s input; send the last one when done. The workbench shows each one immediately — do not save them all for the final report.',
      lang === 'zh'
        ? '最终回复（200 字以内）：做了什么、改了哪些文件、如何验证、偏差与需要负责人整合的事项。'
        : 'Final report (under 200 words): what you did, files changed, how you verified, deviations, and anything the lead must integrate.',
      lang === 'zh' ? '请用任务所用的语言回答。' : 'Reply in the language of the task.',
    )
    return lines.join('\n')
  }

  function plannerPrompt(requirement, selected, context) {
    return [
      'You are the technical lead planning work for a six-role engineering team.',
      `Overall requirement:\n${requirement}`,
      context ? `Project context:\n${context}` : '',
      'Team:',
      teamTable(),
      'Team tool access: you are a role worker, not the lead. Do not call team_auto, team_discuss, team_dispatch, team_build or team_roles; only do the task you were given and report back.',
      'Produce ONLY one JSON object. No prose, no markdown fences:',
      '{"summary":"one paragraph","assignments":[{"role":"frontend","task":"specific task","files":["optional/paths"],"acceptance":"how to verify"}],"interfaces":"shared API/data contracts that let the parts compose","risks":"main risks and unknowns"}',
      'Rules:',
      `- Use only these role ids: ${selected.map((role) => role.id).join(', ')}.`,
      '- Assign only roles with real work; at most one assignment per role.',
      '- Every task must be concrete, independently executable in this repository, and state which files the role owns.',
      '- Put cross-role contracts (API shapes, data contracts, names) in "interfaces" so parallel work composes.',
      '- Keep each task under 80 words. Reply in the language of the requirement.',
    ].filter(Boolean).join('\n')
  }

  function selectorPrompt(requirement, context, forcedMode) {
    return [
      'You are the staffing lead of a six-role engineering team.',
      `Request from the user:\n${requirement}`,
      context ? `Project context:\n${context}` : '',
      'Team:',
      teamTable(),
      'Team tool access: you are a role worker, not the lead. Do not call team_auto, team_discuss, team_dispatch, team_build or team_roles; only do the task you were given and report back.',
      forcedMode === 'build' ? 'The workflow is fixed to implementation ("build").' : '',
      forcedMode === 'discuss' ? 'The workflow is fixed to discussion ("discuss").' : '',
      'Decide which roles must take part. Return ONLY one JSON object, no prose and no markdown fences:',
      '{"roles":["frontend","test"],"mode":"build","reason":"one short sentence"}',
      'Rules:',
      `- Use only these role ids: ${ROLE_IDS.join(', ')}.`,
      '- Choose 1-6 roles. Include a role only if it has real work or a distinct professional position.',
      '- As soon as you have decided, send the lead a send_message with exactly "STAFFING " followed by the same JSON object, so the workbench can show the selection immediately.',
      '- "mode" is "build" for an implementation/change request, "discuss" for a question, design tradeoff or risk review.',
      '- Write "reason" in the language of the request; role ids stay English.',
    ].filter(Boolean).join('\n')
  }

  function staffingPrompt(requirement, context, forcedMode) {
    return [
      'You are the staffing lead and technical planner of a six-role engineering team.',
      `Request from the user:\n${requirement}`,
      context ? `Project context:\n${context}` : '',
      'Team:',
      teamTable(),
      'Team tool access: you are a role worker, not the lead. Do not call team_auto, team_discuss, team_dispatch, team_build or team_roles; only do the task you were given and report back.',
      forcedMode === 'build' ? 'The workflow is fixed to implementation ("build").' : '',
      forcedMode === 'discuss' ? 'The workflow is fixed to discussion ("discuss").' : '',
      'Decide who must take part and, for implementation, plan the work. Return ONLY one JSON object, no prose and no markdown fences:',
      '{"roles":["frontend","test"],"mode":"build","reason":"one short sentence","summary":"one paragraph","assignments":[{"role":"frontend","task":"specific task","files":["optional/paths"],"acceptance":"how to verify"}],"interfaces":"shared contracts","risks":"main risks"}',
      'Rules:',
      `- Use only these role ids: ${ROLE_IDS.join(', ')}.`,
      '- Choose 1-6 roles; include a role only if it has real work or a distinct professional position.',
      '- "mode" is "build" for implementation/change requests, "discuss" for a question, design tradeoff or risk review.',
      '- For build: at most one assignment per chosen role, every chosen role has an assignment, each task is concrete and names the files it owns, keep each task under 80 words; put cross-role contracts in "interfaces".',
      '- For discuss: assignments may be an empty array; do not invent implementation work.',
      '- Write reason/summary/tasks in the language of the request; role ids stay English.',
      '- If mode is build, as soon as you have decided, send the lead a send_message with exactly "STAFFING " followed by the same JSON object, so the workbench can show the selection immediately.',
    ].filter(Boolean).join('\n')
  }

  function normalizeSelection(parsed) {
    const roles = Array.isArray(parsed && parsed.roles)
      ? ROLE_IDS.filter((id) => parsed.roles.includes(id))
      : []
    const mode = parsed && parsed.mode === 'discuss' ? 'discuss' : 'build'
    const reason = parsed && typeof parsed.reason === 'string' ? truncate(parsed.reason.trim(), 300) : ''
    return { roles: roles.length ? roles : ROLE_IDS.slice(), mode, reason }
  }

  function implementerPrompt(role, requirement, plan, assignment, teamChat) {
    const lines = [
      `You are the ${role.name} (${role.nameEn}) on a six-person engineering team.`,
      `Remit: ${role.focus}`,
      role.charter,
      'Team tool access: you are a role worker, not the lead. Do not call team_auto, team_discuss, team_dispatch, team_build or team_roles; only do the task you were given and report back.',
      '',
      `Overall requirement:\n${requirement}`,
      '',
      'Team plan agreed by the lead:',
      `Summary: ${plan.summary || '(none)'}`,
    ]
    if (plan.interfaces) lines.push(`Interfaces: ${plan.interfaces}`)
    if (plan.risks) lines.push(`Risks: ${plan.risks}`)
    if (teamChat && teamChat.length) lines.push(...teamChat)
    lines.push(
      '',
      'Your assignment:',
      assignment.task,
      assignment.files && assignment.files.length ? `Files you own / start from: ${assignment.files.join(', ')}` : '',
      assignment.acceptance ? `Acceptance: ${assignment.acceptance}` : '',
      '',
      'Coordination rules:',
      '- You share the workspace with teammates working in parallel. Touch only files in your assignment or clearly inside your discipline.',
      '- Never revert or rewrite a teammate\'s work. If a shared file must change, make the smallest compatible edit and report it.',
      '- Follow the interfaces in the plan so the parts compose.',
      '- Actually implement and verify what you can (build, lint, tests). Do not only describe.',
      '- Live updates (required, at least three): your FIRST action is a send_message to the lead (agent "lead") with a 1-2 sentence start note; send another for each key step, decision, blocker or request for someone else\'s input; send the last one when done. The workbench shows each immediately — do not save them for the final report.',
      '- Final report (under 200 words): files changed, how you verified, deviations from the plan, and what the lead must integrate.',
      '- Reply in the language of the requirement.',
    )
    return lines.filter((line) => line !== '').join('\n')
  }

  function extractJsonCandidates(text) {
    const source = String(text ?? '')
    const candidates = []
    const fencePattern = /```(?:json)?\s*([\s\S]*?)```/giu
    let match
    while ((match = fencePattern.exec(source)) !== null) {
      if (match[1] && match[1].trim()) candidates.push(match[1])
    }
    const first = source.indexOf('{')
    const last = source.lastIndexOf('}')
    if (first >= 0 && last > first) candidates.push(source.slice(first, last + 1))
    const parsed = []
    for (const candidate of candidates) {
      try {
        parsed.push(JSON.parse(candidate))
      } catch {
        // try the next candidate
      }
    }
    return parsed
  }

  function extractJson(text) {
    const candidates = extractJsonCandidates(text)
    return candidates.length ? candidates[0] : undefined
  }

  function normalizePlan(parsed, selected, requirement) {
    if (!parsed || typeof parsed !== 'object') return undefined
    const allowed = new Set(selected.map((role) => role.id))
    const seen = new Set()
    const assignments = []
    for (const raw of Array.isArray(parsed.assignments) ? parsed.assignments : []) {
      if (!raw || typeof raw !== 'object') continue
      const roleId = typeof raw.role === 'string' ? raw.role.trim() : ''
      if (!allowed.has(roleId) || seen.has(roleId)) continue
      const task = typeof raw.task === 'string' ? raw.task.trim() : ''
      if (!task) continue
      const files = Array.isArray(raw.files)
        ? raw.files.filter((file) => typeof file === 'string' && file.trim()).slice(0, 12).map((file) => file.trim())
        : []
      const acceptance = typeof raw.acceptance === 'string' ? raw.acceptance.trim() : ''
      seen.add(roleId)
      assignments.push({ role: roleId, task: truncate(task, 1200), files, acceptance })
    }
    if (assignments.length === 0) return undefined
    return {
      summary: typeof parsed.summary === 'string' ? truncate(parsed.summary.trim(), 1200) : truncate(requirement, 400),
      interfaces: typeof parsed.interfaces === 'string' ? truncate(parsed.interfaces.trim(), 2000) : '',
      risks: typeof parsed.risks === 'string' ? truncate(parsed.risks.trim(), 1000) : '',
      assignments,
    }
  }

  const rolesTool = {
    ...baseTool(
      'team_roles',
      'List the six engineering roles on the team (frontend, backend, algorithm, database, test, DevOps), what each owns, and how to use team_discuss, team_dispatch and team_build. Use before assigning work or when the user asks who is on the team.',
      { type: 'object', properties: {}, additionalProperties: false },
      false,
    ),
    async execute() {
      const markdown = [
        '# Engineering team roles',
        '',
        teamTable(),
        '',
        '## Tools',
        '- `team_auto` — let an AI staffing lead choose the engineers, then plan and implement (or discuss) automatically.',
        '- `team_discuss` — collect positions from several roles on a design, tradeoff or risk, optionally over multiple rounds.',
        '- `team_dispatch` — assign one scoped task to one role and wait for the result.',
        '- `team_build` — split an overall requirement into assignments and have the assigned roles implement them in parallel.',
        '',
        '## Typical flow',
        '1. `team_auto` when the user describes a requirement without naming roles: the AI picks participants and starts work.',
        '2. `team_discuss` when the approach is still open and the positions matter.',
        '3. `team_build` for a multi-discipline requirement, or `team_dispatch` for one role-sized task.',
        '4. The lead integrates the reports and verifies the final state.',
        '',
        `Role ids: ${ROLE_IDS.map((id) => `\`${id}\``).join(', ')}. The Team Workbench panel in the right sidebar shows the same discussions and assignments.`,
      ].join('\n')
      return toolOutput(markdown)
    },
  }

  const discussTool = {
    ...baseTool(
      'team_discuss',
      'Run a structured team discussion: selected engineering roles each give a professional position on a topic, then optionally respond to each other for more rounds. Use for architecture choices, cross-role tradeoffs, risk reviews, or when the user asks the team to discuss something.',
      {
        type: 'object',
        properties: {
          topic: { type: 'string', description: 'The question, design proposal or tradeoff the team should discuss.' },
          context: { type: 'string', description: 'Optional project/repository context, constraints and prior decisions.' },
          roles: {
            type: 'array',
            items: { type: 'string', enum: ROLE_IDS },
            description: 'Roles to invite. Defaults to all six; pick only the roles that matter for the topic.',
          },
          rounds: {
            type: 'integer',
            minimum: 1,
            maximum: 3,
            description: 'Discussion rounds. 1 = independent positions; 2-3 = each round responds to earlier statements. Defaults to 1.',
          },
        },
        required: ['topic'],
        additionalProperties: false,
      },
    ),
    async execute(args, exec) {
      const topic = requireString(args?.topic, 'topic', 8000)
      const context = optionalString(args?.context, 'context', 12000)
      const selected = normalizeRoles(args?.roles)
      const rounds = clampInt(args?.rounds, 1, 3, 1)
      const lang = labelsFor(topic, context).discussion === LABELS.zh.discussion ? 'zh' : 'en'
      const messages = []
      const teamChat = teamChatBlock(exec, lang)
      let successes = 0

      for (let round = 1; round <= rounds; round += 1) {
        const prior = messages
          .map((message) => `${roleTitle(ROLE_MAP.get(message.role))}:\n${message.text}`)
          .join('\n\n')
        const roundResults = await Promise.all(selected.map(async (role) => {
          const prompt = discussionPrompt(role, { topic, context, round, rounds, prior, lang, teamChat })
          try {
            const result = await runRole(exec, role, prompt, `${role.nameEn}: ${truncate(topic, 40)}`)
            if (result.ok) successes += 1
            const text = result.text || LABELS[lang].noFinalText
            return {
              role: role.id,
              round,
              text: result.ok ? text : `${text}\n\n[${result.stopReason}] ${result.diagnostic}`.trim(),
            }
          } catch (error) {
            return { role: role.id, round, text: `⚠️ ${messageOf(error)}` }
          }
        }))
        for (const item of roundResults) messages.push(item)
      }

      if (successes === 0) {
        // Keep the failure visible to the model instead of pretending a discussion happened.
        throw new Error(`team_discuss failed for every role:\n${messages.map((message) => `${message.role}: ${message.text}`).join('\n')}`)
      }

      const sections = []
      for (let round = 1; round <= rounds; round += 1) {
        sections.push(`## ${format(LABELS[lang].round, { n: round })}`)
        for (const role of selected) {
          const message = messages.find((item) => item.role === role.id && item.round === round)
          if (!message) continue
          sections.push(`### ${roleTitle(role)}`, message.text, '')
        }
      }

      const markdown = [
        `# ${LABELS[lang].discussion}: ${topic}`,
        `${LABELS[lang].participants}: ${selected.map(roleTitle).join('、')} · ${format(LABELS[lang].round, { n: rounds })}`,
        context ? `${LABELS[lang].context}: ${truncate(context, 600)}` : '',
        '',
        ...sections,
      ].filter((line) => line !== undefined).join('\n')

      const entry = makeEntry('discussion', topic, selected, {
        summary: context ? truncate(context, 300) : '',
        messages: messages.map((message) => ({ role: message.role, round: message.round, text: message.text })),
      })

      return toolOutput(truncate(markdown, settings.maxToolChars), entry)
    },
  }

  const dispatchTool = {
    ...baseTool(
      'team_dispatch',
      'Assign one scoped task to one engineering role and wait for that role\'s result. Use when the work clearly belongs to a single discipline, or when the user asks a specific engineer to do something.',
      {
        type: 'object',
        properties: {
          role: { type: 'string', enum: ROLE_IDS, description: 'Role to assign the task to.' },
          task: { type: 'string', description: 'A concrete, self-contained task for this role.' },
          context: { type: 'string', description: 'Optional project context, constraints, or interfaces the role must respect.' },
        },
        required: ['role', 'task'],
        additionalProperties: false,
      },
    ),
    async execute(args, exec) {
      const roleId = typeof args?.role === 'string' ? args.role.trim() : ''
      if (!roleId) throw new Error('role must be a non-empty string')
      const role = ROLE_MAP.get(roleId)
      if (!role) throw new Error(`unknown role ${JSON.stringify(roleId)}; available roles: ${ROLE_IDS.join(', ')}`)
      const task = requireString(args?.task, 'task', 12000)
      const context = optionalString(args?.context, 'context', 12000)
      const lang = labelsFor(task, context).dispatch === LABELS.zh.dispatch ? 'zh' : 'en'

      let result
      try {
        result = await runRole(exec, role, dispatchPrompt(role, { task, context, lang, teamChat: teamChatBlock(exec, lang) }), `${role.nameEn}: ${truncate(task, 40)}`)
      } catch (error) {
        const text = messageOf(error)
        const entry = makeEntry('dispatch', truncate(task, 120), [role], {
          summary: text,
          messages: [{ role: role.id, round: 0, text: `⚠️ ${text}` }],
          tasks: [{ role: role.id, title: task, status: 'blocked', note: text }],
        })
        return toolOutput([
          `# ${LABELS[lang].dispatch}: ${roleTitle(role)}`,
          '',
          `${LABELS[lang].task}: ${task}`,
          '',
          `⚠️ ${text}`,
        ].join('\n'), entry)
      }

      const body = result.text || LABELS[lang].noFinalText
      const suffix = result.ok ? '' : `\n\n[${result.stopReason}] ${result.diagnostic}`.trim()
      const markdown = [
        `# ${LABELS[lang].dispatch}: ${roleTitle(role)}`,
        '',
        `${LABELS[lang].task}: ${task}`,
        context ? `${LABELS[lang].context}: ${truncate(context, 400)}` : '',
        '',
        body,
        suffix,
      ].filter((line) => line !== '').join('\n')

      const entry = makeEntry('dispatch', truncate(task, 120), [role], {
        summary: result.ok ? truncate(body, 300) : truncate(result.diagnostic || body, 300),
        messages: [{ role: role.id, round: 0, text: body + suffix }],
        tasks: [{ role: role.id, title: task, status: result.ok ? 'done' : 'blocked', note: result.diagnostic }],
      })

      return toolOutput(truncate(markdown, settings.maxToolChars), entry)
    },
  }

  const buildTool = {
    ...baseTool(
      'team_build',
      'Split an overall requirement into role assignments and have the assigned engineering roles implement their parts in parallel in the current workspace, then return the plan and every role\'s report. Use for features or changes that span multiple disciplines. Set planOnly to stop after planning.',
      {
        type: 'object',
        properties: {
          requirement: { type: 'string', description: 'The overall requirement to plan and implement.' },
          context: { type: 'string', description: 'Optional repository/product context, constraints and acceptance criteria.' },
          roles: {
            type: 'array',
            items: { type: 'string', enum: ROLE_IDS },
            description: 'Roles available for assignment. Defaults to all six; the planner assigns only roles with real work.',
          },
          planOnly: {
            type: 'boolean',
            description: 'Plan and assign the work, but do not start implementation. Defaults to false.',
          },
        },
        required: ['requirement'],
        additionalProperties: false,
      },
    ),
    async execute(args, exec) {
      const requirement = requireString(args?.requirement, 'requirement', 20000)
      const context = optionalString(args?.context, 'context', 16000)
      const selected = normalizeRoles(args?.roles)
      const planOnly = args?.planOnly === true
      const lang = labelsFor(requirement, context).build === LABELS.zh.build ? 'zh' : 'en'

      // Phase 1 — planning. A staffing call may hand us a ready plan to save a model round trip.
      let plannerText = ''
      let plan = args?.preplanned && Array.isArray(args.preplanned.assignments) ? args.preplanned : undefined
      if (!plan) try {
        const planned = await startChild(exec, {
          baseName: 'team-planner',
          label: `Plan: ${truncate(requirement, 50)}`,
          prompt: plannerPrompt(requirement, selected, context),
        })
        plannerText = planned.text
        if (!planned.ok) {
          plannerText += `\n\n[${planned.stopReason}] ${planned.diagnostic}`.trim()
        }
        for (const candidate of extractJsonCandidates(plannerText)) {
          plan = normalizePlan(candidate, selected, requirement)
          if (plan) break
        }
      } catch (error) {
        plannerText = messageOf(error)
      }

      if (!plan) {
        const text = messageOf(plannerText || 'the planner returned no output')
        const entry = makeEntry('build', truncate(requirement, 120), selected, {
          summary: truncate(text, 400),
          messages: [{ role: 'planner', round: 0, text }],
          tasks: [],
        })
        return toolOutput([
          `# ${LABELS[lang].build}: ${truncate(requirement, 120)}`,
          '',
          `⚠️ ${LABELS[lang].buildPlanFailed}`,
          '',
          '```text',
          truncate(text, 6000),
          '```',
        ].join('\n'), entry)
      }

      const roleById = new Map(selected.map((role) => [role.id, role]))
      const assignments = plan.assignments
        .map((assignment) => ({ ...assignment, roleRef: roleById.get(assignment.role) }))
        .filter((assignment) => assignment.roleRef)

      if (planOnly) {
        const markdown = renderPlanMarkdown(LABELS[lang], requirement, plan, assignments, true)
        const entry = makeEntry('build', truncate(requirement, 120), assignments.map((assignment) => assignment.roleRef), {
          summary: plan.summary,
          tasks: assignments.map((assignment) => ({
            role: assignment.role,
            title: assignment.task,
            status: 'pending',
          })),
        })
        return toolOutput(markdown, entry)
      }

      const teamChat = teamChatBlock(exec, lang)

      if (args?.background === true) {
        const dispatched = []
        for (const assignment of assignments) {
          const role = assignment.roleRef
          try {
            const child = await startChildDetached(exec, {
              baseName: role.short,
              label: `${role.nameEn}: ${truncate(assignment.task, 40)}`,
              prompt: implementerPrompt(role, requirement, plan, assignment, teamChat),
            })
            dispatched.push({ assignment, role, name: child.name })
          } catch (error) {
            dispatched.push({ assignment, role, error: messageOf(error) })
          }
        }

        const lines = [
          renderPlanMarkdown(LABELS[lang], requirement, plan, assignments, false),
          '',
          `## ${LABELS[lang].dispatched}`,
        ]
        for (const item of dispatched) {
          const status = item.error ? `⚠️ ${item.error}` : `→ ${item.name}`
          lines.push(`- ${roleTitle(item.role)} ${status}`)
        }
        lines.push('', LABELS[lang].dispatchedHint)

        const entry = makeEntry('build', truncate(requirement, 120), assignments.map((assignment) => assignment.roleRef), {
          summary: plan.summary,
          tasks: dispatched.map((item) => ({
            role: item.role.id,
            title: item.assignment.task,
            status: item.error ? 'blocked' : 'running',
            note: item.error || '',
          })),
        })
        return toolOutput(truncate(lines.join('\n'), settings.maxToolChars), entry)
      }

      // Phase 2 — parallel implementation.
      const results = await Promise.all(assignments.map(async (assignment) => {
        const role = assignment.roleRef
        try {
          const result = await runRole(
            exec,
            role,
            implementerPrompt(role, requirement, plan, assignment, teamChat),
            `${role.nameEn}: ${truncate(assignment.task, 40)}`,
          )
          return { assignment, role, ...result }
        } catch (error) {
          return {
            assignment,
            role,
            ok: false,
            text: '',
            stopReason: 'error',
            diagnostic: messageOf(error),
          }
        }
      }))

      const lines = [
        renderPlanMarkdown(LABELS[lang], requirement, plan, assignments, false),
        '',
        `## ${LABELS[lang].results}`,
      ]
      for (const item of results) {
        const role = item.role
        const status = item.ok ? `✅ ${LABELS[lang].done}` : `⚠️ ${LABELS[lang].blocked}`
        lines.push('', `### ${roleTitle(role)} — ${status}`)
        if (item.text) lines.push(item.text)
        if (!item.ok) {
          lines.push(`[${item.stopReason}] ${item.diagnostic || ''}`.trim())
        }
        if (item.assignment.files && item.assignment.files.length) {
          lines.push(`${LABELS[lang].files}: ${item.assignment.files.join(', ')}`)
        }
      }

      const entry = makeEntry('build', truncate(requirement, 120), assignments.map((assignment) => assignment.roleRef), {
        summary: plan.summary,
        messages: results
          .filter((item) => item.text)
          .map((item) => ({ role: item.role.id, round: 0, text: item.text })),
        tasks: results.map((item) => ({
          role: item.role.id,
          title: item.assignment.task,
          status: item.ok ? 'done' : 'blocked',
          note: item.ok ? '' : item.diagnostic || item.stopReason,
        })),
      })

      return toolOutput(truncate(lines.join('\n'), settings.maxToolChars), entry)
    },
  }

  const autoTool = {
    ...baseTool(
      'team_auto',
      'Let an AI staffing lead choose which engineers to involve, then plan the work and dispatch the selected roles. Call it immediately for a "（团队工作台）" message, before inspecting or editing the project yourself: the staffing AI picks the roles and the roles do the work. It returns after selection and planning; the roles then report back separately.',
      {
        type: 'object',
        properties: {
          requirement: { type: 'string', description: 'The user request to staff, discuss or implement.' },
          context: { type: 'string', description: 'Optional project context, constraints and acceptance criteria.' },
          mode: {
            type: 'string',
            enum: ['auto', 'build', 'discuss'],
            description: 'auto lets the AI choose; build forces planning + implementation; discuss forces a discussion. Defaults to auto.',
          },
          planOnly: {
            type: 'boolean',
            description: 'For build mode, plan and assign the work without implementing. Defaults to false.',
          },
          rounds: {
            type: 'integer',
            minimum: 1,
            maximum: 3,
            description: 'Discussion rounds when the chosen mode is discuss. Defaults to 1.',
          },
        },
        required: ['requirement'],
        additionalProperties: false,
      },
    ),
    async execute(args, exec) {
      const requirement = requireString(args?.requirement, 'requirement', 20000)
      const context = optionalString(args?.context, 'context', 16000)
      const forcedMode = args?.mode === 'discuss' || args?.mode === 'build' ? args.mode : 'auto'
      const planOnly = args?.planOnly === true
      const rounds = clampInt(args?.rounds, 1, 3, 1)
      const lang = labelsFor(requirement, context).build === LABELS.zh.build ? 'zh' : 'en'

      let selection
      let preplanned
      try {
        const picked = await startChild(exec, {
          baseName: 'team-selector',
          label: `Staff: ${truncate(requirement, 50)}`,
          prompt: staffingPrompt(requirement, context, forcedMode),
        })
        for (const candidate of extractJsonCandidates(picked.text)) {
          if (!candidate || !Array.isArray(candidate.roles) || candidate.roles.length === 0) continue
          selection = normalizeSelection(candidate)
          preplanned = normalizePlan(candidate, normalizeRoles(selection.roles), requirement)
          break
        }
        if (!selection) selection = normalizeSelection(undefined)
        if (!picked.ok) {
          selection.reason = selection.reason || `[${picked.stopReason}] ${picked.diagnostic}`
        }
      } catch (error) {
        selection = {
          roles: ROLE_IDS.slice(),
          mode: forcedMode === 'auto' ? 'build' : forcedMode,
          reason: messageOf(error),
        }
      }

      const mode = forcedMode === 'auto' ? selection.mode : forcedMode
      if (mode === 'build' && preplanned) {
        selection.roles = ROLE_IDS.filter((id) => preplanned.assignments.some((assignment) => assignment.role === id))
        if (selection.roles.length === 0) selection.roles = ROLE_IDS.slice()
      }
      let inner
      if (mode === 'discuss') {
        inner = await discussTool.execute({
          topic: requirement,
          context,
          roles: selection.roles,
          rounds,
        }, exec)
      } else {
        inner = await buildTool.execute({
          requirement,
          context,
          roles: selection.roles,
          planOnly,
          background: !planOnly,
          ...(preplanned ? { preplanned } : {}),
        }, exec)
      }

      if (!selection.reason && inner && inner.entry && inner.entry.summary) selection.reason = truncate(inner.entry.summary, 300)
      if (mode === 'build' && inner && inner.entry && Array.isArray(inner.entry.participants)) {
        const used = inner.entry.participants.filter((id) => ROLE_MAP.has(id))
        if (used.length > 0) selection.roles = ROLE_IDS.filter((id) => used.includes(id))
      }

      const header = [
        `# ${LABELS[lang].auto}: ${truncate(requirement, 120)}`,
        '',
        `${LABELS[lang].selectedByAi}: ${selection.roles.map((id) => roleTitle(ROLE_MAP.get(id))).join(lang === 'zh' ? '、' : ', ')}`,
        selection.reason ? `${LABELS[lang].selectorReason}: ${selection.reason}` : '',
      ].filter((line) => line !== '').join('\n')

      if (inner && inner.entry) {
        inner.entry.selection = {
          roles: selection.roles.slice(),
          reason: selection.reason || '',
          mode,
        }
      }

      return {
        markdown: truncate(`${header}\n\n${inner.markdown}`, settings.maxToolChars),
        entry: inner.entry,
      }
    },
  }

  function renderPlanMarkdown(labels, requirement, plan, assignments, planOnly) {
    const lines = [
      `# ${labels.build}: ${truncate(requirement, 160)}`,
      '',
      `## ${labels.plan}`,
      plan.summary || '',
    ]
    if (plan.interfaces) lines.push('', `**${labels.interfaces}**: ${plan.interfaces}`)
    if (plan.risks) lines.push('', `**${labels.risks}**: ${plan.risks}`)
    lines.push('', `## ${labels.assignments}`)
    for (const assignment of assignments) {
      const role = assignment.roleRef
      lines.push(
        '',
        `### ${roleTitle(role)}`,
        `${labels.task}: ${assignment.task}`,
        assignment.files && assignment.files.length ? `${labels.files}: ${assignment.files.join(', ')}` : '',
        assignment.acceptance ? `${labels.acceptance}: ${assignment.acceptance}` : '',
      )
    }
    if (planOnly) lines.push('', `> ${labels.planOnlyHint}`)
    return lines.filter((line) => line !== '').join('\n')
  }

  ctx.effect(() => ctx.tools.register(rolesTool))
  ctx.effect(() => ctx.tools.register(discussTool))
  ctx.effect(() => ctx.tools.register(dispatchTool))
  ctx.effect(() => ctx.tools.register(buildTool))
  ctx.effect(() => ctx.tools.register(autoTool))
}

/**
 * Session projection that feeds the Team Workbench chat.
 *
 * It folds two event kinds:
 *  - `tool/result` carrying the team marker -> entries plus chat items;
 *  - direct `user/message` events (`source.kind === 'user'`) -> the user's
 *    side of the chat. Synthetic injections (`time-context`, memory snapshots,
 *    plugin notices) are ignored.
 *
 * The chat is capped and client-visible; it is excluded from Session list
 * summaries because it is workbench-only state.
 */
function createProjection(settings) {
  const maxEntries = Number.isFinite(settings.maxEntries) && settings.maxEntries > 0
    ? Math.min(100, Math.trunc(settings.maxEntries))
    : DEFAULT_CONFIG.maxEntries
  const maxChat = Number.isFinite(settings.maxChat) && settings.maxChat > 0
    ? Math.min(500, Math.trunc(settings.maxChat))
    : DEFAULT_CONFIG.maxChat

  function sanitizeEntry(value) {
    if (!value || typeof value !== 'object') return undefined
    const kind = value.kind === 'discussion' || value.kind === 'dispatch' || value.kind === 'build'
      ? value.kind
      : undefined
    if (!kind) return undefined

    const messages = (Array.isArray(value.messages) ? value.messages : [])
      .slice(0, 12)
      .map((message) => ({
        role: typeof message?.role === 'string' ? message.role : '',
        round: Number.isFinite(message?.round) ? message.round : 0,
        text: truncate(message?.text ?? '', 1400),
      }))
      .filter((message) => message.text)

    const tasks = (Array.isArray(value.tasks) ? value.tasks : [])
      .slice(0, 12)
      .map((task) => ({
        role: typeof task?.role === 'string' ? task.role : '',
        title: truncate(task?.title ?? '', 300),
        status: ['pending', 'running', 'done', 'blocked'].includes(task?.status) ? task.status : 'pending',
        ...(task?.note ? { note: truncate(task.note, 400) } : {}),
      }))
      .filter((task) => task.title)

    const participants = (Array.isArray(value.participants) ? value.participants : [])
      .filter((role) => ROLE_MAP.has(role))
      .slice(0, 6)
    const selection = value.selection && typeof value.selection === 'object'
      ? {
          roles: (Array.isArray(value.selection.roles) ? value.selection.roles : [])
            .filter((role) => ROLE_MAP.has(role))
            .slice(0, 6),
          reason: truncate(value.selection.reason ?? '', 400),
          mode: value.selection.mode === 'discuss' ? 'discuss' : 'build',
        }
      : participants.length
        ? {
            roles: participants,
            reason: kind === 'dispatch'
              ? `直接派发给 ${ROLE_MAP.get(participants[0]).name}：${truncate(value.title ?? '', 120)}`
              : kind === 'discussion'
                ? `讨论：${truncate(value.title ?? '', 160)}`
                : (truncate(value.summary ?? '', 360) || '按分工计划执行'),
            mode: kind === 'discussion' ? 'discuss' : 'build',
          }
        : undefined

    return {
      id: typeof value.id === 'string' ? value.id : makeId('entry'),
      kind,
      title: truncate(value.title ?? '', 200),
      createdAt: Number.isFinite(value.createdAt) ? value.createdAt : Date.now(),
      participants,
      summary: truncate(value.summary ?? '', 600),
      messages,
      tasks,
      ...(selection ? { selection } : {}),
    }
  }

  /** Extract the readable text of a UserMessage content array. */
  function userText(content) {
    if (!Array.isArray(content)) return ''
    const parts = []
    for (const block of content) {
      if (!block || typeof block !== 'object') continue
      if (block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
      else if (block.type === 'image') parts.push('[图片]')
      else if (block.type === 'file') parts.push('[文件]')
    }
    return truncate(parts.join('\n').trim(), 2000)
  }

  function assistantText(message) {
    if (!message || !Array.isArray(message.content)) return ''
    const parts = []
    for (const block of message.content) {
      if (block && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
    }
    return truncate(parts.join('\n').trim(), 2000)
  }

  /** Chat items contributed by one workbench entry. */
  function entryChat(entry) {
    const at = entry.createdAt
    const items = []
    if (entry.selection && Array.isArray(entry.selection.roles) && entry.selection.roles.length > 0) {
      items.push({
        id: `${entry.id}:auto`,
        kind: 'notice',
        notice: 'auto',
        roles: entry.selection.roles,
        reason: entry.selection.reason || '',
        title: entry.title,
        at,
      })
    }
    if (entry.kind === 'build') {
      items.push({
        id: `${entry.id}:plan`,
        kind: 'plan',
        title: entry.title,
        summary: entry.summary,
        tasks: entry.tasks,
        at,
      })
    } else if (entry.kind === 'dispatch') {
      items.push({
        id: `${entry.id}:notice`,
        kind: 'notice',
        notice: 'dispatch',
        role: entry.participants[0] ?? '',
        title: entry.title,
        at,
      })
    } else {
      items.push({
        id: `${entry.id}:notice`,
        kind: 'notice',
        notice: 'discussion',
        title: entry.title,
        at,
      })
    }
    entry.messages.forEach((message, index) => {
      items.push({
        id: `${entry.id}:m${index}`,
        kind: 'role',
        role: message.role,
        text: message.text,
        round: message.round,
        at: at + index + 1,
      })
    })
    return items
  }

  /** Bigram similarity, used to drop a relay note that repeats the final report. */
  function similarText(a, b) {
    const normalize = (value) => String(value ?? '').replace(/\s+/gu, '').replace(/[，。；：、！？"'“”‘’（）()【】[\]]/gu, '')
    const left = normalize(a)
    const right = normalize(b)
    if (!left || !right) return 0
    if (left === right) return 1
    if (left.length < 2 || right.length < 2) return 0
    const grams = new Map()
    for (let index = 0; index < left.length - 1; index += 1) {
      const gram = left.slice(index, index + 2)
      grams.set(gram, (grams.get(gram) ?? 0) + 1)
    }
    let shared = 0
    for (let index = 0; index < right.length - 1; index += 1) {
      const gram = right.slice(index, index + 2)
      const count = grams.get(gram) ?? 0
      if (count > 0) {
        shared += 1
        grams.set(gram, count - 1)
      }
    }
    return (2 * shared) / (left.length - 1 + right.length - 1)
  }

  /** Append chat items, skipping a role message that is already on screen. */
  function appendChat(chat, items) {
    const next = chat.slice()
    for (const item of items) {
      if (item.kind === 'notice' && item.notice === 'auto') {
        const key = (Array.isArray(item.roles) ? item.roles : []).slice().sort().join(',')
        const duplicate = next.slice(-80).some((existing) => {
          if (existing.kind !== 'notice' || existing.notice !== 'auto') return false
          const other = (Array.isArray(existing.roles) ? existing.roles : []).slice().sort().join(',')
          if (other !== key) return false
          const closeInTime = Math.abs((existing.at ?? 0) - (item.at ?? 0)) < 30 * 60 * 1000
          return closeInTime && (existing.reason || '') === (item.reason || '')
        })
        if (duplicate) continue
      }
      if (item.kind === 'role' && item.text) {
        const duplicate = next.slice(-80).some((existing) => {
          if (existing.kind !== 'role' || existing.role !== item.role) return false
          if (existing.text === item.text) return true
          const closeInTime = Math.abs((existing.at ?? 0) - (item.at ?? 0)) < 30 * 60 * 1000
          return closeInTime && similarText(existing.text, item.text) > 0.72
        })
        if (duplicate) continue
      }
      next.push(item)
    }
    return next.slice(-maxChat)
  }

  /** Mark the newest running task for one role as done/blocked. */
  function settleRole(state, role, completed) {
    const status = completed ? 'done' : 'blocked'
    let changed = false
    const entries = state.entries.map((entry) => {
      if (!Array.isArray(entry.tasks) || !entry.tasks.some((task) => task.role === role && task.status === 'running')) {
        return entry
      }
      changed = true
      return {
        ...entry,
        tasks: entry.tasks.map((task) => (
          task.role === role && task.status === 'running' ? { ...task, status } : task
        )),
      }
    })
    if (!changed) return state
    const chat = state.chat.map((item) => {
      if (item.kind !== 'plan' || !Array.isArray(item.tasks)) return item
      if (!item.tasks.some((task) => task.role === role && task.status === 'running')) return item
      return {
        ...item,
        tasks: item.tasks.map((task) => (
          task.role === role && task.status === 'running' ? { ...task, status } : task
        )),
      }
    })
    return { ...state, entries, chat }
  }

  const views = new WeakMap()

  return {
    key: 'dshTeamRoles',
    stateVersion: 11,
    stateSchema: { parse: (value) => value },
    init: () => ({ entries: [], chat: [], senders: {}, started: false, lastUser: null, busy: false, pendingWorkbench: 0, leadReply: null, turnHadTeam: false }),
    apply(state, event) {
      if (!event || typeof event !== 'object') return state
      if (event.type === 'turn/start') {
        if (state.busy) return state
        return { ...state, busy: true, turnHadTeam: false, leadReply: null }
      }
      if (event.type === 'turn/end') {
        let next = state.busy ? { ...state, busy: false } : state
        const reply = next.leadReply
        if (reply && (next.pendingWorkbench || next.turnHadTeam)) {
          const previous = next.chat.length ? next.chat[next.chat.length - 1] : undefined
          if (!previous || previous.kind !== 'lead' || previous.text !== reply.text) {
            next = {
              ...next,
              chat: appendChat(next.chat, [{
                id: 'lead:' + (Number.isFinite(event.seq) ? event.seq : reply.at),
                kind: 'lead',
                text: reply.text,
                at: reply.at,
              }]),
            }
          }
        }
        return { ...next, pendingWorkbench: 0, leadReply: null, turnHadTeam: false }
      }
      if (event.type === 'assistant/message') {
        if (!state.pendingWorkbench && !state.turnHadTeam) return state
        const text = assistantText(event.data && event.data.message)
        if (!text) return state
        return { ...state, leadReply: { text, at: Number.isFinite(event.time) ? event.time : Date.now() } }
      }
      if (event.type === 'user/message') {
        const data = event.data
        if (!data || !data.source) return state
        const at = Number.isFinite(event.time) ? event.time : Date.now()
        if (data.source.kind === 'agent-message' && data.source.form === 'relay') {
          const relay = userText(data.content)
          const match = relay.match(/^Agent ([a-z0-9-]+) sent a message:\s*\n?([\s\S]*)$/i)
          const role = match ? roleForAgentName(match[1]) : undefined
          const text = match ? truncate(match[2].trim(), 1400) : ''
          if (!role) {
            if (!match || !/^team-selector(?:-|$)/i.test(match[1]) || !/^STAFFING\b/i.test(match[2].trim())) return state
            let parsed
            try {
              parsed = JSON.parse(match[2].trim().replace(/^STAFFING\s*/i, ''))
            } catch {
              return state
            }
            const roles = ROLE_IDS.filter((id) => Array.isArray(parsed?.roles) && parsed.roles.includes(id))
            if (!roles.length) return state
            const reason = typeof parsed.reason === 'string' ? truncate(parsed.reason.trim(), 400) : ''
            let chat = state.chat
            if (!state.started && state.lastUser) chat = chat.concat([state.lastUser])
            return {
              ...state,
              started: true,
              chat: appendChat(chat, [{
                id: 'relay:' + (Number.isFinite(event.seq) ? event.seq : at),
                kind: 'notice',
                notice: 'auto',
                roles,
                reason,
                title: '',
                at,
              }]),
              lastUser: null,
              turnHadTeam: true,
            }
          }
          if (!text) return state
          let chat = state.chat
          if (!state.started && state.lastUser) chat = chat.concat([state.lastUser])
          const senders = data.source.senderSessionId
            ? { ...state.senders, [data.source.senderSessionId]: role }
            : state.senders
          return {
            ...state,
            senders,
            started: true,
            chat: appendChat(chat, [{
              id: 'relay:' + (Number.isFinite(event.seq) ? event.seq : at),
              kind: 'role',
              role,
              text,
              round: 0,
              at,
            }]),
            lastUser: null,
            turnHadTeam: true,
          }
        }
        if (data.source.kind === 'subagent-settled') {
          const role = data.source.senderSessionId ? state.senders[data.source.senderSessionId] : undefined
          if (!role) return state
          return { ...settleRole(state, role, data.source.stopReason === 'completed'), turnHadTeam: true }
        }
        if (data.source.kind !== 'user') return state
        const text = userText(data.content)
        if (!text) return state
        const item = {
          id: 'user:' + (Number.isFinite(event.seq) ? event.seq : at),
          kind: 'user',
          text,
          at,
        }
        const viaWorkbench = text.startsWith(WORKBENCH_PREFIX)
        if (!state.started && !viaWorkbench) return { ...state, lastUser: item }
        return {
          ...state,
          started: true,
          chat: appendChat(state.chat, [item]),
          lastUser: viaWorkbench ? null : state.lastUser,
          ...(viaWorkbench ? { pendingWorkbench: at, leadReply: null } : {}),
        }
      }
      if (event.type !== 'tool/result') return state
      const meta = event.data && event.data.meta
      if (!meta || typeof meta !== 'object' || meta[TEAM_MARKER] !== 1) return state
      const entry = sanitizeEntry(meta.entry)
      if (!entry) return state
      let chat = state.chat
      if (!state.started && state.lastUser) chat = chat.concat([state.lastUser])
      chat = appendChat(chat, entryChat(entry))
      const entries = state.entries.concat([entry]).slice(-maxEntries)
      return { ...state, entries, chat, started: true, lastUser: null, pendingWorkbench: 0, leadReply: null, turnHadTeam: true }
    },
    wire: {
      viewSchema: { parse: (value) => value },
      view(state) {
        let view = views.get(state)
        if (!view) {
          view = { entries: state.entries, chat: state.chat }
          views.set(state, view)
        }
        return view
      },
      summary: false,
    },
  }
}
