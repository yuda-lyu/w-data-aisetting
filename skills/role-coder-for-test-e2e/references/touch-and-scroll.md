# 觸控、捲動與捲軸之測試

**何時讀**：測觸控長按、觸控捲動、輕點；以 `hasTouch` 建手機、平板、觸控筆電環境；斷言「捲動後無提示、無 hover」；真滑鼠連續拖曳選取文字；被測物會量原生捲軸或自畫捲軸；拖曳捲軸；多指手勢；觸控拖曳途中斷掉（`pointercancel`）；滑鼠拖曳偶發少最後一步；模擬於視窗外放開滑鼠。以下為 Windows 上 headless shell（Chromium 159）之實測，換版本要重驗。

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
9. **多指中只放開一指**：各點一律帶 `id`，`touchEnd` 之 `touchPoints` 只給要放開之那一點（空陣列是全部放開），其餘各指可續以 `touchMove` 移動。不帶 `id` 時依陣列序位認指，會放開第一指而不報錯。**多指移動逐指送出**（其餘各指給原座標），等頁面收到該指之 `pointermove` 才送下一指：一次送兩指時，頁面收到之先後不依陣列次序（實測恆為後一指先到；使用端回報偶會對調），逐指累乘之元件終值因此不同。`touchMove` 少帶一點不算放開；`touchCancel` 帶任何一點即報錯，只能全部取消；兩指分用兩個 CDP 工作階段時，先按下者之移動送不到頁面。驗「拖曳中另一指標放開或取消」者，也可用 `Input.dispatchMouseEvent`（`pointerType: 'pen'`）拖曳，途中以觸控按下並放開或取消，兩者互不影響。
10. **滑鼠拖曳少最後一步**：先查指標是否移到「因離開來源元素（`pointerleave`）而移除」之浮層（提示框）上。此時瀏覽器只送 `pointerout`、`pointerover`，不送該座標之 `pointermove`，拖曳結果停在前一步；多等影格無效，這是產品缺陷。判別：於 `window` 捕獲階段記錄指標事件，有該座標之 `pointerup` 而無 `pointermove` 即是，並附無浮層之對照；拖曳開始時 `setPointerCapture` 者不受影響。
11. **觸控拖曳途中收到 `pointercancel`**：目標或其祖先之 `touch-action` 允許該方向捲動時，瀏覽器在前一兩步移動後收回手勢，其後不再有 `pointermove` 與 `pointerup`，頁面本身不能捲動時亦然（實測 `auto` 直向、橫向皆取消，`pan-y` 只取消直向，`none` 不取消）。驗「按住拖曳中」之案先斷言 `pointercancel` 為 0；不為 0 時先查元件是否漏設 `touch-action`，真手指也會如此。
12. **模擬「漏收放開」**（在視窗外放開滑鼠後移回，自寫拖曳之元件常漏）：Playwright 之 `mouse.move` 在 `down` 之後一律帶 `buttons: 1`，`mouse.up` 則必送 `pointerup`，兩者都造不出來。以 CDP `Input.dispatchMouseEvent`（`mouseMoved`、`buttons: 0`）送出，斷言拖曳已結束，再呼叫 `page.mouse.up()` 使驅動端之按鍵狀態復原。
