# e2e-setup 落地契約：參考實作、最小可執行骨架、audit

對應 SKILL.md §3。**函式名可依專案慣例改，行為不可少**。以下片段中的 `$vo` / `csLogin` / WDrawer / ag-grid / eng-cht 為姊妹專案（Vue 2 + w-component-vue）**範例**；換框架時只替換「登入就緒條件」「settle 訊號」「表格 editor」三處 adapter。

## 0. 最小可執行骨架（clean-room 驗證過，以 w-package-tools-e2e 1.0.94、w-playwright 1.0.16：產圖 2 張、比對 2 passing、改頁面色後比對轉紅，結束後 18090 無監聽）

[minimal-skeleton/](minimal-skeleton/) 內為一個不依賴任何業務專案的完整範例：靜態頁 + 靜態 server + 契約實作 + 一個雙語 case。瀏覽器經自有套件 `w-playwright` 啟動（不直接依賴 `playwright`／`playwright-core`，也不用 `npx playwright install`；理由見 skill[role-handler-for-command-windows] §5〈啟動〉，測試中取得瀏覽器之時機依本檔 C1）。在任何已安裝 `w-playwright`、`w-package-tools-e2e`（只取其 `chromiumLaunchArgs` 旗標組與 `reserveE2ePorts`、`resolveE2ePort`）、`sharp`、`pixelmatch`、`pngjs`、`mocha` 的 Node 專案內：

```
minimal-skeleton/
  srv.mjs                    靜態服務 (port 18090; /health 回 { project } 供 reuse 辨識)
  app/index.html             輸入 + 按鈕 + 300ms 延遲顯示訊息 + CSS spinner
  test/tools/e2e-setup.mjs   C1/C2/C5/C6/C7/C8/C9/C10/C11/C13/C14 實作 (約 240 行；輔助工具放 test/tools/，不帶 .test.)
  test/e2e-hello.test.mjs    E2E-001 × eng/cht：真人輸入 → 點按鈕 → 偵測訊息 → 紅框截圖 + 遮罩 → 語意斷言 → 比對
```

```bash
npm i -D w-playwright w-package-tools-e2e sharp pixelmatch pngjs mocha   # 安裝來源依全域設定 §5.1
# 不必另行安裝瀏覽器: 受管 headless shell 缺檔時由測試檔之 before 經 ensureBrowser() 下載 (C1)
npx mocha test/e2e-hello.test.mjs --reporter list --timeout 60000 --baseline   # regen → test/pics/hello/hello-{eng,cht}-E2E-001-greet.png
npx mocha test/e2e-hello.test.mjs --reporter list --timeout 60000              # 比對 → 2 passing；cleanup 後 netstat 無 18090
```

要單獨跑某檔用自行編寫之指令：`npx mocha test/e2e-<flow>.test.mjs --reporter list --timeout N`；測試混雜或相依時由套件自建獨立程序／專用資料來源，逐檔隔離 runner（`node test/tools/run-e2e-isolated.mjs`）即其一。ESM：`"type": "module"` 或 `.mjs`。

## 0.5 參考實作套件：w-package-tools-e2e

下列各節之片段為**契約說明**；實際共用實作在 `w-package-tools-e2e/src/<模組>.mjs`（專案以 devDependency 安裝；規格與 API 見套件 `README.md`；沿革見 [test-e2e-check-history.md](test-e2e-check-history.md)）。專案一律經 `test/tools/e2eLib.mjs` **單一橋接檔**轉出（升版只改 `package.json` 版號；套件新增模組時橋接檔補一行轉出，如 `probeStuckTooltip`、`createBaselineCollector`／`writeBaselineIfChanged`／`resolveE2ePort`／`reviewPendingShots`／`acceptPendingShots`（`tools/reviewPending.mjs` 為 CLI，以 `node node_modules/w-package-tools-e2e/tools/reviewPending.mjs` 直接執行，不經橋接檔）。升版之差異清單要含套件之 `dependencies`：src 逐檔相同而 playwright 升版者，截圖用之 Chromium 即換版——比 `node_modules/playwright-core/browsers.json` 之 chromium revision 新舊，不同即全部標準圖比對），共用層 `test/tools/e2e-setup.mjs` 只保留專案組態（port、spawn、種子、settle 組合、夾邊方式）與專案專屬互動原語，匯出名稱與簽章維持不變。

| 契約 | 套件模組（皆 default export） | 專案組態點 |
|---|---|---|
| C1 | `launchBrowser`、`chromiumLaunchArgs`（確定性渲染旗標組，項目以套件原始碼為準：已對 w-package-tools-e2e 1.0.94 核對為八項，列於 capture-stability.md〈確定性渲染〉；經 `w-playwright` 啟動） | 瀏覽器之取得掛 `before`；`launchBrowser` 之 `autoInstall`、`installDeps` 預設皆 `true`，專案 wrapper 固定傳 `false`（C1） |
| C2 / C3 | `createServiceManager`（1.0.11 起 `services[].port` 為基準埠，探測、`spawn({ port })`、`killListeners`、`portOf(name)` 皆用 `E2E_PORT_OFFSET` 位移後之實際埠；reuse 政策（已導入 `reserveE2ePorts` 時，保留後被占用不沿用，手動指定位移者除外）；`failureMode:'once'｜'sticky'`；`restart` 殺自建後等 port 釋放、殺後仍被佔或無自建而被佔時 `killForeignOnRestart` 才殺監聽者（已導入 `reserveE2ePorts` 時只殺身分確認屬本實例者 `reservation.killOwnListeners`，其餘拋錯；未導入者開此選項即依埠下殺，SKILL §9.2 禁用）；服務之 `beforeSpawn({phase,hookArg})` 做「spawn 前必須完成」之前置如 build、重建資料庫）、`resolveE2ePort(基準埠)`（1.0.11 起；基準埠＋環境變數 `E2E_PORT_OFFSET`，未設、空或 `0` 原樣；專案組 `baseUrl`、設定檔內之埠與 `killPortListeners` 之對象一律經此）、`registerCleanupHooks`（root after＋exit／訊號備援，可給 `teardown` 與自訂訊號）、`createTempSettings`（`forbiddenKeys`）、`probeHttp`（`accept`、`identify`）、`killPortListeners`／`listenerPids`／`parseListenerPids`（埠查詢與下殺原語；依埠下殺只可用於映射表登錄之專屬 port，啟動與 restart 一律不依埠下殺，SKILL §9.2）、`killOwnTree`／`isChildAlive`／`waitChildExit`／`pidExists`／`sleepSync`（所有權原語） | 服務清單、探測判準、是否開 `killForeignOnRestart`（須已導入 `reserveE2ePorts`）；own 政策（只用自建、port 被佔即拋錯、跨行程互斥）未入套件 v1，沿用專案自建 harness |
| C5 | `openCasePage(browser, { contextOptions, onDialog })` | viewport 等確定性參數 |
| C6 | `captureStable`（`settle[]`、`beforeShots[]`、`strict`／`strictDefault`、`maskImgSmil`、`imgSmilFill:'static'｜'black'`（`<img>` 內 SVG 動畫區貼去動畫之靜態影格，預設 static；black 僅供等價對照）、`smilRectBasis`、`shotOpts`）、`waitColResizeOverlay`、`waitDrawerReady`、`resetAgGridScroll`、`probeStuckTooltip(page, { rootSel, createError })`（1.0.3 起；`beforeShots` 掛鉤：游標已移開後仍顯示之 hover 型提示框（w-component-vue WTooltip `mode='tooltip'`）即拋錯，SKILL §10〈提示框／hover 殘留〉） | settle 組合、strict 來源、殘留時之錯誤訊息 |
| C7 | `captureStableWithBox`（`clampTo:'buffer'｜'viewport'`、`guardSmall`、`mask`、`capture` 注入；目標找不到／尺寸 0／夾邊後過小即**拋錯**，`allowNoBox:true` 才容許無框；**被蓋住檢查** `coverCheck:'throw'｜'warn'｜'off'`（預設讀 `E2E_COVER_CHECK`，未設為 throw；查目標中心點與上緣往下 6px 兩點，高於可視區之目標只查中心）；target 另接受**量測型目標** `{ scroll, measure(page), label, probe }`，`probe` 供被蓋住檢查）、`gridContentBox(表格外框, { noRowsSel, noRowsPad })`（標頭∪可見資料列，空表為標頭∪「無資料」訊息；訊息為無邊界文字，1.0.3 起其矩形外擴 `noRowsPad`＝`INK_PAD` 後取聯集）、`itemsUnionBox(項目選擇器或 Locator, { within, scroll, fit, inkPad })`（可見項目聯集；fit 依元素有無可見邊界（按鈕、輸入欄、下拉、多行欄與一般元素同依計算後樣式判定）：有者量元素本身，無者量可見內容（有邊界之子元素與文字）並整體外擴 inkPad＝4（恰為單一有邊界元素者視同框該元素），免紅框壓字，SKILL §7.3-8；fit 另使框線不蓋框外內容——框線置於與相鄰項目**可見範圍**之間隙正中（鄰項有邊界者取元素框，否則取子元素與文字之聯集；空白間隔不算鄰項；四向各取最近一層）；position:fixed 浮層外之內容以命中測試找，框線置於浮層內容與浮層外內容之間隙正中（四周空白照常外擴），SKILL §7.3-9）、`inkRect(矩形, { pad, neighbors })`／`INK_PAD`（canvas 等無 DOM 之緊貼墨跡矩形外擴；neighbors 為鄰項之可見矩形，框線不越過間隙正中）、`canvasInkRects(page, 矩形陣列, { canvas, alpha, bg, trimY })`（讀 canvas 像素把圖表庫回報之寬鬆矩形收斂到實際墨跡，無墨跡回 null；交 inkRect 前用）、`composeBox` 匯出 `BOX_PAD`／`BOX_STROKE`（框幾何常數，量測端據以置中框線）、`composeBox`（`onSkip` 回呼）、`rowBoxSel(i, { order, scope })`、`stepShots`（每步兩張之單步：框目標 → 操作 → 等反應 → 框反應；`before:null`＝兼任） | 夾邊方式（映射表登錄偏離）、整列容器順序 |
| C8 | `maskRegions`、`overlayRegions`、`overlayImageAt`、`cropRegion` | 不可固定之值（產製時間、耗時等）之矩形量測與比對端覆蓋函式（下方 C8 之 `coverUnfixableForCompare`，放專案共用層一處） |
| C9 | `assertBaselineMatch`（只比對不寫檔：傳入 `regen` 即拋錯；計數逾上限 `headroomRatio`（0.5）印 `[baseline-headroom]`；`opt.collect`：收集器啟用時不符照存證據不拋錯，缺標準圖亦收集）、`createBaselineCollector({ caseKey, enabled })`（1.0.11 起；以案例為單位之收集器，`run(fn)` 以 AsyncLocalStorage 界定範圍，正常結束時有不符即拋固定格式之彙整錯誤；`enabled` 預設依 `E2E_COLLECT==='1'`；`runBaselineCase` 比對端自動使用，見 C9〈收集模式〉） | 不經 `runBaselineCase` 者以 `run` 包住案例本體 |
| C10 / C11 | `typeIntoInput`、`typeIntoNthInput`、`waitUntilExist` | 預設逾時 |
| C12 | `waitGridIdle`（ag-grid：列內容＋容器／標頭／列幾何＋捲動量簽章連續穩定） | 範圍、必要選擇器 |
| C13 | `runBaselineCase`（1.0.3 起產製端逐張印 `[write]`／`[keep]` 與原因，如 `diff=8343px`、`withinTolerance(diff=0px)`；1.0.11 起新增選項 `collect`〔比對端收集，預設依 `E2E_COLLECT`〕、`keepSame`／`keepMaxDiff`／`transient`〔產製端有變更才改寫〕、`compareBuf`〔比對端覆蓋，兩端共用〕、`pendingDir`）、`writeBaselineIfChanged(buf, path, opt)`（1.0.11 起；標準圖寫檔入口，`E2E_BASELINE_KEEP_SAME=1` 時有變更才改寫，判定順序與 `E2E_BASELINE_KEEP_MAXDIFF` 見 C13；未啟用即直接寫出）、`createBaselineGate`（全部案例模式含 compareOnly；`finalize()` 孤兒檢查；`noteKnownDefect` 記錄已知缺陷未產之圖鍵，`finalize()` 不把其 `--names` 項當未命中並回傳 `{ knownDefects }`）、`findOrphanBaselines`、`normalizeShots`、`createKnownDefect`（`ref`；部分缺陷帶 `shots`，配 `runBaselineCase` 之 `stages`、`defectStages`；比對端以 `onKnownDefect` 標 pending，SKILL §7.5）、`getE2eMode`（regen 與診斷環境互斥；1.0.11 起另與 `E2E_COLLECT=1` 互斥） | cases 宣告 |
| C14 | `resolveE2ePort`（1.0.11 起，見 C2 列）：`baseUrl`／`apiBaseUrl` 由 `resolveE2ePort(基準埠)` 組成 | 基準埠（≥ 8000、寫死）載明於映射表 |
| 驗證 | `reviewPendingShots`／`acceptPendingShots`／CLI `tools/reviewPending.mjs`（1.0.11 起；收集模式單趟執行後之審查與採用：前者讀 `./testPending` 各標籤最新一組證據，分類 SAME／NOISE／CHANGED／SIZE／MISSING 並帶出所屬案例與結果，只讀；後者只採用明列標籤〔先全部驗證才複製〕；CLI 未給 `--accept` 不改寫任何標準圖）、`compareImageDirs`（另報 `rgbaDiff`／`rgbaDiffBox`；`equivalent`＝RGBA 相同或只差登錄漂移點 `drift`）、`snapshotBaselines`、`diffBaselineSnapshots`、`runIsolatedE2e`（1.0.3 起 `targets: [{ file, grep }]` 只重跑受影響案例，每檔仍換新後端並自動加 `--fail-zero`（grep 對不到任何案例即失敗）；有本地 mocha（`mochaBin`，預設 `node_modules/mocha/bin/mocha.js`，以 `projRoot` 解析，明確給定而不存在即拋錯）時以 node 直接執行、不經 shell，參數原樣送達；無本地 mocha 時退回 `npx`，Windows 下經 cmd.exe 重新解析——`\|` `&` 切出另一指令、`<` `>` 轉向、`^` `"` 被吃、空白拆開、`%名稱%` 展開（多數 exit 0，靜默改變篩選），故參數含空白或 `" & \| < > ^ %` 即於執行前拋錯；括號與 `[ ]` 不受影響）、`assertTextSpec`／`pageHasText`／`collectDomText` | 登錄漂移點 |

**遷移協定（證明零標準圖變動）**：①遷移前 `snapshotBaselines('./test/pics')`；②以現行碼產到暫存目錄（`E2E_BASELINE_OUT_DIR=./test/_tmp/eqv-0`，舊碼無此支援時先只補寫出路徑一行）得對照組；③只換原語（共用層）再產；④換管線（測試檔）再產；各與標準圖以 `compareImageDirs` 分層比對（位元組相同 ⊂ RGBA 相同 ⊂ 容差內），不同者逐張定位差異並歸因；⑤`--write-mode changed` 實跑須零寫出；⑥mocha 全跑＋`--grep` 單跑、逐檔 runner 全跑；⑦`diffBaselineSnapshots` 須 unchanged 且 `git status --porcelain -- test/pics` 為空。**參考片段自舉（`_ref` 類）不經管線、不受暫存目錄影響**，遷移前須確認該類檔案皆已存在，否則等價驗證會寫進正式目錄。

## C1 launchBrowser

```js
import wpw from 'w-playwright'
import chromiumLaunchArgs from 'w-package-tools-e2e/src/chromiumLaunchArgs.mjs'   //旗標組取自套件，不手寫（項目與增減以套件為準，見 capture-stability.md〈確定性渲染〉）；正式專案經 test/tools/e2eLib.mjs 橋接匯入，此處為說明而直接匯入
export const BROWSER_HOOK_TIMEOUT_MS = wpw.LAUNCH_HOOK_TIMEOUT_MS
export async function ensureBrowser() { await wpw.ensureChromium() }   //測試檔之 before 呼叫
export async function launchBrowser() { return await wpw.launchChromium({ headless: true, autoInstall: false, args: [...chromiumLaunchArgs] }) }
```

**瀏覽器之取得集中於 `ensureBrowser()`**（skill[role-coder-for-test] §5.3）：各測試檔於 `before` 先 `this.timeout(BROWSER_HOOK_TIMEOUT_MS)` 再 `await ensureBrowser()`（可能遇首次下載，不沿用 `--timeout`），直跑之產製入口與探查腳本於啟動前呼叫；**案內啟動不自動安裝**：`w-playwright` 之 `autoInstall`、`installDeps` 預設即 `false`；`w-package-tools-e2e` 之 `launchBrowser` 兩者預設皆 `true`，而 `runBaselineCase` 以不帶引數之方式呼叫 `launch`，故專案以自己的 wrapper 固定關閉——`export const launchBrowser = (o) => lib.launchBrowser({ ...o, autoInstall: false, installDeps: false })`（`lib` 為經橋接檔取得之套件函數；Linux 之系統相依於 `before` 以 `ensureChromium` 之 `installDeps` 取得）。瀏覽器尚未安裝時，漏接取得點者即以 `E_BROWSER_MISSING` 失敗；取不到即失敗，不 `skip`。多行程同時首次下載只靠 Playwright 之安裝目錄鎖：後到者最久等約 7.8 分鐘，先到者屆時仍在下載則後到者以 `E_INSTALL` 失敗（依 `w-playwright` README）。

測試端、regen 端、探查腳本全部走 wrapper。旗標組改動＝全量重產，先授權（範圍為全部之定點重產，不是全量執行之全量趟，SKILL §7.9 ①）。啟動一律經 `w-playwright`（`launchChromium`；持久設定檔用 `launchChromiumPersistent`），不直接用 `playwright`／`playwright-core`。**呼叫端未給 `--lang` 時 `w-playwright` 補主機系統語系**（影響 `sans-serif` 等 generic 字族之選字，截圖因而隨主機而變；依該套件 README，本技能未重現）：需跨機器一致者在 wrapper 明給 `lang`（或 `args` 之 `--lang=…`）；w-package-tools-e2e 之 `chromiumLaunchArgs` 已含 `--lang=zh-TW`，本節片段與骨架經其帶入（已對 w-package-tools-e2e 1.0.94 核對）。既有專案由直接啟動改經 `w-playwright` 會使啟動命令列改變（多了 `--lang` 與守門停用之功能；`playwright-core` 版次亦可能不同），依上列旗標組改動辦理（先授權）。

**對每個啟動之瀏覽器做同一件事（如掛路由、包裝 `close`）：用 `w-playwright` 之 `onBrowserCreated` 鉤子於共用處掛一次，不在每個 `setBrowserTypeForTest` 替身內各包一層啟動**（依其 README）：替身為**取代式**，替身內 `next()` 繞過其下之替身，各包各的必有一處漏掛；鉤子為疊放式、套在最終回傳之瀏覽器上，與替身正交。處理器須 `return` 其 Promise（否則失敗成為未處理之 rejection、啟動不失敗）；鉤子失敗以固定詞彙 `E_LAUNCH_HOOK` reject、不附原錯誤，wrapper 須經 `funLog('hook-error')` 印出原錯誤；鉤子於替身回傳後才套，替身內不得斷言已掛好，須啟動完成後才斷言。**典型錯誤形狀**：測試自設替身後，啟動之瀏覽器未掛路由而連到真實外網，只在該案才出現。

## C2 startServersOnce / cleanup

```js
import reserveE2ePorts from 'w-package-tools-e2e/src/reserveE2ePorts.mjs'   //正式專案經 test/tools/e2eLib.mjs 橋接匯入
import resolveE2ePort from 'w-package-tools-e2e/src/resolveE2ePort.mjs'
const BACKEND_PORT = 11006, FRONTEND_PORT = 8090                          //基準埠(映射表載明)
const reservation = reserveE2ePorts([BACKEND_PORT, FRONTEND_PORT])        //最上層、早於任何 resolveE2ePort／createServiceManager; 被占用時整組移位(SKILL §9.1)
const apiBaseUrl = `http://127.0.0.1:${resolveE2ePort(BACKEND_PORT)}`, baseUrl = `http://127.0.0.1:${resolveE2ePort(FRONTEND_PORT)}`
let spawned = [], backendReady = null, frontendReady = null                //一次性狀態存 Promise: 首次失敗之後同樣失敗, 不默默略過
function httpOk(url, timeoutMs = 2500) {            //health 應回專案識別（如 { project:'w-web-xxx' }），reuse 才不會認錯服務；認不出 → 不 reuse，另選 port 或 fail-fast
    return new Promise((resolve) => {
        const req = http.get(url, (res) => { let s = ''; res.on('data', (d) => { s += d }); res.on('end', () => resolve(res.statusCode === 200 && s.includes(PROJECT_ID))) })
        req.on('error', () => resolve(false)); req.setTimeout(timeoutMs, () => { req.destroy(); resolve(false) })
    })
}
async function waitPort(url, label, timeoutMs) { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { if (await httpOk(url)) return; await new Promise((r) => setTimeout(r, 500)) } throw new Error(`等待 ${label} 逾時`) }
function spawnSrv(name, cmd, args, opts = {}) { const child = spawn(cmd, args, { cwd: projRoot, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, ...opts }); child.stdout.on('data', () => {}); child.stderr.on('data', () => {}); spawned.push({ name, child }); return child }
async function ensureSrv(label, url, timeoutMs, spawnIt) {
    if (await httpOk(url)) {   //保留後已有回應而非本實例啟動 = 他人占走: 不沿用、不下殺(開發中要沿用既有服務者手動設 E2E_PORT_OFFSET)
        if (reservation.source === 'auto') throw new Error(`${label} 之埠於保留後被他人占用, 不沿用; 重跑即重選埠`)
        return
    }
    await spawnIt(); await waitPort(url, label, timeoutMs)
}
export async function startServersOnce({ backendOnly = false } = {}) {
    backendReady = backendReady || ensureSrv('backend', `${apiBaseUrl}/health`, 60000, async () => { await seedDb(); spawnSrv('backend', 'node', ['srv.mjs', '--port', String(resolveE2ePort(BACKEND_PORT))]) })
    await backendReady
    if (backendOnly) return                                                     //單一 started 旗標會讓前端永遠沒被 spawn
    frontendReady = frontendReady || ensureSrv('frontend', baseUrl, 180000, () => spawnSrv('frontend', 'npm', ['run', 'serve', '--', '--port', String(resolveE2ePort(FRONTEND_PORT))], { shell: isWin }))
    await frontendReady
}
export function cleanup() {                          //同步殺：exit handler 內非同步 spawn 不會被等待
    for (const { child } of spawned) { try { isWin ? execSync(`taskkill /F /T /PID ${child.pid}`, { stdio: 'ignore', windowsHide: true }) : child.kill('SIGKILL') } catch (e) {} }
    spawned = []
}
if (typeof globalThis.after === 'function') { globalThis.after(function() { this.timeout(20000); cleanup() }) }
process.on('exit', cleanup); process.on('SIGINT', () => { cleanup(); process.exit(130) }); process.on('SIGTERM', () => { cleanup(); process.exit(143) })
```

前端服務模式二選一並寫進映射表：(a) dev server（port 與他專案錯開）+ proxy `/api`；(b) 先 `npm run build`，由後端同時 serve `dist` 與 API（server 注入語系類測試須此模式）。api 測試層若第三方 client 無法 close（內部 `setInterval`）→ root `after` 註冊 `process.exit()` 並註解原因。hermetic seed：初始化腳本為 upsert 時先刪整個 DB 目錄再跑，偵測 stdout 完成訊號（如 `finish.`）才視為 ready。

**埠與路徑可位移（w-package-tools-e2e ≥ 1.0.11 用 `E2E_PORT_OFFSET`）**：埠之預設值（基準埠）寫死、不隨機（C14），同時接受**整體位移**——由環境變數 `E2E_PORT_OFFSET`（非負整數；未設、空或 `0` 不位移，格式錯誤或結果超過 65535 即拋錯）給一個位移量，實際埠＝基準埠＋位移；`createServiceManager` 之 `services[].port` 寫基準埠、`spawn({ port })` 收到實際埠，`baseUrl`／`apiBaseUrl`、設定檔內之埠（`createTempSettings` 之 overrides）、dev server 之 proxy 目標、`killPortListeners` 之對象一律經 `resolveE2ePort(基準埠)`（`probeHttp`、`killPortListeners`、`listenerPids` 不另位移），前端、後端、探測網址、seed 內之 redirect 等由 `baseUrl`／`apiBaseUrl` 衍生者因而一併位移。資料庫目錄、上傳夾、`test/_tmp/` 等可寫路徑一律以 `projRoot` 解析，不寫絕對路徑。如此建臨時實例（[full-run-and-instances.md](full-run-and-instances.md) §5）只需給位移量，不必以文字取代改碼（文字取代易誤改資料目錄內之數值）。位移是決定性的，不違反「不隨機」。

```js
//經 test/tools/e2eLib.mjs 橋接；services[].port 寫基準埠，服務以 spawn 收到之 port（實際埠）啟動，不可在服務端寫死
reserveE2ePorts([11006, 8090])   //最上層先保留(SKILL §9.1); 之後保留後被占用不沿用、restart 只殺身分確認屬本實例者
let sm = createServiceManager({ failureMode: 'sticky', services: [   //首次失敗之後同樣失敗(預設 'once' 之後續呼叫不重試也不拋錯, 保留後被占用時第二次呼叫會打到他人服務)
    { name: 'backend', port: 11006, spawn: ({ args, env, port }) => spawn('node', ['srv.mjs', '--port', String(port), ...args], { stdio: 'ignore', env, windowsHide: true }) },
    { name: 'frontend', port: 8090, spawn: ({ port }) => spawn('npx', ['vue-cli-service', 'serve', '--port', String(port)], { stdio: 'ignore', shell: true, windowsHide: true }) },
    //自訂探測網址：給函數 (port) => 網址；給字串者其埠須等於基準埠（位移時改為實際埠，不等即拋錯）
] })
export const apiBaseUrl = `http://127.0.0.1:${resolveE2ePort(11006)}`, baseUrl = `http://127.0.0.1:${resolveE2ePort(8090)}`
```

## C3 restartBackend + genTempSettings（條件式）

```js
let tmpSettingsFiles = []                                  //本進程建立者, cleanup() 逐一刪除（測完即刪）
export function genTempSettings(overrides = {}) {
    const base = JSON5.parse(fs.readFileSync(join(projRoot, 'settings.json'), 'utf8'))   //原檔含註解/單引號
    const p = join(testDir, '_tmp', `settings-e2e-${process.pid}-${seq++}.json`)        //test/_tmp/（gitignore）, 絕不放專案 ./tmp/（AI 暫存區隨時清）；testDir 見 C14
    fs.mkdirSync(dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify({ ...base, ...overrides }, null, 2)); tmpSettingsFiles.push(p); return p
}
function cleanupTempSettings() {                            //由 cleanup() 呼叫
    for (const p of tmpSettingsFiles) { try { fs.rmSync(p, { force: true }) } catch (e) {} }
    tmpSettingsFiles = []
    try { const d = join(testDir, '_tmp'); if (fs.existsSync(d) && fs.readdirSync(d).length === 0) fs.rmdirSync(d) } catch (e) {}
}
export async function restartBackend(pathSettings = './settings.json', envOverride = null) {
    //1. 殺自己 spawn 的 backend，等 port 真釋放（≤5s）
    //2. 仍被佔：只殺身分確認屬本實例之監聽者 reservation.killOwnListeners(埠)；回傳 skipped 非空（占用者非本實例）或查詢失敗即報錯，不依埠下殺（lifecycle-ports-isolation.md）
    //3. spawn 帶 settings 路徑與實際埠，env 淺合併 envOverride（讓 .env 同名鍵失效）  4. waitPort
}
```

用法：`before: await restartBackend(genTempSettings({ language: 'cht' }))`；`after`（`try/finally`）：`await restartBackend('./settings.json')`。

## C4 DB 重置（條件式，三種合法作法）

```js
export async function resetToBaseSeed() { await clearTables([...]); await insertBaseSeed() }          //(a) 直接 DB API
export async function resetDb(browser, seed) {                                                          //(b) throwaway page，不在 case page 上做
    const page = await openApp(browser)
    await page.evaluate((s) => window.$vo.$fapi.updateItems(s), seed)
    await page.waitForFunction((n) => window.$vo.$store.state.items.length === n, seed.length, { timeout: 15000 })
    await page.context().close()
}
```

`resetDb` 須放 setup 模組共用（七個測試檔各自複製一份＝補丁堆積）。

(c) 快照目錄複製（SKILL §6）：建庫時（以種子錨點假時鐘）建一次快照，之後每案複製回資料庫目錄。**快照不含之實體檔**（上傳檔夾、附件、匯出產物等由資料庫以路徑或檔名引用者）：

- 須有**清單**（相對路徑與大小，可加雜湊），與快照同存；清單與實體檔之備份位置登錄映射表。
- **全量執行前後各核對一次**（SKILL §7.11 第 0、5 步），缺檔即中止並自備份複製回來。缺檔之症狀分散而不直指根因（下載逾時、重複檔提示消失、依實體檔計算之比對結果少項），易被當成偶發或環境問題。
- **不得在快照所依之專案根單獨執行會改寫該等實體檔之種子腳本**——它會換掉實體檔（例如換成一組新的隨機檔名），快照之引用自此全部落空；建臨時實例時之種子腳本一律以實例根為 cwd（明給 `cwd`，不靠呼叫端之目前目錄）。重建快照時快照、實體檔、清單三者一起重建。

## C5 openApp / setLang（條件式）

```js
export async function openApp(browser, opts = {}) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })
    const page = await context.newPage()
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' }).catch(() => {})
    await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
    await page.goto(`${baseUrl}/?token=sys`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => {   //【adapter】登入態 + 譯文就緒；換框架改此條件
        const vo = window.$vo, st = vo && vo.$store && vo.$store.state
        return !!(st && st.connState === 'csLogin' && st.webInfor && st.syncState === true && vo.$t && vo.$t('mmUsers') !== 'mmUsers')
    }, null, { timeout: 60000 })
    return page
}
export async function setLang(page, lang) {
    if (lang !== DEFAULT_LANG) { await page.evaluate((l) => window.$vo.$ui.setLang(l, 'e2e'), lang) }   //setup 例外
    await page.waitForTimeout(600)   //預設語系也補等量 settle
}
```

## C6 captureStable

片段只列契約要點；`<img>` SMIL 動畫區之處理對照 w-package-tools-e2e 1.0.94 之 `captureStable`，套件另有樣式表就緒等待（`waitStyles`）等，完整行為以套件原始碼為準。

```js
export async function captureStable(page, opts = {}) {
    const { maxRetries = 8, intervalMs = 200, initialWaitMs = 1500, strict = false, imgSmilFill = 'static' } = opts
    const shotOpts = { fullPage: true, animations: 'disabled' }
    await page.mouse.move(0, 0); await page.waitForTimeout(initialWaitMs)
    await waitOverlayOpacity(page)         //【adapter】抽屜拖曳分隔條 opacity=1（≤5s），無此元件可省
    await waitDrawerReady(page)            //【adapter】[state] 全為 opened/hidden
    await page.evaluate(() => { document.querySelectorAll('svg').forEach((s) => { try { s.pauseAnimations(); s.setCurrentTime(0) } catch (e) {} }) })
    await page.evaluate(() => document.fonts && document.fonts.ready)
    await page.evaluate(() => { document.querySelectorAll('.ag-body-horizontal-scroll-viewport').forEach((e) => { e.scrollLeft = 0 }) })   //【adapter】表格水平捲軸歸零
    const rects = await detectImgSmilRects(page)
    const shot = async () => {   //<img> SMIL 區預設貼靜態影格（不填黑，手冊看得到圖示）；'black' 填黑僅供等價對照
        const buf = await page.screenshot(shotOpts)
        if (rects.length === 0) return buf
        return imgSmilFill === 'black' ? await maskRegions(buf, rects) : await pasteStaticFrames(buf, rects)
    }
    let prev = await shot()
    for (let i = 0; i < maxRetries; i++) {
        await page.waitForTimeout(intervalMs)
        const curr = await shot()
        if (curr.equals(prev)) return curr //settle 判斷刻意 byte-exact
        prev = curr
    }
    if (strict) throw new Error(`captureStable ${maxRetries} 次仍未 settle（regen 拒絕寫入未穩定畫面）`)
    return prev
}
async function waitOverlayOpacity(page) {   //【adapter】WDrawer 拖曳分隔條：以 inline style 之 cursor 辨識（Vue 正規化後冒號後有空格，兩種寫法都要），opacity 以數值比較
    await page.evaluate(async () => {
        const deadline = Date.now() + 5000
        while (Date.now() < deadline) {
            const bars = Array.from(document.querySelectorAll('[style*="cursor:col-resize"], [style*="cursor: col-resize"]'))
            if (bars.length === 0 || bars.every((b) => parseFloat(getComputedStyle(b).opacity) === 1)) return
            await new Promise((r) => setTimeout(r, 50))
        }
    })
}
async function waitDrawerReady(page) {
    await page.waitForFunction(() => { const ss = Array.from(document.querySelectorAll('[state]')).map((e) => e.getAttribute('state')).filter((s) => ['hidden','opening','opened','hiding'].includes(s)); return ss.length === 0 || ss.every((s) => s === 'opened' || s === 'hidden') }, null, { timeout: 10000, polling: 100 }).catch(() => {})
}
async function detectImgSmilRects(page) {   //頁面座標（視窗座標＋捲動量）＝全頁截圖之座標系；src 可能是 base64 或 URL 編碼兩種；svg 供貼靜態影格
    return await page.evaluate(() => Array.from(document.querySelectorAll('img')).flatMap((i) => {
        const src = i.src || ''
        if (!src.startsWith('data:image/svg+xml')) return []
        let svg = ''
        try { svg = src.startsWith('data:image/svg+xml;base64,') ? atob(src.slice(26)) : decodeURIComponent(src.slice(src.indexOf(',') + 1)) } catch (e) {}
        if (!/<animate/i.test(svg)) return []
        const r = i.getBoundingClientRect()
        return [{ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, svg }]
    }))
}
function stripSmil(svg) {   //去掉 SMIL 動畫元素（自閉合與成對兩種寫法），留下初始靜態影格
    return svg.replace(/<(animate|animateTransform|animateMotion|animateColor|set)\b[^>]*\/>/gi, '')
        .replace(/<(animate|animateTransform|animateMotion|animateColor|set)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
}
async function pasteStaticFrames(buf, rects) {   //以區外左側像素色填底，再貼「去掉動畫元素之同一 SVG」之靜態影格；超出截圖邊界者退回填黑（maskRegions 見 C8）
    const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true })
    const parts = [], outside = []
    for (const r of rects) {
        const left = Math.round(r.x), top = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h)
        if (w <= 0 || h <= 0 || left < 0 || top < 0 || left + w > info.width || top + h > info.height) { outside.push(r); continue }
        const i = (Math.min(info.height - 1, top + Math.floor(h / 2)) * info.width + Math.max(0, left - 2)) * info.channels
        const frame = await sharp(Buffer.from(stripSmil(r.svg)), { density: 288 }).resize(w, h, { fit: 'fill' }).png().toBuffer()
        parts.push({ input: { create: { width: w, height: h, channels: 3, background: { r: data[i], g: data[i + 1], b: data[i + 2] } } }, left, top }, { input: frame, left, top })
    }
    const base = outside.length ? await maskRegions(buf, outside) : buf
    return parts.length ? await sharp(base).composite(parts).png().toBuffer() : base
}
```

**`<img>` 動畫區之座標須與截圖同座標系，全頁截圖必須用頁面座標**：全頁截圖時頁面捲動後以視窗座標遮罩會落在錯的位置，動畫本身露出；且 Chrome 會暫停視窗外 `<img>` 之動畫，連拍因此「穩定」於一個不固定之影格——截圖看似 settle、跨執行卻不同。頁高不超過視窗之頁面兩者等價。套件 `captureStable` 之 `smilRectBasis` 預設 `'auto'`（全頁截圖用 `'page'`、視窗截圖用 `'viewport'`；給 `shotOpts.clip` 時一律再減去 clip 原點）；明給 `'viewport'` 只供重現舊行為做等價對照。

## C7 captureStableWithBox（紅框後合成）

```js
async function resolveRects(page, items) {   //Locator → boundingBox；CSS 字串 → getBoundingClientRect
    const rects = []
    for (const it of items) {
        if (it && typeof it.boundingBox === 'function') { const bb = await it.first().boundingBox(); if (bb) rects.push(bb) }
        else { const r = await page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const rc = e.getBoundingClientRect(); return { x: rc.left, y: rc.top, width: rc.width, height: rc.height } }, it); if (r) rects.push(r) }
    }
    return rects
}
export async function captureStableWithBox(page, target, opts = {}) {
    const items = Array.isArray(target) ? target : [target]
    const first = items[0]; await (typeof first === 'string' ? page.locator(first).first() : first.first()).scrollIntoViewIfNeeded({ timeout: 8000 }).catch(() => {})
    await page.waitForTimeout(300); await page.mouse.move(0, 0)
    //目標、遮罩、捲動量「皆在截圖之前」量（同一時點，截圖後再量會量到截圖期間之變動）
    const rects = await resolveRects(page, items)
    //找不到目標或尺寸為 0 就拋錯, 不回無框圖(SKILL §7.3-7); 確屬設計者顯式傳 allowNoBox:true
    if (!opts.allowNoBox && !rects.some((r) => r.width > 0 && r.height > 0)) throw new Error(`captureStableWithBox: 紅框目標皆找不到或尺寸為 0 (${items.map(String).join(' | ')})`)
    const env = await page.evaluate(() => ({ vw: innerWidth, vh: innerHeight, sx: scrollX, sy: scrollY }))
    const maskRects = opts.mask ? await resolveMaskRects(page, opts.mask, env) : []   //sel 或 { sel, fixedWidth }
    let buf = await captureStable(page, opts)
    if (maskRects.length > 0) { buf = await maskRegions(buf, maskRects) }
    if (rects.length > 0) {
        const M = 3
        const left = Math.min(...rects.map((r) => r.x)) + env.sx, top = Math.min(...rects.map((r) => r.y)) + env.sy
        const right = Math.max(...rects.map((r) => r.x + r.width)) + env.sx, bottom = Math.max(...rects.map((r) => r.y + r.height)) + env.sy
        //夾邊：技能 §8.3 規定夾在截圖當下之視窗內（clampTo:'viewport'）；夾在整張 buffer 內（clampTo:'buffer'）為合法偏離，須登錄映射表（頁高 ≤ 視窗時兩者等價）
        const bl = Math.max(env.sx + M, left - 6), bt = Math.max(env.sy + M, top - 6), br = Math.min(env.sx + env.vw - M, right + 6), bb = Math.min(env.sy + env.vh - M, bottom + 6)
        if (br - bl <= 5 || bb - bt <= 5) { if (!opts.allowNoBox) throw new Error(`captureStableWithBox: 框夾邊後過小(${Math.round(br - bl)}x${Math.round(bb - bt)}), 目標可能在畫面外`); return buf }
        const meta = await sharp(buf).metadata()
        const svg = `<svg width="${meta.width}" height="${meta.height}" xmlns="http://www.w3.org/2000/svg"><rect x="${bl + 2.5}" y="${bt + 2.5}" width="${br - bl - 5}" height="${bb - bt - 5}" fill="none" stroke="#f26" stroke-width="5" rx="4" ry="4"/></svg>`
        buf = await sharp(buf).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).png().toBuffer()   //疊圖在遮罩之後
    }
    return buf
}
```

表格整列紅框需聯集 center + pinned 兩容器（**順序不中性**：只有第一個目標會被捲入視窗，改順序可能改變截圖；套件 `rowBoxSel` 以 `order` 指定）；對話框內的列 scope 到 modal。從 DOM 注入版遷移：幾何一致（±6、M=3、5px 內縮），煙霧截圖目視後，與既有 baseline 交叉比對 0 差異即免重產（但若同時加旗標或 strict 等，屬全量重產——範圍為全部之定點重產、須先授權，見 SKILL §7.9 ①）。

## C8 遮罩（條件式）

```js
export async function maskRegions(buf, rects, color = { r: 0, g: 0, b: 0 }) {   //夾在 buffer 內：超出邊界之矩形 sharp composite 會拋「Image to composite must have same dimensions or smaller」
    const { width: W, height: H } = await sharp(buf).metadata()
    const composite = rects.filter((r) => r.w > 0 && r.h > 0).map((r) => {
        const left = Math.max(0, Math.round(r.x)), top = Math.max(0, Math.round(r.y))
        return { left, top, width: Math.min(Math.round(r.w), W - left), height: Math.min(Math.round(r.h), H - top) }
    }).filter((c) => c.width > 0 && c.height > 0).map((c) => ({ input: { create: { width: c.width, height: c.height, channels: 3, background: color } }, left: c.left, top: c.top }))
    return composite.length ? await sharp(buf).composite(composite).png().toBuffer() : buf
}
async function resolveMaskRects(page, mask, env) {   //'sel' → 元素 rect；{ sel, fixedWidth } → 錨右緣往左固定寬
    const out = []
    for (const m of mask) { const sel = typeof m === 'string' ? m : m.sel; const r = (await resolveRects(page, [sel]))[0]; if (!r) continue; const w = typeof m === 'string' ? r.width : m.fixedWidth; out.push({ x: r.x + r.width - w + env.sx, y: r.y + env.sy, w, h: r.height }) }
    return out
}
export async function overlayRegions(buf, rects, refBuf) {   //貼圖覆蓋：ref 與 buf 尺寸須一致
    const parts = []; for (const r of rects) parts.push({ input: await sharp(refBuf).extract({ left: r.x, top: r.y, width: r.w, height: r.h }).png().toBuffer(), left: r.x, top: r.y })
    return await sharp(buf).composite(parts).png().toBuffer()
}
//per-item ref：test/pics/<flow>/_staref-<lang>-<case>-<key>.png。只在 REGEN 自舉（不存在 → 裁切存 ref）；非 REGEN 缺檔 → throw，不得靜默自舉

//比對端覆蓋不可固定之值（建置時寫入之產製時間、耗時；unfixable-values-masking.md）：以「標準圖自身」同座標之內容蓋上當次截圖再比對；
//產製端不呼叫（原樣寫出，標準圖保留真實畫面供手冊）。rectFns 各回傳該值於頁面座標之矩形（外擴數 px）或 null（不在畫面），
//與截圖同一畫面狀態下量；集中於共用層一處，各流程之比對端呼叫同一個，被覆蓋之值另以語意斷言驗證
export async function coverUnfixableForCompare(page, buf, baselinePath, rectFns) {
    const { width: W, height: H } = await sharp(buf).metadata()
    const rects = []
    for (const fn of rectFns) {
        const r = await fn(page); if (!r) continue
        const x = Math.max(0, Math.floor(r.x)), y = Math.max(0, Math.floor(r.y))
        const w = Math.min(Math.ceil(r.w), W - x), h = Math.min(Math.ceil(r.h), H - y)
        if (w > 0 && h > 0) rects.push({ x, y, w, h })
    }
    if (rects.length === 0 || !fs.existsSync(baselinePath)) return buf   //首次產製尚無標準圖：原樣
    const refBuf = fs.readFileSync(baselinePath), ref = await sharp(refBuf).metadata()
    if (ref.width !== W || ref.height !== H) return buf                   //尺寸不同交由比對報錯，不在此遮掩
    return await overlayRegions(buf, rects, refBuf)
}
```

不可固定之值之差異不得以重產吸收：重產只把問題延到下一次建置或執行（SKILL §7.9）。

## C9 assertBaselineMatch

```js
export function assertBaselineMatch(buf, baselinePath, label, opts = {}) {
    const { maxDiffPixels = 100, threshold = 0.1, headroomRatio = 0.5, warn = console.warn } = opts
    //只比對不寫檔：標準圖寫檔一律經 C13 之 runBaselineCase（全部斷言通過才寫）。
    if (opts.regen !== undefined) throw new Error('assertBaselineMatch: opt.regen 已移除，寫檔請經 runBaselineCase')
    if (!fs.existsSync(baselinePath)) throw new Error(`標準圖不存在: ${baselinePath}（請先執行對應 e2e --baseline 產製）`)
    const baselineBuf = fs.readFileSync(baselinePath), cap = PNG.sync.read(buf), base = PNG.sync.read(baselineBuf)
    const dump = (diffPng) => {   //三聯組、ms 時間戳、撞檔 -N、永不覆蓋
        const dir = path.join(projRoot, 'testPending'); fs.mkdirSync(dir, { recursive: true })
        const safe = (label || path.basename(baselinePath, '.png')).replace(/[^\w.-]/g, '_')
        let stem = path.join(dir, `${safe}__${new Date().toISOString().replace(/[:.]/g, '-')}`), n = 0
        while (fs.existsSync(`${stem}__capture.png`)) stem = `${stem}-${++n}`
        fs.writeFileSync(`${stem}__capture.png`, buf); fs.writeFileSync(`${stem}__baseline.png`, baselineBuf); if (diffPng) fs.writeFileSync(`${stem}__diff.png`, PNG.sync.write(diffPng))
        return stem
    }
    if (cap.width !== base.width || cap.height !== base.height) { const s = dump(null); throw new Error(`${label}: 尺寸不同，證據 ${s}`) }
    const diff = new PNG({ width: cap.width, height: cap.height })
    const numDiff = pixelmatch(cap.data, base.data, diff.data, cap.width, cap.height, { threshold, includeAA: false })
    if (numDiff > maxDiffPixels) { const s = dump(diff); throw new Error(`${label}: 差異像素 ${numDiff} > ${maxDiffPixels}，證據 ${s}__{capture,baseline,diff}.png`) }
}
```

**收集模式（可選；w-package-tools-e2e ≥ 1.0.11）**：上方骨架為首張不符即拋；套件版另提供收集模式，使全量比對一趟拍完每案全部階段、事後統一審差異與採用（SKILL §7.7、§7.11）。預設關閉，未設 `E2E_COLLECT` 且未給 `collect` 時行為不變。①`runBaselineCase` 比對端自動包入收集範圍（`collect` 預設依 `E2E_COLLECT==='1'`）；不經 `runBaselineCase`、於 `it` 內逐階段呼叫 `assertBaselineMatch` 者，以 `createBaselineCollector({ caseKey }).run(async () => { …逐階段比對… })` 包住案例本體（可常駐包著，未啟用時照常首張不符即拋；範圍外即使 `E2E_COLLECT=1` 仍立即拋錯，`assertBaselineMatch` 本身不讀環境變數）。②收集時：不符（超過容差、尺寸不同）照存三聯組於 `pendingDir`，缺標準圖記為「缺標準圖」並存 capture 為候選標準圖，通過亦記一筆；案例正常結束後有不符即拋固定格式之彙整錯誤（首行 `截圖與標準圖不一致 ×<不符張數>/<比對張數> [<案例鍵>]: <標籤>(<狀態>), …`）並寫案例清單 `<案例鍵>__<時間戳>__collect.json`。③語意斷言、不變式、操作逾時等其他錯誤照常立即拋出（以該錯誤為準），案例清單標 `failed`、證據不可採用；strict settle 未 settle 為截圖失敗，不被收集。④與產製模式互斥（`runBaselineCase` 產製端與 `getE2eMode` 遇 `E2E_COLLECT=1` 即拋錯）。⑤審查與採用：`node node_modules/w-package-tools-e2e/tools/reviewPending.mjs --since <T> [--crops <dir>] [--accept <標籤,...>] [--dry-run] [--root <dir>]`（SKILL §7.11；規格見套件 README §2.8）。

## C10 typeIntoInput（Pattern D）與表格 cell 版

```js
export async function typeIntoInput(page, locator, value) {
    await locator.waitFor({ state: 'visible', timeout: 5000 }); await page.waitForTimeout(1000)
    for (let attempt = 1; attempt <= 3; attempt++) {
        await locator.click()
        await page.waitForFunction((el) => document.activeElement === el, await locator.elementHandle(), { timeout: 3000 })
        const cur = await locator.inputValue(); if (cur) { await page.keyboard.press('End'); for (let k = 0; k < cur.length + 2; k++) await page.keyboard.press('Backspace') }
        await page.keyboard.insertText(value); await page.waitForTimeout(200)
        if ((await locator.inputValue()) === value) return
        console.warn(`typeIntoInput 第 ${attempt} 次漏字，重試`); await page.waitForTimeout(400)
    }
    throw new Error('typeIntoInput 3 次仍漏字')
}
export async function typeIntoCell(page, rowIndex, colId, value) {   //【adapter】ag-grid
    const cell = page.locator(`.ag-row[row-index="${rowIndex}"] .ag-cell[col-id="${colId}"]`).first()
    await cell.scrollIntoViewIfNeeded()
    const box = await cell.boundingBox()
    await cell.dblclick({ position: { x: box.width / 2, y: Math.min(6, box.height / 4) } })   //雙擊取上緣(下緣常被隱形捲軸層蓋住, text-input-patterns.md Pattern B)
    const inp = page.locator('.ag-cell-editor input, .ag-cell-edit-wrapper input').first(); await inp.waitFor({ state: 'visible' }); await page.waitForTimeout(800)
    await typeIntoInput(page, inp, value); await page.keyboard.press('Enter'); await page.waitForTimeout(500)
}
```

## C11 waitUntilExist

```js
export async function waitUntilExist(page, label, fn, opts = {}) {
    const { timeout = 15000, arg = null, polling = 100 } = opts
    const fail = () => new Error(`waitUntilExist 超過 ${timeout}ms 仍找不到「${label}」`)
    //async 判斷: waitForFunction 會把回傳之 Promise 當 truthy 立即放行(不重試、逾時無效)——改以逐次 evaluate 輪詢並 await 結果
    if (fn.constructor && fn.constructor.name === 'AsyncFunction') {
        const deadline = Date.now() + timeout
        while (Date.now() < deadline) { if (await page.evaluate(fn, arg).catch(() => false)) return; await new Promise((r) => setTimeout(r, polling)) }
        throw fail()
    }
    try { await page.waitForFunction(fn, arg, { timeout }) } catch (err) { throw fail() }
}
```

**`page.waitForFunction` 之判斷函數不可為 async**（Playwright 1.62 `coreBundle.js` 之輪詢以 `const success = predicate(); if (success) fulfill(success)` 同步判斷）；手寫 `waitForFunction(async () => { ...await 兩次 rAF... })` 之「表格靜止」等待實際只評估一次即放行。audit 見末節。

**瀏覽器外之非同步結果用測試行程端輪詢（套件 `pollUntil(label, fn, { timeout, interval })`）**：後端週期計時器寫資料庫（封鎖、補登記）、背景程序產檔等不在頁面內，`waitUntilExist` 等不到；`fn` 於測試行程執行、可用閉包、可 async，拋錯視為未成立，回傳 truthy 值即為結果（例：`let ips = await pollUntil('ips 補登記', async () => { let rs = await woItems.ips.select({ ip }); return rs.length ? rs : null }, { timeout: 60000 })`）。取代「固定等 N 秒再讀 DB」——計時器於負載高時延遲（SKILL §4.4）。

## C12 settle 訊號（條件式）

`waitDrawerReady`（見 C6）。表格載入／重排之 idle：**雙重 rAF 無效**（SKILL §8.1 負面斷言：只等兩幀、且多以純文字或格數為簽章，抓不到 1px 位移與 transient 空白態）；改用「列內容＋容器／標頭／列之幾何＋捲動量」簽章連續穩定 ≈1s（套件 `waitGridIdle(page, { stableMs, scope, requireSelector, minCells })`；頁面無表格即放行，逾時拋錯）。表格 mutation 簽章（存檔／新增／刪除後）：

```js
export async function waitMutationSettled(page, { n = 10, timeout = 15000 } = {}) {   //連續 n 筆（polling 200ms ≈ 2s）簽章全同才放行
    await page.evaluate(() => { window.__sigs = [] })
    await page.waitForFunction((need) => {
        const t = document.querySelector('.op-title'), r = t && t.getBoundingClientRect()
        const sig = [t ? t.textContent.slice(0, 60) : '', r ? `${r.x},${r.y}` : '', document.querySelectorAll('.ag-cell').length, (document.querySelector('.ag-row[row-index="0"]') || {}).outerHTML || '', document.body.innerText.length].join('|')
        const w = window; w.__sigs.push(sig); if (w.__sigs.length > need) w.__sigs.shift()
        return w.__sigs.length === need && w.__sigs.every((s) => s === w.__sigs[0])
    }, n, { timeout, polling: 200 })
}
```

## C13 regen 入口骨架：兩端呼叫同一個單一案例管線

**原則**：產製端與比對端呼叫**同一個函數**（套件 `runBaselineCase`），順序固定為 prepare（開瀏覽器前，DB 重置、換設定）→ launch（每案 fresh）→ openPage → beforeRun → run（流程中每階段截圖後**當場**語意斷言，狀態仍在畫面上）→ 正規化截圖 → stages 檢查（產出圖鍵＝宣告）→ semantic → verify（DB／端到端不變式）→ 產製端逐張依篩選寫檔（**全部斷言通過才寫、任一失敗一張不寫**）／比對端逐張比對 → finally 關瀏覽器 → afterCase。只能在 mocha 行程內執行之檢查（例如會拖住事件迴圈之 node 端 API client）以 `ctx.mode === 'compare'` 分流並於檔頭註明依據。手寫兩份流程（產製一份、比對一份）＝補丁；「產製端不跑語意斷言」＝缺陷。

(a) 直跑：

```js
let cases = [   //順序＝mocha it 順序；title＝it 標題（--grep 依之）；stages＝該案產出之全部圖鍵
    { name: 'E2E-001-list-loaded', title: '...', run: runList, stages: ['E2E-001-list-loaded'] },
    { name: 'E2E-002-delete', title: '...', run: runDelete, stages: ['E2E-002-1-row-selected', 'E2E-002-2-deleted'], verify: async (ctx) => { /* DB 不變式 */ } },
    { name: 'E2E-003-shared', title: '...', run: runShared, stages: ['E2E-002-2-deleted'], compareOnly: true },   //共用他案標準圖：產製端照跑斷言、一張不寫；run 回傳 { 'E2E-002-2-deleted': buf }（裸 Buffer 會以案例鍵命名而與宣告不符）
]
async function runCase(mode, lang, c, extra = {}) {
    return await runBaselineCase({ mode, lang, name: c.name, run: c.run, stages: c.stages, verify: c.verify, compareOnly: !!c.compareOnly,
        launch: launchBrowser, openPage: (b) => openCasePage(b, { contextOptions: { viewport: { width: 1440, height: 900 } } }),
        prepare: async () => { await resetToBaseSeed() }, pathOf: (lg, key) => `test/pics/<flow>/<flow>-${lg}-${key}.png`, ...extra })
}
async function generateBaseline() {
    process.env.E2E_STRICT_CAPTURE = '1'
    let gate = createBaselineGate({ langs, cases })   //截圖「之前」解析 --names / --langs / --write-mode / E2E_BASELINE_OUT_DIR；不符即拋錯
    console.log(gate.describe())
    await ensureBrowser()   //C1: 取得瀏覽器(直跑入口無 mocha 時限)
    await startServersOnce()
    for (let lang of gate.langs) for (let c of gate.casesFor(lang)) await runCase('regen', lang, c, { gate })
    gate.finalize()   //--names 任一項未產出即拋錯（不靜默略過）；另依宣告靜態檢查標準圖目錄之孤兒圖（runBaselineCase 經 gate.usePathOf 告知 pathOf），有即拋錯列出
    cleanup()         //【必】非 mocha 環境須顯式呼叫
}
if (process.argv.includes('--baseline')) { generateBaseline().catch((err) => { console.error(err); process.exit(1) }) }
else { for (let lang of langs) describe(`<flow> [${lang}]`, function() { before(async function() { this.timeout(BROWSER_HOOK_TIMEOUT_MS); await ensureBrowser() }); for (let c of cases) it(c.title, async function() { await runCase('compare', lang, c, { onKnownDefect: () => this.skip() }) }) }) }
```

(b) mocha REGEN（同一個 `it()` 在 `--baseline`／`E2E_REGEN=1` 時寫圖）：`before` 同 (a) 之比對分支先取得瀏覽器（C1），`it()` 內同樣呼叫 `runBaselineCase({ mode: REGEN ? 'regen' : 'compare', gate: REGEN ? createBaselineGate({ langs, cases }) : null, ... })`——**不可**在流程中逐階段「比對函式兼寫檔」（先寫圖後斷言，後面斷言失敗時已寫入半套新圖）；兩案共用同一張圖者其一宣告 `compareOnly`（否則同一張被兩案重寫）。個別檔不得自行 spawn / 判讀 REGEN。

**篩選語意（`createBaselineGate`）**：`--names` 每項可帶 `<語系>-` 前綴；解析順序①完全等於已宣告之階段圖鍵→只寫該張 ②案例鍵之完全或**邊界**前綴（`E2E-005` 命中 `E2E-005-x`、不命中 `E2E-0051-x`）→該案全部階段 ③階段圖鍵之邊界前綴 ④案例未宣告 stages 時依編號執行、執行後未產出由 `finalize()` 拋錯；命中只比對之案例、不符任何鍵、旗標缺值或值以 `--` 開頭一律拋錯並列出可用鍵；`--langs` 完全比對；`--write-mode all｜missing｜changed`（missing＝追加案例只補缺圖；changed＝只寫差異超過差異上限（預設＝比對容差；設 `E2E_BASELINE_KEEP_SAME=1` 時其判定改由下段之有變更才改寫取代）或尺寸不同者，機械化「不重寫已審過之圖」）；`E2E_BASELINE_OUT_DIR` 只改寫出路徑（等價驗證用），比對端讀取不受影響。自檢：`node test/e2e-<flow>.test.mjs --baseline --names __none__` 須於啟動任何服務之前報錯並列出可用鍵。

**有變更才改寫與差異上限（必備）**：產製端寫檔前，以比對端同一套覆蓋（C8）與同參數 pixelmatch 判定新截圖與現有標準圖之差異，不超過**差異上限**者保留原檔不寫。**≥ 1.0.11 經套件 `writeBaselineIfChanged`（`runBaselineCase` 產製端自動使用）**：設 `E2E_BASELINE_KEEP_SAME=1` 啟用（預設關閉，未啟用即直接寫出、不讀標準圖）；判定依序——標準圖不存在→寫（`missing`）；`transient` 宣告之暫時狀態圖（畫面只停留短暫、截到之影格取決於時序：提示訊息滑入中、載入中轉圈、進度條）且標準圖已存在→不改寫；以 `compareBuf`（比對端覆蓋，兩端共用同一函數；未給即當次截圖）處理後與標準圖比：尺寸不同→寫（`sizeChanged`），RGBA 逐像素相同→保留（`same`），否則依 `E2E_BASELINE_KEEP_MAXDIFF`——未設＝比對端容差（`maxDiffPixels`，預設 100）、`0`＝只保留 RGBA 逐像素相同者（計數 0 而 RGBA 不同者——低於 `threshold` 之均勻色差、被忽略之反鋸齒像素——照寫，原因 `rgbaDiff(diff=0px)`）、`N`＝pixelmatch 計數 ≤ N 保留（`same(diff=Npx≤N)`）、否則寫（`diff=Npx`）；格式非非負整數即於開瀏覽器前拋錯。全量重產趟設 `0`，使計數 > 0 與計數 0 而 RGBA 不同者皆寫出交審（SKILL §7.11；取捨與建議值見 [full-run-and-instances.md](full-run-and-instances.md) §3 第 2B 步）。寫出者為當次截圖本身（非覆蓋後之影像）；啟用時 `--write-mode changed` 之容差判定由此取代（否則 gate 之 100px 會先行保留，使 `KEEP_MAXDIFF=0` 失效）；比對端覆蓋寫在自訂 `match` 內者，判定看不到該覆蓋（會多寫），故覆蓋請給 `runBaselineCase` 之 `compareBuf`，配自訂 `match` 時須明給與之相同之 `maxDiffPixels`（或 `keepMaxDiff`／`KEEP_MAXDIFF`），否則於開瀏覽器前拋錯。缺此能力者重產一趟就改寫全部標準圖，`git diff --stat test/pics` 失去判斷變更範圍之能力（SKILL §7.9），只能靠對本輪副本還原（共用層 < 1.0.11 之退路見 [test-e2e-check-history_202611.md](test-e2e-check-history_202611.md)）。

**逐案例續跑（全量重產趟用，建議）**：上方直跑骨架之迴圈直接 `await runCase`，一案拋錯即中止整個流程，其後案例與 `finalize()` 都不執行。全量重產趟需要每案皆有狀態：產製入口宜逐案例捕捉失敗並續跑其餘案例，結束時列出寫出／保留／失敗／pending／未執行，`finalize()` 照跑，有任一失敗即以非零離開碼結束。逐案例續跑待共用層支援；未支援前依本節之專案層作法：專案之產製入口自行逐案捕捉失敗並續跑，或失敗後以 `--names` 指定其餘案例續跑。

**比對端遇第一張不符即拋錯者**（流程中逐階段比對，或管線逐張比對而不續比），該案其後各張不比對、不 dump，流程中比對者連截圖都沒有；未啟用收集時 `./testPending/` 之 capture 不得複製為標準圖（只有第一張，且繞過本管線之斷言與覆蓋），補齊靠收集模式（≥ 1.0.11，見 C9〈收集模式〉）、重產趟或定點重產（SKILL §7.7、§7.11）。收集證據之 capture 同樣不得手動複製為標準圖，採用只經 `reviewPending.mjs --accept`／`acceptPendingShots`。流程既未經 `runBaselineCase` 亦未包 `createBaselineCollector` 者，補齊靠重產趟。

regen 入口硬 guard：`if (REGEN && (env.E2E_BARE || env.E2E_DIAG)) throw`（套件 `getE2eMode()`）。

## C14 端點

```js
const BACKEND_PORT = 11006, FRONTEND_PORT = 8090   //基準埠：≥ 8000、與他專案錯開、寫死不隨機；映射表載明；實際埠經 resolveE2ePort（自 e2eLib.mjs 橋接匯入）接受整體位移（C2〈埠與路徑可位移〉，≥ 1.0.11）
export const apiBaseUrl = `http://127.0.0.1:${resolveE2ePort(BACKEND_PORT)}`, baseUrl = `http://127.0.0.1:${resolveE2ePort(FRONTEND_PORT)}`
export const projRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..')   //本模組位於 test/tools/，上兩層為專案根；相對路徑一律由此解析
export const testDir = join(projRoot, 'test')                                        //test/_tmp、test/pics 由此衍生，不用 __dir（那是 test/tools）
```

## Audit 指令（改一檔就掃全部 `test/e2e-*.test.mjs` 與 `test/tools/*.mjs`）

以 Grep 工具逐式搜尋（`output_mode: content` 顯示行號，只列檔名者用 `files_with_matches`；無 Grep 工具時用 `git grep -nE`）。範圍預設為 `test/e2e-*.test.mjs` 與 `test/tools/*.mjs`，另有指定者從其指定：

1. 範圍 `test/`：下式——應為空：啟動一律經 w-playwright，不直接依賴 playwright。

```text
chromium\.launch|(from |require\(|import\()['"](@playwright/test|playwright(-core)?)(/[^'"]*)?['"]
```

2. 範圍 `test/`：`launchChromium`（只列檔名）——自寫 wrapper 者只列 wrapper 所在檔；wrapper 取自 w-package-tools-e2e 者應為空。
3. 範圍 `test/e2e-*.test.mjs`：`process\.argv\.includes\('--baseline'\)`（只列檔名），對列出之各檔再搜 `cleanup\(\)`——缺者為缺口（直跑入口須顯式 cleanup）。
4. 範圍 `test/e2e-*.test.mjs`：`spawn\(`（只列檔名）——個別檔不得自行 spawn server。
5. 範圍 `test/e2e-*.test.mjs`：`\.fill\(|vm\.|\$store\.commit`——act 階段不得出現（setup 例外須註解）。
6. 範圍 `test/e2e-*.test.mjs`：`async function typeInto|async function waitUntilExist|async function resetDb`——應只在 test/tools/e2e-setup.mjs。
7. `__e2e_box__|createElement\('div'\)`——紅框不得注入 DOM（含測試檔內自訂 capture helper）。
8. `localhost`——端點應為 127.0.0.1。
9. 範圍 `test/e2e-*.test.mjs`：`function writeBaseline|function argList|function nameMatch|baselineNamesFilter|function shouldGen`——手寫篩選／寫檔應為空（改 createBaselineGate＋runBaselineCase）。
10. 範圍 `test/e2e-*.test.mjs`：`writeFileSync`——只容參考片段自舉（_ref 類）；標準圖寫檔一律經管線。
11. `requestAnimationFrame\(\(\) => requestAnimationFrame`——雙重 rAF 為無效 settle，改 waitGridIdle 類內容＋幾何簽章。
12. 範圍 `test/`：`waitForFunction\(\s*async`——應為空：async 判斷會被當 truthy 立即放行；需 await 者改 waitUntilExist（套件版自行輪詢）。
13. 範圍 `test/e2e-*.test.mjs` 與 `test/tools/e2e-setup.mjs`：`from 'w-package-tools-e2e/src/`——應為空：一律經 test/tools/e2eLib.mjs 單一橋接（最小骨架無橋接檔，直接匯入，不適用）。
14. 範圍 `test/`：`setBrowserTypeForTest`（只列檔名），對列出之各檔再搜 `routeLaunch|\.route\(|newContext`——替身內自行掛路由或包裝啟動者，改為共用處之 `onBrowserCreated` 鉤子一處掛上。

```bash
node node_modules/w-package-tools-e2e/tools/auditWaits.mjs --only C,E,R .                                                # 固定等待候選：逐一判讀有無非同步來源（SKILL §4.4），有則改偵測／pollUntil
```
