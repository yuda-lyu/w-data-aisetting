# 場景手冊

> 本檔為 SKILL.md §10 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：下表任一場景（高頻 API、模擬 client IP、in-memory 計數清除、瀏覽器 console 之斷言、以後端 serve 之 `dist/` 開頁、server 注入語系、email round-trip、統計／依時間漂移、成功訊息、按鈕視覺鎖、雙擊／並發防護、提示框／hover 殘留、build hash／產製日期、檔案上傳、另開分頁、拖曳調整寬度、地圖／三維畫布之圖徵、全畫面圖片瀏覽器、編輯器內鍵盤觸發之提示區、彈窗內多分頁、示範頁沒有某功能之用法）。

| 場景 | 作法 |
|---|---|
| 高頻 API（rate limit / 封鎖） | `page.evaluate` 內 `Promise.allSettled` 並行 fetch（走 browser stack）；門檻可用 `genTempSettings` 暫調小；`>` vs `>=` 以 spec 為準 |
| 模擬不同 client IP | `ctx.route('**/*')` 僅本機 URL 加 `X-Forwarded-For`（`newContext({extraHTTPHeaders})` 會套到 CDN → icon 缺圖）；絕不封 127.0.0.1；後端不信任 XFF 的專案改 fixture log |
| in-memory 計數清除 | 僅本機 + token 放行的清除 API，`beforeEach` 打；fail-closed 情境依 skill[role-coder-for-test] §3 下沉 |
| 瀏覽器 console 之斷言（純語意 e2e：只收 console、無標準圖） | `page.on('console')` 收集；判定以 `msg.args()[i].jsonValue()` 之結構化內容為準——`msg.text()` 對物件引數之表示隨 Playwright 版本而異（提案端：舊版為 `JSHandle@object`，較新版為預覽字串如 `{errType: string}`），只認其一之斷言換版即紅；字串引數已在 `msg.text()` 內，把 `text` 與各引數之 `jsonValue()` 串成一段時同一文字出現兩次，斷言之正規式須容許；等待以輪詢「某則 console 出現」為條件（§4.4），不用固定秒數。**「console 不含某資料」之否定斷言須另有正向證據**：被測路徑之那則 console（如 catch 內之摘要）確實出現，否則路徑沒執行時照綠。要走失敗路徑時**只讓目標請求失敗**：`page.route` 依請求本體判別目標函數（如 `postDataBuffer()` 含函數名）才 `abort`；全部中止共用之 API 端點會使連線閘後之同步不完成，目標函數根本不被呼叫（提案端：用戶端只印重試訊息） |
| 以後端 serve 之建置產物（`dist/`）開頁之案例 | 被測物是已建置之 `dist/`，不是 `src/`：改 `src/` 後不重建即驗不到（提案端：只改 `src/` 之變異存活；全套因當時 `dist/` 為舊建置而綠，重建後才紅）。改前端後先重建；不動正式 `dist/` 者建至暫存夾、暫時覆蓋後跑並還原——覆蓋前備份逐檔 sha256 清單，還原後逐檔回驗**且無多餘檔**（後端啟動時可能改寫被 gitignore 之入口檔），專案特有之建置後處理（入口檔之路徑轉換等）照做。變異驗證亦同：變異改 `src/` 後須重建才進到被測物。覆蓋／還原用共用套件 `w-package-tools-e2e` 之 `createDistGuard`（備份、`useBuild`、還原與逐檔回驗、崩潰後自癒），起後端前以其 `warnDistStale` 告警 `dist/` 舊於 `src/`，不各自手寫（已對 w-package-tools-e2e 1.0.67 核對，2026-11-30） |
| server 注入語系之初始畫面 | 打後端 serve 的 build 非 dev server；保留不可變模板或冪等還原佔位符；URL 不帶 `?lang=`；**最低覆蓋**：連線中畫面（`page.route` 攔截不回應使懸置；abort 會變斷線畫面）＋ 登入 / 主畫面；其他連線狀態以前端狀態 API 強制切換（setup 例外） |
| email round-trip（重設密碼、變更通知、註冊驗證信） | 先三步探測（建收件匣→產品寄信→API 讀全文）再擴案例；一收信者一個 API 可讀之收件匣，收件匣不足時多帳號＋「收件匣→金鑰」對應；涉信案例才用真實 SMTP，其餘指向拒絕埠；假時鐘會讓 Date 標頭落在過去而送不到，後端殼補 `date: Date.now()`；輪詢取信（案例起始減 1 分鐘、同主旨多封以識別碼排除）；憑證缺 fail-fast 不 skip；信件標準圖用固定版式檢視器頁（無時間、密碼／識別碼黑條），不截儀表板；先盤點產品全部寄信點（grep 寄信呼叫與設定之信件鍵），每個寄信點至少一個收信案例，不只做最先想到的那種信；斷言以逐行純文字對 spec〈信件對照〉；模板或文案改版（版式、點名所屬系統、結果頁文案）時模板檔、spec〈信件對照〉、測試之期望文字三處同步並 grep 舊主旨，只重產含信件與結果頁之圖；只能由套件改的文案先寫建議檔、升版後再改三處。全文：[mail-roundtrip-verification.md](mail-roundtrip-verification.md) |
| 統計 / 依時間漂移 | 後端確定性優先：假時鐘（§8.2）、mock 資料集（settings 開關）、fixture log（非 ISO 檔名繞過輪替清理）、合成 log 目錄 + `restartBackend`；仍漂移先查為何漂移（§8.2〈盤點寫入時鐘與讀取時鐘〉），查明不可固定才貼圖覆蓋 |
| 成功訊息 | 停留 modal 不用 toast；既有 toast 者等滑入定位後縮短初始等待截圖 |
| 按鈕視覺鎖 | 有副作用之按鈕之鎖不在 handler 第一行 `pm.resolve()` 解開，而交給送出流程於請求結束釋放，寫法與理由見 skill[role-coder-for-vue-ui] §3。截到 loading 態表示該流程漏了「開訊息框前先 `updateLoading(false)`」 |
| 雙擊 / 並發防護 | 驗證方法與斷言依 skill[role-coder-for-vue-ui] §3 第 5 點（前端真瀏覽器連按 Enter 屬 e2e；後端並行屬 `api-` 測試、占位核心屬 `unit-` 測試） |
| 提示框／hover 殘留（游標下節點被移除） | 徵狀：點擊後 park、或關閉訊息框再移動，提示框或按鈕 hover 底色仍在。成因：點擊使游標正下方之節點被移除或替換（`v-if` 換成載入圖示、停用遮罩移除），其後第一次命中落在觸發區外（同一輪出現之全頁遮罩，或點擊後立即移開）時，未採「命中節點被移除後以最近仍在 DOM 之祖先為目標」之瀏覽器不對觸發區派發 mouseleave（只出遮罩而未移除節點者不會）。Chrome 144 起預設採用（`BoundaryEventDispatchTracksNodeRemoval`），真 Chrome 使用者不會遇到；Playwright 1.63.0 起之預設啟動參數亦不再停用此功能。w-component-vue 之 WButtonCircle 已修正（≥ 2.5.24；圖示容器與停用遮罩 `pointer-events:none`，命中恆為按鈕層而非圖示 `path`（點擊前之命中節點由 `path` 變為按鈕層 `div`），不依瀏覽器語意；WDialog 標題列儲存鈕隨之修正），專案依賴一律 `^2.5.24` 以上；以已安裝之 `WButtonCircle.vue` 圖示容器是否帶 `pointer-events:none` 判斷是否已含修正。處置：截圖前（游標已移開）偵測**任何**仍可見之 hover 型提示框即**直接判失敗**（回歸守門：已修正之缺陷再現是回歸，標 pending 會被當成略過而漏看），不限特定語系鍵。辨識 hover 型提示框依元件設定（WTooltip `mode='tooltip'`；`mode='popup'` 之 WPopup／下拉清單為刻意開啟），不以 `.WPopperFix` 或提示文字判斷：兩者同用 `.WPopperFix`，只認某語系鍵會漏掉對話框標題列 Save、刪除鈕等其他文字；WTooltip 未宣告 name，以結構辨識（`$refs` 含 `divTrigger` 與 `divContent`、`props.mode`、`data.valueTrans`），根實例取應用掛之全域實例，無則取 body 直屬元素之 `__vue__`。共用實作為 w-package-tools-e2e 之 `probeStuckTooltip(page, { rootSel, createError })`：專案以 `captureStable` 之 `beforeShots` 掛上、只以 `createError` 注入專案訊息，不另寫頁內判斷；它依 WTooltip 內部欄位辨識，元件改名或改寫會找不到提示框而一律通過（靜默失效），升級 w-component-vue 時以真元件頁複驗（hover 中偵測得到、移開後為空、已開之 WPopup 不誤判）。自寫元件同理：游標下會被移除替換之內層（圖示、載入圖示、純視覺遮罩）設 `pointer-events:none`；勿改用 `v-show`——元件根元素 `:style` 含 display 者，元件一重繪就把 v-show 之 none 蓋掉。舊版（w-component-vue < 2.5.24、Playwright ≤ 1.62）之判別與處置、升版實例見 [test-e2e-check-history_202611.md](test-e2e-check-history_202611.md) |
| 回應或畫面含 build hash / 產製日期 | 正規化或比對端覆蓋（§8.2）；不因其變動而重產標準圖（§7.9） |
| 檔案上傳 | fixture 入版控；`filechooser` 事件接真檔；上傳模式選單等文字出現再點 |
| 另開分頁 | `context.waitForEvent('page')` 先掛再點；新分頁以頁面內容斷言（網址常帶不透明 hash）；新分頁自動開的彈窗才是要框的東西 |
| 拖曳調整寬度 | 把手取「最高的 `cursor: col-resize` 元素」；真滑鼠分段移動；拖前框把手（外擴使其可辨識）、拖後框整個變寬的面板 |
| 地圖／三維畫布上的圖徵（無 DOM） | 定位：由畫面可讀資訊反算（資訊區的中心經緯度＋縮放＋畫布尺寸做投影反算；三維先以工具列固定正視視角再於畫布內探點，命中者才寫進案例）。**放大以游標為錨**（滑鼠移到圖徵上滾輪），不用中心放大鈕——彈窗平移常把圖徵推到畫布邊緣，中心放大後畫面只剩海面／背景，看似「全黑」實為視野離開主體，不是缺陷。就緒：外部瓦片請求數連續數次不變＋縮放值靜止。截圖前以圖徵顏色像素計數確認主體在框內。點擊圖徵→彈窗→抽屜的路徑由清單項點擊間接觸發 |
| 全畫面圖片瀏覽器（viewer 類覆蓋層） | 圖片在內部捲動容器內時先以滾輪捲入再點；就緒：覆蓋層帶「已進入」class、透明度到 1、大圖已解碼且矩形連續數次不變；工具列框各按鈕之聯集（容器常是透明整條）；關閉走點背景／Esc，點背景之圖框「點擊即會使面板消失之區域」中最大之矩形（含被壓暗之選單項，§7.2），點擊處依 baseline-as-manual §3.1 選並以 `elementFromPoint` 守門 |
| 編輯器內鍵盤觸發的提示區（斜線指令／自動完成） | 觸發字串以真鍵盤打在行首或空白後；提示區是 Teleport 到 body 的浮層，以「內含識別文字且尺寸為面板級」找，不取第一個同 class 元素（tooltip 同 class）；查詢後等筆數列文字改變且連續數次相同；點項目後驗觸發字串已被移除、插入之連結 `href` 含預期參數；儲存後連結以新分頁開啟，新分頁自動開了彈窗就框彈窗；浮層位置隨游標改變（跑到編輯器下方）是正常行為 |
| 彈窗內多分頁（附件分組） | 分頁列與內容區分別框；內容區是「高度大於門檻的內部捲動容器」，同為 `overflow:auto` 的分頁列與表格內層要排除；每種內容型別（文字／圖片／數據表格）各切一次並各截 |
| 示範頁沒有某功能之用法，而新增示範分頁會改動全頁標準圖 | 不為驗它改示範頁版面：於頁內另掛一個實例，以 render 函式給該用法（如 scoped slot），元件建構子與樣式取自該頁已載入之同一份編譯產物（不另編一份）；以語意斷言（computed 樣式、元素矩形、事件次數）與真滑鼠鍵盤驗之，**不新增 pixel baseline**。這是 §2.1 完整度 rubric「穩定視覺態加 pixel baseline」之限定例外（亦在 §7.8 三型以外），只適用於 spec 未列視覺項之元件功能；於案內註解與回報寫明該案未建標準圖及理由，spec 列有視覺項者仍照 §7 產製（須授權）。掛載輔助放 `test/tools/`。典型錯誤形狀：為驗一項 slot 新增示範分頁，每張全頁標準圖都變動而須整批重產 |

## 檢核

（由 SKILL.md §12 完成前勾選移入；不適用者寫明理由。）

- [ ] console 等旁路輸出之斷言以 `jsonValue()` 判定（不只認 `msg.text()` 之某一種表示）、否定斷言另有路徑已執行之正向證據、失敗路徑只中止目標請求；以 `dist/` 為被測物之案例於改 `src/` 後已重建（暫時覆蓋者已逐檔雜湊還原且無多餘檔），變異驗證亦然
