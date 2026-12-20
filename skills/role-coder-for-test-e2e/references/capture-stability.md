# 截圖穩定性：settle 訊號、確定性渲染旗標、全頁與視窗截圖、timing flake

> 本檔為 SKILL.md §8.1、§8.4、§8.5 與 §11.2 之細則（SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：截圖不穩或 flake、冷啟 paint、hover／focus／tooltip／toast 殘留、寫 settle 訊號、`<img>` 內 SMIL 動畫；launch 旗標、拉丁字偶發散落差異（常只 eng 中招）；要驗證動畫在不在動；`fullPage` 截圖時抽屜翻面、圖片瀏覽器縮回、canvas 重排；會自動消失之訊息（toast 等）之位置或停留時間斷言；兩狀態之整段畫面文字或結構相等之斷言；負載下偶紅；失敗之步每次不同而像偶發。

## captureStable 與 settle 訊號（原 §8.1）

兩條獨立成因：①還沒 settle（冷啟 paint / glyph 光柵化）→ retry-until-stable；②settle 到錯的 state（setTimeout delayed-reveal、hover / focus 殘留）→ 等 timer + park mouse。

不變式：`mouse.move(0,0)` park → `initialWaitMs`（對 300ms 級 timer 給足 buffer，姊妹專案用 1500；`animations:'disabled'` 只 fast-forward CSS，不動 `setTimeout`）→ 專案 adapter 的 settle 訊號（**元件狀態機優先於幾何輪詢**：抽屜讀根節點 `[state]` 全為終態；表格 mutation 用「內容簽章＋版面幾何」連續 N 筆 ~2s 相同，純文字簽章抓不到 1px 位移、transient 空白態不可當 settle）→ 凍結 inline SVG SMIL、`fonts.ready` → `<img>` 內 SMIL 動態區貼去動畫之靜態影格（套件 `imgSmilFill` 預設 `static`，`black` 僅供等價對照；做法見 [unfixable-values-masking.md](unfixable-values-masking.md)） → `screenshot({ fullPage, animations:'disabled' })` 連續兩張 `equals`（8 × 200ms）；未 settle 回最後一張讓比對揭露真 flake，regen 時 `strict` throw。姊妹專案完整序列見 contract C6。

負面斷言（已驗證無效）：warmup dummy screenshot、`fonts.ready` 單獨用、拉長固定 sleep、雙重 rAF（表格載入／重排改用「列內容＋容器／標頭／列幾何＋捲動量」簽章連續穩定，套件 `waitGridIdle`）。

`<img>` 內 SMIL 動態區之量測座標須與截圖同一座標系：全頁截圖用**頁面座標**（視窗座標＋捲動量），視窗截圖（`fullPage:false`）用視窗座標（套件 `captureStable` 之 `smilRectBasis` 預設 `'auto'` 依此切換，給 `shotOpts.clip` 時再減 clip 原點）。全頁截圖卻用視窗座標則：頁面捲動後遮罩落在錯的位置、動畫露出，且 Chrome 暫停視窗外之 `<img>` 動畫，連拍因而「穩定」於一個不固定之影格——看似 settle、跨執行卻不同；頁高不超過視窗者兩者等價，故不易被觀察到。

**點擊後 capture 前必 park mouse** 並等 hover-leave + chain animation（1500ms 級）。tooltip：park 觸發 mouseleave 即消失；全屏遮罩（dialog）出現時，瀏覽器於版面變動後不需移動游標即重新命中，並對遮罩下之觸發區派發 mouseleave——遮罩不會擋住 mouseleave（實測）。park 後 tooltip 仍在就不是可接受狀態，依 §10〈提示框／hover 殘留〉判別成因，不凍結為標準圖，也不可用合成事件強清。

提示訊息（toast）只停留數秒：等滑入定位後以縮短的初始等待截圖；同一 toast 之位置與停留時間之量測時點見〈負載下必紅之兩種量測時點〉①。反過來，**反應目標不是 toast 時（同一訊息另有行內紅字）要等 toast 消失再截**——toast 在不在畫面上取決於時序；原本「固定等 8 秒」恰好等過 toast，改成偵測式等待後文字一出現就截，會截到還沒消失的 toast（共用層 `waitAlertGone`）。

**由游標（caret）而非滑鼠決定的 UI**（編輯器在游標所在區塊顯示的小工具列、依游標定位的提示區浮層）park 不掉，也不是壞畫面——那是使用者插入內容後真實看到的狀態，照實凍結並在 spec 註明；不可為了畫面乾淨改變狀態（如插入後再點別處移走焦點）。

## 確定性渲染：旗標組由單一 wrapper 供給（原 §8.4）

headless Chromium 預設 GPU 光柵化 + subpixel AA 非決定性（拉丁字偶發散落差異，CJK 較穩故常只 eng 中招）。旗標組由共用套件 `w-package-tools-e2e` 之 `chromiumLaunchArgs` 供給，不各自手寫：共 8 項——光柵化 6 項 `--disable-gpu` `--force-color-profile=srgb` `--disable-lcd-text` `--disable-font-subpixel-positioning` `--disable-skia-runtime-opts` `--disable-partial-raster`，加語系 `--lang=zh-TW`（Chromium 159 起不再繼承主機語系，generic 字族隨之改變）與 `--disable-smooth-scrolling`（捲動即時到位，免動畫相位造成時序競賽；使用端回報 Chromium 159 之預設已非平滑，旗標仍保留以免日後預設改回）（已對 w-package-tools-e2e 1.0.94 核對；增減以套件為準）。須另加旗標者經 `launchBrowser` 之 `opt.args` 附加；各專案之偏離在映射表寫依據；`--font-render-hinting=none` ≠ `--disable-font-subpixel-positioning`；不假設旗標有效，用 CDP `SystemInfo.getInfo` 印 `featureStatus`。與 per-case fresh browser 綁定使用。

共用設定為截圖穩定而關閉動畫（context 設 `reducedMotion: 'reduce'`、注入 `animation: none !important`、`transition: none !important`）時，**不可沿用該設定判斷動畫有無**：要驗證動畫在不在動，另開 `reducedMotion: 'no-preference'` 且不注入該樣式之 context；使用者回報動畫消失之診斷步驟見 skill[role-coder-for-ui] §6。

## 全頁截圖 vs 視窗截圖（原 §8.5）

`fullPage: true` 會讓 Playwright 暫時放大繪製區，頁面內因此收到 `resize`：依寬度自動切換停靠／浮動的抽屜偶發翻面（整個內容區位移數百 px）、全畫面圖片瀏覽器把剛放大的圖重新縮回視窗、canvas 元件重新排版。版面為固定高度（頁高與視窗只差 1px）且含這類元件的流程或案例改 `fullPage: false`，尺寸差異寫進映射表〈偏離與依據〉；產製端與比對端同值。判別成因：以不注入任何測試 hook 的探測腳本，同一操作分別用全頁與視窗截圖各拍一次，只有全頁出現的位移即是。

## Timing flake 自己修（原 §11.2）

「給它無限時間會穩定通過嗎？」會 → timing flake 自己 iterate（加 wait → 具體 ready 訊號：元件狀態機優先，其次內容＋幾何簽章連續穩定（§8.1；不用雙重 rAF）→ 5s 仍 flake 才隔離）；不會 → 真問題才問使用者。不把 flake 包裝成「A 或 B」拋給使用者；不拿掉 pixel 層。超容差真差異照 [pixel-mismatch-diagnosis.md](pixel-mismatch-diagnosis.md) 之七步診斷流程。

**失敗之步每次不同、各元素之位移不一致（而非一致平移）時，先查狀態是否已被前面之操作改變，再當 timing flake**：記錄每次點擊之落點（點前 `elementFromPoint` 之結果）與點後之狀態，查是否觸發了縮放或重新排版；再以靜置取樣（不操作，以固定間隔取視口之位置與縮放等狀態若干秒）排除資料輪詢之影響。落點錯誤者依 [waits-and-sync.md](waits-and-sync.md)〈點擊之目標與座標於點擊當下取自當下之狀態〉修，不以加等待或重試掩蓋。

**負載下必紅之兩種量測時點**（單獨跑全綠、他批並行而負載高時紅；寫測試時即照各點之改法，不待重現）：

- ① **會自動消失之元素（toast 等）之語意量測（位置、停留多久）排在截圖之後**：負載高時截圖與比對可超過停留時間，量位置時元素已不在（`boundingBox` 等到逾時）；截圖後才開始等消失，停留時間亦被量長。改為在「等其出現（滑入定位）」之同一次等待內即量位置並記出現時刻；出現後、截圖前即起「等其消失」之等候（與截圖並行、不 await），以 `.then(() => Date.now(), () => null)` 收（免得 await 前逾時成為未處理之拒絕）；截圖後才 await、斷言非 null，停留時間以「消失時刻 − 出現時刻」斷言。
- ② **以兩狀態之整段畫面文字（或整頁結構）相等為斷言，就緒判準卻只涵蓋主要內容**：延後出現之部件（地圖比例尺與縮放鈕、頁尾、晚載之圖例）於負載高時只出現在其中一方。就緒判準須涵蓋被比對之全部範圍，或快照前另等該部件（逾時即紅，不掩蓋真差異）。

**典型錯誤形狀**：登入失敗訊息約 4 秒淡出，截圖後才 `boundingBox`，兩批並行時等滿逾時而紅；兩帳號之畫面文字比對，一方少了比例尺文字，被誤當成權限差異。兩者成因由寫法即可推得（①量測排在截圖之後；②就緒判準不含被比對之部件），使用端之修法未以注入延遲掃失敗閾值，屬「已緩解、未證實根除」；①之順序效應本庫以最小頁面確認（量測排在耗時逾停留時間之步驟後即逾時，改法不受影響）。

**負載下偶紅、而在允許之 CPU 壓力下重現不出時**（壓力行程 ≤ 邏輯核數 − 2、與測試同為低於標準之優先權）：以 Playwright 路由對本機請求注入延遲（在暫存副本上，不改專案測試檔），掃出舊碼之失敗閾值，於同一閾值驗新碼；回報寫「已緩解、未證實根除」，不寫「已修復」。此即「非缺陷之時序變異」之 e2e 作法（skill[role-coder-for-test] 之 references/timer-tests.md §12 末段）。

**負載試驗**（刻意壓滿 CPU 以驗時序，如上段之壓力與 `touch-and-scroll.md` 第 4 點之重複）須取專案提供之整機獨占測試閘、不以一般測試閘執行，並遵守壓力行程數上限與低於標準之優先權（skill[role-coder-for-test] 之 references/timer-tests.md §10）；專案另有規格者從之。

## 檢核

（本情境之勾選在 SKILL.md §12 完成前勾選之「核心契約無缺口…」與「探測腳本 finally…（含 fullPage 選擇已依 §8.5 判別）」兩列，未移出。）

- [ ] 負載試驗已取整機獨占測試閘（非一般測試閘），壓力行程數未超過上限，結束後已回驗壓力行程全數結束
- [ ] 失敗之步每次不同者，已先記錄點擊落點與點後狀態、以靜置取樣排除資料輪詢，才當 timing flake 處理
- [ ] 斷言會自動消失之元素之位置或停留時間者，量測未排在截圖之後；比對兩狀態整段畫面文字或結構者，就緒判準涵蓋被比對之全部範圍（或快照前另等該部件）
