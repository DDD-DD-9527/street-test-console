import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
// 依赖与外链路径全部走环境变量，避免把本机目录带进仓库：
//   PLAYWRIGHT_CORE  playwright-core 包路径（也可直接 npm i playwright-core 后留空）
//   CHROME_PATH      浏览器可执行文件
//   VIDEO_BASE       录屏工作目录（需含 tokens.json）
const pwPath = process.env.PLAYWRIGHT_CORE || 'playwright-core'
const { chromium } = require(pwPath)

const base = process.env.VIDEO_BASE || path.join(process.cwd(), 'runs', 'video-work')
const cfg = JSON.parse(fs.readFileSync(base + '/tokens.json', 'utf8'))
const VENUE = process.env.VENUE_ID || '5886ca94-cb60-47d8-bd84-fe90c8a3b0d0'
const CHROME = process.env.CHROME_PATH || undefined
const vidDir = base + '/realvideo'
fs.mkdirSync(vidDir, { recursive: true })
for (const f of fs.readdirSync(vidDir)) { try { fs.unlinkSync(vidDir + '/' + f) } catch (e) {} }

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, recordVideo: { dir: vidDir, size: { width: 390, height: 844 } } })
const page = await ctx.newPage()
page.setDefaultTimeout(30000)

const sleep = ms => new Promise(r => setTimeout(r, ms))
let ok = true
try {
  // student login (recorded)
  await page.goto('http://127.0.0.1:18080/index.html#/loginSucc?jwtToken=' + cfg.student + '&schoolCode=10086&url=%2F', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#app'); await sleep(800)
  await page.goto('http://127.0.0.1:18080/index.html#/streetExperience/home', { waitUntil: 'domcontentloaded' }); await sleep(1500)
  await page.goto('http://127.0.0.1:18080/index.html#/streetExperience/venue/' + VENUE, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.street-venue__item-title'); await sleep(800)
  await page.evaluate(() => { const li = [...document.querySelectorAll('.street-venue__item')].find(x => { const n = x.querySelector('.street-venue__item-title'); return n && n.innerText.trim() === '摇摇乐' }); const b = li && li.querySelector('.street-venue__action'); if (b) b.click() })
  await page.waitForSelector('.street-confirm__submit'); await sleep(1000)
  await page.evaluate(() => document.querySelector('.street-confirm__submit').click())
  await page.waitForSelector('.street-confirm__success'); await sleep(1200)
  await page.goto('http://127.0.0.1:18080/index.html#/streetExperience/mine/orders', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.street-my-orders__card'); await sleep(1000)
  // teacher login (recorded continuous)
  await page.goto('http://127.0.0.1:18081/index.html#/loginSucc?jwtToken=' + cfg.teacher + '&schoolCode=10086&url=%2F', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#app'); await sleep(900)
  await page.goto('http://127.0.0.1:18081/index.html#/education/streetExperience/verify', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.street-verify__action', { timeout: 30000 }); await sleep(1000)
  await page.evaluate(() => document.querySelector('.street-verify__action').click())
  await sleep(1500)
  await page.evaluate(() => { const d = [...document.querySelectorAll('button,.weui-dialog__btn')].find(b => /确定|确认/.test(b.textContent) && b.offsetParent !== null); if (d) d.click() })
  await sleep(2500)
} catch (e) { ok = false; console.log('FLOW_ERR ' + String(e).slice(0, 300)) }

const video = page.video()
await ctx.close()
const p = await video.path()
await browser.close()
const dst = base + '/flow-real.webm'
fs.copyFileSync(p, dst)
console.log(JSON.stringify({ ok, src: p, dst, bytes: fs.statSync(dst).size }))
