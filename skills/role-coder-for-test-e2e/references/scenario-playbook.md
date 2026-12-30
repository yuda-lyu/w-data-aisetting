# 場景手冊

**何時讀**：流程碰到下列任一場景。只讀命中之小節。

## 後端與資料

- **頻率限制、封鎖**：在 `page.evaluate` 內以 `Promise.allSettled` 並行 fetch；門檻可用臨時設定檔調小；`>` 或 `>=` 以 spec 為準。計數存在記憶體者，加一支只限本機且要 token 之清除 API，在 `beforeEach` 呼叫。
- **模擬不同 client IP**：以 `context.route` 只對本機網址加 `X-Forwarded-For`。`extraHTTPHeaders` 會連 CDN 請求一起加而使圖示缺圖。不要封鎖 127.0.0.1。後端不信任該標頭者改用預備好之 log 檔。
- **統計、隨時間變動之畫面**：先讓後端確定（假時鐘、mock 資料集、預備之 log 目錄），再查為何還會變；確定無法固定才在比對端覆蓋（[unfixable-values-masking.md](unfixable-values-masking.md)）。預備之 log 用非 ISO 檔名，免得被輪替清掉。
- **信件往返**（重設密碼、變更通知、註冊驗證信）：見 [mail-roundtrip-verification.md](mail-roundtrip-verification.md)。
- **測 `dist/` 之流程**：改了 `src/` 沒重建就測不到，變異驗證亦同。暫時換上新建置時用套件 `createDistGuard` 備份與還原（逐檔回驗、無多餘檔、當掉後可自癒），起後端前以 `warnDistStale` 提醒。
- **伺服器注入語系之初始畫面**：要打後端供應之建置產物，不是 dev server；網址不帶 `?lang=`。注入會改寫入口檔，要保留不變之模板（或可重複還原之佔位符），打包順序為 build → 產模板 → 打包。至少涵蓋「連線中」（`page.route` 攔截而不回應；用 abort 會變斷線畫面）與登入或主畫面。
- **畫面含版本雜湊、產製日期**：正規化或比對端覆蓋，不因它變動而重產。

## HTTP 快取與 WebSocket

- **快取類流程（失敗後重試、更新後重取）不掛 `route`**：頁面或情境掛了任一個 `route` 就停用 HTTP 快取，全部移除（`unroute`）後才恢復。驗法見 skill[role-coder-for-test] 之 `references/stand-ins.md` §1。
- **以請求次數作斷言**：伺服器筆數、頁面事件、`route` 攔到之次數互不相等（連線中斷時瀏覽器會自動重送），選法見同檔 §4。
- **頁面之 WebSocket 與測試端之 `route.fetch()`** 都不出現在 `route`、`request` 之監看內：WebSocket 另掛頁面之 `websocket` 事件。證明「不外連」之作法見 skill[role-coder-for-test] 之 `references/external-fetch-in-tests.md` 第 5 點。

## 瀏覽器 console 之斷言

- 以 `msg.args()[i].jsonValue()` 之內容判定。`msg.text()` 對物件之寫法隨 Playwright 版本改變；字串引數在 `text()` 與 `args()` 都會出現一次，合併比對時注意重複。
- 斷言「console 不含某資料」時，另要證明那條路徑真的執行了（該則 console 確實出現），否則沒執行也是綠。
- 要測失敗路徑時只讓目標請求失敗：以 `page.route` 看請求本體判別目標函數才 abort。把共用 API 端點全部中止，前面之同步就不會完成，目標函數根本沒被呼叫。

## 提示框／hover 殘留

- 成因：點擊使滑鼠正下方之節點被移除或替換（換成載入圖示、停用遮罩移除），瀏覽器就不送 `mouseleave`。目前 Chrome 與 Playwright 之預設已修正此行為，`w-component-vue` ≥ 2.5.24 之 `WButtonCircle` 也不再受影響，專案依賴要在此版以上。
- 截圖前仍看得到 hover 型提示框，就是回歸，**直接判失敗**，不標 pending、不凍進標準圖、不用合成事件清掉。用套件 `probeStuckTooltip(page, { rootSel, createError })` 掛在 `captureStable` 之 `beforeShots`，不自己寫判斷：提示框與刻意開啟之下拉選單共用同一個 class，以 class 或某個語系之文字辨識都會漏或誤判。
- 它靠 `WTooltip` 之內部欄位辨識，元件改版後可能找不到而一律通過。升級 `w-component-vue` 時以真元件頁確認：hover 中偵測得到、移開後為空、已開之下拉選單不誤判。
- 自寫元件同理：滑鼠下會被替換之內層（圖示、載入圖示、裝飾遮罩）設 `pointer-events: none`。不要改用 `v-show`，根元素之 `:style` 含 `display` 時一重繪就被蓋掉。

## 操作與浮層

- **成功訊息**：停留型用對話框；是 toast 者依 [capture-stability.md](capture-stability.md) §1〈提示訊息〉拍。
- **按鈕防連發**：拍到載入中之按鈕，表示流程漏了「開訊息框前先關載入」。寫法、驗證方法與斷言依 skill[role-coder-for-vue-ui] §3。
- **另開分頁**：以頁面內容斷言，網址常帶不透明雜湊；新分頁自動開之彈窗才是要框之東西。
- **拖曳調整寬度**：把手取最高之 `cursor: col-resize` 元素；真滑鼠分段移動；拖前框把手（外擴到看得見），拖後框整個變寬之面板。
- **全畫面圖片瀏覽器**：等覆蓋層進入完成、大圖已解碼、矩形連續不變；工具列框各按鈕之聯集，因為容器常是整條透明；關閉前之點擊處與框法依 [baseline-as-manual.md](baseline-as-manual.md) §3.1。
- **編輯器之斜線指令、自動完成**：以真鍵盤在行首或空白後輸入；浮層掛在 `body`，以內含文字與面板級尺寸來找，不取第一個同 class 之元素（提示框也同 class）；選取後斷言觸發字串已移除、插入之連結帶預期參數。浮層位置隨游標改變是正常行為。
- **剪貼簿貼上**：Windows 之 Chromium 以 `navigator.clipboard.writeText` 寫入時，把 `\n` 與單獨之 `\r` 都改為 `\r\n`，貼上所得亦同（實測）。驗「貼上後內容含換行」者，預期值依平台決定；`\n`、`\r` 本身之解析以單元測試驗。
- **拖入檔案、資料夾**：以 CDP 送真的拖放，檔案與資料夾皆可：`cdp = await page.context().newCDPSession(page)`，依序以 `cdp.send('Input.dispatchDragEvent', { type, x, y, data })` 送 `dragEnter`、`dragOver`、`drop`，`data` 為 `{ items: [], files: [<磁碟絕對路徑>], dragOperationsMask: 1 }`。不在頁面內自建 `DataTransfer`：其項目之 `webkitGetAsEntry()` 為 `null`，以它讀檔或讀資料夾之元件取不到檔案，看似元件壞掉（實測）。
- **彈窗內多分頁**：分頁列與內容分別框；每種內容型別（文字、圖片、表格）各切一次、各截一張。
- **「網頁字型載入後重新量測」之測試**：先 `document.fonts.add(face)` 再 `face.load()`，或以 `@font-face` 樣式表加實際使用該字型之元素觸發；先 `load()` 完才 `add()` 者瀏覽器不發 `loadingdone`，測不到（實測）。字型由程式當場產生：只含少數字元，字寬刻意與後備字型相差數倍，行高高於同列之其他元素，才驗得到列高之改變。

## 地圖與三維畫布上之圖徵

- 沒有 DOM 可定位：由畫面可讀之中心經緯度、縮放、畫布尺寸反算位置；三維先以工具列固定視角，再於畫布內探點，命中者才寫進案例。
- 放大用「滑鼠移到圖徵上滾輪」，不用中心放大鈕。彈窗平移常把圖徵推到邊緣，中心放大後只剩背景，看似全黑其實是主體離開視野。
- 就緒條件：外部圖磚之請求數連續不變且縮放值靜止。截圖前以圖徵顏色之像素數確認主體在畫面內。
- **多種圖層者，滑鼠事件以全部圖層同時在場之頁面測**：畫布鋪滿全圖而位於較上層之容器時，其下之圖形全部收不到移入與點擊，各型單獨測卻都正常（實測下方圖形處之 `elementFromPoint` 得到該畫布）。文件已寫成「使用限制」者，先查是否只是底層函式庫之預設所致。
- **自畫布取像素作斷言**：由座標投影而得之取樣點，先斷言落在畫布內。畫布外之點，WebGL 之 `readPixels` 不報錯也不寫入緩衝區（讀到 0），以 `(y * 寬 + x) * 4` 取陣列則讀到鄰列之像素，兩者都像產品畫錯。
- **WebGL 繪圖環境遺失與恢復**：先取得並保存 `getExtension('WEBGL_lose_context')`（遺失後再取得為 `null`），以 `loseContext()`、`restoreContext()` 造成。期間沒有繪製，`idle` 類事件不發生，等待改用狀態值；恢復後以圖層存在加畫布取色驗證，引擎可能不拋錯而改用空白樣式，只看沒有錯誤不足。
- **無頭瀏覽器之 WebGL 通常為軟體繪圖**：會依繪圖裝置自動降畫質之元件，測試與截圖工具須明確指定畫質選項；自動判定另以真瀏覽器各驗一次。
- **驗 WebGL 資源釋放**：three.js 之 `renderer.info.memory` 只計 geometries、textures，不含頂點與索引緩衝；另包 `createBuffer`、`deleteBuffer` 計差，且待測物須先畫過一次才有上傳。

## 示範頁沒有某功能之用法

為了測一個沒有示範之元件功能而新增示範分頁，會讓每張全頁標準圖都要重產。改為在頁內另掛一個實例（建構子與樣式取自該頁已載入之同一份編譯產物），以計算後樣式、矩形、事件次數與真滑鼠鍵盤驗證，不新增標準圖，並在案內註解與回報寫明理由。只適用於 spec 沒有列視覺要求之元件功能。
