import fs from 'node:fs'
import path from 'node:path'
// 帧目录走环境变量 FRAMES_BASE，默认取当前目录下 video-work
const vdir = process.env.FRAMES_BASE || path.join(process.cwd(), 'video-work')
const framesDir = vdir + '/frames'
const files = fs.readdirSync(framesDir).filter(f => /^f\d+\.png$/.test(f)).sort()
const b64s = files.map(f => 'data:image/png;base64,' + fs.readFileSync(framesDir + '/' + f).toString('base64'))

const task = await taskSpace('街区核销验证')
let pages = await task.pages(); for (let i = 0; i < pages.length - 1; i++) { try { await pages[i].close() } catch (e) {} }
pages = await task.pages(); const page = pages[pages.length - 1]
await page.goto('http://127.0.0.1:18090/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {})

const dataUrl = await page.evaluate(async (imgs) => {
  const c = document.createElement('canvas'); c.width = 390; c.height = 844
  const ctx = c.getContext('2d')
  const stream = c.captureStream(30)
  let mime = 'video/webm;codecs=vp8'
  if (!window.MediaRecorder) throw new Error('no MediaRecorder')
  if (MediaRecorder.isTypeSupported && !MediaRecorder.isTypeSupported(mime)) mime = 'video/webm'
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1500000 })
  const chunks = []
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data) }
  const done = new Promise((resolve, reject) => { rec.onstop = () => { try { const blob = new Blob(chunks, { type: 'video/webm' }); const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = reject; fr.readAsDataURL(blob) } catch (e) { reject(e) } } })
  rec.start(200)
  for (const src of imgs) {
    await new Promise((res, rej) => { const im = new Image(); im.onload = () => { ctx.drawImage(im, 0, 0, 390, 844); res() }; im.onerror = rej; im.src = src })
    await new Promise(r => setTimeout(r, 350))
  }
  await new Promise(r => setTimeout(r, 500))
  rec.stop()
  return await done
}, b64s)

const b64 = String(dataUrl).replace(/^data:video\/[^;]+;base64,/, '')
fs.writeFileSync(vdir + '/flow.webm', Buffer.from(b64, 'base64'))
console.log(JSON.stringify({ frames: files.length, webmBytes: fs.statSync(vdir + '/flow.webm').size }))
