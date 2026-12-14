# 證明預設全套不開有頭／安裝版瀏覽器、不外連

> 本檔為 SKILL.md §5.4 之全文(2026-12-15 自 SKILL.md 移出;SKILL.md 該處只留觸發、一句原則與本檔之連結).

**觸發**:宣稱或被要求「預設全套 0 次有頭瀏覽器、0 次安裝版瀏覽器、0 次外連」;寫或審查這類守門.

**why**:讀碼與全套全綠都證不了:產品吞掉啟動錯誤時照樣通過,依賴套件自行起行程、查名、連線,`npm` 自己也會做更新檢查(§5.2 第 5 點).起安裝版瀏覽器另有鎖帳號之風險——該規則與一律經 `w-playwright` 啟動見 skill[role-handler-for-command-windows] §5,本節只寫如何以執行期證明.

1. **以預載攔截器量,不以讀碼推論**:`NODE_OPTIONS=--import=<攔截器之 file URL>`(只想涵蓋 npm script 內之行程者用 `npm_config_node_options`);包 `child_process` 之 `spawn`、`spawnSync`、`execFile`、`execFileSync`、`exec`、`execSync`(含 shell 指令字串;`util.promisify.custom` 之自訂實作一併包)與 `fork`(它不經已包之 `spawn`),包完呼叫 `module.syncBuiltinESMExports()` 使 ESM 具名匯入也走包裝;連線包 `net.Socket.prototype.connect`(只包 `net.connect` 攔不到 `tls.connect`);查名包 `dns` 與 `dns.promises` 兩者(`fork`、`tls.connect`、`dns.promises` 三處漏攔為 Node v24.22.1 實測).違規即**拒絕並記錄**——只記錄不拒絕,驗證本身就會開出視窗、送出請求.
2. **先以正例自驗攔得到**:不存在路徑之 `chrome`／`msedge`、`.invalid` 主機之連線與查名皆被擋且有紀錄,否則「0 筆」可能只是沒記到.瀏覽器自身之連線 node 端看不到:放行之 headless shell 另以 `--host-resolver-rules` 加 `--log-net-log`,或以 `--proxy-server` 指向本機記錄代理(一律 403、不轉送),各附一個正向對照.
3. **攔截器除同步拋錯拒絕外,另以 `setImmediate` 拋未捕捉例外使當前案例失敗,不用 `process.nextTick`**:只同步拋錯時,產品吞掉啟動錯誤即照樣通過;使用端實測,Playwright 啟動路徑內 `nextTick` 之回呼有執行,`uncaughtException` 卻沒發出,案例照樣通過.此現象以最小案例重現不出,故守門須在產品實際觸發之同一路徑上驗.
4. **假造 Windows 程式安裝路徑**(使系統瀏覽器找不到,或指到假執行檔)時,`PROGRAMFILES` 須與 `ProgramW6432` 一併指定(實測與擋系統瀏覽器之作法見 skill[role-handler-for-command-windows] §5).
5. **報告寫明涵蓋限制**:只及於載入攔截器之 node 行程;自行移除 `NODE_OPTIONS` 之子行程、經 `cmd /c` 等包裝起之非 node 程式、原生子行程之網路行為不在內.
6. **對第 1 點「違規即拒絕」之有限例外:起真實第三方 server、並由夾具之假 server 佔埠使其 `EADDRINUSE` 退出之既有案**(使用端回報):這類案若遇一律拒絕之守門,第 3 點之未捕捉例外使 mocha worker 崩潰、整批假紅(成因未於本庫重現).可行作法:對**該一個 spawn**(以指令名與參數辨識,不放行整類)改為只記錄不拒絕——它起來即因佔埠退出,不會開出視窗或送出請求;子行程經 `NODE_OPTIONS` 繼承攔截器,其自身之連線與再起之 node 子行程仍受守門;報告逐項列出此類放行項,並寫明涵蓋限制(第 5 點:放行之子行程中,非 node 程式之行為不在量測內).

典型錯誤形狀:守門以 `process.nextTick` 拋未捕捉例外,啟動雖被擋、錯誤被產品吞掉而案例照樣通過,沒有人知道測試試圖起瀏覽器;守門之夾具只把 `PROGRAMFILES` 指到假目錄,子行程仍看到真路徑,守門測試因此對真的安裝版瀏覽器發出啟動嘗試.

## 檢核

(由 SKILL.md §7 完成前勾選移入;不適用者寫明理由.)

- [ ] 宣稱「不開有頭／安裝版瀏覽器、不外連」者:有預載攔截器之執行期紀錄,攔截器已以正例自驗,涵蓋限制已寫明,放行項(如有)已逐項列於報告(§5.4)
