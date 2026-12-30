# mocha 命令列與報告器之行為

以下皆於 mocha 12.0.3、Node 26 實測.

1. **離開碼 0 不等於通過,須另見摘要行(`N passing`)或結果檔,失敗為 0 且案數與預期相符.** 缺摘要即判失敗(變異工具判為未判定,不記存活).離開碼 0 而無摘要之情形:
   - `--parallel` 下,案例結束後才拋之例外或拒絕(未清之計時器、未等待之 Promise)使工作者崩潰:他檔仍在跑時,照列各案後即結束,查輸出中段之錯誤堆疊.各檔皆已跑完時則照常印出摘要、離開碼 0 而錯誤完全不見:有摘要也不保證沒有遲到之例外,須由測試自行收集([mutation.md](mutation.md) 第 7 點).無摘要時先前各案之失敗細節也不印出:逐檔單獨、不帶 `--parallel` 重跑,或用於 `fail` 事件當下即印錯誤之 reporter.
   - 循序執行且 `--reporter json` 時,錯誤物件帶 BigInt 之自有屬性:無結果檔、無輸出.
   - 循序執行時案內呼叫 `process.exit(0)`.
   - 循序執行時,案內以替身換掉 `process.exit` 驗停止程序,而斷言先失敗:`finally` 還原後,仍在進行之停止程序呼叫到真的 `process.exit(0)`,失敗摘要不印、其後各案不跑.平時全綠,只在該案失敗時發生:還原之前先等停止程序結束,並使該案失敗一次,確認看得到失敗摘要.
   - 循序執行時,非同步案之斷言失敗,而 `actual` 與 `expected` 之標籤(`Symbol.toStringTag`)皆為 `Array`、其中至少一側不是真陣列:產生差異文字時拋 `value.map is not a function`,其後各案不跑.測這類物件以布林斷言(`assert.equal(r === row, true)`).
2. 案內之 `unhandledRejection` 不使該案失敗,見 [mutation.md](mutation.md) 第 7 點.
3. 檔內之 `this.timeout(N)`(`describe` 或 `it`)蓋過命令列 `--timeout`;以命令列縮短等待前先 Grep `this.timeout(`.`this.timeout(undefined)` 與 `NaN` 不報錯,也不沿用命令列值,而是**變成無上限**:由常數給值者先驗為有限正整數.要壓低每案上限而不改測試檔,以 `--require` 掛一支根層鉤子 `exports.mochaHooks = { beforeEach() { this.currentTest.timeout(12000) } }`,蓋得過 `describe` 所設之值(實測).
4. 以 `--grep` 挑案跑修前紅或變異前,先以同一 `--grep` 加 `--dry-run` 列出將跑之案名:挑案字串與案名不符時,漏排之案會走真路徑(如連外網).
5. `--grep` 濾掉外層 `it` 時,內層 `before` 可能在資料未備妥前執行(「找不到 user」「30s timeout」是此假象,不是產品缺陷):內層自行 setup,或外層改用 `before`.
6. `--dry-run` 照常執行 `describe` 本體而不跑任何 hook:暫存夾改在 `before` 內建,否則每盤點一次殘留一個.
7. 停掉背景測試後,依命令列確認其子行程全部結束才重起(skill[role-handler-for-command-windows] §4).
8. **前一案遺留之例外記在同一行程其後之案上**(顯示為 `Uncaught …`,常伴隨 `done() called multiple times`):一批紅案先逐檔單獨跑,分出真紅與被波及者,再逐一查因.`--parallel` 之同一工作者依序跑多檔而共用全域物件:前檔掛上假 `document` 未還原者,後檔匯入之 UMD 套件誤認為瀏覽器,載入即拋錯而整檔案例不執行(使用端回報).
9. **共用輔助於模組載入時存下 `it`、`describe`(如 `let itX = cond ? it : it.skip`)者,`--parallel` 下同一工作者自第二檔起,經該別名登記之案不執行、不計數、無訊息,離開碼仍為 0**(實測 3 檔少 1 案);單檔與 `--no-parallel` 皆正常,故不易察覺.輔助內一律於呼叫當下才取用 `it`、`describe`、`before`、`after`,並比對平行與 `--no-parallel` 之案數相等.
10. `npm test --silent` 會把 `npm_config_loglevel=silent` 帶給測試與其子行程(實測),依此決定是否輸出之程式與直接跑 mocha 時之輸出不同.以子行程輸出作判定之測試清除或明給該變數,兩種跑法各跑一次.
