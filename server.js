#!/usr/bin/env node
/**
 * 街区体验·AI 测试执行与诊断平台（零依赖）
 * 能力：报告托管 + 用例库 + 运行任务（生成给 AI 执行）+ 诊断（前端/后端/数据/环境/用例）
 * 用法： node server.js   （默认 http://127.0.0.1:18090）
 */
'use strict'
const http = require('http')
const fs = require('fs')
const path = require('path')
const os = require('os')

const ROOT = __dirname
const RUNS = path.join(ROOT, 'runs')
const PUB = path.join(ROOT, 'public')
const DATA = path.join(ROOT, 'data')
const CASES_FILE = path.join(DATA, 'cases.json')
const CONFIG_FILE = path.join(DATA, 'config.json')
const TAXONOMY_FILE = path.join(DATA, 'taxonomy.json')
const ENVS_FILE = path.join(DATA, 'envs.json')
const ACCOUNTS_FILE = path.join(DATA, 'accounts.json')
const DEFAULT_ENVS = [
  { id: 'student', name: '学生端', baseUrl: 'http://127.0.0.1:18080', roles: [{ id: 'student', name: '普通学生' }, { id: 'manager', name: '主理人' }, { id: 'staff', name: '员工' }] },
  { id: 'teacher', name: '教师端', baseUrl: 'http://127.0.0.1:18081', roles: [{ id: 'teacher', name: '教师/管理员' }] },
  { id: 'admin', name: '后台端', baseUrl: 'http://127.0.0.1:18084', roles: [{ id: 'admin', name: '学校管理员' }] }
]
const DEFAULT_TAXONOMY = {
  modules: [
    {
      id: 'm-street',
      name: '街区体验',
      subs: [
        { id: 's-verify', name: '核销' },
        { id: 's-buy', name: '购买/下单' },
        { id: 's-permission', name: '权限与隔离' },
        { id: 's-teacher', name: '教师端' },
        { id: 's-admin', name: '后台端' }
      ]
    }
  ]
}
const DEFAULT_CONFIG = {
  // 默认不内置任何本机路径；本地把仓库路径写到 data/config.json（含 codeRoots），
  // 该文件不入库，避免把内部目录结构带进版本历史。
  codeRoots: []
}
const PORT = Number(process.env.PORT) || 18090
const HOST = process.env.HOST || '0.0.0.0'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.log': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
}

const SEED_CASES = [
  {
    id: 'c-verify-student',
    title: '核销主流程（学生购买→员工核销）',
    scenario: '学生在场馆购买商品生成待核销订单，员工在订单核销页完成核销，订单变已核销',
    tags: ['核销', '学生端', '员工'],
    enabled: true,
    steps: [
      { target: '场馆页商品「摇摇乐」', action: '点击购买', assert: '进入确认页' },
      { target: '确认页「提交订单」', action: '提交', assert: '出现下单成功' },
      { target: '员工端「订单核销」列表', action: '点击核销', assert: '提示核销成功、列表减少' },
      { target: '学生「我的订单」', action: '查看', assert: '状态=已核销' }
    ]
  },
  {
    id: 'c-teacher-verify',
    title: '教师端核销（跨端）',
    scenario: '学生下单后，教师在教师端核销同一笔订单',
    tags: ['核销', '教师端'],
    enabled: true,
    steps: [
      { target: '教师端核销页', action: '查找待核销订单', assert: '订单出现在列表' },
      { target: '订单「核销」按钮', action: '点击', assert: '待核销列表减少/提示成功' }
    ]
  },
  {
    id: 'c-closed-venue',
    title: '闭馆拦截（负向）',
    scenario: '闭馆场馆提交购买应被后端拦截',
    tags: ['负向', '学生端'],
    enabled: true,
    steps: [
      { target: '闭馆场馆商品', action: '点击购买并提交', assert: '提示“不在场馆开放时间”' }
    ]
  },
  {
    id: 'c-admin-venue',
    title: '后台场馆管理冒烟',
    scenario: '后台街区体验：场馆列表/详情/编辑（营业时间、指导老师）可用',
    tags: ['后台端', '冒烟'],
    enabled: true,
    steps: [
      { target: '后台「场馆管理」', action: '打开列表', assert: '列表与筛选正常' },
      { target: '场馆「编辑」', action: '查看营业时间/指导老师', assert: '表单可编辑' }
    ]
  }
]

function ensureDirs () {
  ;[RUNS, PUB, DATA].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }) })
  if (!fs.existsSync(CASES_FILE)) fs.writeFileSync(CASES_FILE, JSON.stringify(SEED_CASES, null, 2), 'utf8')
  if (!fs.existsSync(CONFIG_FILE)) fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8')
  if (!fs.existsSync(TAXONOMY_FILE)) fs.writeFileSync(TAXONOMY_FILE, JSON.stringify(DEFAULT_TAXONOMY, null, 2), 'utf8')
  if (!fs.existsSync(ENVS_FILE)) fs.writeFileSync(ENVS_FILE, JSON.stringify(DEFAULT_ENVS, null, 2), 'utf8')
  if (!fs.existsSync(ACCOUNTS_FILE)) fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify({ student: { student: '' }, teacher: { teacher: '' }, admin: { admin: '' } }, null, 2), 'utf8')
}
function loadConfig () { return Object.assign({}, DEFAULT_CONFIG, readJSON(CONFIG_FILE, {})) }
function readJSON (fp, fb) {
  try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch (e) { return fb }
}
function writeJSON (fp, obj) {
  fs.mkdirSync(path.dirname(fp), { recursive: true })
  fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8')
}
function readBody (req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', c => { raw += c; if (raw.length > 2 * 1024 * 1024) reject(new Error('body too large')) })
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}) } catch (e) { reject(new Error('bad json')) } })
    req.on('error', reject)
  })
}
function sendFile (res, fp) {
  fs.readFile(fp, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not Found') }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' })
    res.end(buf)
  })
}
function sendJSON (res, obj, code) {
  const b = Buffer.from(JSON.stringify(obj))
  res.writeHead(code || 200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length })
  res.end(b)
}
function safeJoin (base, rel) {
  const b = path.resolve(base)
  const p = path.resolve(base, rel)
  if (p !== b && !p.startsWith(b + path.sep)) return null
  return p
}
function slug (s) {
  const v = String(s || '').trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24)
  return v || 'case'
}
function listRuns () {
  if (!fs.existsSync(RUNS)) return []
  return fs.readdirSync(RUNS, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('_'))
    .map(d => {
      const dir = path.join(RUNS, d.name)
      const m = readJSON(path.join(dir, 'meta.json'), null)
      if (!m) return null
      m.id = m.id || d.name
      m.status = m.status || 'done'
      m.hasReport = fs.existsSync(path.join(dir, 'index.html'))
      m.hasTask = fs.existsSync(path.join(dir, 'task.md'))
      m.hasDiagnosis = fs.existsSync(path.join(dir, 'diagnosis.json'))
      m.report = m.report || 'index.html'
      return m
    })
    .filter(Boolean)
    .sort((a, b) => String(b.startTime || b.createdAt || '').localeCompare(String(a.startTime || a.createdAt || '')))
}
function listEvidence (runId) {
  const dir = path.join(RUNS, runId)
  if (!fs.existsSync(dir)) return []
  const skip = new Set(['meta.json', 'manifest.json', 'diagnosis.json', 'task.md', 'index.html'])
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(f => f.isFile() && !skip.has(f.name))
    .map(f => {
      const ext = path.extname(f.name).toLowerCase()
      const size = fs.statSync(path.join(dir, f.name)).size
      let kind = 'file'
      if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) kind = 'image'
      else if (['.webm', '.mp4'].includes(ext)) kind = 'video'
      else if (ext === '.json') kind = 'data'
      else if (ext === '.log') kind = 'log'
      return { name: f.name, size, kind }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}
function suggestVerdict (runId) {
  const dir = path.join(RUNS, runId)
  const rawNet = readJSON(path.join(dir, 'network.json'), null)
  const rawCon = readJSON(path.join(dir, 'console.json'), null)
  const steps = readJSON(path.join(dir, 'steps.json'), null)
  const pageerr = readJSON(path.join(dir, 'pageerrors.json'), null)
  const net = (Array.isArray(rawNet) ? rawNet : []).filter(n => /\/api\//.test(String(n.url || '')))
  const con = (Array.isArray(rawCon) ? rawCon : []).filter(c => !/Failed to load resource|net::ERR_/i.test(String(c.text || '')))
  const counts = { network: net.length, console: con.length, steps: Array.isArray(steps) ? steps.length : 0 }
  const uiText = Array.isArray(steps) ? steps.map(s => String(s.text || '')).join(' ') : ''

  if (Array.isArray(pageerr) && pageerr.length) {
    const isFlow = pageerr.some(e => /^FLOW:/.test(String(e.message || '')))
    if (isFlow) return { verdict: 'case', confidence: 'high', reasons: ['执行器中断：' + truncate(String(pageerr[0].message).replace(/^FLOW:\s*/, ''), 70)], counts }
    return { verdict: 'frontend', confidence: 'high', reasons: ['页面 JS 异常：' + truncate(pageerr[0].message, 60)], counts }
  }
  const five = net.filter(n => Number(n.status) >= 500)
  if (five.length) return { verdict: 'backend', confidence: 'high', reasons: [`${five.length} 个 5xx（${shortUrl(five[0].url)} ${five[0].status}）`], counts }
  const denied = net.filter(n => /无权|权限|0x00C0000D|未开通/i.test(String(n.message || '') + ' ' + String(n.bizCode || '')))
  if (denied.length) return { verdict: 'env', confidence: 'high', reasons: [`权限/配置拦截：${truncate(denied[0].message || denied[0].bizCode, 50)}`], counts }
  const closed = net.filter(n => /开放时间|闭馆|未开放/.test(String(n.message || '') + String(n.longMessage || '') + String(n.response || '')))
  if (closed.length) return { verdict: 'env', confidence: 'high', reasons: ['闭馆/未开放拦截：' + truncate(closed[0].longMessage || closed[0].message, 50)], counts }
  const envCodes = net.filter(n => ['0x00C00002', '0x00C0000D'].includes(String(n.bizCode || '')))
  if (envCodes.length) return { verdict: 'env', confidence: 'high', reasons: ['状态/权限类业务码 ' + envCodes[0].bizCode + '：' + truncate(envCodes[0].longMessage || envCodes[0].message, 50)], counts }
  const auth = net.filter(n => n.status === 401)
  if (auth.length) return { verdict: 'env', confidence: 'high', reasons: [`401 未登录/令牌失效（${shortUrl(auth[0].url)}）`], counts }
  const biz = net.filter(n => n.status === 200 && n.bizCode && String(n.bizCode) !== '0')
  if (biz.length) return { verdict: 'backend', confidence: 'medium', reasons: [`业务错误码 ${biz[0].bizCode}（${shortUrl(biz[0].url)}）`], counts }
  // 页面文本兜底（无接口错误但 UI 明确闭馆/无权限）
  if (/不在场馆开放时间|未开放|闭馆/.test(uiText)) return { verdict: 'env', confidence: 'medium', reasons: ['页面提示闭馆/未开放（无接口异常）'], counts }
  if (/没有该街区操作的权限|无权执行/.test(uiText)) return { verdict: 'env', confidence: 'medium', reasons: ['页面提示无权限（数据/配置缺失）'], counts }
  if (con.length) return { verdict: 'frontend', confidence: 'medium', reasons: [`控制台 ${con.length} 条错误（${truncate(con[0].text, 60)}）`], counts }
  return { verdict: 'unknown', confidence: 'low', reasons: ['暂无接口/控制台证据，需人工判断'], counts }
}
function shortUrl (u) { return String(u || '').replace(/^https?:\/\/[^/]+/, '').slice(0, 70) }
function truncate (s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s }

// ---- 代码定位（按需触发，不做全量索引）----
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'unpackage', 'coverage', '.cache'])
function searchCode (needle, exts, maxFiles) {
  const cfg = loadConfig()
  const roots = cfg.codeRoots || []
  const out = []
  let scanned = 0
  const limit = maxFiles || 12000
  function walk (dir, depth) {
    if (out.length >= 3 || scanned > limit || depth > 8) return
    let list
    try { list = fs.readdirSync(dir, { withFileTypes: true }) } catch (e) { return }
    for (const f of list) {
      if (out.length >= 3 || scanned > limit) return
      const fp = path.join(dir, f.name)
      if (f.isDirectory()) { if (!SKIP_DIRS.has(f.name) && !f.name.startsWith('.')) walk(fp, depth + 1); continue }
      if (!exts.some(x => f.name.endsWith(x))) continue
      scanned++
      try {
        const txt = fs.readFileSync(fp, 'utf8')
        const idx = txt.indexOf(needle)
        if (idx >= 0) {
          const line = txt.slice(0, idx).split('\n').length
          out.push({ file: fp, line, snippet: txt.slice(Math.max(0, idx - 60), idx + 120).replace(/\s+/g, ' ').trim() })
        }
      } catch (e) {}
    }
  }
  roots.forEach(r => { if (fs.existsSync(r)) walk(r, 0) })
  return out
}
function analyzeCode (runId) {
  const dir = path.join(RUNS, runId)
  const net = readJSON(path.join(dir, 'network.json'), []) || []
  const con = readJSON(path.join(dir, 'console.json'), []) || []
  const hints = []
  // 1) 接口 → 后端/前端 API 代码
  const suspects = net.filter(n => Number(n.status) >= 400 || (n.bizCode && String(n.bizCode) !== '0') || /开放时间|无权|权限/.test(String(n.message || '')))
  const seen = new Set()
  suspects.slice(0, 3).forEach(n => {
    let p = ''
    try { p = new URL(n.url, 'http://x').pathname } catch (e) { p = String(n.url || '') }
    const parts = p.split('/').filter(Boolean)
    const needle = parts.slice(-2).join('/')
    if (!needle || seen.has(needle)) return
    seen.add(needle)
    const cs = searchCode(needle, ['.cs', '.js', '.vue', '.ts'], 12000)
    cs.forEach(h => hints.push({ kind: /\.cs$/.test(h.file) ? 'backend' : 'frontend', file: h.file, line: h.line, why: '接口 ' + needle + ' 的实现位置', snippet: h.snippet }))
  })
  // 2) 控制台错误 → 前端源码位置
  con.filter(c => String(c.type).toLowerCase() === 'error').slice(0, 3).forEach(c => {
    const stack = String(c.stack || c.text || '')
    const m = stack.match(/([\w./-]+\.(?:vue|js|ts))(?::(\d+))?/)
    if (!m) return
    const base = m[1].split('/').pop()
    if (seen.has('fe:' + base)) return
    seen.add('fe:' + base)
    const hits = searchCode(base, ['.vue', '.js', '.ts'], 12000)
    hits.slice(0, 1).forEach(h => hints.push({ kind: 'frontend', file: h.file, line: h.line, why: '控制台错误堆栈指向 ' + base, snippet: truncate(c.text, 120) }))
  })
  return { hints: hints.slice(0, 6), generatedAt: new Date().toISOString() }
}
function buildTask (run, cases) {
  const lines = []
  lines.push('# 测试任务：' + run.suite)
  lines.push('')
  lines.push('- Run ID：`' + run.id + '`')
  lines.push('- 环境：' + run.env)
  lines.push('- 账号：' + (run.account || '默认'))
  lines.push('- 目标：' + (run.goal || '按用例执行并产出报告'))
  lines.push('')
  lines.push('## 用例')
  cases.forEach((c, i) => {
    lines.push(`${i + 1}. **${c.title}**（${c.id}）`)
    if (c.scenario) lines.push('   - 场景：' + c.scenario)
    ;(c.steps || []).forEach((s, j) => lines.push(`   - 步骤${j + 1}：识别「${s.target}」→ ${s.action} → 断言：${s.assert}`))
  })
  lines.push('')
  lines.push('## 执行要求')
  lines.push('1. 动态识别（按文本/可见性/角色），不使用硬编码坐标；保留真实加载与操作节奏。')
  lines.push('2. 采集证据：每步截图；关键流程录屏（webm）；尽量采集 network.json / console.json。')
  lines.push('3. 产出报告：在 `runs/' + run.id + '/` 下写 `manifest.json`，执行 `python tools/build_report.py --manifest runs/' + run.id + '/manifest.json --out runs/' + run.id + '`。')
  lines.push('4. 完成后回写状态：`PATCH /api/runs/' + run.id + '` body `{"status":"done"}`；失败可 `{"status":"failed"}`。')
  lines.push('5. 如能判定问题归属，写 `diagnosis.json` 或在页面诊断栏填写：frontend/backend/data/env/case。')
  lines.push('')
  lines.push('## 命令提示')
  lines.push('```')
  lines.push('node tools/record_playwright.mjs   # 真实录屏（按需修改 tokens/流程）')
  lines.push('python tools/build_report.py --manifest runs/' + run.id + '/manifest.json --out runs/' + run.id)
  lines.push('curl -X PATCH http://127.0.0.1:18090/api/runs/' + run.id + ' -H "Content-Type: application/json" -d "{\\"status\\":\\"done\\"}"')
  lines.push('```')
  return lines.join('\n')
}

ensureDirs()

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://' + HOST + ':' + PORT)
  let pathname
  try { pathname = decodeURIComponent(u.pathname) } catch (e) { pathname = u.pathname }

  try {
    // ---------- API: cases ----------
    if (pathname === '/api/cases' && req.method === 'GET') {
      return sendJSON(res, { cases: readJSON(CASES_FILE, []) })
    }
    if (pathname === '/api/cases' && req.method === 'POST') {
      const body = await readBody(req)
      const cases = readJSON(CASES_FILE, [])
      const id = body.id || ('c-' + Date.now().toString(36))
      const item = { id, title: body.title || '未命名用例', scenario: body.scenario || '', tags: body.tags || [], enabled: body.enabled !== false, moduleId: body.moduleId || '', subId: body.subId || '', steps: body.steps || [] }
      cases.push(item); writeJSON(CASES_FILE, cases); return sendJSON(res, item, 201)
    }
    const mc = pathname.match(/^\/api\/cases\/([^/]+)$/)
    if (mc) {
      const cases = readJSON(CASES_FILE, [])
      const idx = cases.findIndex(c => c.id === mc[1])
      if (idx < 0) return sendJSON(res, { error: 'case not found' }, 404)
      if (req.method === 'PATCH') {
        const body = await readBody(req)
        cases[idx] = Object.assign({}, cases[idx], body, { id: cases[idx].id })
        writeJSON(CASES_FILE, cases); return sendJSON(res, cases[idx])
      }
      if (req.method === 'DELETE') { cases.splice(idx, 1); writeJSON(CASES_FILE, cases); return sendJSON(res, { ok: true }) }
      if (req.method === 'GET') return sendJSON(res, cases[idx])
    }

    // ---------- API: envs / accounts（账号只返回是否已配置） ----------
    if (pathname === '/api/envs' && req.method === 'GET') return sendJSON(res, { envs: readJSON(ENVS_FILE, DEFAULT_ENVS) })
    if (pathname === '/api/envs' && req.method === 'POST') {
      const body = await readBody(req)
      if (!body || !Array.isArray(body.envs)) return sendJSON(res, { error: 'bad envs' }, 400)
      writeJSON(ENVS_FILE, body.envs)
      return sendJSON(res, { envs: body.envs })
    }
    if (pathname === '/api/accounts' && req.method === 'GET') {
      const acc = readJSON(ACCOUNTS_FILE, {})
      const masked = {}
      Object.keys(acc).forEach(envId => {
        masked[envId] = {}
        Object.keys(acc[envId] || {}).forEach(roleId => { masked[envId][roleId] = Boolean(acc[envId][roleId]) })
      })
      return sendJSON(res, { accounts: masked })
    }

    // ---------- API: taxonomy ----------
    if (pathname === '/api/taxonomy' && req.method === 'GET') {
      return sendJSON(res, readJSON(TAXONOMY_FILE, DEFAULT_TAXONOMY))
    }
    if (pathname === '/api/taxonomy' && req.method === 'POST') {
      const body = await readBody(req)
      if (!body || !Array.isArray(body.modules)) return sendJSON(res, { error: 'bad taxonomy' }, 400)
      writeJSON(TAXONOMY_FILE, body)
      return sendJSON(res, body)
    }

    // ---------- API: runs ----------
    if (pathname === '/api/runs' && req.method === 'GET') {
      return sendJSON(res, { generatedAt: new Date().toISOString(), runs: listRuns() })
    }
    if (pathname === '/api/runs' && req.method === 'POST') {
      const body = await readBody(req)
      const cases = readJSON(CASES_FILE, [])
      const picked = (body.caseIds || []).map(id => cases.find(c => c.id === id)).filter(Boolean)
      if (!picked.length) return sendJSON(res, { error: '请选择至少一个用例' }, 400)
      const now = new Date()
      const pad = n => String(n).padStart(2, '0')
      const id = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}-${slug(picked.length > 1 ? 'batch' : picked[0].title)}`
      const dir = path.join(RUNS, id)
      if (fs.existsSync(dir)) return sendJSON(res, { error: 'run id 已存在，请稍后重试' }, 409)
      fs.mkdirSync(dir, { recursive: true })
      const steps = picked.reduce((n, c) => n + (c.steps || []).length, 0)
      const envs = readJSON(ENVS_FILE, DEFAULT_ENVS)
      const envDef = envs.find(e => e.id === body.envId)
      const roleDef = envDef && (envDef.roles || []).find(r => r.id === body.roleId)
      const envLabel = envDef ? envDef.name + (roleDef ? ' · ' + roleDef.name : '') : (body.env || '未指定')
      const run = {
        id,
        suite: body.suite || (picked.length > 1 ? `批量任务（${picked.length} 个用例）` : picked[0].title),
        env: envLabel,
        envId: body.envId || '',
        roleId: body.roleId || '',
        account: body.account || '',
        goal: body.goal || '',
        caseIds: picked.map(c => c.id),
        status: 'pending',
        startTime: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
        duration: '-',
        steps,
        passed: 0,
        failed: 0,
        blocked: 0,
        verdict: '',
        notes: body.note || '任务已生成，等待执行回写',
        report: 'index.html',
        createdAt: now.toISOString()
      }
      writeJSON(path.join(dir, 'meta.json'), run)
      fs.writeFileSync(path.join(dir, 'task.md'), buildTask(run, picked), 'utf8')
      return sendJSON(res, run, 201)
    }
    const mr = pathname.match(/^\/api\/runs\/([^/]+)(?:\/(diagnosis|evidence|task|analyze))?$/)
    if (mr) {
      const runId = mr[1]; const sub = mr[2]
      const dir = path.join(RUNS, runId)
      if (!fs.existsSync(dir)) return sendJSON(res, { error: 'run not found' }, 404)
      const meta = readJSON(path.join(dir, 'meta.json'), { id: runId })
      if (!sub) {
        if (req.method === 'GET') {
          return sendJSON(res, {
            run: Object.assign({}, meta, {
              hasReport: fs.existsSync(path.join(dir, 'index.html')),
              hasTask: fs.existsSync(path.join(dir, 'task.md')),
              hasDiagnosis: fs.existsSync(path.join(dir, 'diagnosis.json')),
              status: meta.status || 'done'
            }),
            diagnosis: readJSON(path.join(dir, 'diagnosis.json'), null),
            analysis: readJSON(path.join(dir, 'analysis.json'), null),
            evidence: listEvidence(runId),
            suggestion: suggestVerdict(runId)
          })
        }
        if (req.method === 'PATCH') {
          const body = await readBody(req)
          const next = Object.assign({}, meta, body, { id: runId })
          writeJSON(path.join(dir, 'meta.json'), next)
          return sendJSON(res, next)
        }
      }
      if (sub === 'evidence' && req.method === 'GET') return sendJSON(res, { evidence: listEvidence(runId) })
      if (sub === 'analyze') {
        if (req.method === 'GET') return sendJSON(res, readJSON(path.join(dir, 'analysis.json'), null) || { hints: [] })
        if (req.method === 'POST') {
          const a = analyzeCode(runId)
          writeJSON(path.join(dir, 'analysis.json'), a)
          return sendJSON(res, a)
        }
      }
      if (sub === 'task' && req.method === 'GET') return sendFile(res, path.join(dir, 'task.md'))
      if (sub === 'diagnosis') {
        if (req.method === 'GET') return sendJSON(res, readJSON(path.join(dir, 'diagnosis.json'), null) || {})
        if (req.method === 'POST') {
          const body = await readBody(req)
          const diag = {
            verdict: body.verdict || 'unknown',
            stepIndex: body.stepIndex == null ? null : Number(body.stepIndex),
            note: body.note || '',
            evidence: body.evidence || [],
            suggested: suggestVerdict(runId),
            by: body.by || 'operator',
            at: new Date().toISOString()
          }
          writeJSON(path.join(dir, 'diagnosis.json'), diag)
          return sendJSON(res, diag)
        }
      }
    }

    // ---------- 静态页面/资源 ----------
    if (pathname === '/' || pathname === '/index.html') return sendFile(res, path.join(PUB, 'index.html'))
    if (!pathname.startsWith('/api/') && !pathname.startsWith('/report/')) {
      const fp = safeJoin(PUB, pathname.replace(/^\/+/, ''))
      if (fp && fs.existsSync(fp) && fs.statSync(fp).isFile()) return sendFile(res, fp)
    }
    if (pathname === '/health') return sendJSON(res, { ok: true })

    // ---------- 报告 ----------
    const m = pathname.match(/^\/report\/([^/]+)(?:\/(.*))?$/)
    if (m && m[2] === undefined) {
      res.writeHead(301, { Location: '/report/' + m[1] + '/' + (u.search || '') })
      return res.end()
    }
    if (m) {
      const runDir = path.join(RUNS, m[1])
      if (!fs.existsSync(runDir)) { res.writeHead(404); return res.end('Run Not Found') }
      const fp = safeJoin(runDir, m[2] || 'index.html')
      if (!fp) { res.writeHead(400); return res.end('Bad Path') }
      return sendFile(res, fp)
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not Found')
  } catch (e) {
    sendJSON(res, { error: String(e && e.message ? e.message : e) }, 500)
  }
})

server.listen(PORT, HOST, () => {
  console.log('[street-test-console] listening on ' + HOST + ':' + PORT)
  const nets = os.networkInterfaces()
  const lan = []
  Object.values(nets).forEach(list => (list || []).forEach(n => {
    if (n && n.family === 'IPv4' && !n.internal) lan.push(n.address)
  }))
  console.log('[street-test-console] 本机访问: http://127.0.0.1:' + PORT)
  if (lan.length) lan.forEach(ip => console.log('[street-test-console] 局域网访问: http://' + ip + ':' + PORT))
  console.log('[street-test-console] runs dir: ' + RUNS)
})
