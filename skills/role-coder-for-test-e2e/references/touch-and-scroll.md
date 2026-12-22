# 觸控、捲動與捲軸之測試

**何時讀**：測觸控長按、觸控捲動、輕點；以 `hasTouch` 建手機、平板、觸控筆電環境；斷言「捲動後無提示、無 hover」；真滑鼠連續拖曳選取文字；被測物會量原生捲軸或自畫捲軸；拖曳捲軸。以下為 Windows 上 headless shell（Chromium 159）之實測，換版本要重驗。

1. **觸控長按**：CDP `Input.dispatchTouchEvent` 送 `touchStart`、等待、`touchEnd`（`touchPoints: []`）。不需要 `hasTouch`。
2. **負向案都要有正向對照**：短按與未達時間「不出現提示」之案，另有同一元素按夠久而出現之案，否則注入失效時照樣全綠。負向案之固定等待只用來證明沒發生；正向案用條件等待。
3. **觸控捲動**：`Input.synthesizeScrollGesture` 之 touch 型在此環境不會捲，改逐步送 `touchMove`。實際捲動量少一個觸控閾值（送 200px 約捲 185px），斷言用範圍。
4. **真滑鼠停在頁面上而捲動**：瀏覽器會對滑鼠下之元素補發 `mouseover`，「捲動後無提示」因此會紅，且常在負載下才偶發。前提若是「沒有滑鼠」，就不要用 `page.mouse` 移入，改以合成滑鼠事件顯示提示；否則取整機獨占測試閘，在負載下重複並寫出失敗率。這是瀏覽器行為，不是產品缺陷。
5. **`hasTouch: true` 會改變媒體查詢**：`(hover: hover)`、`(pointer: fine)` 變 false。它模擬的是以觸控為主之裝置，不是觸控筆電。
   - 先讀 `hover`、`any-hover`、`pointer`、`any-pointer` 四值，再依讀值命名環境。
   - CDP `Emulation.setEmulatedMedia` 給 `hover`／`pointer` 沒有作用也不報錯。要測觸控筆電之 JS 路徑，以 `addInitScript` 覆寫 `matchMedia` 並以 `goto` 載入（不用 `setContent`）；CSS `@media` 不受影響，不得以此驗停留樣式。
   - 以觸控斷言「不顯示」時，同環境先確認滑鼠停留會顯示；連滑鼠都不顯示時，這個負向案沒有意義。
6. **前一個手勢會吃掉下一個操作之事件**，正向案誤判為產品沒反應，負向案假通過：
   - 觸控快速移動後直接放開，下一次輕點不送 `click`，事後等待也沒用。放開前要先停住約 300ms。
   - 在已選取之文字上起拖會變成原生拖放。連續測文字選取時，每次先 `getSelection().removeAllRanges()`。
7. **量原生捲軸**：Playwright 預設帶 `--hide-scrollbars`，依捲軸寬度分支之元件只會測到寬度 0 那一支而全綠。另開一組 `ignoreDefaultArgs: ['--hide-scrollbars']`（由共用 `launchBrowser` 以選項提供），兩組都留；該組先斷言捲軸寬度大於 0。兩組之標準圖分開命名。
8. **拖曳捲軸拇指**：移到起點、按下、每一步之後都各等兩幀再放開，不以 `steps` 一次送出（負載下少捲一截；只在最後一步等仍會有起點偏差）。以實際 `scrollTop` 重複取樣（含 CPU 降速）確認每次同值，不以放寬容差代替。
