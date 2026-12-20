//dry run: 依技能 references/e2e-setup-contract.md 之「最小可執行骨架」建立 (核心契約 C1/C2/C6/C7/C8/C9/C10/C11/C13/C14)
//位置: test/tools/ (輔助工具不帶 .test., 免被 runner 抓成測試檔); 測試檔在 test/ 一層
import { spawn, execSync } from 'child_process'
import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import wpw from 'w-playwright'
import reserveE2ePorts from 'w-package-tools-e2e/src/reserveE2ePorts.mjs'
import resolveE2ePort from 'w-package-tools-e2e/src/resolveE2ePort.mjs'
import chromiumLaunchArgs from 'w-package-tools-e2e/src/chromiumLaunchArgs.mjs'   //確定性渲染旗標組取自套件, 不手寫(項目與增減以套件為準, 見技能 references/capture-stability.md〈確定性渲染〉); 骨架無橋接檔 e2eLib.mjs 故直接匯入, 正式專案經橋接檔轉出

const __dir = path.dirname(fileURLToPath(import.meta.url))   //test/tools
export const projRoot = path.join(__dir, '..', '..')           //專案根: 本模組位於 test/tools/, 上兩層
export const testDir = path.join(projRoot, 'test')             //test/pics, test/_tmp 由此衍生, 不用 __dir
const isWin = process.platform === 'win32'

//C14 端點: 基準埠寫死; 保留後取實際埠(被占用時整組移位, 技能 SKILL.md §9.1)
const BASE_PORT = 18090
const reservation = reserveE2ePorts([BASE_PORT])
const PORT = resolveE2ePort(BASE_PORT)
export const baseUrl = `http://127.0.0.1:${PORT}`

//C13 regen 旗標 (mocha 模式)
export const REGEN = process.argv.includes('--baseline') || process.env.E2E_REGEN === '1'
if (REGEN && (process.env.E2E_BARE || process.env.E2E_DIAG)) {
    throw new Error('拒絕在診斷 env 下寫入正式 baseline')
}

//C1 瀏覽器取得與啟動 (啟動唯一出口, 經 w-playwright)
//取得集中於此: 測試檔之 before 呼叫 ensureBrowser(), 時限掛 BROWSER_HOOK_TIMEOUT_MS(可能遇首次下載, 不沿用 --timeout)
//案內啟動不自動下載(autoInstall: false): 瀏覽器尚未安裝時, 漏接取得點者以 E_BROWSER_MISSING 失敗; 取不到即失敗, 不 skip
export const BROWSER_HOOK_TIMEOUT_MS = wpw.LAUNCH_HOOK_TIMEOUT_MS   //w-playwright 依其下載預算推得之 before 時限
export async function ensureBrowser() {
    await wpw.ensureChromium()                                       //受管 headless shell, 已安裝者不重複下載
}
//w-playwright 未給 --lang 時補主機系統語系(影響 sans-serif 等 generic 字族之選字); 套件之旗標組已含 --lang=zh-TW, 不隨主機而變
export async function launchBrowser() {
    return await wpw.launchChromium({ headless: true, autoInstall: false, args: [...chromiumLaunchArgs] })
}

//C2 server lifecycle
let spawned = []
let backendReady = null   //一次性狀態存 Promise: 首次失敗之後同樣失敗, 不默默略過
function httpOk(url, timeoutMs = 2500) {
    return new Promise((resolve) => {
        const req = http.get(url, (res) => {
            let s = ''
            res.on('data', (d) => { s += d })
            res.on('end', () => { resolve(res.statusCode === 200 && s.includes('"project":"e2e-dryrun"')) }) //health 回專案識別, reuse 才不會認錯服務
        })
        req.on('error', () => resolve(false))
        req.setTimeout(timeoutMs, () => { req.destroy(); resolve(false) })
    })
}
async function waitPort(url, label, timeoutMs = 30000) {
    const t0 = Date.now()
    while (Date.now() - t0 < timeoutMs) {
        if (await httpOk(url)) return
        await new Promise((r) => setTimeout(r, 300))
    }
    throw new Error(`等待 ${label} (${url}) 逾時 ${timeoutMs}ms`)
}
function spawnSrv(name, cmd, args, opts = {}) {
    const child = spawn(cmd, args, { cwd: projRoot, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, ...opts })
    child.stdout.on('data', () => {})
    child.stderr.on('data', () => {})
    spawned.push({ name, child })
    return child
}
async function ensureBackend() {
    if (await httpOk(`${baseUrl}/health`)) {   //保留後已有回應而非本行程啟動 = 他人占走: 不沿用(手動指定位移者沿用)
        if (reservation.source === 'auto') throw new Error(`port ${PORT} 於保留後被他人占用, 不沿用; 重跑即重選埠`)
        return
    }
    spawnSrv('backend', 'node', ['srv.mjs', String(PORT)])
    await waitPort(`${baseUrl}/health`, 'dryrun backend')
}
export function startServersOnce() {
    backendReady = backendReady || ensureBackend()
    return backendReady
}
export function cleanup() {
    //同步殺 (exit handler 內非同步 spawn 不會被等待)
    for (const { child } of spawned) {
        try {
            if (isWin) execSync(`taskkill /F /T /PID ${child.pid}`, { stdio: 'ignore', windowsHide: true })
            else child.kill('SIGKILL')
        }
        catch (e) {}
    }
    spawned = []
}
if (typeof globalThis.after === 'function') {
    globalThis.after(function() { this.timeout(20000); cleanup() })
}
process.on('exit', cleanup)
process.on('SIGINT', () => { cleanup(); process.exit(130) })
process.on('SIGTERM', () => { cleanup(); process.exit(143) })

//C5 進站 (本 fixture 無登入; 等 window.ready)
export async function openApp(browser, opts = {}) {
    const context = await browser.newContext({ viewport: { width: 1000, height: 600 }, ...opts })
    const page = await context.newPage()
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForFunction(() => window.ready === true, null, { timeout: 10000 })
    return page
}
export async function setLang(page, lang) {
    if (lang !== 'eng') await page.evaluate((l) => window.setLang(l), lang) //setup 例外: 語系切換為前置狀態
    await page.waitForTimeout(300) //eng 亦等量 settle
}

//C11 偵測 driven 等待
export async function waitUntilExist(page, label, fn, opts = {}) {
    const { timeout = 15000, arg = null } = opts
    try { await page.waitForFunction(fn, arg, { timeout }) }
    catch (err) { throw new Error(`waitUntilExist 超過 ${timeout}ms 仍找不到「${label}」`) }
}

//C10 真人輸入 Pattern D
export async function typeIntoInput(page, locator, value) {
    await locator.waitFor({ state: 'visible', timeout: 5000 })
    await page.waitForTimeout(300)
    for (let attempt = 1; attempt <= 3; attempt++) {
        await locator.click()
        await page.waitForFunction((el) => document.activeElement === el, await locator.elementHandle(), { timeout: 3000 })
        const cur = await locator.inputValue()
        if (cur) { await page.keyboard.press('End'); for (let k = 0; k < cur.length + 2; k++) await page.keyboard.press('Backspace') }
        await page.keyboard.insertText(value)
        await page.waitForTimeout(100)
        if ((await locator.inputValue()) === value) return
        await page.waitForTimeout(300)
    }
    throw new Error('typeIntoInput 3 次仍漏字')
}

//C8 遮罩
export async function maskRegions(buf, rects, color = { r: 0, g: 0, b: 0 }) {
    const composite = rects.filter((r) => r.w > 0 && r.h > 0).map((r) => ({
        input: { create: { width: Math.max(1, Math.round(r.w)), height: Math.max(1, Math.round(r.h)), channels: 3, background: color } },
        left: Math.max(0, Math.round(r.x)), top: Math.max(0, Math.round(r.y)),
    }))
    return composite.length ? await sharp(buf).composite(composite).png().toBuffer() : buf
}

//C6 captureStable (本 fixture 無 WDrawer/ag-grid, 保留通用步驟; CSS 動畫由 animations:'disabled' 凍結)
export async function captureStable(page, opts = {}) {
    const { maxRetries = 8, intervalMs = 200, initialWaitMs = 600, strict = false } = opts
    const shotOpts = { fullPage: true, animations: 'disabled' }
    await page.mouse.move(0, 0)
    await page.waitForTimeout(initialWaitMs)
    await page.evaluate(() => { document.querySelectorAll('svg').forEach((s) => { try { s.pauseAnimations(); s.setCurrentTime(0) } catch (e) {} }) })
    await page.evaluate(() => document.fonts && document.fonts.ready)
    let prev = await page.screenshot(shotOpts)
    for (let i = 0; i < maxRetries; i++) {
        await page.waitForTimeout(intervalMs)
        const curr = await page.screenshot(shotOpts)
        if (curr.equals(prev)) return curr
        prev = curr
    }
    if (strict) throw new Error(`captureStable ${maxRetries} 次仍未 settle (regen 拒絕寫入未穩定畫面)`)
    return prev
}

//C7 紅框後合成
async function resolveRects(page, items) {
    const rects = []
    for (const it of items) {
        if (it && typeof it.boundingBox === 'function') {
            const bb = await it.first().boundingBox()
            if (bb) rects.push(bb)
        }
        else {
            const r = await page.evaluate((s) => {
                const e = document.querySelector(s)
                if (!e) return null
                const rc = e.getBoundingClientRect()
                return { x: rc.left, y: rc.top, width: rc.width, height: rc.height }
            }, it)
            if (r) rects.push(r)
        }
    }
    return rects
}
export async function captureStableWithBox(page, target, opts = {}) {
    const items = Array.isArray(target) ? target : [target]
    await page.mouse.move(0, 0)
    const rects = await resolveRects(page, items)
    if (!opts.allowNoBox && !rects.some((r) => r.width > 0 && r.height > 0)) throw new Error(`captureStableWithBox: 紅框目標皆找不到或尺寸為 0 (${items.map(String).join(' | ')})`)   //不回無框圖(技能 §7.3-7)
    const env = await page.evaluate(() => ({ vw: innerWidth, vh: innerHeight, sx: scrollX, sy: scrollY }))
    let buf = await captureStable(page, opts)
    if (opts.mask) {
        const mrs = await resolveRects(page, opts.mask)
        buf = await maskRegions(buf, mrs.map((r) => ({ x: r.x + env.sx, y: r.y + env.sy, w: r.width, h: r.height })))
    }
    if (rects.length > 0) {
        const M = 3
        const left = Math.min(...rects.map((r) => r.x)) + env.sx, top = Math.min(...rects.map((r) => r.y)) + env.sy
        const right = Math.max(...rects.map((r) => r.x + r.width)) + env.sx, bottom = Math.max(...rects.map((r) => r.y + r.height)) + env.sy
        const bl = Math.max(env.sx + M, left - 6), bt = Math.max(env.sy + M, top - 6)
        const br = Math.min(env.sx + env.vw - M, right + 6), bb = Math.min(env.sy + env.vh - M, bottom + 6)
        if (br - bl <= 5 || bb - bt <= 5) { if (!opts.allowNoBox) throw new Error(`captureStableWithBox: 框夾邊後過小, 目標可能在畫面外`); return buf }
        const meta = await sharp(buf).metadata()
        const svg = `<svg width="${meta.width}" height="${meta.height}" xmlns="http://www.w3.org/2000/svg"><rect x="${bl + 2.5}" y="${bt + 2.5}" width="${br - bl - 5}" height="${bb - bt - 5}" fill="none" stroke="#f26" stroke-width="5" rx="4" ry="4"/></svg>`
        buf = await sharp(buf).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).png().toBuffer()
    }
    return buf
}

//C13 產製寫檔(只由案例於全部斷言通過後呼叫)
export function writeBaseline(buf, baselinePath) {
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true })
    fs.writeFileSync(baselinePath, buf)
    console.log('wrote', baselinePath, buf.length, 'bytes')
}
//C9 比對(只比對, 不寫檔)
export function assertBaselineMatch(buf, baselinePath, label, opts = {}) {
    const { maxDiffPixels = 100, threshold = 0.1 } = opts
    if (!fs.existsSync(baselinePath)) throw new Error(`標準圖不存在: ${baselinePath} (請先執行對應 e2e --baseline 產製)`)
    const baselineBuf = fs.readFileSync(baselinePath)
    const cap = PNG.sync.read(buf), base = PNG.sync.read(baselineBuf)
    const dump = (diffPng) => {
        const dir = path.join(projRoot, 'testPending')
        fs.mkdirSync(dir, { recursive: true })
        const safe = (label || path.basename(baselinePath, '.png')).replace(/[^\w.-]/g, '_')
        let stem = path.join(dir, `${safe}__${new Date().toISOString().replace(/[:.]/g, '-')}`), n = 0
        while (fs.existsSync(`${stem}__capture.png`)) stem = `${stem}-${++n}`
        fs.writeFileSync(`${stem}__capture.png`, buf)
        fs.writeFileSync(`${stem}__baseline.png`, baselineBuf)
        if (diffPng) fs.writeFileSync(`${stem}__diff.png`, PNG.sync.write(diffPng))
        return stem
    }
    if (cap.width !== base.width || cap.height !== base.height) {
        const s = dump(null)
        throw new Error(`${label}: 尺寸不同 ${cap.width}x${cap.height} vs ${base.width}x${base.height}, 證據 ${s}`)
    }
    const diff = new PNG({ width: cap.width, height: cap.height })
    const numDiff = pixelmatch(cap.data, base.data, diff.data, cap.width, cap.height, { threshold, includeAA: false })
    if (numDiff > maxDiffPixels) {
        const s = dump(diff)
        throw new Error(`${label}: 差異像素 ${numDiff} > ${maxDiffPixels}, 證據 ${s}__{capture,baseline,diff}.png`)
    }
}
