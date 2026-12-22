# 動態內容：分類、遮蔽、假時鐘、差異分流

原則（業主裁示）：標準圖只因有效內容改變而重產。隨機或確認無法固定之值先遮蔽；遮蔽後有效內容不變就不重產，e2e 照常通過。

優先順序：**讓資料確定（假時鐘、mock、fixture、固定 seed）＞ 比對端以標準圖覆蓋 ＞ 填黑**。不遮該被偵測之靜態 UI。

## 1. 先分類（以實測回答，不憑「看起來像即時值」）

兩問：①兩次執行或兩次建置之間會不會變？②假時鐘、mock、fixture 管得到嗎？

| 值的來源 | 處置 |
|---|---|
| 執行期取當下時間寫入（建立、上傳、登入時間） | 假時鐘固定，不遮（§3） |
| 後端或外部回傳之資料 | mock、fixture、固定 seed；仍漂移先查讀寫時鐘（§3） |
| **建置時寫入**（產製時間、版本戳、資產雜湊）、**兩時間點之差**（耗時）、即時量測（使用率、在線人數） | 比對端覆蓋：假時鐘管不到 |
| 隨機字串（密碼、驗證連結） | 固定寬度黑條或覆蓋 |
| WebGL 地圖、三維場景、外部瓦片 | 比對端覆蓋畫布矩形，再把疊在畫布上之 DOM 層自當次截圖貼回 |
| canvas 圖表、無法固定之統計區 | 參考片段貼圖（檔名 `_` 前綴，兩端貼同一張）；自舉前等圖表出現且無「載入中」字樣，並目視一次 |
| `<img>` 內 SVG 動畫 | 套件自動貼靜態影格 |

盤點列出全集：grep 產製腳本之 `new Date()`、`builtAt`、「耗時」字串、`performance.now()`、亂數、`<canvas>`。每值一列登錄映射表 C8（值｜流程與畫面｜覆蓋函式｜語意斷言）。

## 2. 遮蔽作法

- **比對端覆蓋**：與截圖同一畫面狀態下量該值矩形（外擴數 px、夾在圖內），比對前以標準圖同座標內容蓋上當次截圖；**產製端原樣寫出**。標準圖仍保留真實畫面給手冊：「手冊要看得到」不是「比對要計入」的理由。以 `runBaselineCase` 之 `compareBuf` 掛上，兩端共用。
- 被覆蓋之值另以語意斷言驗（版本等於產物 meta 之產製時間、訊息其餘文字逐字、使用率 0～100）。
- 每個覆蓋與貼回目標都做命中數自測：選擇器寫錯時覆蓋永不生效而測試照綠。上線前以兩張真圖斷言各目標命中 ≥ 1。
- **同畫面同性質之值一併處理**：遮了耗時，就查旁邊之產製時間、版本、計數。
- 跨流程共有之動態區（首頁即時數值）由共用層一個函式處理，各流程呼叫同一個。
- 範圍逐值列舉，不以「整個內容區」代替。覆蓋面積占可視內容一半以上者登錄為債務，並保鮮：語意斷言驗結構（卡片數、標題、欄位集），全量趟另目視覆蓋區之新舊圖——該區改版不會被比對抓到，手冊用圖會跟著過時。
- 右對齊且寬度隨位數浮動之值以 `{ sel, fixedWidth }` 錨右緣。
- 填黑只用於讀者不需看到或不宜公開之值；填黑須做遮擋判定（`elementFromPoint`），否則黑塊會畫到上層彈窗上。
- 半透明 DOM 層貼回時其下畫布會透出：出現不穩即把該層一併覆蓋，不放寬容差。
- 畫面穿越他系統之開發實例或外部服務者，先試受控實例或攔截回固定內容，不得已才覆蓋。

## 3. 假時鐘與讀寫時鐘

**系統時間戳不遮，用程序級假時鐘固定。** 先追寫入點（schema 預設值、ORM、Worker、前端暫態），決定值的那層常在後端。Playwright 之 `page.clock` 只管瀏覽器，管不到後端；`setFixedTime` 另會凍結 `Date.now()`，不用。

```js
//後端: node --import <絕對 file URL>(worker_threads 會繼承); 瀏覽器: context.addInitScript(`(${installFakeClock})(${JSON.stringify(anchorIso)}, globalThis, ${isShifted})`)
//只改無參數之 new Date() 與 Date(); Date.now() 保留原生, 否則靠差值之 debounce 永不觸發
function installFakeClock(anchorIso, g = globalThis, isShifted = false) {
    let RealDate = g.Date
    let anchor = new RealDate(anchorIso).getTime()
    let t0 = RealDate.now()
    let nowMs = () => (isShifted ? anchor + (RealDate.now() - t0) : anchor)
    function FakeDate(...args) {
        if (!new.target) { return new RealDate(nowMs()).toString() }
        if (args.length === 0) { return Reflect.construct(RealDate, [nowMs()], new.target) }
        return Reflect.construct(RealDate, args, new.target)
    }
    FakeDate.prototype = RealDate.prototype
    Object.setPrototypeOf(FakeDate, RealDate)
    FakeDate.now = () => RealDate.now()
    Object.defineProperty(RealDate.prototype, 'constructor', { value: FakeDate, writable: true, configurable: true })
    g.Date = FakeDate
}
```

- 兩個錨點：建庫程序用種子錨點，e2e 起的後端與瀏覽器用較晚之執行期錨點，測試中新增之資料排序才正確。
- 瀏覽器預設**凍結**；以 `+new Date()` 算動畫經過時間之圖表頁改用**平移**（`isShifted: true`），凍結會停在第 0 幀。**不可不掛**：不掛時該頁落在真時鐘，「最近 N 天」恆為 0 或恆為過期。平移會隨耗時前進，分鐘級門檻另行評估。
- 唯讀流程也在 `before` 重置一次資料庫，否則以真時鐘重建過之資料庫會讓整檔假紅。
- **會寄信之後端**錨點不可落在過去太久，見 mail-roundtrip-verification.md。

**盤點寫入時鐘與讀取時鐘**：保留 `Date.now()` 之代價是兩者可能不同時鐘（紀錄器、uuid v7 取 `Date.now()`；統計窗、排序、到期判斷取 `new Date()`）。

- 讀取端無上界時，測試自身產生之事件會落在 fixture 之外的時間桶，圖表軸被拉長、每輪都不同。依序處理：讀取端以「現在」為上界 → fixture 目錄唯讀、執行期紀錄另存 → mock。驗法：同一讀取程式餵「只有 fixture」與「fixture＋執行期紀錄」，輸出須相同；看資料，不看軸標籤。
- 讀取端含瀏覽器：grep 前端無參數 `dayjs()`、`new Date()`、`moment()` 與以現在為預設之參數。判準是「此值依現在算出」（最近 N 天計數、N 天前、是否過期、預設日期窗），不只時間欄位。時鐘不對時結果恆為 0，連跑多輪位元相同，只有開圖或語意斷言（期望值由種子自行加總）抓得到。

## 4. 差異分流（比對失敗、`[baseline-headroom]`、changed 模式自動寫出、重建或升版後）

1. 量外接矩形並對應到元素。
2. 只落在不可固定之值：補遮蔽（同畫面同性質一併）→ 以版控取回原圖（全量執行中自本輪副本取回）→ `--write-mode changed` 重跑須**零寫出** → 手冊已帶入者重跑複製並核對雜湊 → 文件中「X 後重產 N 張」改寫為遮蔽並登記裁決。
3. 其餘查 pixel-mismatch-diagnosis.md，或依 compare-and-regen.md §2 取得授權後只產受影響者。

- 量到「差異只在時間數字」之結論是「該處未遮蔽」，不是「這次改寫是安全的」。
- 同一批圖第 2 次被還原即查根因（full-run-and-instances.md §4 穩定度量測），不再記「即時數值」或「本輪不處理」。
- 真要問使用者時，選項要含補遮蔽，不只「保留、還原、何時重產」。
