window.__ModuleLoader__.load({
  id: 'dsh-team-roles',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React
    let MarkdownText
    try {
      MarkdownText = require('@deepseek-ai/dsh-client-ui-primitives').MarkdownText
    } catch {
      MarkdownText = undefined
    }

    const NS = 'dsh-team-roles'
    const TAB_KIND = 'team-workbench'
    const TAB_ID = 'dsh-team-roles.workbench'
    const COPYRIGHT = '© 2026 X4CE'
    const DIRECTIVE_PREFIX = '（团队工作台）'
    const DIRECTIVE_RE = /^（团队工作台[^\n]*）\n?/

    const ROLES = [
      { id: 'frontend', name: '前端工程师', nameEn: 'Frontend', color: '#3b82f6' },
      { id: 'backend', name: '后端工程师', nameEn: 'Backend', color: '#10b981' },
      { id: 'algorithm', name: '算法工程师', nameEn: 'Algorithm', color: '#a855f7' },
      { id: 'database', name: '数据库工程师', nameEn: 'Database', color: '#f59e0b' },
      { id: 'test', name: '测试工程师', nameEn: 'QA', color: '#ef4444' },
      { id: 'devops', name: 'DevOps 工程师', nameEn: 'DevOps', color: '#06b6d4' },
    ]
    const ROLE_MAP = new Map(ROLES.map((role) => [role.id, role]))
    const ALL_ROLE_IDS = ROLES.map((role) => role.id)

    const zh = {
      _lang: 'zh',
      workbench: '团队工作台',
      subtitle: '说出需求，AI 自动挑工程师，然后开始开发',
      guide: '在聊天里发需求：AI 会挑选合适的工程师，完成讨论、分工和实现；你也能随时插话。',
      participants: '参与工程师',
      lead: '项目经理',
      autoPicked: '选择的工程师',
      autoReason: '选人理由',
      autoPending: 'AI 正在选人并分派任务…',
      autoPendingHint: '角色已在后台执行，完成后会把报告发回来，可能需要几分钟。',
      waitingRoles: '已派发，等待工程师发来消息…',
      waitingHint: '工程师正在后台执行，完成后会把报告发回来。',
      pendingSent: '已发送，等待会话接收…',
      queued: '当前会话正在生成上一轮，消息已排队…',
      placeholderBusy: '当前会话正在生成，发送会排队…（Enter 发送）',
      sentHint: '消息已进入队列，轮到此轮时会开始处理。',
      busy: '生成中',
      latestTeam: '选择的工程师',
      selectedCount: '已选 {n} 位',
      selectAll: '全选',
      clear: '清空',
      noneSelected: '请至少选择一位工程师',
      sendAs: '本轮参与：{names}',
      you: '我',
      send: '发送',
      sending: '发送中…',
      placeholder: '发消息给团队…（支持 Markdown，Enter 发送，Shift+Enter 换行）',
      chatEmptyTitle: '和团队打个招呼',
      chatEmptyBody: '直接描述需求，AI 会挑选合适的工程师，在这里讨论、领任务、给出结果。你也能随时插话。',
      chatEmptyExample: '例如：「做一个带筛选和 CSV 导出的订单列表，让 AI 决定要哪些工程师。」',
      sendError: '发送失败：{msg}',
      discussionAbout: '讨论：{title}',
      dispatchTo: '派发给 {role}：{title}',
      planTitle: '分工计划',
      round: '第 {n} 轮',
      tasks: '任务',
      statusPending: '待处理',
      statusRunning: '进行中',
      statusDone: '已完成',
      statusBlocked: '未完成',
      open: '打开工作台',
      dockHint: '讨论 · 分工 · 实现',
      footer: '消息会进入当前会话，团队回复会实时出现在这里。',
      copyCode: '复制',
      copiedCode: '已复制',
      codeBlock: '代码',
      wrapCode: '自动换行',
      unwrapCode: '不换行',
      footnotes: '脚注',
    }

    const en = {
      _lang: 'en',
      workbench: 'Team Workbench',
      subtitle: 'Describe the request; an AI picks the engineers and starts the work',
      guide: 'Send a request in the chat: an AI picks the right engineers, then discusses, plans and implements; you can jump in at any time.',
      participants: 'Engineers',
      lead: 'Project Manager',
      autoPicked: 'Selected engineers',
      autoReason: 'Why these roles',
      autoPending: 'AI is picking engineers and assigning work…',
      autoPendingHint: 'The roles run in the background and send their reports back; this can take a few minutes.',
      waitingRoles: 'Assigned; waiting for the engineers to report…',
      waitingHint: 'The engineers are working in the background and will send their reports back.',
      pendingSent: 'Sent; waiting for the session to pick it up…',
      queued: 'The session is still finishing the previous turn, so the message is queued…',
      placeholderBusy: 'The session is generating; your message will be queued… (Enter to send)',
      sentHint: 'The message is queued and will be processed when this turn finishes.',
      busy: 'Generating',
      latestTeam: 'Selected engineers',
      selectedCount: '{n} selected',
      selectAll: 'All',
      clear: 'Clear',
      noneSelected: 'Pick at least one engineer',
      sendAs: 'This round: {names}',
      you: 'Me',
      send: 'Send',
      sending: 'Sending…',
      placeholder: 'Message the team… (Markdown supported; Enter to send, Shift+Enter for a new line)',
      chatEmptyTitle: 'Say hello to the team',
      chatEmptyBody: 'Describe the request and an AI will pick the right engineers, discuss it, take tasks and report back. You can jump in at any time.',
      chatEmptyExample: 'For example: "Build a filterable orders list with CSV export; let the AI decide which engineers are needed."',
      sendError: 'Send failed: {msg}',
      discussionAbout: 'Discussion: {title}',
      dispatchTo: 'Assigned to {role}: {title}',
      planTitle: 'Work plan',
      round: 'Round {n}',
      tasks: 'Tasks',
      statusPending: 'pending',
      statusRunning: 'running',
      statusDone: 'done',
      statusBlocked: 'not completed',
      open: 'Open workbench',
      dockHint: 'Discuss · Assign · Build',
      footer: 'Messages go into the current session; team replies appear here live.',
      copyCode: 'Copy',
      copiedCode: 'Copied',
      codeBlock: 'Code',
      wrapCode: 'Wrap',
      unwrapCode: 'No wrap',
      footnotes: 'Footnotes',
    }

    const styles = {
      panel: {
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
        color: 'var(--dsw-alias-label-primary, inherit)',
        background: 'var(--dsw-alias-bg-base, transparent)',
        fontSize: 13,
        lineHeight: 1.5,
        boxSizing: 'border-box',
      },
      header: {
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        padding: '12px 14px 10px',
        borderBottom: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.22))',
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
        flexShrink: 0,
      },
      titleRow: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 },
      title: { fontSize: 15, fontWeight: 600, letterSpacing: 0.1, margin: 0, flexShrink: 0 },
      brand: {
        marginLeft: 'auto',
        fontSize: 9.5,
        color: 'var(--dsw-alias-label-caption, #9b9b9b)',
        letterSpacing: 0.2,
        whiteSpace: 'nowrap',
        flexShrink: 0,
      },
      subtitle: { fontSize: 11.5, color: 'var(--dsw-alias-label-tertiary, #8b8b8b)' },
      participantBar: { display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
      participantLabel: {
        fontSize: 11.5,
        fontWeight: 700,
        letterSpacing: '0.02em',
        background: 'linear-gradient(92deg, #6366f1 0%, #a855f7 48%, #06b6d4 100%)',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
      },
      participantCount: { fontSize: 10, color: 'var(--dsw-alias-label-caption, #9b9b9b)' },
      linkBtn: {
        border: 'none',
        background: 'transparent',
        color: 'var(--dsw-alias-link, #3b82f6)',
        fontSize: 10.5,
        padding: 0,
        cursor: 'pointer',
        font: 'inherit',
      },
      roleStrip: { display: 'flex', flexWrap: 'wrap', gap: 6 },
      rolePill: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 7px',
        borderRadius: 999,
        border: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.25))',
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
        fontSize: 11,
        color: 'var(--dsw-alias-label-secondary, #6b6b6b)',
        whiteSpace: 'nowrap',
      },
      dot: {
        width: 7,
        height: 7,
        borderRadius: '50%',
        flexShrink: 0,
        display: 'inline-block',
      },
      count: { fontSize: 9, color: 'var(--dsw-alias-label-caption, #9b9b9b)' },
      check: { fontSize: 9.5, fontWeight: 700, marginLeft: 1 },
      hintError: { fontSize: 10.5, color: 'var(--dsw-alias-state-error-primary, #ef4444)' },
      chat: {
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        padding: '12px 12px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        background: 'var(--dsw-alias-bg-base, transparent)',
      },
      empty: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        margin: 'auto',
        padding: 18,
        maxWidth: 320,
        textAlign: 'center',
      },
      emptyDots: { display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 },
      emptyTitle: { fontSize: 13, fontWeight: 600 },
      emptyBody: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #6b6b6b)', lineHeight: 1.6 },
      emptyExample: {
        fontSize: 11.5,
        color: 'var(--dsw-alias-label-tertiary, #8b8b8b)',
        lineHeight: 1.6,
        textAlign: 'left',
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
        borderRadius: 8,
        padding: '7px 9px',
      },
      timeDivider: {
        alignSelf: 'center',
        fontSize: 10,
        color: 'var(--dsw-alias-label-caption, #9b9b9b)',
        background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.12))',
        padding: '1px 8px',
        borderRadius: 999,
        margin: '2px 0',
      },
      msgRow: { display: 'flex', alignItems: 'flex-start', gap: 8, width: '100%', minWidth: 0 },
      msgRowUser: { display: 'flex', alignItems: 'flex-start', gap: 8, width: '100%', minWidth: 0, flexDirection: 'row-reverse' },
      avatar: {
        width: 28,
        height: 28,
        borderRadius: 7,
        color: '#ffffff',
        fontSize: 11,
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        letterSpacing: 0,
      },
      avatarUser: { background: '#07c160' },
      msgBody: { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, maxWidth: '82%' },
      msgBodyUser: { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, maxWidth: '82%', alignItems: 'flex-end' },
      msgHead: { display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: 'var(--dsw-alias-label-tertiary, #8b8b8b)' },
      msgHeadUser: {
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        fontSize: 10.5,
        color: 'var(--dsw-alias-label-tertiary, #8b8b8b)',
        justifyContent: 'flex-end',
      },
      msgRole: { fontWeight: 600, fontSize: 11 },
      roundPill: {
        fontSize: 9,
        padding: '0 5px',
        borderRadius: 999,
        background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.12))',
        color: 'var(--dsw-alias-label-tertiary, #8b8b8b)',
      },
      bubble: {
        padding: '7px 10px',
        borderRadius: 10,
        borderTopLeftRadius: 3,
        fontSize: 12.5,
        lineHeight: 1.55,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        background: 'var(--dsw-alias-bg-layer-1, #ffffff)',
        border: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.22))',
        color: 'var(--dsw-alias-label-primary, inherit)',
      },
      bubbleUser: {
        padding: '7px 10px',
        borderRadius: 10,
        borderTopRightRadius: 3,
        fontSize: 12.5,
        lineHeight: 1.55,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        background: '#95ec69',
        border: '1px solid #86d95f',
        color: '#111111',
      },
      noticeRow: { display: 'flex', justifyContent: 'center', width: '100%', margin: '2px 0' },
      notice: {
        maxWidth: '90%',
        fontSize: 10.5,
        color: 'var(--dsw-alias-label-tertiary, #8b8b8b)',
        background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.12))',
        padding: '2px 9px',
        borderRadius: 999,
        textAlign: 'center',
        lineHeight: 1.5,
        overflowWrap: 'anywhere',
      },
      autoCard: {
        margin: '2px 0',
        padding: '8px 10px',
        borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.25))',
        background: 'linear-gradient(135deg, rgba(99,102,241,0.10), rgba(168,85,247,0.06) 45%, rgba(6,182,212,0.08))',
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
      },
      autoHead: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 },
      autoTitle: { fontSize: 12, fontWeight: 700, letterSpacing: '0.02em', background: 'linear-gradient(92deg, #6366f1 0%, #a855f7 48%, #06b6d4 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', color: 'transparent' },
      autoRoles: { display: 'flex', flexWrap: 'wrap', gap: 4 },
      autoRole: { fontSize: 10, padding: '1px 7px', borderRadius: 999, border: '1px solid transparent' },
      autoReason: { fontSize: 11, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary, #6b6b6b)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
      pendingCard: {
        alignSelf: 'flex-start',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 8,
        margin: '4px 0',
        padding: '7px 10px',
        borderRadius: 10,
        border: '1px dashed var(--dsw-alias-border-l3, rgba(127,127,127,0.4))',
        background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.08))',
      },
      pendingDot: {
        flexShrink: 0,
        width: 8,
        height: 8,
        marginTop: 4,
        borderRadius: '50%',
        background: '#6366f1',
        boxShadow: '0 0 0 3px rgba(99,102,241,0.16)',
      },
      pendingTitle: { fontSize: 11.5, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
      pendingHint: { fontSize: 10.5, color: 'var(--dsw-alias-label-tertiary, #8b8b8b)', lineHeight: 1.5, marginTop: 1 },
      planCard: {
        margin: '2px 0',
        padding: 10,
        borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.25))',
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      },
      planHead: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 },
      planTitle: { fontSize: 11, fontWeight: 600, color: 'var(--dsw-alias-label-secondary, #6b6b6b)', flexShrink: 0 },
      planSubject: {
        fontSize: 11,
        color: 'var(--dsw-alias-label-primary, inherit)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        minWidth: 0,
      },
      planSummary: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary, #6b6b6b)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
      taskList: { display: 'flex', flexDirection: 'column', gap: 5 },
      taskRow: { display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 11.5 },
      taskGlyph: { width: 14, flexShrink: 0, textAlign: 'center', fontWeight: 600 },
      taskText: { flex: 1, minWidth: 0, overflowWrap: 'anywhere' },
      taskRole: { fontSize: 10, color: 'var(--dsw-alias-label-tertiary, #8b8b8b)' },
      taskNote: { display: 'block', fontSize: 10.5, color: 'var(--dsw-alias-label-tertiary, #8b8b8b)', marginTop: 2 },
      composer: {
        flexShrink: 0,
        borderTop: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.22))',
        padding: '8px 10px 8px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
      },
      error: { fontSize: 11, color: 'var(--dsw-alias-state-error-primary, #ef4444)', overflowWrap: 'anywhere' },
      inputRow: { display: 'flex', alignItems: 'flex-end', gap: 8, minWidth: 0 },
      textarea: {
        flex: 1,
        resize: 'none',
        border: '1px solid var(--dsw-alias-border-l3, rgba(127,127,127,0.35))',
        borderRadius: 8,
        padding: '7px 9px',
        fontSize: 12.5,
        font: 'inherit',
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
        color: 'var(--dsw-alias-label-primary, inherit)',
        outline: 'none',
        minHeight: 34,
        maxHeight: 96,
        lineHeight: 1.5,
        boxSizing: 'border-box',
        minWidth: 0,
      },
      sendBtn: {
        flexShrink: 0,
        border: 'none',
        borderRadius: 8,
        background: '#07c160',
        color: '#ffffff',
        padding: '7px 14px',
        fontSize: 12.5,
        fontWeight: 600,
        cursor: 'pointer',
        font: 'inherit',
        minWidth: 58,
      },
      metaRow: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        fontSize: 10,
        color: 'var(--dsw-alias-label-caption, #9b9b9b)',
      },
      metaText: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 },
      copyright: { flexShrink: 0, fontSize: 9.5, color: 'var(--dsw-alias-label-caption, #9b9b9b)', letterSpacing: 0.2 },
      dock: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '5px 9px',
        borderRadius: 9,
        border: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.25))',
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
        fontSize: 12,
        color: 'var(--dsw-alias-label-secondary, #6b6b6b)',
        minWidth: 0,
      },
      dockDots: { display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 },
      dockLabel: { display: 'flex', alignItems: 'baseline', gap: 7, minWidth: 0, flex: 1 },
      dockTitle: { color: 'var(--dsw-alias-label-primary, inherit)', fontWeight: 600, flexShrink: 0 },
      dockSub: {
        color: 'var(--dsw-alias-label-tertiary, #8b8b8b)',
        fontSize: 11,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        minWidth: 0,
      },
      dockBtn: {
        flexShrink: 0,
        border: '1px solid var(--dsw-alias-border-l3, rgba(127,127,127,0.35))',
        background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.1))',
        color: 'var(--dsw-alias-label-primary, inherit)',
        borderRadius: 7,
        padding: '2px 8px',
        fontSize: 11,
        cursor: 'pointer',
        font: 'inherit',
      },
      dockStatus: {
        flexShrink: 0,
        maxWidth: 160,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        border: '1px solid var(--dsw-alias-border-l3, rgba(127,127,127,0.35))',
        background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.1))',
        color: 'var(--dsw-alias-label-secondary, inherit)',
        borderRadius: 999,
        padding: '1px 8px',
        fontSize: 10.5,
      },
    }

    function withAlpha(hex, alpha) {
      const value = String(hex).replace('#', '')
      if (value.length !== 6) return hex
      const r = parseInt(value.slice(0, 2), 16)
      const g = parseInt(value.slice(2, 4), 16)
      const b = parseInt(value.slice(4, 6), 16)
      return `rgba(${r}, ${g}, ${b}, ${alpha})`
    }

    function RoleDot(role, size) {
      return h('span', {
        key: `dot-${role.id}`,
        title: role.name,
        style: { ...styles.dot, width: size ?? 7, height: size ?? 7, background: role.color },
      })
    }

    function formatTime(ms, lang) {
      if (!Number.isFinite(ms)) return ''
      try {
        return new Date(ms).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      } catch {
        return ''
      }
    }

    function roleName(role, lang) {
      if (!role) return lang === 'zh' ? '团队' : 'Team'
      return lang === 'zh' ? role.name : role.nameEn
    }

    function statusMeta(status, t) {
      if (status === 'done') return { glyph: '✓', color: 'var(--dsw-alias-state-success-primary, #10b981)', label: t('statusDone') }
      if (status === 'running') return { glyph: '●', color: 'var(--dsw-alias-brand-primary, #6366f1)', label: t('statusRunning') }
      if (status === 'blocked') return { glyph: '✕', color: 'var(--dsw-alias-state-error-primary, #ef4444)', label: t('statusBlocked') }
      return { glyph: '○', color: 'var(--dsw-alias-label-caption, #9b9b9b)', label: t('statusPending') }
    }

    function truncateText(value, max) {
      const text = String(value ?? '').replace(/\s+/g, ' ').trim()
      return text.length > max ? `${text.slice(0, max - 1)}…` : text
    }

    function stripDirective(text) {
      return String(text ?? '').replace(DIRECTIVE_RE, '').trim()
    }

    function markdownLabelsFor(t) {
      return {
        code: {
          copyLabel: t('copyCode'),
          copiedLabel: t('copiedCode'),
          toolbarLabels: {
            codeLabel: t('codeBlock'),
            wrapLabel: t('wrapCode'),
            unwrapLabel: t('unwrapCode'),
          },
        },
        footnotes: t('footnotes'),
      }
    }

    function MarkdownBlock(props) {
      const { text, t, style, variant } = props
      const labels = useMemo(() => markdownLabelsFor(t), [t])
      const content = String(text ?? '')
      if (!MarkdownText) {
        return h('div', { style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...style } }, content)
      }
      return h('div', { style: { overflowWrap: 'anywhere', ...style } },
        h(MarkdownText, { text: content, labels, ...(variant ? { variant } : {}) }),
      )
    }

    function TaskLine(props) {
      const { task, t, lang } = props
      const role = ROLE_MAP.get(task.role)
      const status = statusMeta(task.status, t)
      return h('div', { style: styles.taskRow },
        h('span', { style: { ...styles.taskGlyph, color: status.color } }, status.glyph),
        h('span', { style: styles.taskText },
          h('span', { style: { ...styles.msgRole, color: role?.color ?? 'inherit' } }, roleName(role, lang)),
          h('span', null, ` · ${task.title}`),
          status.label ? h('span', { style: styles.taskRole }, ` · ${status.label}`) : null,
          task.note && (task.status === 'blocked' || task.status === 'running')
            ? h('span', { style: styles.taskNote }, task.note)
            : null,
        ),
      )
    }

    function PlanCard(props) {
      const { item, t, lang } = props
      const tasks = Array.isArray(item.tasks) ? item.tasks : []
      return h('div', { style: styles.planCard },
        h('div', { style: styles.planHead },
          h('span', { style: { ...styles.dot, background: 'var(--dsw-alias-brand-primary, #6366f1)' } }),
          h('span', { style: styles.planTitle }, t('planTitle')),
          item.title ? h('span', { style: styles.planSubject, title: item.title }, `· ${item.title}`) : null,
        ),
        item.summary ? h(MarkdownBlock, { text: item.summary, t, style: styles.planSummary }) : null,
        tasks.length > 0
          ? h('div', { style: styles.taskList }, ...tasks.map((task, index) => h(TaskLine, {
              key: `task-${index}`,
              task,
              t,
              lang,
            })))
          : null,
      )
    }

    function ChatItem(props) {
      const { item, t, lang } = props
      if (!item || typeof item !== 'object') return null

      if (item.kind === 'user') {
        const text = stripDirective(item.text)
        if (!text) return null
        return h('div', { style: styles.msgRowUser },
          h('div', { style: { ...styles.avatar, ...styles.avatarUser } }, t('you').slice(0, 1)),
          h('div', { style: styles.msgBodyUser },
            h('div', { style: styles.msgHeadUser }, t('you')),
            h(MarkdownBlock, { text, t, variant: 'compact', style: { ...styles.bubbleUser, color: '#111111', '--dsw-alias-label-tertiary': '#111111' } }),
          ),
        )
      }

      if (item.kind === 'role') {
        const role = ROLE_MAP.get(item.role)
        const color = role?.color ?? 'var(--dsw-alias-border-l3, rgba(127,127,127,0.4))'
        return h('div', { style: styles.msgRow },
          h('div', { style: { ...styles.avatar, background: color } }, role ? role.name.slice(0, 1) : '?'),
          h('div', { style: styles.msgBody },
            h('div', { style: styles.msgHead },
              h('span', { style: { ...styles.msgRole, color } }, roleName(role, lang)),
              item.round > 0
                ? h('span', { style: styles.roundPill }, t('round').replace('{n}', String(item.round)))
                : null,
            ),
            h('div', { style: { ...styles.bubble, borderColor: withAlpha(role?.color ?? '#888888', 0.25) } },
              h(MarkdownBlock, { text: item.text, t }),
            ),
          ),
        )
      }

      if (item.kind === 'lead') {
        const color = '#4b5563'
        return h('div', { style: styles.msgRow },
          h('div', { style: { ...styles.avatar, background: color } }, 'AI'),
          h('div', { style: styles.msgBody },
            h('div', { style: styles.msgHead },
              h('span', { style: { ...styles.msgRole, color } }, t('lead')),
            ),
            h('div', { style: { ...styles.bubble, borderColor: withAlpha(color, 0.25) } },
              h(MarkdownBlock, { text: item.text, t }),
            ),
          ),
        )
      }

      if (item.kind === 'plan') {
        return h(PlanCard, { item, t, lang })
      }

      if (item.kind === 'notice' && item.notice === 'auto') {
        const roles = (Array.isArray(item.roles) ? item.roles : [])
          .map((id) => ROLE_MAP.get(id))
          .filter(Boolean)
        return h('div', { style: styles.autoCard },
          h('div', { style: styles.autoHead },
            h('span', { style: styles.autoTitle }, '✦ ', t('autoPicked')),
          ),
          h('div', { style: styles.autoRoles }, ...roles.map((role) => h('span', {
            key: role.id,
            style: {
              ...styles.autoRole,
              color: 'var(--dsw-alias-label-primary, inherit)',
              background: withAlpha(role.color, 0.13),
              borderColor: withAlpha(role.color, 0.5),
            },
          }, roleName(role, lang)))),
          item.reason
            ? h('div', { style: styles.autoReason },
                h('span', { style: { fontWeight: 600, marginRight: 4 } }, `${t('autoReason')}:`),
                item.reason,
              )
            : null,
        )
      }

      if (item.kind === 'notice') {
        const text = item.notice === 'dispatch'
          ? t('dispatchTo')
              .replace('{role}', roleName(ROLE_MAP.get(item.role), lang))
              .replace('{title}', item.title || '')
          : t('discussionAbout').replace('{title}', item.title || '')
        return h('div', { style: styles.noticeRow },
          h('span', { style: styles.notice }, text),
        )
      }

      return null
    }

    function TeamPanel(props) {
      const { useProjection, t, sendToSession } = props
      const team = useProjection('dshTeamRoles')
      const lang = t('_lang') === 'zh' ? 'zh' : 'en'

      const chat = useMemo(() => (team && Array.isArray(team.chat) ? team.chat : []), [team])
      const entries = useMemo(() => (team && Array.isArray(team.entries) ? team.entries : []), [team])
      const busy = !!(team && team.busy)

      const [draft, setDraft] = useState('')
      const [sending, setSending] = useState(false)
      const [error, setError] = useState('')
      const [sent, setSent] = useState(null)

      const chatRef = useRef(null)
      const stickRef = useRef(true)
      const mountedRef = useRef(false)

      const pending = useMemo(() => {
        const last = chat.length > 0 ? chat[chat.length - 1] : undefined
        if (!last || last.kind !== 'user' || typeof last.text !== 'string') return false
        if (!last.text.startsWith('（团队工作台')) return false
        const at = Number(last.at)
        if (!Number.isFinite(at)) return false
        if (entries.some((entry) => Number(entry.createdAt) >= at)) return false
        return !chat.some((item) => item && item.kind === 'lead' && Number(item.at) >= at)
      }, [chat, entries])
      const pendingSince = useMemo(() => {
        const last = chat.length > 0 ? chat[chat.length - 1] : undefined
        return last && Number.isFinite(Number(last.at)) ? Number(last.at) : Date.now()
      }, [chat])

      const waitingEntry = useMemo(() => {
        const last = entries.length > 0 ? entries[entries.length - 1] : undefined
        if (!last || !Array.isArray(last.tasks)) return null
        if (!last.tasks.some((task) => task && task.status === 'running')) return null
        const since = Number(last.createdAt)
        if (!Number.isFinite(since)) return null
        if (chat.some((item) => item && item.kind === 'role' && Number(item.at) >= since)) return null
        return last
      }, [entries, chat])
      const waiting = !!waitingEntry
      const waitingSince = waitingEntry && Number.isFinite(Number(waitingEntry.createdAt))
        ? Number(waitingEntry.createdAt)
        : 0
      const waitingNames = useMemo(() => {
        if (!waitingEntry) return ''
        const running = (Array.isArray(waitingEntry.tasks) ? waitingEntry.tasks : [])
          .filter((task) => task && task.status === 'running')
          .map((task) => roleName(ROLE_MAP.get(task.role), lang))
          .filter(Boolean)
        const fallback = (Array.isArray(waitingEntry.participants) ? waitingEntry.participants : [])
          .map((id) => roleName(ROLE_MAP.get(id), lang))
          .filter(Boolean)
        return (running.length ? running : fallback).join(lang === 'zh' ? '、' : ', ')
      }, [waitingEntry, lang])

      const sentEchoed = useMemo(() => {
        if (!sent) return false
        return chat.some((item) => item && item.kind === 'user'
          && stripDirective(item.text) === sent.text
          && Number(item.at) >= sent.at - 5000)
      }, [chat, sent])
      useEffect(() => {
        if (sent && sentEchoed) setSent(null)
      }, [sent, sentEchoed])

      const [, setTick] = useState(0)
      useEffect(() => {
        if (!pending && !waiting && !sent) return undefined
        const timer = setInterval(() => setTick((value) => value + 1), 1000)
        return () => clearInterval(timer)
      }, [pending, waiting, sent])

      const pendingElapsed = pending ? Math.max(0, Math.floor((Date.now() - pendingSince) / 1000)) : 0
      const waitingElapsed = waiting ? Math.max(0, Math.floor((Date.now() - waitingSince) / 1000)) : 0
      const sentElapsed = sent ? Math.max(0, Math.floor((Date.now() - sent.at) / 1000)) : 0
      const sentPending = !!sent && !sentEchoed && !pending

      const latestRoles = useMemo(() => {
        const seen = new Set()
        for (let index = entries.length - 1; index >= 0; index -= 1) {
          const entry = entries[index]
          if (!entry) continue
          const selected = entry.selection && Array.isArray(entry.selection.roles) && entry.selection.roles.length
            ? entry.selection.roles
            : (Array.isArray(entry.participants) ? entry.participants : [])
          for (const id of selected) if (ROLE_MAP.has(id)) seen.add(id)
          if (seen.size > 0) break
        }
        if (seen.size === 0) {
          for (let index = chat.length - 1; index >= 0; index -= 1) {
            const item = chat[index]
            if (!item || item.kind !== 'notice' || item.notice !== 'auto' || !Array.isArray(item.roles)) continue
            for (const id of item.roles) if (ROLE_MAP.has(id)) seen.add(id)
            break
          }
        }
        return ROLES.filter((role) => seen.has(role.id))
      }, [entries, chat])
      const latestNames = latestRoles.map((role) => roleName(role, lang)).join(lang === 'zh' ? '、' : ', ')
      const canSend = draft.trim().length > 0 && !sending

      const lastChatId = chat.length > 0 ? chat[chat.length - 1].id : ''
      useEffect(() => {
        const el = chatRef.current
        if (!el) return undefined
        const onScroll = () => {
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
        }
        el.addEventListener('scroll', onScroll, { passive: true })
        return () => el.removeEventListener('scroll', onScroll)
      }, [])
      useEffect(() => {
        const el = chatRef.current
        if (!el) return
        if (!mountedRef.current || stickRef.current) {
          el.scrollTop = el.scrollHeight
          mountedRef.current = true
        }
      }, [lastChatId, chat.length, pending, waiting, sent, sending])

      async function submit() {
        const text = draft.trim()
        if (!text || sending) return
        if (typeof sendToSession !== 'function') {
          setError(t('sendError').replace('{msg}', 'session is not available'))
          return
        }
        setSending(true)
        setError('')
        try {
          await sendToSession(`${DIRECTIVE_PREFIX}\n${text}`)
          setDraft('')
          stickRef.current = true
          setSent({ text, at: Date.now() })
        } catch (cause) {
          const message = cause && cause.message ? cause.message : String(cause)
          setError(t('sendError').replace('{msg}', message))
        } finally {
          setSending(false)
        }
      }

      function onKeyDown(event) {
        if (event.key !== 'Enter' || event.shiftKey) return
        if (event.nativeEvent && event.nativeEvent.isComposing) return
        event.preventDefault()
        submit()
      }

      const nodes = []
      let previousAt = 0
      for (let index = 0; index < chat.length; index += 1) {
        const item = chat[index]
        if (!item || typeof item !== 'object') continue
        const at = Number(item.at)
        if (Number.isFinite(at)) {
          if (previousAt && at - previousAt > 6 * 60 * 1000) {
            nodes.push(h('div', { key: `time-${index}`, style: styles.timeDivider }, formatTime(at, lang)))
          }
          previousAt = at
        }
        nodes.push(h(ChatItem, { key: item.id || `chat-${index}`, item, t, lang }))
      }

      return h('div', { style: styles.panel },
        h('div', { style: styles.header },
          h('div', { style: styles.titleRow },
            h('span', { style: { ...styles.dot, width: 9, height: 9, background: 'var(--dsw-alias-brand-primary, #6366f1)' } }),
            h('h2', { style: styles.title }, t('workbench')),
            busy
              ? h('span', { style: styles.participantCount, title: t('busy') }, t('busy'))
              : null,
            h('span', { style: styles.brand, title: COPYRIGHT }, COPYRIGHT),
          ),
          h('div', { style: styles.subtitle }, t('subtitle')),
          h('div', { style: styles.roleStrip },
            h('span', { style: styles.participantLabel }, '✦ ', t('latestTeam')),
            ...latestRoles.map((role) => h('span', {
              key: role.id,
              title: `${roleName(role, lang)} · ${latestNames}`,
              style: {
                ...styles.rolePill,
                background: withAlpha(role.color, 0.13),
                borderColor: withAlpha(role.color, 0.55),
                color: 'var(--dsw-alias-label-primary, inherit)',
              },
            },
              h('span', { style: { ...styles.dot, background: role.color } }),
              h('span', null, roleName(role, lang)),
            )),
          ),
        ),
        h('div', {
          style: styles.chat,
          ref: chatRef,
          role: 'log',
          'aria-live': 'polite',
          'aria-relevant': 'additions',
          'aria-label': t('workbench'),
        },
          chat.length === 0 && !sent
            ? h('div', { style: styles.empty },
                h('div', { style: styles.emptyDots }, ...ROLES.map((role) => RoleDot(role, 8))),
                h('div', { style: styles.emptyTitle }, t('chatEmptyTitle')),
                h('div', { style: styles.emptyBody }, t('chatEmptyBody')),
                h('div', { style: styles.emptyExample }, t('chatEmptyExample')),
              )
            : nodes,
          sent && !sentEchoed
            ? h(ChatItem, {
                key: 'sent',
                item: { id: 'sent', kind: 'user', text: `${DIRECTIVE_PREFIX}\n${sent.text}`, at: sent.at },
                t,
                lang,
              })
            : null,
          sentPending
            ? h('div', { key: 'sent-pending', style: styles.pendingCard },
                h('span', { style: styles.pendingDot }),
                h('div', null,
                  h('div', { style: styles.pendingTitle }, busy ? t('queued') : t('pendingSent')),
                  h('div', { style: styles.pendingHint }, busy ? `${t('sentHint')} ${sentElapsed}s` : `${sentElapsed}s`),
                ),
              )
            : null,
          pending
            ? h('div', { key: 'pending', style: styles.pendingCard },
                h('span', { style: styles.pendingDot }),
                h('div', null,
                  h('div', { style: styles.pendingTitle }, t('autoPending')),
                  h('div', { style: styles.pendingHint }, `${t('autoPendingHint')} ${pendingElapsed}s`),
                ),
              )
            : null,
          waiting
            ? h('div', { key: 'waiting', style: styles.pendingCard },
                h('span', { style: styles.pendingDot }),
                h('div', null,
                  h('div', { style: styles.pendingTitle }, t('waitingRoles')),
                  h('div', { style: styles.pendingHint },
                    `${waitingNames ? `${waitingNames} · ` : ''}${t('waitingHint')} ${waitingElapsed}s`,
                  ),
                ),
              )
            : null,
        ),
        h('div', { style: styles.composer },
          error ? h('div', { style: styles.error }, error) : null,
          h('div', { style: styles.inputRow },
            h('textarea', {
              style: styles.textarea,
              rows: 1,
              value: draft,
              placeholder: busy ? t('placeholderBusy') : t('placeholder'),
              disabled: sending,
              onChange: (event) => setDraft(event.target.value),
              onKeyDown,
              'aria-label': t('placeholder'),
            }),
            h('button', {
              type: 'button',
              style: { ...styles.sendBtn, opacity: canSend ? 1 : 0.45, cursor: canSend ? 'pointer' : 'default' },
              onClick: submit,
              disabled: !canSend,
            }, sending ? t('sending') : t('send')),
          ),
          h('div', { style: styles.metaRow },
            h('span', { style: styles.metaText, title: latestNames },
              latestRoles.length > 0
                ? t('sendAs').replace('{names}', latestNames)
                : t('latestTeam'),
            ),
            h('span', { style: styles.copyright }, COPYRIGHT),
          ),
        ),
      )
    }

    function dockSummary(item, t, lang) {
      if (!item) return t('dockHint')
      if (item.kind === 'user') return `${t('you')}: ${truncateText(stripDirective(item.text), 36)}`
      if (item.kind === 'role') {
        return `${roleName(ROLE_MAP.get(item.role), lang)}: ${truncateText(item.text, 36)}`
      }
      if (item.kind === 'lead') return `${t('lead')}: ${truncateText(item.text, 36)}`
      if (item.kind === 'plan') return `${t('planTitle')} · ${truncateText(item.title, 28)}`
      if (item.kind === 'notice') {
        if (item.notice === 'auto') {
          const ids = Array.isArray(item.roles) ? item.roles : []
          const names = ids.map((id) => roleName(ROLE_MAP.get(id), lang)).join(lang === 'zh' ? '、' : ', ')
          return `${t('autoPicked')}: ${names}`
        }
        return item.notice === 'dispatch'
          ? t('dispatchTo')
              .replace('{role}', roleName(ROLE_MAP.get(item.role), lang))
              .replace('{title}', truncateText(item.title, 28))
          : t('discussionAbout').replace('{title}', truncateText(item.title, 28))
      }
      return t('dockHint')
    }

    function TeamDock(props) {
      const { useProjection, t, openWorkbench } = props
      const team = useProjection('dshTeamRoles')
      const lang = t('_lang') === 'zh' ? 'zh' : 'en'
      const chat = team && Array.isArray(team.chat) ? team.chat : []
      const entries = team && Array.isArray(team.entries) ? team.entries : []
      const busy = !!(team && team.busy)
      const latest = chat.length > 0 ? chat[chat.length - 1] : undefined
      const subtitle = latest ? dockSummary(latest, t, lang) : t('dockHint')
      let statusLabel = ''
      if (busy) {
        statusLabel = t('busy')
      } else if (latest && latest.kind === 'user' && typeof latest.text === 'string'
        && latest.text.startsWith('（团队工作台')
        && !entries.some((entry) => Number(entry.createdAt) >= Number(latest.at))
        && !chat.some((item) => item && item.kind === 'lead' && Number(item.at) >= Number(latest.at))) {
        statusLabel = t('autoPending')
      }

      return h('div', { style: styles.dock },
        h('div', { style: styles.dockDots }, ...ROLES.map((role) => RoleDot(role, 6))),
        h('div', { style: styles.dockLabel },
          h('span', { style: styles.dockTitle }, t('workbench')),
          h('span', { style: styles.dockSub, title: subtitle }, subtitle),
        ),
        statusLabel
          ? h('span', { style: styles.dockStatus, title: statusLabel }, statusLabel)
          : null,
        h('button', {
          type: 'button',
          style: styles.dockBtn,
          title: COPYRIGHT,
          onClick: () => {
            if (typeof openWorkbench === 'function') openWorkbench()
          },
        }, t('open')),
      )
    }

    async function promptSession(ctx, sessionId, text) {
      let sessions
      try {
        sessions = ctx.get ? ctx.get('sessions') : undefined
      } catch {
        sessions = undefined
      }
      if (!sessions) sessions = ctx.sessions
      const binding = sessions && typeof sessions.binding === 'function' ? sessions.binding(sessionId) : undefined
      if (!binding || !binding.session || typeof binding.session.prompt !== 'function') {
        throw new Error('the session is not available yet')
      }
      const result = await binding.session.prompt([{ type: 'text', text }], 'queue')
      if (!result || result.ok !== true) {
        const reason = result && result.error
        throw new Error(reason ? `${reason.code}: ${reason.message}` : 'the prompt was rejected')
      }
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }))
      const t = ctx.locale.bind(NS)

      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        priority: 'extension',
        title: () => t('workbench'),
        guide: [{
          id: TAB_ID,
          order: 40,
          title: () => t('workbench'),
          description: () => t('guide'),
        }],
      }))

      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: TAB_ID,
        locale: NS,
        inject: (sessionId) => ({
          sendToSession: (text) => promptSession(ctx, sessionId, text),
        }),
      }, TeamPanel)))

      ctx.effect(() => ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
        name: 'conversation.input.dock',
        id: 'dsh-team-roles',
        order: 20,
        locale: NS,
        inject: (sessionId) => ({
          openWorkbench: () => {
            try {
              ctx.sidebarRight.openTabIn(sessionId, TAB_KIND)
            } catch {
              // The tab type is registered by this same plugin; ignore a transient
              // failure during unload instead of breaking the composer.
            }
          },
        }),
      }, TeamDock)))
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],
      apply,
    }
  },
})
