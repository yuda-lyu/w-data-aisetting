---
name: role-coder-for-test
description: |
  全層級測試（unit／api／e2e）之共通規範：測試是規格的翻譯而非現狀的指紋（assertion 對應 spec 句、驗端到端不變式、產品缺陷步驟標 pending）；語意斷言為主、pixel baseline 為補強（容差比對、定點重產須授權、失敗證據落 ./testPending）；分層與檔名前綴（`e2e-`／`api-`／`unit-`）與目錄配置（測試程式禁用 ./tmp）；執行（不用 .mocharc.json、測試類指令只有 test、mocha 限定指令；對外服務與 e2e 用固定基準埠 ≥ 8000、夾具伺服器用 `listen(0)`）；測試數據真實可驗、合成資料有鑑別力；計時器以事件同步；接線逐點測試；全機單一資源集中同檔；跑他套件複本之測試；隨機性、鎖與另一配置重跑；變異判讀與修前基準；外部 CLI 與請求之守門；原始碼掃描型測試；時區與「現在」類測試；不開有頭／安裝版瀏覽器、不外連之執行期證明；附章節表與完成前勾選。e2e 特有者另加 role-coder-for-test-e2e；spec 之處置見 role-coder-for-spec。
  觸發條件：寫、改、審、拆、移除、重構任何測試；新增測試檔或盤查 test 目錄；產或重產 baseline；設定 package.json 之 test script、runner 或 port；跑測試；產製測試／樣本／示範數據——必先調用本技能，`SKILL.md` 整篇入 context，並讀完命中之參考檔後才動工。
---

# 測試規範(全層級)

**觸發條件**:寫、改、審、拆、移除、重構任何測試;新增測試檔或盤查 test 目錄;產或重產 baseline;設定 `package.json` 之 test script、runner 或 port;跑測試;產製測試/樣本/示範數據.`SKILL.md` 整篇入 context,並讀完命中之參考檔(§0)後才動工.測試全綠只證明回歸未壞;宣告完成之判準見 skill[role-coder-for-validate].

**與其他技能之分工**(命中者一併調用,本技能各條仍適用):

| 範圍 | 技能 |
|---|---|
| 全層級共通:斷言是 spec 之翻譯,語意斷言與 pixel baseline 之分工,分層與前綴,目錄,執行,測試數據 | 本技能 |
| e2e 特有:真瀏覽器之操作層級,每 case 隔離,標準圖(操作手冊用圖)之產製,審圖與重產流程,截圖穩定性 | skill[role-coder-for-test-e2e] |
| spec 本身:什麼算 spec,缺漏與不符之處置,e2e 流程 spec 之撰寫 | skill[role-coder-for-spec] |
| 宣告完成之判準(回歸,表覆蓋,使用者視角驗收) | skill[role-coder-for-validate] |

## 0. 依任務找章節

**先逐列比對本表,命中者全部讀完才動工;開工後情境改變(例如改到鎖、開始下載外部檔)時回來再比對一次.**參考檔在 `references/`,開頭寫觸發與原節號,末尾為該情境之檢核;「—」為本檔內即足.

| 情境字樣(任務書、程式碼、錯誤訊息內出現者) | 節 | 必讀之參考檔 |
|---|---|---|
| 寫或改任何 assertion | §1 | — |
| 以「離開碼不是 N」「不含某訊息」等負向證據斷言「已通過某道檢查」;改多處訊息字樣 | §1 第 8 點 | `positive-evidence-assertions.md` |
| 把同一規則抽成單一包裝並套到多個呼叫點;合併兩處重複之常數集合;規格指定由某函式取值而要測「確實呼叫它」;改依 `err.code` 判定處置;行為表測試 | §1 第 6 點 | `wiring-tests.md` |
| 被驗之物為由源頭資料導出之視圖、截止版或子集(截止視圖、過濾後之子表) | §1 第 7 點 | `derived-view-oracle.md` |
| 斷言事件之先後:並行動作之完成通知、發布／訂閱(`publish`／`subscribe`)、同一連線連發請求、兩端訂閱後互發請求 | §1 第 9 點 | `event-order-assertions.md` |
| 產或重產 baseline,pixel 比對:`buf.equals`、`pixelmatch`、`maxDiffPixels`、`toHaveScreenshot`、`E2E_COLLECT`、`--accept`;modal／轉跳／UI 切換之 case;相依升版前後之視覺比對 | §2 | `pixel-baseline.md` |
| 新增測試檔,決定放哪一層 | §3,§4 | — |
| 測元件(`props`、選項物件、`v-model`);以打包器別名(`resolve.alias`)換樁 | §3 | `component-tests.md` |
| 測試建出含 `ROOT = process.cwd()` 類常數根之專案物件,或走到自動整理、歸檔、產報告、更新狀態檔之流程(輪末鉤子、文件整理) | §4.1 | `no-write-tracked-files.md` |
| 設定 `package.json` 之 test script,runner,port;跑測試;`--grep`、`--timeout`、`--reporter json` | §5 | `mocha-cli-quirks.md` |
| 測試用到 Word／Excel 等 Office COM、桌面滑鼠鍵盤、螢幕截圖等全機單一資源,或跑可能跳出視窗之版本(修前版之紅測) | §5 | `single-resource.md` |
| 盤點各測試檔之案數、核對 README 之測試表;`mocha --dry-run` | §5 | `count-cases-dry-run.md` |
| 在某專案之樹下,對另一個套件之複本、沙箱或發布包解開之目錄跑測試;`npm pack`、`npm ci`、`install-scripts`、`Could not locate the bindings file` | §5.1 | `sandbox-run.md` |
| 被測物依名稱起外部程式或送外部請求(`codex`／`claude`／`opencode` 等外部 CLI、付費 API、寄信、全域 `fetch`);跑其修前版或變異;測試內起 `npm`;假外部程式;解析外部程式之輸出 | §5.2 | `external-cli-requests.md` |
| 測試於執行時取得外部執行檔、大型資料或 CDN 函式庫:`ensureBins`、`fsEnsureBinsBudget`、`ensureChromium`、`autoInstall`、`PLAYWRIGHT_BROWSERS_PATH`、`createCdnLocal`、下載函式、頁面之 `https://` 腳本 | §5.3 | `external-fetch-in-tests.md` |
| 以真瀏覽器測函式庫行為(`page.route`、import map) | §5.3 | `brw-browser-behavior-infra.md` |
| 證明預設全套不開有頭／安裝版瀏覽器、不外連:`NODE_OPTIONS=--import` 之攔截器、`--host-resolver-rules`、`PROGRAMFILES` | §5.4 | `runtime-proof-no-browser.md` |
| 產製測試/樣本/示範數據,欄位含 URL、參考文獻、報告編號 | §6.1 | `test-data-references.md` |
| 自產合成資料測依索引或鍵搬移、過濾、重新編號、合併或每筆多值之欄的功能;以重算核對計數、p 值等統計量;測輸出文字內之數量;以截斷重算驗只用當下以前之資料;並列取法、含等號之門檻 | §6.2 | `synthetic-data.md` |
| 以已撤銷之 Proxy(`Proxy.revocable`)等讀取即拋錯之值為輸入;選配選項之未給、界線類或無效選項(即拋錯、拒絕輸入);不可信 `length`;主鍵、id 等身分欄位;刪除／清空／覆寫函數之保護案(磁碟根、`.`、`..`) | §6.3 | `hostile-input-options-identity.md` |
| 製造系統呼叫失敗(`EXDEV`、`ENOSPC`)而暫時改寫 `fs` 方法注入故障 | §1 第 6 點 | `gd-fault-injection.md` |
| 測遮蔽金鑰、權杖、帳密之修正(redact) | §1 | `gd-masking-tests.md` |
| 測輪詢、偵測、重試、節流、防抖、排程、逾時、等待類函數;測試內 `sleep(N)`／`setTimeout(resolve, N)`／`delay(N)` 後即斷言;`onTrace`、`mock.timers`;扣住回應之夾具 | §8 | `timer-tests.md` |
| 測隨機搜尋、最佳化、取樣、洗牌類函數;測鎖、互斥檔、單例資源(`EEXIST`、`EPERM`、`EBUSY`、心跳、殘留鎖);模擬他行程競爭;一案內並行起多個被測物(`Promise.all`) | §9.1,§9.2 | `randomness-locks-concurrency.md` |
| 交付前之重跑與另一種配置 | §9.3 | `mocha-cli-quirks.md` |
| 變異驗證、變異有存活者(`mutcheck`、`survivors.md`、等價、`await` 刪除類存活);修改既有行為而補測試;未入版控之檔之先紅後綠;斷言不得有 `unhandledRejection` | §10 | `mutation.md` |
| 取修前版複本作先紅後綠或對拍之基準(含接續輪、`git archive` 之換行陷阱、並發案之修前紅);修前版會懸置、耗盡記憶體或起真實外部呼叫之輸入 | §10 第 4 點 | `pre-red-baseline.md` |
| 寫掃描原始碼之守門測試(console 站點、禁用之 API 如 `eval`／`alert`、單一實作、某鍵之讀取處) | §11 | `source-scan-tests.md` |
| 被測物取今日／現在(`new Date()`、`Date.now()`)、做時區換算或曆日運算(`getTimezoneOffset`、`TZ`、`timezoneId`),或要在多個時區驗同一組測試 | §12 | `timezone-now.md` |
| 宣告完成前 | §7 | 命中之參考檔末尾之〈檢核〉 |
| 新舊版輸出對拍(重構前後比對) | skill[role-coder-for-validate] L3 | — |

## 1. 測試是規格的翻譯,不是現狀的指紋

assertion 必須是 spec 的可執行翻譯,不是[跟上次跑出來一樣]的指紋.[產 baseline → `buf.equals(baselineBuf)` → 通過]不是測試,是 regression detector——若 baseline 產出時系統已偏離 spec,偏離被凍結為真理,測試通過反而是 false negative.

1. **Reflex check**:寫每條 assertion 前自問[這條 predicate 對應 spec 哪一句?]對不上＝現狀指紋,刪或回 spec 找對應(skill[role-coder-for-spec] §4);每條 assertion 註解標明對應之 spec 句.(LLM 偏好機械安全路徑如 `buf.equals`,此 check 就是擋這條.)
2. spec 含[畫面/顯示/轉跳/卡/出現/看到/看不到/進入]等觀察字眼 → 必須有對應之 UI 斷言,純後端 trigger 才能只驗 DB;spec[N 步後 → 觀察 M] → 測試步驟數 ≥ spec 動作數,被 helper 抹平的步驟明標[未走 UI].
3. 能驗端到端不變式(外部應用實際查到的結果)就驗它,不只驗中間資料存對.
4. 寫 assertion 時發現實作把 N 種狀態併成 M 種訊息 → 依 skill[role-coder-for-spec] §3 聚合層規則處置,不改 test 將就.
5. 走到產品缺陷的步驟:依 skill[role-coder-for-spec] §3 進〈已知落差〉,該步拋帶已知缺陷標記之錯誤讓 runner 標 pending;不用放行旗標讓壞畫面通過,不寫[baseline 凍結的是現況畫面].
6. **同一規則集中為單一包裝、再套到 N 個呼叫點時**,須列舉全部 N 個呼叫點之接線案,接縫至少一案不用替身(最常犯:只測包裝本身,某點仍用舊寫法照樣全綠).命中即讀 [references/wiring-tests.md](references/wiring-tests.md).
7. **被驗之物為由源頭資料導出之視圖、截止版或子集**時,oracle 取以同一份源頭另行建構之同一物,含界線案與下游讀全期資訊之案(最常犯:只在最終輸出端裁切,下游仍見全期).命中即讀 [references/derived-view-oracle.md](references/derived-view-oracle.md).
8. **斷言「已通過前一道檢查、到達下一道」須用正向證據**:改斷言**下一道之固定訊息**(或其可觀察之副作用)出現,不以「離開碼不是 N」「不含前一道之訊息」為證(最常犯:失敗通道統一後,以離開碼證「已通過旗標檢查」之測試全數失效).命中即讀 [references/positive-evidence-assertions.md](references/positive-evidence-assertions.md).
9. **事件序列之斷言不得逐位釘住協定或中介軟體不保證之先後**:改集合斷言或有因果保證之偏序;互發請求以「訂閱已確認」為閘門(最常犯:依序斷言「發布完成」與「收到自己發布之訊息」).命中即讀 [references/event-order-assertions.md](references/event-order-assertions.md).

## 2. 語意斷言為主,pixel baseline 為補強層(雙向約束)

**觸發**:產或重產 baseline、pixel 比對;case 有穩定視覺態(modal、轉跳、UI 切換).

語意斷言為主,有穩定視覺態者 pixel baseline 為必要補強;比對用反鋸齒感知容差、不用 `buf.equals`;定點重產須授權(最常犯:逐 byte 比對而無止境 flake,或無差別重產把 bug 凍結為真理).命中即讀 [references/pixel-baseline.md](references/pixel-baseline.md).

## 3. 測試分層與檔名前綴:`e2e-` / `api-` / `unit-`

測試檔一律以前綴標明層級,**同一層 `test/` 目錄內以前綴分類,不開 `e2e/` `api/` `unit/` 子目錄**(子目錄只給資產與工具,見 §4):

| 前綴 | 層級 | 判準 | 典型 runner |
|---|---|---|---|
| `e2e-` | 端對端 | 真瀏覽器 + 真鍵盤滑鼠,act/assert 走 user-facing 路徑 | Playwright(mocha 逐檔或直跑) |
| `api-` | 介面 | 直打 HTTP/RPC 端點,不經 UI | mocha / jest |
| `unit-` | 單元 | 純函式,元件掛載(jsdom),不起 server | jest / mocha |

- 檔名 `e2e-xxx` 但 act 用 `page.evaluate` / `vm.method()` → 名實不符,**正名為 `api-` 或 `unit-`,或重寫成真 e2e**(skill[role-coder-for-test-e2e] 有 L1-L6 操作層級表).
- UI 無法自然觸發者(fail-closed、後端並發序列化)→ 下沉 `api-`/`unit-`,不在 e2e 硬造.
- 共用層與輔助工具(setup 模組、runner、產生器)不帶 `.test.` 中綴且放 `test/tools/`(§4),避免被 runner 當測試檔抓取.
- 專案若無某層(如純前端函式庫無後端)則該前綴不出現,不需硬造.

## 4. 目錄配置:什麼放哪,誰負責清

| 路徑 | 放什麼 | 規則 |
|---|---|---|
| `test/*.test.mjs` | 測試檔 | 一律 `.test.mjs`,依 §3 前綴分層;不開 `e2e/` `api/` `unit/` 子目錄 |
| `test/tools/*.mjs` | 輔助測試與配套工具:setup 共用層、逐檔隔離 runner、baseline 產生器 | 一律 `.mjs`,不帶 `.test.` 中綴;同一 helper 只定義一次,測試檔內第二份近似實作＝補丁堆積 |
| `test/pics/<flow>/` | e2e 標準圖(baseline) | 入版控;spec 或規範另有指定路徑者從其指定 |
| `test/_tmp/<案名>/` | 測試中之臨時/中繼檔(暫時 settings、fixture 副本、合成 log、資料庫快照) | gitignore;各測試自建專用資料夾,由該測試檔之 `after` 或 setup 之 cleanup 刪除,測完即刪,不殘留 |
| `./testPending/` | pixel 比對失敗之三聯組證據 | gitignore;ms 時間戳、永不覆蓋、**不自動刪**(人工清理) |
| `./tmp/` | AI 代理暫存區(全域規範之暫存檔規則) | **測試程式禁用**——隨時會被整個清除,測試途中被刪即假失敗.**典型錯誤形狀**:暫時 settings 與 golden 產生器寫在 `./tmp/`,隨一次清理佚失 |

### 4.1 測試不得改寫版控內之檔

**觸發**:測試建出「含模組層常數根(如 `ROOT = process.cwd()`)之專案物件」,或呼叫會自動整理、歸檔、產報告、更新狀態檔之流程(輪末鉤子、文件整理);新增整合案之前盤查既有測試.

測試須明關該流程並有靜態＋動態守門,不以「本庫 `git status` 乾淨」為證(最常犯:以為把資料夾改到暫存夾就不會寫到版控內之檔).命中即讀 [references/no-write-tracked-files.md](references/no-write-tracked-files.md).

## 5. 執行:`package.json`、mocha 與 port

- 請勿使用`.mocharc.json`,此會造成套件與專案批次處理機制無法統一,無法自動化調整與擴充,請勿自行創建使用.

- 若agent想用mocha運行指定測試檔,請自行編寫指令執行.

- `package.json`內本來就該放全部單元測試的指令,不是為了agent方便執行多種測試指令而被視為指令庫.**測試類指令只有`test`**(只提供`npm test`快速指令),不為agent方便增設`test:e2e`、`cov`等變體(要跑單層或單檔依上條自行編寫),變更會造成套件與專案批次處理機制無法統一,請勿自行擴充調改;**自有套件**與**自有計畫/專案**皆然.非測試類之既有指令(deploy、build、serve、lint等)照留,不在此限.

- `package.json`內,若有要使用mocha,scripts給予值請依照有無parallel兩種情形,限定使用其對應指令:
**有parallel**:`mocha --parallel \"test/*.test.mjs\" --timeout 180000`
**無parallel**:`mocha --no-parallel \"test/*.test.mjs\" --timeout 180000`

- 啟動伺服器要開 port:對外服務與 e2e 用固定基準埠 ≥ 8000;夾具伺服器用 `listen(0)`.全文見 [references/mocha-cli-quirks.md](references/mocha-cli-quirks.md).

- **用到全機單一資源之測試**(Word／Excel 等 Office COM、桌面滑鼠鍵盤、螢幕截圖、固定之系統服務)一律集中於同一測試檔依序執行;跑可能顯示桌面 UI 之版本前先起可見視窗看門狗(最常犯:因[只跑幾秒]留在別檔).命中即讀 [references/single-resource.md](references/single-resource.md).
- **盤點各測試檔之案數**用 `mocha --dry-run`:只做收集,`describe` 本體照常執行而 hook 皆不跑(最常犯:於 `describe` 本體建暫存夾,每盤點一次殘留一個).命中即讀 [references/count-cases-dry-run.md](references/count-cases-dry-run.md).

- 預估超過 2 分鐘之測試執行(全跑,長鏈)依全域規範之長任務規則,先調用 skill[role-handler-for-schedule-session]:背景指令一律明給 `timeout`,超過 115 分鐘者 detached 執行.

### 5.1 跑他套件(複本、沙箱、發布包解開之目錄)之測試

**觸發**:在某專案之樹下,對另一個套件之複本(沙箱、`npm pack` 解開之目錄)跑其測試,或審查此類作法.**命中即讀 [references/sandbox-run.md](references/sandbox-run.md)**(守門模組全文與實測).

一律以該複本之根為工作目錄,沙箱自建 `node_modules`,掛解析守門(最常犯:自上層專案之目錄直接起 runner,向上讀到上層之設定與 `node_modules` 而無任何訊息).

### 5.2 會起外部程式或送外部請求之測試(外部 CLI、付費 API)

**觸發**:被測物依名稱自 PATH 起外部程式、或對外部端點送請求(外部 AI CLI、付費 API、寄信);跑其修前版(先紅後綠、變異之鏡像根);改動這類選項之判定.

守門寫在測試內、自包含(PATH 移除真實 CLI 並驗證、`fetch` 替身)(最常犯:修前版與變異退回預設執行檔或官方端點,真的起外部呼叫).命中即讀 [references/external-cli-requests.md](references/external-cli-requests.md).

### 5.3 測試時取得外部執行檔、資料或 CDN 函式庫

**觸發**:測試(或被測物於測試中)於執行時取得外部資源——內附執行檔之首次取得(`ensureBins` 一類,含經依賴套件取得者)、下載檔案或資料、測試開啟之頁面自 CDN 載入函式庫;或寫、改這類測試之時限與共用工具.

取得集中於共用工具、時限對齊下載預算、跨程序只下載一次、測試不連 CDN(最常犯:平行之各 worker 各自下載同一份而全部逾時).命中即讀 [references/external-fetch-in-tests.md](references/external-fetch-in-tests.md).

### 5.4 證明預設全套不開有頭／安裝版瀏覽器、不外連

**觸發**:宣稱或被要求「預設全套 0 次有頭瀏覽器、0 次安裝版瀏覽器、0 次外連」;寫或審查這類守門.

以預載攔截器之執行期紀錄證明,攔截器先以正例自驗(最常犯:以讀碼或全套全綠為證,或以 `process.nextTick` 拋錯而被產品吞掉).命中即讀 [references/runtime-proof-no-browser.md](references/runtime-proof-no-browser.md).

## 6. 測試/樣本數據

### 6.1 連結、引用、外部參考必須真實可驗證,不可捏造

**觸發**:產製任何測試/樣本/示範數據,其欄位含 URL、外部參考文獻、報告編號/序號,或關聯到內部既有資料時.

連結須驗 HTTP 200、引用真實既有物,查不到就留空(最常犯:以 `google.com/search?q=` 當參考連結、自編報告編號).命中即讀 [references/test-data-references.md](references/test-data-references.md).

### 6.2 合成之測試資料:各欄之值須逐筆相異

**觸發**:自產合成資料(帳本、資料表、陣列、樣本檔)測依索引或鍵搬移、過濾、排序、重新編號、合併或每筆多值之欄的功能;以重算核對統計量;測輸出文字內之數量;彙總量;只用當下以前之資料;並列與含等號之門檻.

各欄之值逐筆相異、看值即知來自哪一筆,對取值索引植入變異須轉紅(最常犯:整欄填 0、空字串或同一時間戳,搬錯位置照樣全綠).命中即讀 [references/synthetic-data.md](references/synthetic-data.md).

### 6.3 敵意輸入、選配選項與身分欄位之測試

**觸發**:測試以已撤銷之 Proxy、拋錯之存取器等「讀取即拋錯」之值為輸入;測試選配選項之「未給」判定或界線類選項;測試主鍵、id 等身分欄位之判定.

實際值可能不可讀時用 `assert.ok` 加固定訊息;破壞性函數之保護案用只記錄之 fs 替身(最常犯:以 `assert.equal` 比對已撤銷之 Proxy,mocha 無摘要而離開碼為 0).命中即讀 [references/hostile-input-options-identity.md](references/hostile-input-options-identity.md).

## 7. 完成前勾選

逐項打勾才可宣告完成;不適用者寫明[不適用]與理由,不可留空.

- [ ] 每條 assertion 註解標明對應之 spec 句;沒有[跟上次一樣]之指紋斷言(§1)
- [ ] spec 之觀察字眼都有 UI 斷言;步驟數 ≥ spec 動作數,被 helper 抹平者已標[未走 UI]字樣(§1)
- [ ] 走到產品缺陷之步驟以已知缺陷標記標 pending,並已進〈已知落差〉(§1)
- [ ] 斷言「已通過某道檢查」者以下一道之固定訊息為正向證據,不只「離開碼不是 N」(§1 第 8 點)
- [ ] 檔名前綴與實際層級相符;共用層與工具在 `test/tools/` 且不帶 `.test.`(§3,§4)
- [ ] 測試中之臨時檔在 `test/_tmp/<案名>/` 並由測試自己清掉;測試程式沒有寫 `./tmp/`(§4)
- [ ] 沒有 `.mocharc.json`;`package.json` 之測試類指令只有 test,mocha 指令為上列限定字串之一(§5)
- [ ] 對外服務與 e2e 之基準埠 ≥ 8000 且寫死不隨機,e2e 經 `reserveE2ePorts` 自動換埠;測試內部之夾具伺服器用 `listen(0)`(或不得不固定時與他套件錯開之 ≥ 8000 埠)(§5)
- [ ] 完成判準已依 skill[role-coder-for-validate] 另行確認,沒有只以測試全綠宣告完成
- [ ] 全套已連跑至少 5 次、易偶發之測試檔單獨連跑至少 20 次,並於另一種配置再跑一次全套;全套耗時長者每次改完先單跑受影響之測試檔與守門測試,全套留作最後一道(§9.3)
- [ ] 命中之參考檔(§0)皆已讀,並逐項對照其末尾之〈檢核〉;不適用者寫明理由

## 8. 計時器相關之測試:以事件同步,不以延時偵測

**觸發**:測試輪詢、偵測、重試、節流、防抖、排程、逾時、等待類函數;測試內出現 `await sleep(N)`/`setTimeout(resolve, N)`/固定 `delay(N)` 後即斷言;子行程輸出順序以內部計時器隔開者.**命中即讀 [references/timer-tests.md](references/timer-tests.md) 全文**.

以事件同步、斷言語意,時間本身是規格者用假時鐘,以負載試驗判穩定(最常犯:每步 `sleep(N)` 後即斷言,單獨重跑全過、高負載才失敗).

## 9. 含隨機性、鎖與並行之測試

**觸發**:測試隨機搜尋、最佳化、取樣、洗牌類函數;測試鎖、互斥檔、單例資源或並行寫入之函數;模擬他行程競爭(檢查與使用之間目標被移走或換掉);宣告完成前之重跑.

### 9.1 斷言不得依賴隨機搜尋之產出數、輪數或次序

斷言不依賴隨機搜尋之產出數、輪數或次序:固定種子或改寫情境(最常犯:單一配置連跑多次皆過就當假設成立).命中即讀 [references/randomness-locks-concurrency.md](references/randomness-locks-concurrency.md).

### 9.2 鎖、互斥檔、單例資源之測試

鎖之測試須有[另一方持有後釋放,等候者成功]之案;占用以不共用之開檔重現;競態以事件閘門決定性重現;他行程競爭以真實檔案操作模擬;一案內並行用 `Promise.allSettled`(最常犯:只測逾時與殘留清除).命中即讀 [references/randomness-locks-concurrency.md](references/randomness-locks-concurrency.md).

### 9.3 交付前之重跑與另一種配置

- 全套連跑至少 5 次;易偶發之測試檔(含隨機、鎖、並行、計時者)單獨連跑至少 20 次.連跑次數是下限,不是穩定之證明;反覆出現之偶發紅須以注入錯誤或負載找出根因(§8),不得寫成慣例放行.
- **於另一種配置再跑一次全套**(發布包解開目錄、另一個工作目錄;見 [references/mocha-cli-quirks.md](references/mocha-cli-quirks.md)).
- **全套耗時長(十數分鐘以上)時,每次改完先單跑受影響之測試檔**,皆綠後才跑全套——全套是最後一道,不是第一個偵錯工具(應先單跑之清單與典型錯誤形狀見 [references/mocha-cli-quirks.md](references/mocha-cli-quirks.md)).
- 完成前勾選見 §7 與 skill[role-coder-for-validate] §8.

## 10. 變異驗證之判讀與對照

**觸發**:以變異(植入單點缺陷、看測試是否轉紅)驗證測試之鑑別力;變異有存活者;修改既有行為而補測試;未入版控之檔之先紅後綠.

存活先分等價與缺口,宣告等價須附可重跑之證據;開跑前基準須全綠,判殺看失敗原因;每次改碼後重跑全部變異(最常犯:兩道互為備援之檢查各自存活即記為等價).命中即讀 [references/mutation.md](references/mutation.md).

## 11. 原始碼掃描型測試(守門測試)

**觸發**:寫以掃描原始碼判定之測試——「console 不得輸出使用者資料」「不得用 `eval`／`alert`」「某函數只有單一實作」「某設定鍵只在一處讀取」等;審查此類測試.

以 AST 掃描並附盲點寫法自測,先對已知正例驗過才採信空結果,允許之站點以各檔數釘住(最常犯:以正規式掃描,漏抓括號存取、解構、`.vue` 之多個 `<script>`).命中即讀 [references/source-scan-tests.md](references/source-scan-tests.md).

## 12. 依時區與「現在」之測試

**觸發**:被測物取今日／現在之時刻、做時區換算或曆日運算;要在多個時區驗同一組測試.

多時區以子行程 `env.TZ` 指定並斷言偏移已生效,時刻含夏令跨日點與午夜前後(最常犯:在 Git Bash 以 `TZ=… node` 迴圈跑,實際都在本機時區).命中即讀 [references/timezone-now.md](references/timezone-now.md).
