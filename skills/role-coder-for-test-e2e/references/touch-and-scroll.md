# 觸控長按、觸控捲動與捲動後補發之滑鼠事件

> 本檔為 SKILL.md §4.1 觸控長按列之細則.實測環境:Windows 11,經 `w-playwright` 啟動之 headless shell(Chromium 159.0.8154.6),頁面以 `setContent` 載入、不連網,只在機器閒置時量;其他版本與瀏覽器未測.

**觸發**:測試觸控專屬行為(長按顯示說明、觸控捲動);要以 CDP 注入觸控;`Input.synthesizeScrollGesture` 之 touch 型捲不動;斷言「捲動後無提示／無 hover」而真滑鼠停在頁面上.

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
3. **觸控捲動**:`Input.synthesizeScrollGesture` 之 `gestureSourceType: 'touch'` 於此 headless shell 不捲動(`scrollY` 為 0;`hasTouch` 為 true 與 false 皆然;同參數之 `mouse` 型捲 200 px).改以 `Input.dispatchTouchEvent` 逐步送 `touchStart`、多個 `touchMove`(座標逐步移動,每步間隔約一幀)、`touchEnd`;實測 10 步各移 20 px(共 200 px)實捲 185 px,少一個觸控位移閾值,斷言用範圍,不用精確值.
4. **真滑鼠停在頁面上再捲動、斷言「捲動後無提示／無 hover」者,須於負載下重複**:瀏覽器於捲動後依滑鼠停留位置補發 mouse 型 `pointerover`／`mouseover`,提示窗依游標下之列顯示,斷言隨之轉紅;閒置與全套連跑量不到.實測(閒置,各 5 輪):程式捲動(`scrollBy`)後 5/5 於 2 ms 內補發,觸控手勢捲動後 0/5.使用端回報:負載下觸控手勢捲動後約 370 ms 偶發補發(5 次中 1 次),本機未於負載下重量.**規則**:此類案於負載下重複並寫失敗率(壓力行程數與整機獨占測試閘依 skill[role-coder-for-test] 之 references/timer-tests.md §10);斷言之前提若是「無真滑鼠位置」,改以合成滑鼠事件顯示、不用 `page.mouse` 移入(補發依游標下之列顯示屬瀏覽器行為,不是產品缺陷).**典型錯誤形狀**:觸控捲動後斷言無提示之案,單跑與全套連跑皆綠,壓力下數次中一次紅於「顯示游標下之列」.

## 檢核

- [ ] 觸控長按以 `touchStart`／按住／`touchEnd` 實現;短按與未達時間各有負向案並配正向對照案,負向案之固定等待只用於證明未發生(§4.1)
- [ ] 觸控捲動未用 `synthesizeScrollGesture` 之 touch 型,改逐步 `dispatchTouchEvent`,斷言用範圍
- [ ] 真滑鼠停在頁面上再捲動、斷言無提示或無 hover 者,已於整機獨占測試閘下之負載重複並寫失敗率,或前提已改為合成滑鼠事件
