# 觸控長按、觸控捲動、捲動後補發之滑鼠事件、前一手勢使下一操作不送事件、原生捲軸與拖曳捲軸

> 本檔為 SKILL.md §4.1 觸控長按列之細則.實測環境:Windows 11,經 `w-playwright` 啟動之 headless shell(Chromium 159.0.8154.6),頁面以 `setContent` 載入、不連網,只在機器閒置時量;其他版本與瀏覽器未測.

**觸發**:測試觸控專屬行為(長按顯示說明、觸控捲動);要以 CDP 注入觸控;`Input.synthesizeScrollGesture` 之 touch 型捲不動;斷言「捲動後無提示／無 hover」而真滑鼠停在頁面上;以 `hasTouch` 建手機、平板或觸控筆電之環境,或被測物以 `matchMedia`、CSS `@media (hover: …)`／`(pointer: …)` 區分觸控;觸控捲動後之輕點不生效;以真滑鼠連續拖曳選取文字;被測物量原生捲軸之寬高(隱藏原生捲軸改畫自訂捲軸、依原生捲軸佔位排版);以真滑鼠拖曳捲軸拇指並斷言捲動量或比對像素.

1. **觸控長按以 CDP `Input.dispatchTouchEvent` 實現:`touchStart` → 按住 N 毫秒 → `touchEnd`(`touchPoints` 給空陣列)**:瀏覽器產生 `pointerType=touch` 之原生 `pointerdown`／`pointerup`、`touchstart`／`touchend` 與 `click`,不需 context 之 `hasTouch`.**為何**:`locator.tap()` 與 `page.touchscreen.tap()` 只送一次 `touchstart` 加 `touchend`、無按住時間之選項(型別宣告),合成之 `dispatchEvent` 屬 L5 禁用.實測:`hasTouch` 為 false 與 true 之 context 各按住 900 ms,`pointerdown` 至 `pointerup` 約 910 ms 與 903 ms,`pointerType` 皆為 `touch`;短按得約 43 ms;啟動帶 `--touch-events=disabled` 結果相同(`hasTouch` 為 false 之 context,`navigator.maxTouchPoints` 仍為 5;為 true 者為 1).
2. **短按與按住未達時間之負向斷言**:

```js
let cdp = await context.newCDPSession(page)
let touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
//短按:立即放開,斷言提示不存在
await touch('touchStart', x, y); await touch('touchEnd', x, y)
//未達時間:按住 門檻 - 裕度,按住中與放開後皆斷言提示不存在
await touch('touchStart', x, y); await page.waitForTimeout(HOLD_MS - MARGIN_MS)
//(斷言按住中無提示)
await touch('touchEnd', x, y)
//(斷言放開後仍無提示)
//正向對照:同一元素按住 門檻 + 裕度 以上,條件等待提示出現
```

   - **每個負向案配一個正向對照案**(同一元素按住夠久、提示出現):否則注入失效時負向案一樣全綠.
   - **負向斷言之固定等待只用於「證明未發生」**(等滿門檻再斷言仍無);正向案一律條件等待提示出現,不以固定時間賭其已出現.
3. **觸控捲動**:`Input.synthesizeScrollGesture` 之 `gestureSourceType: 'touch'` 於此 headless shell 不捲動(`scrollY` 為 0;`hasTouch` 為 true 與 false 皆然;同參數之 `mouse` 型捲 200 px).改以 `Input.dispatchTouchEvent` 逐步送 `touchStart`、多個 `touchMove`(座標逐步移動,每步間隔約一幀)、`touchEnd`;實測 10 步各移 20 px(共 200 px)實捲 185 px,少一個觸控位移閾值,斷言用範圍,不用精確值;其後要輕點者於放開前停住(第 6 點).
4. **真滑鼠停在頁面上再捲動、斷言「捲動後無提示／無 hover」者,須於負載下重複**:瀏覽器於捲動後依滑鼠停留位置補發 mouse 型 `pointerover`／`mouseover`,提示窗依游標下之列顯示,斷言隨之轉紅;閒置與全套連跑量不到.實測(閒置,各 5 輪):程式捲動(`scrollBy`)後 5/5 於 2 ms 內補發,觸控手勢捲動後 0/5.使用端回報:負載下觸控手勢捲動後約 370 ms 偶發補發(5 次中 1 次),本機未於負載下重量.**規則**:此類案於負載下重複並寫失敗率(壓力行程數與整機獨占測試閘依 skill[role-coder-for-test] 之 references/timer-tests.md §10);斷言之前提若是「無真滑鼠位置」,改以合成滑鼠事件顯示、不用 `page.mouse` 移入(補發依游標下之列顯示屬瀏覽器行為,不是產品缺陷).**典型錯誤形狀**:觸控捲動後斷言無提示之案,單跑與全套連跑皆綠,壓力下數次中一次紅於「顯示游標下之列」.
5. **`hasTouch` 一併改變指標媒體值:先讀再命名環境**:context 給 `hasTouch: true` 者(不論 `isMobile`),`(hover: hover)`、`(any-hover: hover)`、`(pointer: fine)` 皆為 false、`(any-pointer: coarse)` 為 true、`navigator.maxTouchPoints` 為 1——模擬的是主要指標為觸控之裝置,不是「有觸控螢幕、主要指標為滑鼠」之觸控筆電;未給 `hasTouch` 者四值相反、`maxTouchPoints` 為 5.實測(提出端 Chromium 156、本機 159 讀值相同;不連網):
   - **環境之標籤依讀值命名**:以 `hasTouch` 建之環境,先以 `matchMedia` 讀並記下上列四值,再定標籤(手機、平板、觸控筆電),不依建環境之參數命名.
   - **被測物以媒體查詢區分者**(`matchMedia`、CSS `@media (hover: …)`):CDP `Emulation.setEmulatedMedia` 以 `features` 給 `hover`／`any-hover`／`pointer`／`any-pointer` 回 `{}` 而讀值不變(載入前後送皆然),不用.測觸控筆電之 JS 路徑,以 `page.addInitScript` 覆寫 `window.matchMedia`(只改所需查詢之 `matches`,其餘交原函數),並以 `goto` 載入——`setContent` 不建新文件,init script 不執行,讀值仍為 false;不連網者以 `page.route` 攔截一個 `.invalid` 網址供頁.此法只改 JS 讀值,CSS `@media` 之規則仍依 hover: none(實測 `getComputedStyle` 仍取非 hover 之色),要驗 CSS 停留樣式者不得以此代之.
   - **被測物以 `pointerType` 區分者**(指標事件):不受媒體值影響,`hasTouch` 環境可直接測;以觸控點選斷言「不顯示」時,同環境先跑滑鼠停留之正對照(skill[role-coder-for-ui] §4 第 15 條).
   **典型錯誤形狀**:以 `hasTouch: true, isMobile: false` 建「觸控筆電」環境,觸控點選不顯示提示即記為通過;該環境之 `(hover: hover)` 為 false,被測物據此判斷,連滑鼠停留也不顯示,正對照失敗才察覺;以覆寫 `matchMedia` 模擬觸控筆電後,才測出觸控點選即顯示、點他處才消失.
6. **前一手勢留下之狀態使下一操作不送事件:連續操作前先排除**:正向斷言因此失敗時易被誤判為產品無反應,負向斷言(未開啟、未選取、無提示)則照樣成立而假通過.
   - **觸控快速移動後直接放開,其後第一次輕點不送 `click`**:以 `Input.dispatchTouchEvent` 快速移動後立即 `touchEnd`,其後第一次輕點不送 `click`、第二次才送;放開後等待不能代替,捲動手勢須於放開前停住(實測停住 300 ms,期間送不送同座標之 `touchMove` 皆可).實測(`hasTouch` 為 true,10 步各移 50 px,各組 6 次,輕點於放開後 50 ms):步間隔 0 與 8 ms 者第一次輕點皆未送 `click`(0/6),16 ms 者 4/6 送出,同為 16 ms 而於放開後 1.5 秒才點者 1/6 送出,放開前停住 300 ms 者 6/6 送出;第二次輕點皆送出.`hasTouch` 為 false 者同向(8 步各移 50 px、間隔 16 ms:未停住 2/4 送出,停住 4/4).提出端所述之成因為慣性捲動(第一次輕點只停止捲動);此 headless shell 放開後 `scrollY` 不再變、亦無 `scroll` 事件,看不到捲動量,故不以「捲動已停」判斷可點.
   - **以真滑鼠在既有之文字選取上按下拖曳,啟動原生拖放而不送 `mouseup`／`click`**:`page.mouse` 之 down、move、up 自已選取之文字上起拖,頁面只收到 `mousedown`、`dragstart`、`dragend`,無 `mouseup`、`click`,選取不變;連續以拖曳測文字選取(skill[role-coder-for-ui] §4 第 15 條)時,下一次拖曳前先清除選取(`getSelection().removeAllRanges()`,或點選取以外之處),清除後同一拖曳即得 `mouseup`、`click` 與新選取(實測各 3/3).
7. **量原生捲軸者:headless 預設之原生捲軸寬高為 0,須另開一組去掉 `--hide-scrollbars` 之瀏覽器**:Playwright 啟動 Chromium 之預設參數含 `--hide-scrollbars`,頁內 `overflow: scroll` 之元素 `offsetWidth - clientWidth` 為 0——被測物若依原生捲軸寬高分支(為 0 時當覆蓋式捲軸,大於 0 時隱藏原生捲軸再自畫),測試只走到覆蓋式之分支,桌面瀏覽器之分支未被測到而照樣全綠.實測(2026-12-21,本檔同一環境,50×50 之 `overflow: scroll` 元素):預設寬高 0／0;啟動時給 `ignoreDefaultArgs: ['--hide-scrollbars']` 為 15／15.
   - **兩組並存**:此類元件之測試另以 `ignoreDefaultArgs: ['--hide-scrollbars']` 啟動一組,保留預設一組驗覆蓋式之分支;啟動參數由專案唯一之瀏覽器啟動出口以選項提供(如 `launchBrowser({ showScrollbars: true })`),不在各測試檔自組.
   - **防空驗**:去掉該參數之一組,先斷言量得之原生捲軸寬高大於 0,才斷言其後之版面與捲軸行為;否則啟動參數被改回時此組退化為覆蓋式而仍全綠.
   - 標準圖於兩組之外觀不同(原生捲軸是否佔位),各自命名,不共用.
8. **以真滑鼠拖曳捲軸拇指:移至起點、按下與每一步之後各待影格**:`page.mouse.move(x, y, { steps })` 一次送出多步後立即 `mouse.up`,負載下最後幾步尚未套用即放開,捲動量少一截;每步之後待影格而按下後不待者,起算點偶差 1 px.使用端實測(平行全套下拖曳拇指再比對像素):原寫法單跑連過、全套紅 1 次,CPU 降速 8 倍時 15 次中 4 次少一截;改為移至起點、按下與分 8 步之每一步後各待兩個影格(`requestAnimationFrame` 兩次)後,單跑 12/12、降速 14/14 皆同一捲動量,標準圖未變.
   - **寫法**:`await page.mouse.move(x0, y0)` → 待兩影格 → `await page.mouse.down()` → 待兩影格 → 逐步 `move` 且每步後待兩影格 → `await page.mouse.up()`;不用 `steps` 選項一次送出.
   - **驗唯一值**:以實際捲動值(`scrollLeft`／`scrollTop`)重複取樣,含 CPU 降速(CDP `Emulation.setCPUThrottlingRate`),各次皆同一值才算穩定,不以單次通過為準;不以放寬像素容差或重產標準圖代之.

## 檢核

- [ ] 觸控長按以 `touchStart`／按住／`touchEnd` 實現;短按與未達時間各有負向案並配正向對照案,負向案之固定等待只用於證明未發生(§4.1)
- [ ] 觸控捲動未用 `synthesizeScrollGesture` 之 touch 型,改逐步 `dispatchTouchEvent`,斷言用範圍
- [ ] 真滑鼠停在頁面上再捲動、斷言無提示或無 hover 者,已於整機獨占測試閘下之負載重複並寫失敗率,或前提已改為合成滑鼠事件
- [ ] 以 `hasTouch` 建之環境已先讀 `(hover: hover)`、`(any-hover: hover)`、`(pointer: fine)`、`(any-pointer: coarse)` 並依讀值命名;被測物以媒體查詢區分者,觸控筆電之 JS 路徑以 `addInitScript` 覆寫 `matchMedia` 並以 `goto` 載入,未以之代驗 CSS `@media` 樣式,未用 CDP `setEmulatedMedia` 之 hover／pointer
- [ ] 觸控捲動手勢於放開前停住,其後之輕點已斷言送出 `click`;以真滑鼠連續拖曳選取文字者,每次拖曳前已清除既有選取(第 6 點)
- [ ] 被測物依原生捲軸寬高分支者,另有一組以 `ignoreDefaultArgs: ['--hide-scrollbars']` 啟動之瀏覽器,且先斷言量得之寬高大於 0;預設一組仍保留(第 7 點)
- [ ] 以真滑鼠拖曳捲軸拇指者,移至起點、按下與每一步之後各待影格,未用 `steps` 一次送出;已以含 CPU 降速之重複取樣確認捲動值唯一(第 8 點)
