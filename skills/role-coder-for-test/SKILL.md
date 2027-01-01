---
name: role-coder-for-test
description: "寫、改、審、拆、移除、重構任何測試,新增測試檔或盤查 test 目錄,跑測試,產或重產 baseline,設定 test script、runner 或 port,產製測試、樣本或示範數據時調用.unit、api、e2e 之共通規範:斷言對應 spec、檔名前綴與目錄、固定之 mocha 指令與埠、測試數據、計時器、鎖、變異、守門測試."
---

# 測試規範(全層級)

分工:e2e 特有者(操作層級、隔離、標準圖、截圖穩定性)另加 skill[role-coder-for-test-e2e];spec 之缺漏與不符依 skill[role-coder-for-spec],spec 本身寫得清不清楚用 skill[role-coder-for-test-spec-by-ai];測試全綠只證明回歸未壞,宣告完成之判準依 skill[role-coder-for-validate].

**順序**:讀 spec 列出要斷言之句 → 以下表找出命中之參考檔並讀完 → 寫測試 → 以變異或修前版證明會紅(§10)→ 重跑(§9.3)→ 勾選(§7).

## 0. 依任務找參考檔

開工後情境改變(改到鎖、開始下載檔案等)時回來再比對一次.檔案在 `references/`.

| 情境 | 參考檔 |
|---|---|
| 以腳本判定 mocha 是否通過;用 `--grep`、`--timeout`、`--dry-run`、`--reporter json`;有離開碼 0 而無摘要;一批紅案原因不明;共用輔助包裝 `it`、`describe` | [mocha-cli-quirks.md](references/mocha-cli-quirks.md) |
| 跑另一個套件之複本、沙箱、發布包解開目錄之測試;把測試拆成數份同時跑;以下游測試預跑改後之套件 | [sandbox-run.md](references/sandbox-run.md) |
| 被測物會起外部程式或送外部請求(AI CLI、付費 API、寄信),或預設讀寫家目錄;證明不外連、不開安裝版瀏覽器;操作真實桌面;改寫內建模組注入故障 | [external-cli-requests.md](references/external-cli-requests.md) |
| 測試時下載執行檔、瀏覽器或資料;頁面載入 CDN;以真瀏覽器測函式庫或包裝它之元件;測試載入 `dist` | [external-fetch-in-tests.md](references/external-fetch-in-tests.md) |
| 造合成資料;核對統計量;門檻、並列;只用當下以前之資料 | [synthetic-data.md](references/synthetic-data.md) |
| 寫替身、`route` 攔截、假伺服器、假客戶端、假模型;以 Node 模擬瀏覽器;造斷線、傳到一半中止、連線被拒;斷言請求次數 | [stand-ins.md](references/stand-ins.md) |
| 無效選項、Proxy、異常檔名、損毀之檔案等敵意輸入;斷言之值為元件實例、DOM 節點、場景等互相參照之物件或很大;呼叫後呼叫端再改動輸入;斷言輸出不含某內容;主鍵;刪除、清空、殺行程類函數之保護 | [hostile-input-options-identity.md](references/hostile-input-options-identity.md) |
| 輪詢、重試、節流、防抖、逾時、關閉類函數;`sleep` 後斷言;依整機負載決定等待;訂閱、退訂、互發請求;假時鐘、時鐘撥回;偶發紅、負載試驗;中止;耗時上限、平方走訪、記憶體釋放 | [timer-tests.md](references/timer-tests.md) |
| 亂數種子;鎖、互斥檔、占用、先讀後寫、他行程競爭、強制終止後還原、判定子行程已結束、逾時即結束行程;收尾刪不掉暫存夾 | [randomness-locks-concurrency.md](references/randomness-locks-concurrency.md) |
| 變異驗證與存活者(含以 `getOptReader` 讀選項者);未處理之拒絕;驗收委派撰寫之測試 | [mutation.md](references/mutation.md) |
| 取修前版作先紅後綠、對拍或比對 lint;以模組掛鉤把 `src` 換成修前版、變異版 | [pre-red-baseline.md](references/pre-red-baseline.md) |
| 掃描原始碼之守門測試;去識別檢查;文件清單、公開範例與程式相符之測試 | [source-scan-tests.md](references/source-scan-tests.md) |
| 取今日或現在、時區換算、多時區 | [timezone-now.md](references/timezone-now.md) |

## 1. 測試是規格的翻譯,不是現狀的指紋

1. 每條 assertion 註解標明對應之 spec 句(skill[role-coder-for-spec] §4);對不上者刪除或回 spec 找對應.期望值不取自被測物現在之輸出.
2. spec 有[畫面、顯示、轉跳、出現、看不到]等觀察字眼者須有 UI 斷言;測試步驟數不少於 spec 動作數,被 helper 抹平者標明[未走 UI].
3. 能驗端到端不變式(外部應用實際查到之結果)就驗它,不只驗中間資料.
4. 實作把 N 種狀態併成 M 種訊息時,依 skill[role-coder-for-spec] §3 處置,不改測試將就.
5. 走到產品缺陷之步驟:依 skill[role-coder-for-spec] §3 記入〈已知落差〉,該步拋帶已知缺陷標記之錯誤使 runner 標 pending;不用旗標放行,也不把壞畫面凍結成 baseline.
6. 同一規則集中為單一包裝、套到 N 個呼叫點時,N 個呼叫點各有接線案(或逐點改回舊寫法確認轉紅),接縫至少一案不用替身;寫替身時列出它比真實環境少了什麼,少掉者各有一案走真的.同一觸發有兩條綁定加去重者(`pointerenter`／`mouseenter`),逐條以合成事件釘住並計次.「`after` 已還原」由未登記該鉤子之後續 `describe` 量測,並斷言前提已發生.
7. 被驗之物為截止版、過濾後之子集等導出視圖時,oracle 取「以同一份源頭另行建構之同一物」,含界線案與下游讀到之總數.
8. 斷言「已通過某道檢查」用下一道之固定訊息或副作用,不用「離開碼不是 N」「不含某訊息」.改訊息字樣前,先 Grep 舊字樣於本套件**與下游套件**之測試:負向斷言會假綠.
9. 事件序列不逐位釘住協定未保證之先後;「沒有收到」以同一通道之哨兵為屏障,不用 `sleep`.訂閱、退訂、請求與回覆之配對見 [timer-tests.md](references/timer-tests.md) §1.
10. 「不發生」類斷言附對照:同一輸入走不受攔截之路徑時該事確會發生.
11. **新測試一律用 `assert/strict`**:寬鬆之 `assert.deepEqual` 完全不比期望陣列內之 `null` 元素(`deepEqual([5], [null])` 通過,巢狀亦同;Node 26 實測).既有測試以 Grep 找期望值含 `null` 之 `assert.deepEqual(`,改為 `deepStrictEqual`.但既有之 `assert` 換成 `assert/strict` 後,負向斷言(`notEqual`、`notDeepEqual`)會**變弱**而照樣全綠:`notEqual(x, null)` 不再擋 `undefined`.逐一改為明確斷言.另 `-0` 與 `0` 改判不等:依可觀察之輸出決定,不為通過而改產品.
12. **位元組值、元件實例、DOM 節點、圖表不用 `equal`、`deepEqual` 比**:不同時展開差異而耗盡記憶體(1 萬位元組之 `Buffer` 即逾 1 GB).改用 `Buffer#equals`、`assert.ok(a === b, <固定訊息>)`,見 `hostile-input-options-identity.md` 第 1 點.
13. **逐元素比對之前先斷言形狀**(列數與各列長度):以被測結果自身之長度作迴圈界(`for (let i = 0; i < res.length; i++)`)者,結果為空陣列、空列或少一列時零次斷言而通過.以「回空陣列」「回空列」「少一列」三種變異證明會紅.
14. **斷言須證明有執行**:寫在監聽函數、`for await`、條件式內者,案末另斷言執行次數或總量;驗「監聽者拋錯不影響其他」者,監聽者先計數再拋錯.實際值不寫成 `實際值 ?? 期望值`:實際值為 `undefined` 時恆真.

## 2. 語意斷言為主,pixel baseline 為補強層(雙向約束)

- 有穩定視覺態(modal、轉跳、UI 切換)之案兩者皆要;只有其一不接受.
- 比對用反鋸齒感知容差(pixelmatch `includeAA: false` 加 `maxDiffPixels`),不用 `buf.equals`.
- 產 baseline 前自 spec 列出每張預期看到什麼;不吻合時修系統或 spec,不改 baseline 將就,也不把清單丟給使用者審.
- **定點重產須先取得授權,且只產受影響者.** 全量執行之收集趟由主責 agent 自行發動,但採用前逐張審差異,並於回報逐張列出採用之變更(細節見 skill[role-coder-for-test-e2e]).
- 失敗證據三聯組落 `./testPending/`(§4).
- 相依升版之視覺比對:範例頁沒載入該相依之功能時,零差不證明無影響;另補確實用到它之頁面,並比對發布包之匯入閉包.

## 3. 測試分層與檔名前綴:`e2e-` / `api-` / `unit-`

| 前綴 | 判準 |
|---|---|
| `e2e-` | 真瀏覽器加真鍵盤滑鼠,走使用者路徑 |
| `api-` | 直打 HTTP/RPC 端點,不經 UI |
| `unit-` | 純函式、元件掛載(jsdom),不起 server.元件之物件類 prop 以真父元件測三種綁定:整個換新、就地改屬性、模板內物件字面值(每次重繪都是新物件);以 `setProps` 給同一物件不會觸發更新 |

- 以前綴分類,**不開 `e2e/`、`api/`、`unit/` 子目錄**.
- 名為 `e2e-` 而以 `page.evaluate`、`vm.method()` 操作者,正名或重寫成真 e2e.UI 無法自然觸發者(後端並發等)下沉 `api-`／`unit-`,不在 e2e 硬造.

## 4. 目錄配置:什麼放哪,誰負責清

| 路徑 | 放什麼 |
|---|---|
| `test/*.test.mjs` | 測試檔 |
| `test/tools/*.mjs` | setup、runner、產生器等工具;不帶 `.test.` 中綴;同一 helper 只定義一次 |
| `test/pics/<flow>/` | e2e 標準圖,入版控(spec 另指定者從之) |
| `test/_tmp/<案名>/` | 測試中之暫存檔,gitignore;由該測試檔自己刪 |
| `./testPending/` | pixel 比對失敗之證據,gitignore;ms 時間戳,永不覆蓋、不自動刪 |
| `./tmp/` | AI 代理暫存區,**測試程式禁用**(隨時會被整個清掉) |

### 4.1 測試不得改寫版控內之檔

被測物含模組層常數根(如 `ROOT = process.cwd()`),或會自動整理、歸檔、產報告、更新狀態檔時,把資料夾改到暫存夾並不改變該常數根,平時靜默而在檔案逾上限時才改寫.測試須明關該流程;守門比對該根下檔案之大小與修改時間(`afterEach` 記錄、`after` 才失敗),不以「`git status` 乾淨」為證.動態守門平時必綠,另加靜態守門,見 [source-scan-tests.md](references/source-scan-tests.md).

## 5. 執行:`package.json`、mocha 與 port

- 不建 `.mocharc.json`;`package.json` 之測試類指令**只有 `test`**,不增設 `test:e2e`、`cov` 等變體(會使跨套件之批次處理無法統一).要跑單檔自行寫指令.非測試類之既有指令照留.
- 用 mocha 者 `test` 限定為下列之一:
  - 有 parallel:`mocha --parallel \"test/*.test.mjs\" --timeout 180000`
  - 無 parallel:`mocha --no-parallel \"test/*.test.mjs\" --timeout 180000`
  - 行程數受限者用 `npm test -- --jobs N`,不改 `package.json`.
- **離開碼 0 不等於通過**:須見摘要行(`N passing`)、失敗為 0、案數相符.`--parallel` 之工作者崩潰時離開碼仍為 0 而沒有摘要;發布腳本與變異工具亦依此判.
- 埠:對外服務與 e2e 用固定基準埠 ≥ 8000 且低於本機臨時埠範圍之起點(預設 49152,可能已被改低;查法見 skill[role-handler-for-network-windows] §4),寫死不隨機,e2e 以 w-package-tools-e2e 之 `reserveE2ePorts` 依占用位移;測試自用之夾具伺服器用 `listen(0, '127.0.0.1')`(不給位址即聽全部介面);被測物只收固定埠時用 ≥ 8000 且與他套件錯開者,不用 8080、8091 等常見埠與本機常駐服務之埠(如事件中樞之 8717).
- 用到全機單一資源者(Office COM、桌面滑鼠鍵盤、螢幕截圖)集中於同一測試檔依序執行;殘留檢查只認本測試建立者(PID 或專屬前綴).Office 另見 skill[role-coder-for-office-com].
- 逾 2 分鐘之執行依 skill[role-handler-for-schedule-session].

### 5.1 跑他套件(複本、沙箱、發布包解開之目錄)之測試

一律以該複本之根為工作目錄,沙箱自建 `node_modules`(不建目錄連結),並掛解析守門:否則向上讀到上層專案之設定與相依,測試照過而無訊息.見 [sandbox-run.md](references/sandbox-run.md).

### 5.2 會起外部程式、送外部請求(外部 CLI、付費 API)或動到家目錄之測試

守門寫在測試內:PATH 移除真實 CLI 並驗證、`fetch` 換替身.修前版與變異可能退回預設執行檔或官方端點而真的計費.被測物未給路徑或埠即用家目錄、預設服務者,每個測試檔之第一個匯入先把家目錄之環境變數指到自建空夾,`./tmp/` 之探測腳本亦同.見 [external-cli-requests.md](references/external-cli-requests.md) §1.

### 5.3 測試時取得外部執行檔、資料或 CDN 函式庫

取得集中於 `test/tools/` 之共用工具,跨行程只下載一次,時限對齊下載預算,取不到即失敗;頁面不連 CDN(`createCdnLocal`).見 [external-fetch-in-tests.md](references/external-fetch-in-tests.md).

### 5.4 證明預設全套不開有頭／安裝版瀏覽器、不外連

以預載攔截器之執行期紀錄為證,不以讀碼或全綠為證;攔截器先以正例自驗.見 [external-cli-requests.md](references/external-cli-requests.md) §2.

## 6. 測試/樣本數據

### 6.1 連結、引用、外部參考必須真實可驗證,不可捏造

連結須驗過 HTTP 200,不用 `google.com/search?q=` 充當;報告編號、序號、DOI、法規條號只用查得者,內部關聯只引用系統內確實存在之項目;查不到就留空.委派子代理產內容時於任務書明文禁止捏造,收回後逐欄查.

### 6.2 合成之測試資料:各欄之值須逐筆相異

看值即知來自哪一筆;整欄填 0、空字串或同一時間戳時,搬錯位置照樣全綠.核對統計量、門檻、時間序列者見 [synthetic-data.md](references/synthetic-data.md).

### 6.3 敵意輸入、選配選項與身分欄位之測試

刪除、清空、殺行程類函數之保護案(磁碟根、`.`、`..`、無效 PID)一律以只記錄之替身跑,替身涵蓋全部寫入類或殺行程類方法.測試自己之清理函數須驗引數(第 26 點).其餘見 [hostile-input-options-identity.md](references/hostile-input-options-identity.md).

## 7. 完成前勾選

- [ ] 每條 assertion 註解有對應之 spec 句;觀察字眼有 UI 斷言;缺陷步驟標 pending 並入〈已知落差〉
- [ ] 前綴與實際層級相符;沒有 `.mocharc.json`;測試類指令只有 `test` 且為限定字串
- [ ] 測試未寫 `./tmp/`,也未改寫版控內之檔(`git status` 與守門)
- [ ] 判通過時見到摘要行且案數相符,不只看離開碼
- [ ] 新測試已由修前版或變異證明會紅
- [ ] 全套連跑 5 次、易偶發檔 20 次、另一種配置一次(§9.3)
- [ ] §0 命中之參考檔皆已讀

## 8. 計時器相關之測試:以事件同步,不以延時偵測

細則見 [timer-tests.md](references/timer-tests.md).

1. 等被測函數之事件(自有套件為 `opt.onTrace`,沿用 wsemi `getTrace`)或可觀察條件,不以 `sleep(N)` 後即斷言;固定時間後收尾亦同.
2. 斷言語意(基準、原因、順序、上下界),不斷言「X 毫秒內恰 N 次」.
3. 時間本身是規格者用 `node:test` 之 `mock.timers`;防懸置上限用真實計時器.
4. 檔案監看步進式(一個操作 → 等回報已處理 → 下一個);子行程以事件閘門.無計時器之函數不為測試改 `src`;計時器類之自有函數無同步點者加 `opt.onTrace`.
5. 短暫觀察窗只准用於否定斷言;不以重試或加大 timeout 掩蓋.
6. 加回調之函數補五種回調案;包一層使用端回調者交還其回傳值(`return cb(ev)`).
7. 穩定與否以負載試驗判;壓不出來之延後時序以注入延遲之替身重現.
8. 測試所起之計時器、瀏覽器、扣住之回應與閘門、未結束之交易與鎖,於 `afterEach` 一律停止、關閉、放行:只寫在斷言之後者,斷言一失敗就沒執行,其後各案連帶逾時.

## 9. 含隨機性、鎖與並行之測試

### 9.1 斷言不得依賴隨機搜尋之產出數、輪數或次序

固定種子或注入亂數源,斷言不變量(在邊界內、回傳值為紀錄中最佳).抓到一案時盤點同目錄內同形之假設.事後覆寫 `Math.random` 對部分套件無效而測試照綠,見 `randomness-locks-concurrency.md`〈亂數〉.

### 9.2 鎖、互斥檔、單例資源之測試

除逾時與殘留清除外,須有[另一方持有後釋放,等候者成功]之案;競態以事件閘門重現,不以加壓;改了鎖之協定者,另跑多行程隨機中止之探測.見 [randomness-locks-concurrency.md](references/randomness-locks-concurrency.md).

### 9.3 交付前之重跑與另一種配置

- 全套連跑至少 5 次;易偶發之測試檔(隨機、鎖、並行、計時)單獨至少 20 次.反覆出現之偶發紅須找出根因,不得寫成慣例放行.
- 於另一種配置再跑一次全套(發布包解開目錄或另一個工作目錄).會發布之套件另含[不帶鎖定檔,依 `package.json` 之範圍安裝最新相依]:鎖定檔不隨包發布,使用端裝到的是範圍內之最新版,相依改版造成之缺陷在鎖定之環境全綠.
- 全套耗時十數分鐘以上者,每次改完先單跑受影響之測試檔與守門測試,全套留作最後一道.

## 10. 變異驗證之判讀與對照

開跑前基準須全綠;存活先分等價與缺口,等價須附可重跑之證據;判殺看失敗原因與案名;mocha 不把 `unhandledRejection` 判為失敗,須自行收集;委派撰寫之測試收回後另擬一批變異.見 [mutation.md](references/mutation.md);修前版之取法見 [pre-red-baseline.md](references/pre-red-baseline.md).

## 11. 原始碼掃描型測試(守門測試)

以 AST 掃描,盲點寫法各附正例自測,先對已知正例驗過才採信空結果,允許之站點以各檔數釘住;公開庫之去識別守門不得列出使用端名稱.見 [source-scan-tests.md](references/source-scan-tests.md).

## 12. 依時區與「現在」之測試

多時區以子行程 `env.TZ` 指定並斷言偏移已生效;在 Git Bash 以 `TZ=… node` 迴圈跑,實際都在本機時區.時刻含夏令期間午夜後 1 小時內者.見 [timezone-now.md](references/timezone-now.md).
