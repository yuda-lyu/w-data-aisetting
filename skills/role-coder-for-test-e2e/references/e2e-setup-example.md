# e2e 最小可用範例：橋接檔、setup、測試檔

**何時讀**：新建 e2e，或專案尚未有 setup、產製入口時。各行為之要求與陷阱見 `e2e-setup-contract.md`。

瀏覽器之取得與啟動一律經 `w-playwright`。

```js
//test/tools/e2eLib.mjs
//唯一直接引用 w-package-tools-e2e/src/ 之檔; 缺什麼補一行轉出
export { default as launchBrowserBase } from 'w-package-tools-e2e/src/launchBrowser.mjs'
export { default as reserveE2ePorts } from 'w-package-tools-e2e/src/reserveE2ePorts.mjs'
export { default as resolveE2ePort } from 'w-package-tools-e2e/src/resolveE2ePort.mjs'
export { default as createServiceManager } from 'w-package-tools-e2e/src/createServiceManager.mjs'
export { default as registerCleanupHooks } from 'w-package-tools-e2e/src/registerCleanupHooks.mjs'
export { default as openCasePage } from 'w-package-tools-e2e/src/openCasePage.mjs'
export { default as captureStableWithBox } from 'w-package-tools-e2e/src/captureStableWithBox.mjs'
export { default as stepShots } from 'w-package-tools-e2e/src/stepShots.mjs'
export { default as typeIntoInput } from 'w-package-tools-e2e/src/typeIntoInput.mjs'
export { default as waitUntilExist } from 'w-package-tools-e2e/src/waitUntilExist.mjs'
export { default as runBaselineCase } from 'w-package-tools-e2e/src/runBaselineCase.mjs'
export { default as createBaselineGate } from 'w-package-tools-e2e/src/createBaselineGate.mjs'
export { default as getE2eMode } from 'w-package-tools-e2e/src/getE2eMode.mjs'
```

```js
//test/tools/e2e-setup.mjs
import { spawn } from 'child_process'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import wpw from 'w-playwright'
import * as lib from './e2eLib.mjs'

export const projRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const BACKEND = 11006, FRONTEND = 8090                 //基準埠: 寫死、>= 8000、記入映射表
lib.reserveE2ePorts([BACKEND, FRONTEND], { root: projRoot })   //必須最先; 被占用時整組換埠
export const apiBaseUrl = `http://127.0.0.1:${lib.resolveE2ePort(BACKEND)}`
export const baseUrl = `http://127.0.0.1:${lib.resolveE2ePort(FRONTEND)}`

let sm = lib.createServiceManager({
    services: [
        { name: 'backend', port: BACKEND, spawn: ({ args, env, port }) => spawn('node', ['srv.mjs', '--port', String(port), ...args], { cwd: projRoot, stdio: 'ignore', env, windowsHide: true }) },
        { name: 'frontend', port: FRONTEND, readyTimeoutMs: 180000, spawn: ({ env, port }) => spawn('npm', ['run', 'serve', '--', '--port', String(port)], { cwd: projRoot, stdio: 'ignore', env, shell: true, windowsHide: true }) },
    ],
})
export const startServersOnce = sm.startServersOnce, restart = sm.restart, cleanup = sm.cleanup
lib.registerCleanupHooks(cleanup)                      //mocha root after ＋ exit、SIGINT、SIGTERM

export const BROWSER_HOOK_TIMEOUT_MS = wpw.LAUNCH_HOOK_TIMEOUT_MS
export const ensureBrowser = () => wpw.ensureChromium({ installDeps: true })
export const launchBrowser = (o) => lib.launchBrowserBase({ ...o, autoInstall: false, installDeps: false })
export const openPage = (browser) => lib.openCasePage(browser, { contextOptions: { viewport: { width: 1440, height: 900 }, locale: 'zh-TW', timezoneId: 'Asia/Taipei' } })
export const shot = (page, target, o) => lib.captureStableWithBox(page, target, { settle: [], ...o })   //專案之 settle 掛鉤放這裡
export const { stepShots, typeIntoInput, waitUntilExist, runBaselineCase, createBaselineGate, getE2eMode } = lib
```

```js
//test/e2e-items.test.mjs
import assert from 'assert'
import * as s from './tools/e2e-setup.mjs'

const langs = ['cht', 'eng'], MODE = s.getE2eMode()    //--baseline 與診斷環境變數並存即拋錯
const pathOf = (lang, key) => `test/pics/items/items-${lang}-${key}.png`

async function runAdd(page, lang) {
    await page.goto(`${s.baseUrl}/?lang=${lang}`)
    await s.waitUntilExist(page, '新增鈕', () => !!document.querySelector('#add'))
    const r = await s.stepShots(page, {
        capture: s.shot, before: '#add',
        act: () => page.locator('#add').click(),
        ready: () => s.waitUntilExist(page, '新列', () => document.querySelectorAll('.row').length === 1),
        after: '.row',
    })
    assert.strictEqual(await page.locator('.row').count(), 1)   //語意斷言當場做
    return { 'E2E-001-1-add': r.before, 'E2E-001-2-added': r.after }
}
const cases = [{ name: 'E2E-001', title: 'E2E-001 新增一筆', run: runAdd, stages: ['E2E-001-1-add', 'E2E-001-2-added'] }]
const runCase = (mode, lang, c, extra) => s.runBaselineCase({
    mode, lang, name: c.name, run: c.run, stages: c.stages, compareOnly: !!c.compareOnly, pathOf,
    launch: s.launchBrowser, openPage: s.openPage,
    prepare: async () => { /* 重置資料庫 */ },
    verify: async () => { /* 直接查資料庫驗不變式 */ },
    ...extra,
})

if (MODE.regen) {
    process.env.E2E_STRICT_CAPTURE = '1'               //未穩定即拋錯, 不寫圖
    let failed = []
    const gate = s.createBaselineGate({ langs, cases })   //截圖前就解析 --names、--langs、--write-mode; 不符即拋錯
    try {
        await s.ensureBrowser(); await s.startServersOnce()
        for (const lang of gate.langs) for (const c of gate.casesFor(lang)) {
            try { await runCase('regen', lang, c, { gate }) } catch (err) { failed.push(`${lang} ${c.name}: ${err.message}`) }   //逐案續跑
        }
        if (failed.length) { console.error(failed.join('\n')); process.exitCode = 1 }   //先印真因: 案例失敗而沒產圖時, 下一行會先拋「未產出任何圖」
        gate.finalize()                                //--names 未命中、孤兒圖即拋錯
    }
    finally { s.cleanup() }                            //直跑沒有 mocha after, 必須自己收
}
else {
    for (const lang of langs) describe(`items [${lang}]`, function() {
        before(async function() { this.timeout(s.BROWSER_HOOK_TIMEOUT_MS); await s.ensureBrowser(); await s.startServersOnce() })
        for (const c of cases) it(c.title, async function() { await runCase('compare', lang, c, { onKnownDefect: () => this.skip() }) })
    })
}
```

單檔執行：`npx mocha test/e2e-items.test.mjs --timeout 180000`；產製：`node test/e2e-items.test.mjs --baseline [--names …] [--langs …]`。自檢：`--baseline --names __none__` 須在起任何服務之前報錯並列出可用鍵。
