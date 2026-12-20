# 專案 e2e 落地映射表範本（放各專案規則帳本 `sgud/rule/rulebook.md`；舊制為 `CLAUDE_rulebook.md`）

本技能只寫跨專案規則；每個專案在規則帳本（`sgud/rule/rulebook.md`；舊制為 `CLAUDE_rulebook.md`）內以下表為一節，記錄「本專案怎麼落地」——映射表屬規則帳本之一環。與帳本體例的對應：每列契約即一條規則；「本專案實名／模式」是站點全集；「偏離與依據」填了即「刻意不套」、空白且未落地即「未套」；可重跑之盤點指令沿用 [e2e-setup-contract.md](e2e-setup-contract.md) 末節之 audit 指令。**只寫名稱與模式，不寫行號**（行號會漂移；要定位用 Grep）。與技能契約（SKILL.md §3）不同之處必須在「偏離與依據」欄說明，否則視為缺口。

```markdown
## e2e 落地映射（規則帳本之一節；對應全域技能 role-coder-for-test-e2e §3 契約）

### 服務與 port

| 項目 | 值 |
|---|---|
| 後端 | `node srv.mjs`（port NNNNN，≥ 8000、與他專案錯開、寫死不隨機） |
| 前端 | (a) `npm run serve`（port NNNN，≥ 8000 且與他專案錯開）/ (b) 先 `npm run build`，由後端 serve `dist` |
| w-screenctl | `SCREENCTL_TOKEN_FILE=./tmp/screenctl.token SCREENCTL_AUDIT_LOG_FILE=./tmp/screenctl-audit.jsonl CHROME_USER_DATA=./tmp/screenctl-user-data node node_modules/w-screenctl/g.mjs --evaluate --no-system`（port 7000，被佔用以 `PORT` 另選；1.0.27 起除 `/health` 外須帶 `Authorization: Bearer <token>`，見 SKILL.md §11.3） |
| seed 腳本 | `g_initialTestData.mjs`（hermetic：e2e 進場先刪 DB 目錄再跑；偵測 stdout `finish.`） |
| e2e 執行 | 單獨跑某檔：`npx mocha test/e2e-<flow>.test.mjs --reporter list --timeout NNNNNN` / 逐檔隔離（獨立程序）：`node test/tools/run-e2e-isolated.mjs` |
| 共用實作 | `test/tools/e2eLib.mjs` 單一橋接 → `w-package-tools-e2e/src/`（devDependency，寫明版號）；`e2e-setup.mjs` 只留組態與專案專屬原語 |

### 全量執行與臨時實例（技能 §7.11、§1.5；full-run-and-instances）

| 項目 | 值 |
|---|---|
| 收集趟（首選，w-package-tools-e2e ≥ 1.0.11） | 比對指令加 `E2E_COLLECT=1`（＋`E2E_STRICT_CAPTURE=1`）；各流程是否經 `runBaselineCase` 比對端，或以 `createBaselineCollector` 包住案例本體（未包者列缺口，該流程走重產趟）；審查與採用指令（`reviewPending.mjs --since <T> …`） |
| 重產趟（次選） | 各流程之產製指令（≥ 1.0.11：`E2E_BASELINE_KEEP_SAME=1`＋`E2E_BASELINE_KEEP_MAXDIFF=0`）；比對端覆蓋是否給 `compareBuf`、`transient` 宣告之暫時狀態圖 |
| 審差異 | 分類工具（腳本位置或套件 `compareImageDirs`）、並排裁圖之產出位置、本輪副本位置（`./tmp/<本輪>/pics-before/`） |
| 比對趟 | 逐檔隔離 runner；結果檔之位置與命名（以流程為單位） |
| 實體檔清單 | 快照不含之實體檔夾、清單檔位置、核對與修復指令（contract C4 (c)） |
| 埠位移 | 機制（≥ 1.0.11：`E2E_PORT_OFFSET`＋`resolveE2ePort`，基準埠清單）、位移單位（例：+100×N） |
| 臨時實例 | 來源樹複製之排除清單、以目錄連結指回之項目（`node_modules`、`test/pics`）、資料庫之建立方式、建立與移除之腳本 |
| 須留正式實例之流程 | 逐條列出與理由（畫面或期望值含主機與埠、外部登錄之固定網址、共用外部資源） |
| 導入驗證 | 首次採用之三項驗證結果與日期（full-run-and-instances §6） |

### 契約映射

| 契約 | 本專案實名 / 模式（括號內為套件模組與選項） | 偏離與依據 |
|---|---|---|
| C1 launch wrapper | `launchBrowser()`；旗標組：取自 w-package-tools-e2e 之 `chromiumLaunchArgs`（項目數以套件為準，見 capture-stability.md〈確定性渲染〉）/ 專案自訂（列出與套件之差異） | 例：專案另加 `--font-render-hinting=none`，依據＝本專案 2026-xx 字形重畫症狀；尚未改用套件現行旗標組因需全量重產 |
| C2 server lifecycle | `startServersOnce({ backendOnly })` / `cleanup()`；root `after` + 直跑顯式 cleanup | |
| C3 換設定重啟 | `restartBackend(path, envOverride)` / `genTempSettings(overrides)` → `test/_tmp/settings-e2e-*.json`（cleanup 刪除；絕不放 `./tmp/`） | |
| C4 DB 重置 | `resetToBaseSeed()`（直接 DB）/ `resetDb(browser, seed)`（throwaway page）/ 快照複製（快照位置；快照不含之實體檔清單見〈全量執行與臨時實例〉） | |
| C5 進站與語系 | `openApp(browser)`（`?token=sys`）/ `setLang(page, lang)` | |
| C6 截圖 | `captureStable(page, { initialWaitMs: 1500 })`；截圖範圍：全頁 / 視窗（含重排原因，見技能 §8.5） | 例：某流程改視窗截圖，依據＝全頁截圖觸發 resize 使抽屜翻面／圖片瀏覽器重排（探測 log 路徑） |
| C7 紅框 | `captureStableWithBox`：sharp 合成 / **DOM 注入（缺口，待遷移）** | |
| C8 遮罩 | `maskRegions` / `overlayRegions`（`_staref-*` 自舉）/ `{ sel, fixedWidth }`；非決定性畫布：比對端「標準圖覆蓋＋DOM 貼回」（函式名、貼回目標清單、命中數自測腳本）；跨流程共有動態區（主頁即時數值）之共用覆蓋函式；**不可固定之值清單**（每列：值／出現之流程與畫面／覆蓋函式／語意斷言，見 unfixable-values-masking §2） | 例：地圖／三維畫布不填黑，依據＝手冊須見畫面；產製時間、耗時採比對端覆蓋而不填黑，依據＝手冊須見版本行；半透明貼回層之殘餘風險列觀察項 |
| C9 比對 | `assertBaselineMatch(buf, path, label, opts)`（只比對不寫檔；寫檔只在 C13 產製入口、全部斷言通過後為之，套件 `runBaselineCase`）；pixelmatch `includeAA:false, threshold 0.1, maxDiffPixels 100`；fail-dump `./testPending/` | |
| C10 輸入 | `typeIntoInput(page, locator, value)`；表格 `typeIntoCell` / `fillAgGridCell` | |
| C11 偵測等待 | `waitUntilExist(page, label, fn, { timeout, arg })` | |
| C12 settle 訊號 | `waitDrawerReady`（`[state]`）/ `waitMutationSettled`（簽章） | |
| C13 regen 入口 | (a) `node test/e2e-x.test.mjs --baseline [--names] [--langs] [--write-mode]` + `generateBaseline()` 末尾 `cleanup()` / (b) `npx mocha … --baseline` 或 `E2E_REGEN=1`；兩端皆 `runBaselineCase`、篩選 `createBaselineGate`、等價驗證 `E2E_BASELINE_OUT_DIR`；有變更才改寫（≥ 1.0.11：`E2E_BASELINE_KEEP_SAME`／`E2E_BASELINE_KEEP_MAXDIFF`）與差異上限；比對端收集（`E2E_COLLECT`，≥ 1.0.11） | 例：某檔仍手寫篩選或兩份流程＝缺口，列入已知缺口；支援專案缺「有變更才改寫」＝缺口 |
| C14 端點 | `baseUrl` / `apiBaseUrl`（127.0.0.1） | |

### 假服務與資料來源（技能 §0「假服務之回應從哪來？」）

| 服務 | 來源類別（錄製檔／手寫固定值／import 產品端程式） | 來源檔 | 受影響之流程與斷言（來源為產品端程式者＝改該程式時之重跑清單；手寫固定值者＝與產品端之核對方式） |
|---|---|---|---|
| 例：登入與權限 | import 產品端程式 | `test/tools/e2e-setup.mjs` 引 `server/<權限樹產生器>` | 權限流程（權限樹之鍵數、兩帳號之差異鍵數）、主畫面之文字快照與各帳號之標準圖 |
| 例：外部 API | 錄製檔 | `test/fixtures/<錄製檔>` | 錄製檔變動時重跑之流程 |

**典型錯誤形狀**：後端之權限樹產生器新增一個權限鍵、前端只在標題列加入口；改動者只重跑標題列所在之流程，而「兩帳號之差異鍵數＝N」之斷言與權限樹之快照在另一個流程轉紅——錄製檔一筆未改，要到全量執行才定位，或被誤當成 flake。

### 專案特有機制

- 例：統計頁確定性資料：`settings.staEventMock=true`（mock 資料集）/ fixture log `logs/e2e-*-fixture.log` / 合成 log 目錄 + `restartBackend(genTempSettings({ logFd }))`
- 例：in-memory 計數清除 API：`/api/cleanKpIpCallApi?token=…`
- 例：端到端不變式 helper：`getResolvedActiveTargets(page, userId)`
- 例：`api-doubleclick`（直呼後端 API 驗 mutex 契約：兩次皆成功 / 一成功一 reject；act 不經真 UI 者不以 `e2e-` 命名，SKILL §4.1）
- 例：api 測試層 root `after` 強制 `process.exit()`（第三方 client 內部 `setInterval` 無法 close）

### 已知缺口 / 待辦（對照技能 audit 指令）

- 例：`chromium.launch` 散落 N 處，待收斂為 wrapper
- 例：紅框仍 DOM 注入，待改 sharp 合成（幾何一致可免重產，需交叉比對證明）
- 例：N 檔產製端不跑語意斷言／手寫 `startsWith` 篩選，待改 runBaselineCase＋createBaselineGate（改後以暫存目錄重產做等價驗證）
- 例：表格 idle 仍用雙重 rAF N 處，待改內容＋幾何簽章（waitGridIdle）
```
