# e2e-setup 落地契約

對應 SKILL.md §3。函式名可依專案慣例改，行為不可少。通用實作都在自有套件 `w-package-tools-e2e`（devDependency），專案只寫組態與專案專屬之互動；API 細節以該套件 `README.md` 與 `src/` 為準，本檔只寫必須照做之處與陷阱。

新建時由 `e2e-setup-example.md` 之三個檔（橋接檔、setup、測試檔）改起。瀏覽器由 `w-playwright` 取得與啟動，不直接依賴 `playwright`／`playwright-core`，也不用 `npx playwright install`。

## 0.5 參考實作套件：w-package-tools-e2e

- 專案一律經 `test/tools/e2eLib.mjs` 單一橋接檔引用；`e2e-setup.mjs` 只留埠、啟動指令、種子、settle 組合、夾邊方式。手寫第二份截圖、比對、篩選、生命週期就是補丁堆積。
- CLI 直接以 node 執行，不經橋接：`node node_modules/w-package-tools-e2e/tools/<名>.mjs`（`auditBoxes`、`auditWaits`、`reviewPending`、`genCdnManifest`、`portProbe`、`shardE2e`）。
- 升版時差異清單要含該套件之 `dependencies`：原始碼沒變而 `w-playwright` 升版，截圖用之 Chromium 就可能換版。比 `node_modules/playwright-core/browsers.json` 之 chromium revision，不同即全部標準圖要重新比對。

| 契約 | 套件模組 | 專案要決定的 |
|---|---|---|
| C1 | `launchBrowser`、`chromiumLaunchArgs` | 案內關閉自動安裝 |
| C2、C3 | `reserveE2ePorts`、`resolveE2ePort`、`createServiceManager`、`registerCleanupHooks`、`createTempSettings` | 服務清單、就緒判準、需要之設定鍵 |
| C5 | `openCasePage` | viewport、locale、登入就緒條件 |
| C6 | `captureStable`、`waitDrawerReady`、`waitColResizeOverlay`、`resetAgGridScroll`、`probeStuckTooltip`、`waitStyleSheets`、`withAlertHeld` | settle 組合 |
| C7 | `captureStableWithBox`、`stepShots`、`itemsUnionBox`、`gridContentBox`、`inkRect`、`canvasInkRects`、`rowBoxSel` | 夾邊方式、整列之容器順序 |
| C8 | `maskRegions`、`overlayRegions`、`overlayImageAt`、`cropRegion` | 不可固定之值在哪、如何量 |
| C9 | `assertBaselineMatch`、`createBaselineCollector` | 不經 `runBaselineCase` 者以 `run` 包住案例 |
| C10、C11 | `typeIntoInput`、`typeIntoNthInput`、`waitUntilExist`、`pollUntil` | 逾時 |
| C12 | `waitGridIdle`、`waitAlertGone`、`waitScrollIdle` | 範圍、必要選擇器 |
| C13 | `runBaselineCase`、`createBaselineGate`、`writeBaselineIfChanged`、`createKnownDefect`、`findOrphanBaselines`、`getE2eMode` | 案例宣告 |
| 驗證 | `reviewPendingShots`、`acceptPendingShots`、`compareImageDirs`、`snapshotBaselines`、`diffBaselineSnapshots`、`runIsolatedE2e`、`assertTextSpec`、`pageHasText`（後兩者逐文字節點比對，不判是否看得見：隱藏之字照樣命中，被標籤拆開者找不到） | — |
| 其他 | `createDistGuard`（測試期間 dist 被改即報）、`warnDistStale`（src 比 dist 新即警告）、`createCdnLocal`（CDN 資源改由本機供應，測試不外連） | 目錄、清單 |

**既有專案改用套件，要證明標準圖沒變**：①`snapshotBaselines('./test/pics')`。②以現行碼產到暫存目錄（`E2E_BASELINE_OUT_DIR=./test/_tmp/eqv-0`）作對照。③先換共用層、再換測試檔，各再產一次，以 `compareImageDirs` 比對，不同者逐張歸因。④`--write-mode changed` 實跑須零寫出。⑤mocha 全跑、單案、逐檔 runner 各跑一次。⑥`diffBaselineSnapshots` 為 unchanged。參考片段自舉（`_ref` 類）不受暫存目錄影響，先確認該類檔案皆已存在，否則會寫進正式目錄。

## C1 launchBrowser

- 測試、產製、探查腳本都走同一個 wrapper。套件之 `launchBrowser` 預設 `autoInstall:true`、`installDeps:true`，`runBaselineCase` 又以不帶引數之方式呼叫 `launch`，所以 wrapper 要固定關閉兩者：瀏覽器只在 `before`（或直跑入口）以 `ensureBrowser()` 取得一次，並給 `LAUNCH_HOOK_TIMEOUT_MS` 之時限（可能遇首次下載）。漏接者會以 `E_BROWSER_MISSING` 失敗；取不到就失敗，不 `skip`。
- 旗標組已含 `--lang=zh-TW` 與固定字型算繪、停用平滑捲動等。`w-playwright` 直接使用而沒給 `--lang` 時會補主機語系，`sans-serif` 等字族選字隨主機改變，截圖就跨機器不同。改旗標等於全部重產，先取得授權（SKILL §7.9）。
- `opt.args` 只要有一個元素不是有效字串，整個 `args` 會被忽略。
- `PWDEBUG` 為 inspector 類之值（`console`、`0`、`false`、空字串不擋）或 `SELENIUM_REMOTE_URL` 有值時拒絕啟動（`E_ENV`）；`PLAYWRIGHT_BROWSERS_PATH` 要在載入模組前設好。
- 要對每個瀏覽器做同一件事（掛路由、攔外網、包 `close`），在共用處用 `w-playwright` 之 `onBrowserCreated` 掛一次，不在各個 `setBrowserTypeForTest` 替身裡各包一層：替身是取代式，只有最後一個生效，必有一處漏掛而連到真實外網。處理器要 `return` 其 Promise；鉤子失敗以 `E_LAUNCH_HOOK` 拋出而不附原錯誤，要從 `funLog('hook-error')` 印出。

## C2 startServersOnce / cleanup

- `reserveE2ePorts([全部基準埠])` 放在 setup 最上層，早於任何 `resolveE2ePort`、`createServiceManager`。之後一切埠（網址、設定檔內之埠、proxy 目標、redirect）都由 `resolveE2ePort(基準埠)` 或 `spawn({ port })` 收到之實際埠衍生，不得寫死在服務端。`probeHttp`、`killPortListeners`、`listenerPids` 收的是實際埠，不另位移。
- `services[].url` 給字串時，其埠須等於基準埠；要自訂路徑用函數 `(port) => 網址`。
- 首次啟動失敗後，其後呼叫也會拋錯（`E2E_START_FAILED`，`err.cause` 為原錯）；要重試先 `cleanup()`。
- 就緒後套件會核對該埠之監聽者是不是本服務（不符 `E2E_PORT_NOT_OWN`，查不到 `E2E_PORT_OWNER_UNKNOWN`）。啟動器先結束、由孫行程接手之寫法無法核對，改為直接起服務，或給 `verifyOwner`。
- 前端服務二選一並寫進映射表：(a) dev server 加 proxy；(b) 先 build，由後端供應 `dist`（由伺服器注入語系等設定者只能用這種；改了 src 要重 build，否則測的是舊畫面）。
- 種子資料要可重複：初始化腳本若是 upsert，先刪整個資料庫目錄再跑，看到完成訊號才算就緒。資料庫重建要在後端開啟之前做，放 `beforeSpawn`。
- 可寫路徑（資料庫、上傳夾、`test/_tmp/`）一律以 `projRoot` 解析，不寫絕對路徑，多開實例時才只需給位移。
- 第三方 client 內有計時器而無法關閉者，在 root `after` 呼叫 `process.exit()` 並註明原因。

進離場與殺程序之規則見 [lifecycle-ports-isolation.md](lifecycle-ports-isolation.md)。

## C3 restartBackend + genTempSettings（條件式）

有案例需要不同之伺服器設定（語系注入、mock 開關、寄信失敗）時才需要。`createTempSettings({ basePath: './settings.json', tmpDir: './test/_tmp', forbiddenKeys })` 產生 `genTempSettings(overrides)`；以 `restart('backend', { args: [設定檔], env })` 重啟，`env` 之同名鍵會蓋過 `.env`。用後在 `try/finally` 以原設定重啟，並於 `cleanup` 呼叫 `cleanupTempSettings()`。設定檔內之埠要給實際埠。

## C4 DB 重置（條件式，三種合法作法）

有持久資料時才需要，放 setup 共用，不在各測試檔各抄一份：

- (a) 直接以資料庫 API 清表再插種子。
- (b) 開一個用完即丟之頁面呼叫後端 API 寫入，等狀態就緒後關掉；不在案例之頁面上做。
- (c) 建庫一次存快照目錄，每案複製回去（SKILL §6）。資料庫只以路徑引用之實體檔（上傳檔、附件、匯出檔）不在快照內，須另有清單（相對路徑、大小）與備份，全量執行前後各核對一次，缺檔即中止並複製回來——缺檔之症狀是下載逾時、重複檔提示消失等，很像偶發。不得在快照所屬之專案根單獨執行會改寫這些檔案之種子腳本（檔名一換，快照之引用全部落空）；重建時快照、實體檔、清單一起重建。

## C5 openApp / setLang（條件式）

有登入或多語系時才需要。`openApp(browser)`＝`openCasePage`＋前往首頁＋等「登入完成且譯文已就緒」（看某個譯文鍵不再等於鍵名）。`setLang` 屬前置動作，可經程式切換；切換後等譯文與版面就緒，預設語系也等同樣時間，兩種語系之時序才一致。

## C6 captureStable

- 套件之順序：滑鼠移到 (0,0) → `initialWaitMs`（1500）→ `settle[]` → 凍結行內 SVG 動畫 → 等樣式表 → 等字型 → `beforeShots[]` → 每 200ms 連拍至多 8 次，逐位元相同才算穩定。產製時設 `E2E_STRICT_CAPTURE=1`，未穩定即拋錯而不寫圖。
- 專案把會動之元件加進 `settle`：抽屜 `waitDrawerReady`、拖曳分隔條 `waitColResizeOverlay`、表格 `waitGridIdle`＋`resetAgGridScroll`。提示框殘留用 `beforeShots: [probeStuckTooltip]`（SKILL §10）。
- `<img>` 內之 SVG 動畫凍不住，套件預設貼上去掉動畫之靜態影格（`imgSmilFill:'static'`）。此區座標在全頁截圖要用頁面座標，套件已自動處理；自寫遮罩時若用視窗座標，捲動後會遮錯位置。

其他穩定性規則見 [capture-stability.md](capture-stability.md)。

## C7 captureStableWithBox（紅框後合成）

- 紅框畫在截圖之後，不注入 DOM。目標、遮罩、捲動量都在截圖前同一時點量，並依 `shotOpts` 換算座標：自訂 `capture` 改變截圖範圍（視窗、`clip`）者，同一參數須另給 `opt.shotOpts`，否則框與遮罩錯位。
- 目標找不到、尺寸為 0 或夾邊後過小即拋錯；確屬設計才給 `allowNoBox:true`。選擇器、Locator 與帶 `probe` 之量測型目標被別的元素蓋住也會拋錯（`coverCheck`）；直接給定之矩形與未帶 `probe` 者（`gridContentBox`、以選擇器字串給定之 `itemsUnionBox`）不檢查遮蔽，須另以 `elementFromPoint` 或目視確認。
- 只有陣列之第一個目標會被捲入視窗，所以順序會影響截圖；表格整列要聯集中央與固定欄兩個容器，用 `rowBoxSel(i, { order, scope })`，對話框內之列要給 `scope`。
- 框線與內容之距離、一組多個項目、畫布上之目標，見 [baseline-as-manual.md](baseline-as-manual.md) §3。

## C8 遮罩（條件式）

有凍不到之值（產製時間、耗時、使用率）才需要。做法是比對端以標準圖自身同座標之內容蓋上當次截圖再比，產製端原樣寫出；放共用層一處，以 `runBaselineCase` 之 `compareBuf` 給入，兩端才會用同一套覆蓋。被蓋掉之值另以語意斷言驗。不得以重產吸收這類差異。分類與程式見 [unfixable-values-masking.md](unfixable-values-masking.md)。

## C9 assertBaselineMatch

- 只比對，不寫檔；容差 `maxDiffPixels` 100、`threshold` 0.1、忽略反鋸齒；尺寸不同即失敗。失敗時把當次截圖、標準圖、差異圖存到 `./testPending/`，檔名帶毫秒時間戳，永不覆蓋。
- **收集模式**（`E2E_COLLECT=1`）：一趟拍完每案全部階段，結束時才彙整報錯。經 `runBaselineCase` 者自動生效；在 `it` 內自行逐張比對者，用 `createBaselineCollector({ caseKey }).run(async () => { … })` 包住案例。語意斷言、逾時等其他錯誤仍立即拋出，該案證據不可採用。與產製模式互斥。
- 證據不得手動複製成標準圖，只經 `reviewPending.mjs --since <時間> [--crops <dir>]` 審圖後以 `--accept <標籤,…>` 採用（SKILL §7.11）。

## C10 typeIntoInput

真鍵盤輸入並回讀驗證，漏字重試。表格儲存格先雙擊上緣進入編輯（下緣常被隱形捲軸層蓋住），再對編輯器輸入。各種輸入情境見 [selector-pitfalls.md](selector-pitfalls.md) §2。

## C11 waitUntilExist

- `page.waitForFunction` 之判斷函數不可為 async：回傳之 Promise 被當成真值而立即放行，等於沒等。套件之 `waitUntilExist` 遇 async 函數會自行輪詢。
- 頁面外之非同步結果（後端計時器寫資料庫、背景程序產檔）用測試行程端之 `pollUntil(label, fn, { timeout, interval })`，不用固定秒數。

## C12 settle 訊號（條件式）

表格載入或重排用 `waitGridIdle`（內容、幾何、捲動量之簽章連續穩定約 1 秒）。雙重 `requestAnimationFrame` 只等兩幀，抓不到 1px 位移與暫時之空白態，無效。頁面沒有表格時它直接放行，所以要給 `requireSelector` 或 `minCells`。存檔、刪除後標題或通知也會變者，簽章要把它們納入。

## C13 regen 入口骨架：兩端呼叫同一個單一案例管線

- 產製與比對都呼叫 `runBaselineCase`，順序固定：prepare → 開瀏覽器 → 開頁 → beforeRun → run（每階段截圖後當場做語意斷言）→ 核對圖鍵＝`stages` → semantic → verify → 產製端寫檔或比對端比對 → 關瀏覽器 → afterCase。全部斷言通過才寫，任一失敗一張都不寫。手寫兩份流程、產製端不跑斷言，都是缺陷。
- 產製可為直跑（見 `e2e-setup-example.md`）或 mocha 內（`E2E_REGEN=1`，`mode` 改為 `'regen'` 並給 `gate`）。不可在流程中逐階段「比對兼寫檔」。
- 兩案共用同一張圖時，其中一案宣告 `compareOnly: true`，且 `run` 要回傳 `{ 圖鍵: buf }`（只回傳 Buffer 會以案例名為鍵而與宣告不符）。
- 案例後段有已知缺陷：`run` 拋 `createKnownDefect(訊息, { ref, shots })` 並宣告 `defectStages`，前段照常產製與比對（SKILL §7.5）。
- 自訂 `match` 時要同時明給 `maxDiffPixels`。
- **篩選**：`--names` 可給圖鍵、案例鍵或其邊界前綴（`E2E-005` 命中 `E2E-005-x`，不命中 `E2E-0051`），可帶 `<語系>-` 前綴；不符任何鍵即拋錯。`--write-mode missing` 只補缺圖，`changed` 只寫超過容差者。`E2E_BASELINE_OUT_DIR` 只改寫出位置。
- **有變更才改寫（重產時必開）**：`E2E_BASELINE_KEEP_SAME=1`。未設 `E2E_BASELINE_KEEP_MAXDIFF` 時以比對容差判定；設 `0` 時只保留逐像素相同者，全量重產用 0，使小差異也寫出交審。`transient` 列出只停留短暫之畫面（提示滑入中、轉圈），已有標準圖就不改寫。沒開這項，重產一趟就改寫全部標準圖，`git diff --stat` 失去意義。
- 產製入口要逐案捕捉失敗並續跑，結束時列出失敗並以非零離開碼結束（寫法見 `e2e-setup-example.md`）；一案拋錯就中止，其後案例全無狀態。
- `getE2eMode()` 在產製模式遇 `E2E_BARE`、`E2E_DIAG`、`E2E_COLLECT` 即拋錯，不得繞過。

## C14 端點

基準埠 ≥ 8000、寫死、記入映射表（不必為了不撞而與他專案錯開，被占用時自動換埠）；主機一律 `127.0.0.1`（`localhost` 會先試 IPv6 而延遲）。`projRoot` 由 `import.meta.url` 上推兩層得到，`test/_tmp`、`test/pics` 由它衍生。

## C15 程序級假時鐘（條件式）

畫面含程式取當下時間寫入之欄位時才需要，見 [unfixable-values-masking.md](unfixable-values-masking.md) §3。

## Audit 指令（改一檔就掃全部 `test/e2e-*.test.mjs` 與 `test/tools/*.mjs`）

以 Grep 工具逐式搜尋：

| 樣式 | 應有結果 |
|---|---|
| `chromium\.launch` 與 `(from \|require\(\|import\()['"](@playwright/test\|playwright(-core)?)` | 空：一律經 w-playwright |
| `launchChromium\(` | 只在共用 wrapper；用套件 wrapper 者為空 |
| `process\.argv\.includes\('--baseline'\)` 或 `getE2eMode` 之直跑檔 | 同檔須有 `cleanup()` |
| 測試檔之 `spawn\(` | 空：服務由 setup 啟動 |
| 測試檔之 `\.fill\(`、`vm\.`、`\$store\.commit` | 操作階段不得出現；前置例外要註解 |
| `async function (typeInto\|waitUntilExist\|resetDb)` | 只在共用層 |
| `__e2e_box__`、`createElement\('div'\)` | 空：紅框不注入 DOM |
| `localhost` | 空 |
| 測試檔之 `function (writeBaseline\|nameMatch\|shouldGen)`、`writeFileSync` | 空；參考片段自舉例外 |
| `requestAnimationFrame\(\(\) => requestAnimationFrame` | 空 |
| `waitForFunction\(\s*async` | 空 |
| 測試檔與 setup 之 `from 'w-package-tools-e2e/src/` | 空：只在 `e2eLib.mjs` |
| `setBrowserTypeForTest` 同檔又有 `\.route\(`、`newContext` | 改用 `onBrowserCreated` 一處掛上 |
