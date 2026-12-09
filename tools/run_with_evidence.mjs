/**
 * 证据采集执行器（试运行）
 * 用法： node tools/run_with_evidence.mjs --run <runId> [--flow closed|browse|venue]
 * 产出： runs/<runId>/{network.json,console.json,requestfailed.json,pageerrors.json,steps.json,step-*.png}
 * 依赖： playwright-core + chromium；账号令牌放 data/accounts.json（student/teacher/admin）
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const pwPath = process.env.PLAYWRIGHT_CORE || 'playwright-core'
const CHROME = process.env.CHROME_PATH || undefined
const { chromium } = require(pwPath)

const args = {}
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1]
const runId = args.run
const flow = args.flow || 'closed'
if (!runId) { console.error('缺少 --run <runId>'); process.exit(1) }
const runDir = path.join(ROOT, 'runs', runId)
if (!fs.existsSync(runDir)) { console.error('run 不存在: ' + runDir); process.exit(1) }

const envId = args.env || 'student'
const roleId = args.role || 'student'
const ENVS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'envs.json'), 'utf8'))
const envDef = ENVS.find(e => e.id === envId)
if (!envDef) { console.error('env 不存在: ' + envId); process.exit(1) }
const accounts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'accounts.json'), 'utf8'))
const token = (accounts[envId] || {})[roleId]
if (!token) { console.error('角色令牌未配置: ' + envId + '/' + roleId); process.exit(1) }
const NET = []; const CON = []; const FAILED = []; const PAGEERR = []
const steps = []
const BASE = envDef.baseUrl
const VENUE = '5886ca94-cb60-47d8-bd84-fe90c8a3b0d0'
const sleep = ms => new Promise(r => setTimeout(r, ms))

function pushNet (r) {
  try {
    const u = r.url()
    if (!/\/api\//.test(u) || !/street-gateway|127\.0\.0\.1:1808\d/.test(u)) return
    const item = { url: u, method: r.request().method(), status: r.status(), ts: Date.now() }
    NET.push(item)
    r.text().then(txt => {
      try {
        const j = JSON.parse(txt)
        const err = j.ResponseError || j.responseError
        if (err) { item.message = err.ShortMessage || err.Message || ''; item.longMessage = err.LongMessage || ''; item.messageKey = err.MessageKey || ''; item.bizCode = err.Code || '' }
        item.response = txt.slice(0, 800)
      } catch (e) { item.response = txt.slice(0, 300) }
    }).catch(() => {})
  } catch (e) {}
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
page.on('response', pushNet)
page.on('requestfailed', req => { if (/street-gateway|127\.0\.0\.1:1808\d/.test(req.url())) FAILED.push({ url: req.url(), error: (req.failure() || {}).errorText || 'failed' }) })
page.on('console', msg => { if (['error', 'warning'].includes(msg.type())) CON.push({ type: msg.type(), text: msg.text(), location: msg.location() }) })
page.on('pageerror', err => PAGEERR.push({ message: err.message, stack: String(err.stack || '').slice(0, 1200) }))

async function shot (name) {
  const file = 'step-' + (steps.length + 1) + '.png'
  await page.screenshot({ path: path.join(runDir, file) }).catch(() => {})
  const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 600)).catch(() => '')
  steps.push({ name, file, text })
}

try {
  if (flow === 'closed') {
    await page.goto(BASE + '/index.html#/loginSucc?jwtToken=' + token + '&schoolCode=10086&url=%2F', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#app'); await sleep(900)
    await page.goto(BASE + '/index.html#/streetExperience/venue/' + VENUE, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.street-venue__item-title'); await sleep(800); await shot('场馆商品页')
    await page.evaluate(() => { const li = [...document.querySelectorAll('.street-venue__item')].find(x => { const n = x.querySelector('.street-venue__item-title'); return n && n.innerText.trim() === '摇摇乐' }); const b = li && li.querySelector('.street-venue__action'); if (b) b.click() })
    await page.waitForSelector('.street-confirm__submit'); await sleep(700); await shot('确认支付')
    await page.evaluate(() => document.querySelector('.street-confirm__submit').click())
    await Promise.race([
      page.waitForSelector('.street-confirm__error', { timeout: 15000 }).catch(() => null),
      page.waitForResponse(r => r.url().includes('/order/create'), { timeout: 15000 }).catch(() => null)
    ])
    await sleep(600); await shot('提交结果')
    await sleep(300)
  } else if (flow === 'browse') {
    await page.goto(BASE + '/index.html#/loginSucc?jwtToken=' + token + '&schoolCode=10086&url=%2F', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#app'); await sleep(900)
    for (const [p, n] of [['/streetExperience/home', '逛街区'], ['/streetExperience/venue/' + VENUE, '场馆详情'], ['/streetExperience/mine/ledger', '钱包明细']]) {
      await page.goto(BASE + '/index.html#' + p, { waitUntil: 'domcontentloaded' }); await sleep(1800); await shot(n)
    }
  } else {
    console.log('未知 flow: ' + flow)
  }
} catch (e) { PAGEERR.push({ message: 'FLOW: ' + String(e), stack: '' }) }

const fsout = {
  'network.json': NET,
  'console.json': CON,
  'requestfailed.json': FAILED,
  'pageerrors.json': PAGEERR,
  'steps.json': steps
}
for (const [name, data] of Object.entries(fsout)) fs.writeFileSync(path.join(runDir, name), JSON.stringify(data, null, 2), 'utf8')

// 回写状态
try {
  await fetch('http://127.0.0.1:18090/api/runs/' + encodeURIComponent(runId), {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'done', steps: steps.length, notes: '证据已采集（' + flow + '）；见 network/console/steps' })
  })
} catch (e) {}

await ctx.close(); await browser.close()
console.log(JSON.stringify({ runId, flow, steps: steps.length, network: NET.length, console: CON.length, requestfailed: FAILED.length, pageerrors: PAGEERR.length }))
