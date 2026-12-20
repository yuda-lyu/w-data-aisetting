---
name: role-coder-for-test-e2e
description: |
  E2E 測試建構與審查規範，主要適用 Playwright 真瀏覽器＋mocha＋pixel baseline 之專案（其他 runner 只採 case 推導、act、assert、隔離之通用原則）。內容：專案勘查與落地契約（核心必備與條件式 adapter）；單人與主代理派工（探測先行、計畫檔、實例內單鏈、逐張審圖）；從 spec 推導 case（完整度、變體、6 步 user path、affordance 全清單）；act 與 assert 依使用者觀察；每 case 全新瀏覽器與資料庫；標準圖即手冊用圖（每步兩張、一圖一框、已知缺陷不凍結、交審後才比對）；全量執行與臨時實例多開；截圖穩定性（settle、mouse park、假時鐘、確定性渲染旗標、畫布覆蓋＋DOM 貼回、不可固定之值於比對端覆蓋）；lifecycle 對稱與逐檔隔離；場景手冊（地圖、圖片瀏覽器、信件往返等）；探測與 w-screenctl；完成前勾選。細節在 references/。
  觸發條件：凡接觸 e2e 測試檔（檔名含 `e2e-`）——寫、改、審、拆、移除、重構、完整度盤查、flake 排查、標準圖產製或重產、全量執行——必先調用本技能，`SKILL.md` 整篇入 context，並讀完命中之參考檔後才動工；看到 e2e 工件即觸發。分工：spec 之撰寫與複審走 role-coder-for-spec；各層共通之測試規則走 role-coder-for-test。
---

# E2E 測試建構規範

本技能只寫**跨專案不變的規則與能力契約**；各專案的落地映射（函式實名、port、regen 模式、旗標組、服務模式、偏離與依據）屬規則帳本之一環，寫在該專案規則帳本（`sgud/rule/rulebook.md`；舊制為 `CLAUDE_rulebook.md`；已依類型分檔者依索引 `rulebook.md` 找分檔）的 e2e 映射節（範本：[references/project-mapping-template.md](references/project-mapping-template.md)）。**規則以本技能為準，落地細節以專案映射為準；映射表寫了「偏離與依據」的項目才算合法偏離，沒寫的視為缺口。** 正文中的 `$vo` / `csLogin` / WDrawer / ag-grid / eng-cht 等字樣皆為姊妹專案（Vue 2 + 同一套組件庫）**範例**，不是規則。

**與其他技能之分工**：spec 本身（含 `E2E-NNN` case 之 title／description／flow、〈已知落差〉）之撰寫、改寫與複審走 skill[role-coder-for-spec]；本技能只把**現成的 spec** 轉成 case 與標準圖，case 需要而 spec 沒寫或與實機不符之事實回 spec 補或改（§2.5）。各層測試共通之規則（斷言是 spec 之翻譯、語意斷言為主與 pixel baseline 補強之雙向約束、`e2e-`／`api-`／`unit-` 分層、目錄配置、mocha 與 port、測試數據真實性）走 skill[role-coder-for-test]；本技能只寫 e2e 專屬部分。

**閱讀順序**：§0 勘查 → §1 交付物 → §1.5 作業模式（單人或派工）→ §2 從 spec 到 case → §3 契約 → §4 act → §5 assert → §6 隔離 → §7 標準圖（操作手冊用圖）→ §8 穩定性 → §9 lifecycle → §10 場景 → §11 執行、探索與探測腳本 → §12 勾選。各節之參考檔見下表。

**沿革與版本**：本檔（SKILL.md）只寫現行規則。日期事件、已淘汰之舊版分支（共用層 < 1.0.11、w-component-vue < 2.5.24、Playwright ≤ 1.62 等）與實例數字集中於 [references/test-e2e-check-history.md](references/test-e2e-check-history.md)；共用套件版本以現行版為準（已對 w-package-tools-e2e 1.0.94 核對），專案落後現行版者依該檔之舊版分支。

## 依任務找章節與參考檔

**先逐列比對本表，命中者全部讀完才動工；開工後情境改變（例如改到鎖、開始下載外部檔）時回來再比對一次。**參考檔在 `references/`，末尾為檢核；接觸 e2e 測試檔皆須本檔全篇。

| 情境字樣 | 節 | 必讀之參考檔 |
|---|---|---|
| 主代理派工、多子系統、計畫檔、審子代理之圖 | §1.5 | `dispatch-and-review-workflow.md` |
| 並行跑、臨時實例、`E2E_PORT_OFFSET`、刪含目錄連結之夾 | §1.5 | `full-run-and-instances.md` §5 |
| 新建或審 e2e-setup、條件式 adapter、寫 helper、`e2eLib.mjs`、啟動後掛路由（`onBrowserCreated`） | §3 | `contract-adapters-and-helpers.md`（契約全文 `e2e-setup-contract.md`） |
| 文字輸入漏字、cell editor、controlled input | §4.2 | `text-input-patterns.md` |
| `locator.click` 逾時、自訂圓鈕／樹狀勾選框、`[style*=` 選擇器、鍵盤測試（Tab 後按 Esc／Enter）、從頁首重新 Tab | §4.3 | `selector-pitfalls.md` |
| `waitForTimeout`、`networkidle`、改偵測、`Execution context was destroyed`、虛擬捲動、過場遮罩、以座標（`page.mouse.click`）或依位置挑選點擊目標、以 `if` 包住某步 | §4.4 | `waits-and-sync.md` |
| `elementFromPoint` 判圓角內外；以幾何常數推算命中範圍（洞、熱區） | §5 | `hit-test-rounded-corners.md` |
| 紅框之對象與幾何（被蓋住、捲入、壓字、壓鄰項、貼邊、兼任圖）、量測 helper、紅框合成 | §7.1～§7.4、§8.3 | `red-box-rules.md`（完整版 `baseline-as-manual.md`） |
| 產品缺陷畫面、`createKnownDefect`、pending | §7.5 | `known-defect-protocol.md` |
| 產製或重產標準圖、重產鏈、無框掃描、逐張目視、交審 | §7.6 | `baseline-production-gate.md`、`red-box-rules.md` |
| 比對失敗、`./testPending/`、`E2E_COLLECT`、`[baseline-headroom]`、重產、`--names`、`--write-mode`、孤兒、改 helper／旗標／假時鐘錨點、改預設外觀 | §7.7、§7.9 | `compare-and-regen.md`（真差異另讀 `pixel-mismatch-diagnosis.md`） |
| 全量執行、收集趟、重產趟、`reviewPending.mjs` | §7.11 | `full-run-and-instances.md` |
| 截圖不穩、flake、tooltip／toast 殘留、toast 停留、畫面文字比對、settle、SMIL、launch 旗標、驗證動畫、`fullPage` | §8.1、§8.4、§8.5、§11.2 | `capture-stability.md` |
| 觸控長按、`Input.dispatchTouchEvent`、`synthesizeScrollGesture`、觸控捲動、真滑鼠停在頁面上再捲動而斷言無提示／無 hover、以 `hasTouch` 建環境或被測物以媒體查詢區分觸控、真滑鼠連續拖曳選取文字、量原生捲軸寬高（`--hide-scrollbars`）、拖曳捲軸拇指 | §4.1 | `touch-and-scroll.md` |
| 執行期寫入之時間戳、「最近 N 天」計數、統計圖表、前端 `dayjs()`／`new Date()` | §8.2 | `fake-clock.md` |
| 產製時間、耗時、即時數值、canvas／WebGL、遮罩、貼圖覆蓋 | §8.2 | `unfixable-values-masking.md` |
| `reserveE2ePorts`、`cleanup()`、node 不退出、`restartBackend`、逐檔隔離、測試中介資料 | §9.1、§9.2 | `lifecycle-ports-isolation.md` |
| rate limit、client IP、console 斷言、`dist/` 開頁、server 注入語系、email、統計漂移、按鈕鎖、雙擊、tooltip 殘留、build hash、上傳、另開分頁、拖曳調寬、地圖／三維、圖片瀏覽器、編輯器提示區、彈窗多分頁、示範頁 | §10 | `scenario-playbook.md`（涉信另讀 `mail-roundtrip-verification.md`） |
| 跑 mocha、長跑、背景 | §11.1 | `run-mocha-long.md` |
| w-screenctl、探測腳本 | §11.3、§11.4 | `explore-and-probe.md` |
| flake 追根因、baseline 異常、外部 AI 複審 | §7、§11.2 | `research-review-discipline.md` |
| 專案落後現行版（共用層 < 1.0.11 等） | 〈沿革與版本〉 | `test-e2e-check-history.md` |

## 0. 動手前的專案勘查（5 分鐘，寫進回報）

| 問 | 怎麼查 | 決定 |
|---|---|---|
| runner 與比對方式？ | `package.json` scripts、`test/tools/e2e-setup.mjs` 有無 `pixelmatch` | 本技能全量適用 / 只採通用原則 |
| 服務拓撲？ | setup 內 spawn 什麼：前端 dev server + 後端，或後端 serve build；port 是否經 `reserveE2ePorts`（基準埠不必為了不撞而與他專案錯開） | 契約 C2 模式 |
| 各案例之被測前端從哪來？ | 各案例之開頁網址：經 dev server（`baseUrl`）者讀 `src/`；經後端 serve 建置產物者（server 注入語系、`apiBaseUrl`）讀已建置之 `dist/`——同一專案常兩者並存 | 以 `dist/` 為被測物之案例：改 `src/` 後先重建（或建至暫存夾暫時覆蓋後跑並還原），變異驗證亦同（§10〈以後端 serve 之建置產物開頁〉） |
| 語系與資料來源？ | 有無 i18n（語系迴圈）；seed 腳本、mock 開關、fixture log | C4 / C5 是否需要、§10 場景 |
| 假服務之回應從哪來？ | setup 內每個模擬之服務（登入、SSO、權限、外部 API）逐一看其回應來源：錄製檔、手寫固定值，或執行時 import 產品端程式產生 | 來源為產品端程式者，映射表記「該程式 → 受影響之流程與斷言（鍵數、快照、標準圖）」，改該程式時依此清單重跑——產品端之改動會穿透到 e2e，而錄製檔與 fixture 都沒變；來源為手寫固定值者，記其與產品端可能分歧之處與核對方式——產品端之改動被遮蔽，e2e 照綠而產品之回應已不同。兩種來源各有代價，不規定擇一，只要求記明（範本〈假服務與資料來源〉） |
| 時間戳從哪層寫入？ | grep schema 預設值、ORM 服務層、Worker、前端暫態；另 grep 產製／打包腳本寫入之時間與畫面上之耗時、即時數值；再 grep 讀取端（統計窗、排序、到期判斷、前端依現在算出之計數）取時間處，後端與瀏覽器端都查 | 執行期寫入者：假時鐘錨點放哪層、寫入與讀取是否同一時鐘（§8.2，含瀏覽器端）；建置時寫入、耗時、即時數值：列入不可固定之值盤點（unfixable-values-masking §1～§2） |
| 專案映射表存在嗎？ | 規則帳本(`sgud/rule/rulebook.md`;舊制為 `CLAUDE_rulebook.md`)之 e2e 映射節 | 缺 → 先依範本補，再寫 case |
| 姊妹專案有先例嗎？ | Grep 同組織其他專案 `test/` 之 helper 名與註解 | 沿用，不自創 |

## 1. 交付物與完成判準

| # | 產物 | 內容 |
|---|---|---|
| 1 | case 對照表 | spec 每個 `E2E-NNN` × 語系 → `it()` → baseline 檔名；缺項標「合法 gap 類型」（§7.8）或「缺口」 |
| 2 | 按鈕覆蓋清單 | production 可點元素全清單 vs 測試點過的（§2.4） |
| 3 | rubric 逐維度判定 | §2.1 六維，每維「達 / 缺（哪些 case）」 |
| 4 | 標準圖目視紀錄 | 每張圖對照 spec 視覺項「框住…」之核對結果（§7.6）；同類問題已全掃 |
| 5 | 執行紀錄 | mocha passing / failing / pending（已知缺陷）/ 耗時；regen 時 `git diff --stat test/pics`；全量執行時附對帳表（首選：收集趟、審差異、採用；次選：重產趟、審差異、比對趟三者，§7.11） |
| 6 | 使用者視角驗收 | 至少一個 case `--grep` 單跑與全跑各一次，結果一致 |

完成四件缺一不可：①既有 e2e 全綠（已知缺陷為 pending 且各附〈已知落差〉）②rubric 六維無缺 ③標準圖經逐張目視並**經使用者審圖認可**（全量趟之採用改為事後檢視，§7.9 ②） ④baseline 變更經授權（定點重產逐次授權；全量趟依 §7.9 ②）且 diff 僅限預期——差異只落在不可固定之值者不是 baseline 變更，是遮蔽缺口（§7.9）。沒有對照表不得寫「全覆蓋 / 完成」；標準圖產完先交審、未認可前不跑 mocha 比對（§7.6）。勾選清單見 §12。

## 1.5 作業模式：單人做完，或主代理派工

先判規模再動手。判準：要做的系統數、案例數，以及「寫案例的人」與「審圖的人」能否在同一個 context 內都保有餘裕——審圖是判斷密集的工作，context 被實作細節耗掉後審不出東西。

| 模式 | 適用 | 流程 |
|---|---|---|
| 單人 | 一個流程、案例數十以內 | §0 → §2 → §3 → 實作 → §7.6 產製與交付門 |
| 主代理派工 | 多個子系統、多批案例、或同骨架系統成組 | 主代理：**探測**（實機事實、可行性、DOM 可點層、互動語意）→ **計畫檔**（決定表填滿才派）→ 每系統一個全新 context 的子代理，**序列**產製（同一實例內只能一條鏈；要並行改建臨時實例，見下）→ **逐張審圖**、退一張退一類 → 回報交審。前一系統的成品即下一系統的範本。完整流程、計畫檔段落、閘門機制、審圖清單與失敗對策見 [references/dispatch-and-review-workflow.md](references/dispatch-and-review-workflow.md) |

派工模式三條不可省（探測先於計畫、實例內單鏈排程、主代理逐張看圖並對物核實）（最常犯：照轉子代理「既有圖也如此」而未自己開圖）。命中即讀 [references/dispatch-and-review-workflow.md](references/dispatch-and-review-workflow.md)。

**同一實例內單鏈；跨實例可並行**（單人與派工皆適用）：**實例**＝一組專屬之服務程序、埠、資料庫目錄、可寫實體檔夾、`test/_tmp/` 與 `./testPending/`；畫面含主機與埠之流程只在正式實例跑（最常犯：實例內尚有連結時遞迴刪除，穿過 junction 刪到正式專案）。命中即讀 [references/full-run-and-instances.md](references/full-run-and-instances.md) §5。

## 2. 從 spec 到 case

### 2.1 完整度 rubric

| # | 維度 | 標準 | 失敗樣態 |
|---|---|---|---|
| 1 | Case 對齊 | spec 重要流程每個 bullet × 每語系至少一個 `it()` | case 數少於 bullet 數 |
| 2 | Act 真實 | user-facing input（真鍵盤滑鼠） | `.fill()` / `vm.method()` / `evaluate` 設 value |
| 3 | Assert 完整 | UI 語意 + DB/state + 穩定視覺態加 pixel baseline | 只驗 DB / 只驗 innerText / modal 沒 baseline |
| 4 | 多語覆蓋 | UI 含 i18n 則所有語系都跑 | 只跑一種語系 |
| 5 | Cleanup 完整 | 測試創建的資料含副作用全清（DB、in-memory 計數、孤兒 token、暫存 log、`./tmp` settings） | 殘留 |
| 6 | 變體覆蓋 | 同一功能在系統內的每種**資料型別**與**內容型別**至少一個 case，列舉來源是系統不是 spec 字面：schema／解析器型別（例：圖徵有點、線、面三種）、附件分組（彈窗分頁有純文字、圖片、數據表格三種）、元件入口（編輯器有滑鼠工具列與鍵盤觸發的提示區兩種）；具名資料選**結果最豐富**者（多分頁、多命中、多版次、多區塊）當代表 | 只測第一筆或最簡單那筆（單分頁、零命中），整類變體漏掉，業主一眼點出「X 沒做」 |

任一維度缺漏＝部分覆蓋；回報必逐維度列。第 6 維列出的變體若 spec 沒寫，補進 spec 再寫 case，不因 spec 沒提就略過。

### 2.2 case 的單位與拆分

- **一個 case ＝ 一個 `E2E-NNN` × 一種語系 ＝ 一個 `it()` ＝ 一個 fresh browser**。一個 case 內依操作步驟多階段截圖，截圖規劃見 §7.1（每步兩張，不是等使用者要求才加）。
- **獨立情境**（各自 seed、彼此無狀態依賴）→ 各自一個 `it()`。
- **承接式 journey**（後段 state 承接前段真實副作用、無法乾淨 seed 中間點、或共用一次外部 round-trip）→ 整段一個 `it()`、每階段截圖；沿用的多個 `E2E-NNN` 是同 case 內的截圖點。硬拆需偽造中間 state＝假測試。判別句：「中間階段的前置是不是前一階段的真實副作用造成、且無法用 seed 乾淨複製？」
- UI 無法自然觸發者（fail-closed、後端並發序列化）→ 下沉 `api-`／`unit-`，依 skill[role-coder-for-test] §3。
- 走到產品缺陷的步驟以已知缺陷協定處理（§7.5），不因此刪掉整個 case。

### 2.3 先展開 6 步真實 user path

問「一位真實使用者會做什麼」而不是「最簡單怎麼推進系統」。每個 case 註解列出：①從哪頁開始 ②點哪個元素（對得到 production 的 `@click`）③看到什麼 ④輸入什麼 ⑤提交後看到什麼 ⑥後端副作用。被 helper 抹平的步驟明標「未走 UI」。

### 2.4 按鈕全清單比對

反查 production 所有可點元素（`@click`、`<button>`、可點 `<a>`、`role="button"`）**與鍵盤觸發的 affordance**（編輯器內的斜線指令／自動完成／快捷鍵：grep 元件的 `keyHint`、`hotkey`、`shortcut`、`trigger` 類 prop 與 `keydown` 處理——這類入口沒有按鈕，只掃 `@click` 會整個漏掉），輸出 covered / uncovered。setup helper（simulateXxx / seed）只能用於「不是本測試重點的 trigger」，且該 trigger 必須在別處有真 UI case 覆蓋，依賴寫進 helper 註解。合規範例：重設密碼 flow 之 E2E-001~004 走真 admin 點擊鏈，005~013 才用 simulate 並註明已由 003 覆蓋（此 flow 曾是 13 case 全 simulate、掩蓋 2 個 production bug 的反例）。

### 2.5 spec 從哪來

本技能只把**現成的 spec** 轉成 case，不在測試端寫 spec。case 需要的事實（具名資料、訊息原文、視覺項框住之元素、可達性、可自動化性）spec 沒寫或與實機不符時，先回 spec 補或改（skill[role-coder-for-spec] §3～§4）；`E2E-NNN` 之格式（三點結構、description 為使用者操作手冊敘述、flow 為實作契約、視覺項之操作序列、副作用清理表）與跨流程共用文件（`spec/設計要點與取捨.md`）依 skill[role-coder-for-spec] §6；不在測試碼或註解裡各自發明。

## 3. 落地契約（e2e-setup 提供的能力）

**核心必備**（任何走本技能全量的專案都要有）：

| # | 能力 | 要求 |
|---|---|---|
| C1 | `launchBrowser()` | 全專案唯一啟動出口，經自有套件 `w-playwright`（`launchChromium`；不直接依賴 `playwright`），內含確定性渲染旗標組（§8.4）；受管瀏覽器於測試之 `before` 經共用函數以 `ensureChromium()` 取得、掛下載預算時限，案內啟動不自動下載（contract C1） |
| C2 | `startServersOnce()` / `cleanup()` | 埠經 `reserveE2ePorts`（做法見 §9 進場）：沒有占用即基準埠，被占用時整組移位並寫入 `E2E_PORT_OFFSET`；`createServiceManager` 之 `services[].port` 寫基準埠、其餘經 `resolveE2ePort(基準埠)`；有多服務時 once 旗標依服務分拆；cleanup 只殺自己 spawn 的、exit 備援走同步指令；兩條觸發來源（§9）；可寫路徑一律以 `projRoot` 解析 |
| C6 | `captureStable(page, opts)` | 所有 pixel 截圖唯一入口；retry-until-stable；`strict` 時未 settle 即 throw（regen 用） |
| C7 | `captureStableWithBox(page, target, opts)` | 紅框 #f26 / 5px / 圓角 4，**截圖後 sharp 合成**，不注入 DOM；多個 target 取聯集畫**一個**框；接受直接給定之矩形 |
| C9 | `assertBaselineMatch(buf, baselinePath, label, opts)` | pngjs + pixelmatch（`includeAA:false`, `threshold:0.1`, `maxDiffPixels` 100）；fail-dump 三聯組永不覆蓋；尺寸不同直接 fail；缺檔 throw；可選**收集模式**（`E2E_COLLECT=1`／`createBaselineCollector`）：不符照存證據、續拍至案例末才拋彙整錯誤，與產製互斥（§7.7、§7.11） |
| C10 | `typeIntoInput(page, locator, value)` | Pattern D 真人輸入 |
| C11 | `waitUntilExist(page, label, fn, opts)` | 偵測 driven 等待 |
| C13 | regen 入口 | 直跑 `--baseline` + `generateBaseline()` 末尾 `cleanup()`，或 mocha `--baseline` / `E2E_REGEN=1`；**截圖前 gate**、**產製端 / 測試端同管線**、寫檔前語意斷言先過、未 settle 不寫、已知缺陷跳過該步（§7.5）；**有變更才改寫**（`E2E_BASELINE_KEEP_SAME=1`＋`E2E_BASELINE_KEEP_MAXDIFF`，未設＝比對容差，全量重產趟設 `0`＝只保留 RGBA 逐像素相同者，§7.9、§7.11） |
| C14 | 端點常數 | `127.0.0.1`；基準埠寫死（≥ 8000、不隨機），實際埠可能不是基準埠；測試碼、seed、redirect、CORS、設定檔之埠一律由解析後之值衍生（`baseUrl`、`resolveE2ePort`），Grep `localhost:|127\.0\.0\.1:` 逐筆確認 |

**條件式 adapter**（C3、C4、C5、C8、C12、C15、逐檔隔離 runner；專案有該特徵才需要）與共用實作之位置：經 `test/tools/e2eLib.mjs` 單一橋接、helper 只定義一次、輔助工具放 `test/tools/`（最常犯：測試檔內手寫第二份近似實作）。命中即讀 [references/contract-adapters-and-helpers.md](references/contract-adapters-and-helpers.md)。

## 4. Act：走 user-facing input

### 4.1 操作層級（L1–L3 允許，L4–L6 禁用）

| 層級 | API | act 階段 |
|---|---|---|
| L1 真鍵盤 | `keyboard.type` / `pressSequentially` / `keyboard.press` | ✅ |
| L1.5 IME 注入 | `keyboard.insertText` | ✅ 解 controlled input race |
| L2 真滑鼠 | `page.mouse.click(x, y)` | ✅ 特殊情境（canvas 圖例：取 zrender `getDisplayList()` 座標後真點） |
| L2.5 觸控長按 | CDP `Input.dispatchTouchEvent` 之 `touchStart`／`touchEnd`，可按住任意毫秒（不需 `hasTouch`） | ✅ 觸控專屬行為，寫法見 `references/touch-and-scroll.md` |
| L3 Locator | `locator.click()` / `dblclick()` / `check()` | ✅ 預設 |
| L4 | `locator.fill(v)` | ❌ 跳過 focus / mousedown / keydown |
| L5 | `page.evaluate(el.value=X)` / `dispatchEvent` | ❌ |
| L6 | `vm.method()` / `vm.field = X` / `$store.commit` | ❌（setup 例外見 4.5） |

檔名 `e2e-` 但 act 用 L5/L6 → 名實不符，依 skill[role-coder-for-test] §3 處置（正名為 `api-`／`unit-` 或重寫成真 e2e）。

### 4.2 文字輸入 Pattern

**觸發**：文字輸入、表格 cell editor、controlled input 漏字。

依輸入元件選 Pattern A～D，controlled input 以 `insertText` 一次注入並驗值（最常犯：逐字打字而 re-render 換掉 input，11 字只進 1 字）。命中即讀 [references/text-input-patterns.md](references/text-input-patterns.md)。

### 4.3 焦點與選擇器

- click 後與鍵盤動作前驗 `document.activeElement === el`，把「焦點被 `@mousedown.prevent` 攔截」「焦點不在被測元素、負向讀值照樣成立」的 silent fail 提早發現；從頁首重新 Tab 以 `page.reload()` 或新頁重設（`blur()`、同網址 `goto` 不重設起點；見 `selector-pitfalls.md`）。
- 優先序：①語意（`getByRole` / `getByLabel` / `getByText`）→ ②`data-fmid` 類測試屬性 → ③結構 selector → ④座標；**降級到②③④須經使用者同意**，先窮盡①變體並告知試過哪些。
- 組件庫按鈕常是 `div[role=button]`；icon 定位 `svg path[d="${mdiXxx}"]`，path 一律 `import` 自 icon 套件（手抄永不命中）。
- 同字撞名（cht 下 modal「取消」與表單「取消」）→ scope 到容器；`hasText` 可能被 hint 誤命中 → 收窄到 label 元素。
- **有彈窗時以最上層彈窗為範圍**找文字、圖示、輸入框：抽屜與彈窗常有同名元素，從 `document` 起找會命中被蓋住的那份（`.first()` 抓到背後抽屜的圖示、依標籤找輸入框走到表格過濾框）。
- **可點層不等於可見層**、**style 屬性選擇器寫序列化後之形式**（最常犯：`[style*="margin-left:10px"]` 永不命中，框靜默少一塊）。命中即讀 [references/selector-pitfalls.md](references/selector-pitfalls.md)。

### 4.4 偵測 driven 步驟

每步先偵測對象存在 / 就緒才進下一步（`waitUntilExist`；`fn` 跨 process 序列化不能 closure，傳值用 `arg`）。**`page.waitForFunction` 之判斷函數不可為 async**：Playwright 同步呼叫判斷函數，async 回傳之 Promise 為 truthy → 第一次即放行、不重試、逾時無效，條件不成立也照樣通過；判斷內須 await（如頁面內 fetch 後端再判斷）者改用 `waitUntilExist`——套件版偵測到 async 函數即改以逐次 `page.evaluate` 輪詢並 await 結果。audit：以 Grep 工具於 `test/` 搜 `waitForFunction\(async` 與 `waitUntilExist\(.*async`（顯示行號；無 Grep 工具時用 `git grep -nE`），逐處確認走套件版。可單獨用 `waitForTimeout` 的僅：跨頁 redirect 前 buffer（舊頁殘留 DOM 會 false-positive，數值依專案校準）、editor mount 後 type 前 settle、截圖前 final settle（captureStable 已含）。

- 其餘七項（固定等待以非同步來源判、導覽就緒不以 `networkidle` 當閘、偵測條件寫終態、規格時間照留、帶進視野走使用者動作、切頁後先等可互動、點擊目標於點擊當下取且條件式步驟必檢）（最常犯：以秒數門檻盤點固定等待）。命中即讀 [references/waits-and-sync.md](references/waits-and-sync.md)。

### 4.5 setup 例外

`before` / `beforeEach` 準備前置資料可用直接 API、DB 寫入、`$store.commit` 強制狀態——但 page 生命週期與 act 切開（§6 throwaway page）。進 `it()` 的 act 階段切回真實 UI。UI 元件難操作：①官方 e2e 範例 ②grep 姊妹專案 ③w-screenctl 探索（§11.3）④真不行 → 停下討論，不偷工降級。

## 5. Assert：走使用者觀察

- assert 之通則依 skill[role-coder-for-test] §1、§2：每條 assertion 對應 spec 哪一句（對不到的＝現狀指紋）；spec 含觀察字眼（畫面／顯示／轉跳／出現…）必有對應 UI 斷言、純後端 trigger 才能只驗 DB；e2e 步驟數 ≥ spec 動作數；能驗端到端不變式就驗；語意斷言為主、pixel baseline 為補強層。本節以下只寫 e2e 專屬部分。
- 以虛擬捲動表格之 `aria-rowcount` 推列數時先用已知列數校準偏移（含標頭列、過濾列）。
- 旁路輸出（瀏覽器 console、網路回應）之斷言：物件引數展開後判定，否定斷言（「不含某資料」）另以正向證據確認被測路徑確已執行，作法見 §10〈瀏覽器 console 之斷言〉。
- **以 `elementFromPoint` 判定圓角邊內／外須留容差**（最常犯：以 0.5～1px 為界，某些角落固定失敗而改錯產品）。命中即讀 [references/hit-test-rounded-corners.md](references/hit-test-rounded-corners.md)。
- Reflex：①這條 assert 是 spec 要求還是我選最容易驗的？②UI 描述都翻成 assert 了嗎？③DB 寫入當最終真相？④動作鏈走完了嗎？

## 6. 每 case 隔離：fresh browser + DB 重置

- `beforeEach` `launchBrowser()` + `newContext()` + `newPage()`；`afterEach` `browser.close()`。換 case 或換語系都重新 new；regen 端同樣 per-case（每語系共用一個 browser 跑多 case＝與 mocha 不同管線，列缺口）。fresh launch ~1–2s，不為省時間共用。
- DB：`beforeEach` 重置為 base seed；會異動資料的檔於 `afterEach` 或檔尾清本檔特化資料；唯讀 flow 於 `before` 重置一次作守門（防日常以真時鐘重建之資料庫讓整檔假紅）。作法 (a) DB API 清表 + 插 seed；(b) throwaway page 以 UI RPC 送回整批 seed、等筆數符合後關 context——不在 case page 上做（後端 late 廣播會把已新增列洗掉）；(c) 快照目錄複製（建庫時以種子錨點假時鐘建一次，之後每 case 複製；快照不含之實體檔——上傳、附件等——須有清單並於全量執行前後各核對一次，不得在快照所依之專案根單獨執行會改寫實體檔之種子腳本，contract C4 (c)）。hermetic seed 若初始化腳本為 upsert，須刪整個 DB 目錄再重建並偵測完成訊號。
- 語系：外層 `for (lang of LANGS) describe(...)`；`setLang` 對預設語系也補等量 settle（治收斂不對稱）；純 UI 無語系差異的 case 可單輪並註明。
- browser 與 DB 都 per-case 仍見跨 case 殘留 → 查服務層：多個 backend 同連一個 DB（restartBackend 留孤兒、同一實例內手動多開、中途砍 mocha、同一實例內另一條 regen 並行），先確認只剩一個 backend。臨時實例各有自己之 DB 與埠，不在此列（§1.5）。

## 7. 標準圖：同時是操作手冊的圖

標準圖有兩個讀者：比對程式（回歸基準）與**操作手冊的讀者**（業主會逐張審）。紅框是給後者的指示——指出「這一步要點哪裡」與「點了之後哪裡變了」，所以框的對象、大小、數量都是內容決定，不是量測方便決定。優先序：**框對東西 > 框整顆 > 一圖一框 > 像素穩定**；像素層的規則在 §8。深入：[references/baseline-as-manual.md](references/baseline-as-manual.md)（決定表、helper 樣板、協定、樣板碼、核對清單）。

### 7.1 每個操作步驟兩張，命名固定

- ①**點擊之前**截圖，紅框標出將被操作的元素（`<序>-click-xxx` / `type-xxx` / `check-xxx` / `drag-xxx`）；②**點擊之後**截圖，紅框框住有反應的內容（`<序>-<狀態名>`）。兩張都必須有框，沒有「佔滿畫面就不框」的例外。
- 點擊後才回頭框「被點的按鈕」是錯的：畫面已變、按鈕已換位或消失，紅框落在空白處。
- 下載類流程沒有畫面終態，至少保留點擊前那張；「列了重要流程就要給圖」是業主裁示，整個 case 無圖不合格。
- **「一步」之粒度**：一個使用者操作＝一步——點擊（按鈕、選單項、列、勾選框、下拉觸發區、清單項、分頁、圖例項、樹節點）、**輸入一個欄位**、拖曳、上傳（點上傳鈕＋選檔算一步）。
- **相鄰兼任**：可一張兼任前步之後圖與本步之前圖，但只框本步之目標（最常犯：框兩者之聯集）。命中即讀 [references/red-box-rules.md](references/red-box-rules.md)。
- **共通進場路徑**（登入、切左選單至本流程頁）每專案以一個專用案例完整記錄一次，其餘案例不重複截圖，spec 與程式註明「進場路徑見 E2E-xxx」（§2.4）。被測主體就是登入／註冊者（登入流程本身）不適用此豁免。
- **非決定性不是不拍之理由**：執行期寫入之系統時間戳用程序級假時鐘（§8.2、契約 C15），建置時寫入之產製時間、耗時、動態識別碼以比對端覆蓋或遮罩（§8.2）；§7.8 三型以外之「不拍」＝缺口（殷鑑：四專案多處 spec 寫「因即時時間戳故只做語意斷言」而整段操作無圖）。
- 單步之共用實作：套件 `stepShots(page, { capture, before, act, ready, after })`（框目標 → 操作 → 等反應 → 框反應）；`before` 省略即拋錯、傳 `null` 表示由前一步之後圖兼任——強制每步明確決定。
- 檔名 **`<flow>-<lang>-E2E-NNN-<序>-<kebab>.png`**，放 `test/pics/<flow>/`；`NNN` 錨定 spec bullet 順序；spec 視覺項、regen 的 cases 陣列、寫檔名、mocha 比對名四處一致。貼圖覆蓋參考片段以 `_` 前綴同夾但不是 baseline。

### 7.2 先決定「反應是什麼」，再決定框什麼

寫每個截圖前先回答：使用者做了這一步，畫面上哪個東西變了或出現了？答案寫進程式碼註解（`//結果: …(框住…)`）與 spec 視覺項括號，字句一致；答不出來就不該截這張。決定表見 [references/red-box-rules.md](references/red-box-rules.md)（完整版見 baseline-as-manual §2）。

### 7.3 紅框鐵則

1. **一圖一框**。要標兩處就拆成兩個步驟；相鄰兩物取聯集為一框。多框讓讀者不知該看哪裡，業主明確否決。聯集只用於**同一個反應由多個相鄰元素組成**者（過濾後清單之各列、計數文字＋其後之標籤、工具列狀態改變之各項），不用於合併上一步之結果與下一步之目標（兼任圖只框下一步之目標，§7.1）。
2. **框實際有內容的元素，不框整欄 / 整區的空白**。右欄只列三個資料夾卻框整欄，業主問「這到底是圈什麼」。例外：點擊外側以關閉面板或進行下一步者，框的就是可點區本身（§7.2）。
3. **框整顆**。標籤＝圖示＋文字＋移除鈕；抽屜＝標頭＋內容；只框到文字會被審查委員當瑕疵。
6. **產完每張用眼睛看**（§7.6）；掃描只回答「有沒有框」，回答不了「框對不對」。

第 4、5、7～10 條（被蓋住改框上層、先捲入再量、找不到目標即拋錯、框不壓字、框線不蓋框外內容、貼齊畫面邊緣改框選目標）（最常犯：以呼叫之函數名判定有框）：命中即讀 [references/red-box-rules.md](references/red-box-rules.md)。

### 7.4 量測 helper：以視覺單位定義

**觸發**：寫或改量測 helper。

每個視覺單位一個判準，量於捲入與等待之後、截圖之前（最常犯：往上找尺寸落在某區間之祖先碰運氣）。命中即讀 [references/red-box-rules.md](references/red-box-rules.md)。

### 7.5 壞掉的畫面不得凍結為標準圖（已知缺陷協定）

**觸發**：結果畫面為產品缺陷。

壞畫面不凍結：以無 hook 環境重現、寫入〈已知落差〉、拋 `createKnownDefect` 標 pending（最常犯：以 `allowPageErrors` 放行）。命中即讀 [references/known-defect-protocol.md](references/known-defect-protocol.md)。

### 7.6 產製流程與交付門（順序不可調；全量執行另依 §7.11）

**觸發**：產製或重產標準圖、交審。

順序不可調：spec 寫框住什麼 → 實例內單鏈重產 → 像素掃描無框 → 逐張目視 → 審圖認可後才跑比對（最常犯：兩條重產鏈並行互殺後端）。命中即讀 [references/baseline-production-gate.md](references/baseline-production-gate.md)。

### 7.7 比對與失敗證據

**觸發**：比對失敗、`./testPending/`、收集模式、`[baseline-headroom]`。

容差比對，失敗證據永不覆蓋，採用只經 `--accept`（最常犯：手動把 capture 複製進 `test/pics`）。命中即讀 [references/compare-and-regen.md](references/compare-and-regen.md)。

### 7.8 三種合法 gap

①共用其他 baseline（防帳號列舉同文案）——於 flow 之驗證 bullet 註明「共用 `…png`，不另設標準圖」，description 不提；②spec 明標不測試；③純 API 驗證無 UI 終態（暫時狀態）。已知缺陷之缺圖不是 gap，是 pending（§7.5）。

### 7.9 重產政策

**觸發**：標準圖有差異或要重產。

重產之前提是有效內容改變，只落在不可固定之值者補遮蔽、不重產也不問；定點重產逐次授權（最常犯：以重產蓋掉遮蔽缺口）。命中即讀 [references/compare-and-regen.md](references/compare-and-regen.md)。

### 7.10 產製端與測試端同管線

regen 與 mocha 的 browser 取得、per-case fresh、DB 重置、假時鐘、`setLang`、settle、紅框、遮罩、語意斷言逐項對稱；任一分叉都製造「永遠對不起來」的 baseline。regen 順序與 mocha 順序一致。

**作法：兩端呼叫同一個單一案例函數**（套件 `runBaselineCase`，contract C13），不是兩份「看起來一樣」的程式碼。語意斷言在流程中每階段截圖後當場做（狀態仍在畫面上），DB／端到端不變式於寫檔或比對之前；**全部斷言通過才寫檔**，任一失敗該案一張都不寫。mocha REGEN 式專案亦同：不可在流程中逐階段「比對函式兼寫檔」。

### 7.11 全量執行：單趟收集 → 審差異 → 採用（首選）；重產趟 → 審差異 → 比對趟（次選）

**觸發**：一次跑完全部流程（報告取全量數字、升版後全面回歸）。

首選單趟收集 → 審差異 → 採用，次選重產趟 → 審差異 → 比對趟，不以比對趟起手（最常犯：清 `./tmp/` 前未拆實例內連結）。命中即讀 [references/full-run-and-instances.md](references/full-run-and-instances.md)。

## 8. 截圖穩定性

### 8.1 captureStable 與 settle 訊號

**觸發**：截圖不穩、hover／tooltip／toast 殘留、settle 訊號。

點擊後 capture 前必 park mouse，settle 以元件狀態機優先（最常犯：拉長固定 sleep 或雙重 rAF）。命中即讀 [references/capture-stability.md](references/capture-stability.md)。

### 8.2 動態內容：先讓資料確定性，再談遮罩

**觸發**：畫面含時間戳、耗時、即時數值、canvas、統計圖表。

資料確定性（假時鐘／mock／fixture）＞貼圖覆蓋＞填黑，系統時間戳用假時鐘不遮（最常犯：統計區整區覆蓋而未盤點寫入與讀取時鐘）。假時鐘命中即讀 [references/fake-clock.md](references/fake-clock.md)。遮罩命中即讀 [references/unfixable-values-masking.md](references/unfixable-values-masking.md)。

### 8.3 紅框：截圖後合成

**觸發**：紅框之合成方式、既有 DOM 注入。

紅框截圖後以 sharp 合成，不注入 DOM（最常犯：注入暫時 DOM 使整頁偶發偏 1px）。命中即讀 [references/red-box-rules.md](references/red-box-rules.md)。

### 8.4 確定性渲染：旗標組由單一 wrapper 供給

**觸發**：launch 旗標、拉丁字散落差異、驗證動畫。

旗標組由 `chromiumLaunchArgs` 供給、不各自手寫（最常犯：沿用關閉動畫之設定判斷動畫有無）。命中即讀 [references/capture-stability.md](references/capture-stability.md)。

### 8.5 全頁截圖 vs 視窗截圖

**觸發**：`fullPage`、抽屜偶發翻面、圖片瀏覽器縮回。

固定高度版面含依寬度切換之元件者改 `fullPage: false`（最常犯：不知全頁截圖會觸發 `resize`）。命中即讀 [references/capture-stability.md](references/capture-stability.md)。

## 9. Lifecycle 對稱性

### 9.1 進場 ↔ 離場

**觸發**：進場離場、埠保留、`cleanup()`、node 不退出。

埠經 `reserveE2ePorts`，同一 `cleanup()` 兩條觸發來源（最常犯：`process.on('exit')` 互鎖、`process.exit(0)` 掩蓋）。命中即讀 [references/lifecycle-ports-isolation.md](references/lifecycle-ports-isolation.md)。

### 9.2 restartBackend 與逐檔隔離

**觸發**：`restartBackend`、逐檔隔離 runner、測試中介資料。

只殺確認為本實例之殘留，中介資料落 `test/_tmp/` 不放 `./tmp/`（最常犯：依埠下殺別的套件之程序）。命中即讀 [references/lifecycle-ports-isolation.md](references/lifecycle-ports-isolation.md)。

### 9.3 端點一律 `127.0.0.1`

`localhost` 先試 IPv6 `::1`，dev-server 常只綁 IPv4 → 每連線多 ~150–200ms；node fetch 不走 Happy-Eyeballs 所以 node 打不慢（誤判陷阱）。四象限隔離：browser localhost vs 127.0.0.1；browser vs node；`netstat` 只有 `0.0.0.0` 沒 `[::]`。殷鑑：186ms 當 server 瓶頸追鬼一整個 session。

## 10. 場景手冊

**觸發**：rate limit、以 `dist/` 開頁、email、地圖、圖片瀏覽器等（全列見〈依任務找章節與參考檔〉）。

逐場景作法（最常犯：`extraHTTPHeaders` 套到 CDN、改 `src/` 不重建 `dist/`）。命中即讀 [references/scenario-playbook.md](references/scenario-playbook.md)。

## 11. 執行、探索與探測腳本

### 11.1 跑 mocha

**觸發**：跑 mocha、長跑、背景。

背景之 `timeout` 一律明給，逾 115 分鐘者 detached（最常犯：未給 `timeout`，30 分鐘被終止後一案都沒跑卻像全部失敗）。命中即讀 [references/run-mocha-long.md](references/run-mocha-long.md)。

### 11.2 Timing flake 自己修

**觸發**：timing flake、負載下偶紅。

timing flake 自己修，不包裝成「A 或 B」拋給使用者、不拿掉 pixel 層（最常犯：未證實根除即寫「已修復」）。命中即讀 [references/capture-stability.md](references/capture-stability.md)。

### 11.3 w-screenctl 探索

**觸發**：w-screenctl 探索。

只探索、不當測試本體；帶 token、用 `127.0.0.1`，產物導到 `./tmp/`（最常犯：`user_data` 殘留於專案根）。命中即讀 [references/explore-and-probe.md](references/explore-and-probe.md)。

### 11.4 探測腳本（Playwright 直跑）紀律

**觸發**：寫探測腳本。

`finally` 關瀏覽器、cleanup、exit，只做使用者做得到的動作（最常犯：失敗路徑未關瀏覽器而卡死後續）。命中即讀 [references/explore-and-probe.md](references/explore-and-probe.md)。

## 12. 完成前勾選

```
- [ ] §0 勘查已做：runner / 拓撲 / 語系資料 / 時間戳寫入層與讀取時鐘（寫入、讀取是否同一時鐘）/ 映射表 / 姊妹先例
- [ ] §0 已列出每個假服務之資料來源（錄製檔、手寫固定值、import 產品端程式）；來源為產品端程式者映射表已有重跑清單（程式 → 流程與斷言），來源為手寫固定值者已記與產品端之核對方式
- [ ] spec 已依 skill[role-coder-for-spec] §7 勾選（description 為手冊敘述、事實來源、可達性、廢止保留編號）；case 需要而 spec 沒寫或與實機不符之事實已回 spec 補或改，未在測試端各自發明
- [ ] case 對照表：spec 每 bullet × 語系 → it() → baseline，gap 已分類
- [ ] 6 步 user path 在每個新 case 註解；抹平步驟標「未走 UI」；按鈕 covered/uncovered 已輸出
- [ ] act 無 L4–L6；assert 每條對應 spec；動作鏈步數 ≥ spec；彈窗內元素以最上層彈窗為範圍；條件式步驟無默默略過
- [ ] 每 case fresh browser + DB 重置；所有語系皆跑；regen 端與比對端呼叫同一案例函數（runBaselineCase），產製端寫檔前語意斷言與不變式皆過
- [ ] 每步兩張依 §7.1 粒度（一個操作一步、兼任圖只框下一步之目標、共通進場路徑一案記錄）；spec 以「非決定性」為由不拍者已改以假時鐘／遮罩處理
- [ ] 核心契約無缺口，條件式 adapter 已標適用/不適用；啟動只在 wrapper 且經 `w-playwright`（無直接引用 `playwright`／`playwright-core`、無 `chromium.launch`）；瀏覽器取得掛在 `before`（時限取下載預算、取不到即失敗），案內 `autoInstall: false`（contract C1）；紅框後合成；cleanup 兩來源；setup 與 runner 在 test/tools/；基準埠 ≥ 8000 且不隨機，經 `reserveE2ePorts` 自動換埠，已實跑占用基準埠；下殺只動本實例
- [ ] --grep 單跑與全跑一致；testPending 無本輪殘留；./tmp 清乾淨；netstat 無殘留 server；非自己啟動的程序已回報
- [ ] 變體覆蓋：資料型別、內容型別、鍵盤觸發入口各有 case；具名資料為結果最豐富者
- [ ] 探測腳本 finally 關瀏覽器並 exit；覆蓋／貼回目標有命中數自測；追加案例後既有圖 mtime 未變；fullPage 選擇已依 §8.5 判別
- [ ] 命中之參考檔（〈依任務找章節與參考檔〉）皆已讀，並逐項對照其末尾之〈檢核〉；不適用者寫明理由
```

回報格式：rubric 六維 → case 對照表 → 標準圖目視紀錄（含退回類別之全掃結果、pending 之已知缺陷）→ 執行紀錄 → `git diff --stat` → 契約缺口與已知不修。
