# 會起外部程式或送外部請求之測試,與「不外連、不開安裝版瀏覽器」之證明

## 1. 守門(SKILL.md §5.2)

被測物對無效輸入之處置,在修前版或變異上可能是「退回預設」(PATH 上之真實 CLI、官方端點),於是真的起呼叫、計費、外送資料.

1. **守門寫在測試內、自包含**:`before` 把 PATH 換成不含真實 CLI 者並驗證已找不到,全域 `fetch` 換為記錄用替身,`after` 還原.不以「PATH 上有真實 CLI 即拋錯」守門:開發機本來就有,整檔會在使用者自己之機器上失敗.
2. **移除真實 CLI 後,需要它之 `api-` 測試會改為 skip,紅燈被掩蓋**:改動某選項之判定時,Grep 以真實 CLI 驗該選項之測試,於真實 PATH 下單獨跑過,並比對 pending 名單(skill[role-coder-for-validate] Step 3 第 5 點).
3. 要在真實 PATH 下跑全套前,先把同名之記錄用假執行檔(Windows 為 `.cmd`)置於 PATH 最前跑一次,得出實際會啟動真實 CLI 之測試清單.
4. 測試內起 `npm` 一律加 `--no-update-notifier`:npm 定期做更新檢查,到期那次會向 registry 發請求.
5. 真實 `opencode` CLI 即使只用本機假服務仍會向外取型錄,離線旗標見 skill[dispatch-opencode]〈離線測試〉.
6. 假外部程式(Windows):可用 `process.execPath` 跑固定腳本;被測物不經 shell 起指定之 `.exe` 而本機沒有者,以 .NET Framework 之 `csc.exe` 編一支小 exe,無 `csc.exe` 時 `this.skip()` 並於訊息明示.不用 `cmd.exe` 充當:stdin 為管道時它不結束,孤兒行程使 mocha 不退出.
7. 以真實外部 CLI 實測後,依命令列核對本次起過之整棵行程皆已結束(skill[role-handler-for-command-windows] §3),寫入回報.
8. 會導覽頁面之真瀏覽器案跑修前版或變異時,啟動選項加死代理(`proxy: { server: 'http://127.0.0.1:9' }`),使未接好之版本快速失敗而不連外網.

9. 為取夾具而跑付費或會外送資料之程式時,只用其離線子命令(`--version`、`--help`),並依第 1 點守門.

## 2. 證明預設全套不開有頭或安裝版瀏覽器、不外連(SKILL.md §5.4)

讀碼與全綠都證不了:產品可能吞掉啟動錯誤.以預載攔截器取得執行期紀錄:

1. `NODE_OPTIONS=--import=<攔截器之 file URL>`,違規即**拒絕並記錄**.直接起 runner,或經 `npm test` 時改用 `npm_config_node_options`:否則外層 npm 自己之連線會混入紀錄.易漏之攔截點:`child_process.fork`(不經已包之 `spawn`);連線須包 `net.Socket.prototype.connect`(只包 `net.connect` 攔不到 `tls.connect`);查名須同時包 `dns` 與 `dns.promises`;`exec`／`execFile` 之 `util.promisify.custom`.包完呼叫 `module.syncBuiltinESMExports()`,具名匯入才生效.
2. 除同步拋錯外,另以 `setImmediate` 拋未捕捉例外使當前案失敗;不用 `process.nextTick`(於 Playwright 啟動路徑內不觸發 `uncaughtException`,案例照樣通過).
3. 先以正例自驗攔得到:不存在路徑之 `chrome`／`msedge`、`.invalid` 主機.
4. 瀏覽器自身之連線 node 端看不到:放行之 headless shell 另加 `--host-resolver-rules` 與 `--log-net-log`,或以 `--proxy-server` 指向本機記錄代理,各附正向對照.
5. 使系統瀏覽器找不到之作法(`PROGRAMFILES` 須與 `ProgramW6432` 一併改)見 skill[role-handler-for-command-windows] §5.
6. 起真實第三方 server 而預期其因佔埠退出之案,只對該一個 spawn 改為只記錄不拒絕,並列入報告.
7. 報告寫明涵蓋限制:移除 `NODE_OPTIONS` 之子行程、非 node 程式之網路行為不在內.

## 3. 改寫內建模組以注入故障

暫時改寫 `fs`、`child_process` 等之方法時,條件只命中本案夾具之路徑,每案斷言注入確實命中(否則斷言可能因他故成立).`syncBuiltinESMExports()` 於改寫與還原後各呼叫一次;依賴套件載入時已解構取走原函數者(`const { renameSync } = require('fs')`)不受影響.
