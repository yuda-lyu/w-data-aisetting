# 會起外部程式、送外部請求或動到家目錄之測試,與「不外連、不開安裝版瀏覽器」之證明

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
10. **被測物未給路徑或埠即用家目錄、預設服務者**,每個測試檔之第一個匯入先把 `HOME`、`USERPROFILE`、`APPDATA`、`LOCALAPPDATA`(及 `CODEX_HOME`、`CLAUDE_CONFIG_DIR` 等)指到自建空夾,並有一案斷言 `os.homedir()` 不等於 `os.userInfo().homedir`.只靠逐案傳隔離參數,引數位置寫錯一次就動到真實資料.家目錄之隔離擋不住 PATH 上之真實 CLI(未給執行檔時仍會執行它而全綠):同一匯入內一併依第 1 點處理 PATH.`./tmp/` 之探測、對拍腳本先匯入同一守門,並以暫存夾為工作目錄.測試另會起受管瀏覽器或 `npm` 者,先定住其快取位置(skill[role-handler-for-command-windows] §5).
11. **被測物於本行程內操作真實桌面(滑鼠、鍵盤、截圖)者**,只擋子行程之執行檔名不夠:修前版或變異可能拿掉替身之接線,真的動到使用者之桌面.預載 `registerHooks`,把真實後端所匯入之模組換成一呼叫即拋錯並記一行者;先以一個唯讀之呼叫確認攔得到,才跑其餘各案.
12. **案失敗時守門仍須在**:斷言先失敗、閘門尚未放行,`afterEach` 就還原替身,仍在跑之流程隨即走到真的程式(實測真的起了行程).測試檔載入時先裝一層一律拒絕並記錄之底層替身,案內之替身疊在其上,還原只回到底層;閘門於建立時登記,`afterEach` 一律放行並讓出一次事件迴圈.修前紅、變異、逐條改回都刻意使案失敗,先於放行前植入必敗之斷言驗過(底層有記錄,真的程式 0 次)才跑.
13. **替身只換一種啟動函數(如 `child_process.execFile`)者**,變異使被測物改走 `spawn`、`exec` 即越過替身,啟動真的程式(使用端回報:機械變異時發生 4 次,由預載守門攔下).同一檔另使其餘啟動函數遇到該程式即拋錯,並以「改啟動方式」之變異驗過.
14. **會寫檔之假外部程式只寫夾具資料夾之內,且預設不覆寫既有檔**:否則修前版或變異會經它毀掉版控內之檔.「在夾具內」以夾具路徑加分隔字元為前綴判定,不加時同名前綴之兄弟夾(`<夾具>-outside`)也被當成在內.不覆寫之替身使「輸入未被更動」恆真,該類案另以旗標令它於夾具內覆寫,並以拿掉入口檢查之變異證明輸入確會被毀(使用端回報).
15. 會再起子行程之探測程式自帶期限,到時先結束自己起之子行程再離開:逐條改回或變異使流程停住時,外層工具只結束測試行程,留下者繼續鎖住資料夾(使用端回報).
16. **會依序嘗試多種取得方式之函數**(curl → 無頭瀏覽器 → 有頭瀏覽器),量測或對拍前先以一筆輸入確認只走到所指定之那一種:選項名寫錯不會報錯,而是改走預設之全部方式(使用端回報).

## 2. 證明預設全套不開有頭或安裝版瀏覽器、不外連(SKILL.md §5.4)

讀碼與全綠都證不了:產品可能吞掉啟動錯誤.以預載攔截器取得執行期紀錄:

1. `NODE_OPTIONS=--import=<攔截器之 file URL>`,違規即**拒絕並記錄**.直接起 runner,或經 `npm test` 時改用 `npm_config_node_options`:否則外層 npm 自己之連線會混入紀錄.易漏之攔截點:`child_process.fork`(不經已包之 `spawn`);連線須包 `net.Socket.prototype.connect`(只包 `net.connect` 攔不到 `tls.connect`);查名須同時包 `dns` 與 `dns.promises`;`exec`／`execFile` 之 `util.promisify.custom`.包完呼叫 `module.syncBuiltinESMExports()`,具名匯入才生效.
2. 除同步拋錯外,另以 `setImmediate` 拋未捕捉例外使當前案失敗(被測物常把查名、連線之錯誤轉成失敗結果,只拋錯時案例照樣綠);不用 `process.nextTick`(於 Playwright 啟動路徑內不觸發 `uncaughtException`,案例照樣通過).
3. 先以正例自驗攔得到:不存在路徑之 `chrome`／`msedge`、`.invalid` 主機.
4. 瀏覽器自身之連線 node 端看不到:放行之 headless shell 另加 `--host-resolver-rules` 與 `--log-net-log`,或以 `--proxy-server` 指向本機記錄代理,各附正向對照.
5. 使系統瀏覽器找不到之作法(`PROGRAMFILES` 須與 `ProgramW6432` 一併改)見 skill[role-handler-for-command-windows] §5.
6. 起真實第三方 server 而預期其因佔埠退出之案,只對該一個 spawn 改為只記錄不拒絕,並列入報告.
7. 報告寫明涵蓋限制:移除 `NODE_OPTIONS` 之子行程、非 node 程式之網路行為不在內.所起之原生程式(掃描工具、git 等)另給 `HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY`(大小寫皆設)指向本機無人監聽之埠並清空 `NO_PROXY`;只對讀取這些變數者有效,先以本機記錄代理證明它確實走代理.

## 3. 改寫內建模組以注入故障

1. 暫時改寫 `fs`、`child_process` 等之方法時,條件只命中本案夾具之路徑,每案斷言注入確實命中(否則斷言可能因他故成立).`syncBuiltinESMExports()` 於改寫與還原後各呼叫一次;依賴套件載入時已解構取走原函數者(`const { renameSync } = require('fs')`)不受影響.
2. **模擬讀取、列舉、取狀態失敗時,除持續失敗外,另以「第 k 次呼叫失敗一次」逐一掃過全部呼叫序號**,斷言不變式(不刪資料、不假成功).持續失敗常被下一道檢查先擋下,一次性失敗才會走到「列舉當成空、接著刪除」.
3. `node:test` 之 `mock.method` 對同一方法疊加兩個以上替身時,依建立之反序逐一 `restore()`:`mock.restoreAll()` 依建立順序還原,做完後第一個替身仍留在原處(Node 26 實測).
