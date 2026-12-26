---
name: role-writer-for-report-convert-to-docx
description: "md 報告、手冊、審圖報告轉 docx(w-md2docx 加 Word,或其轉檔服務):md 端語法、範本衛生、轉檔呼叫、執行紀律、產物驗證。撰寫或修改轉檔程式、建立或清理 docx 範本、升級 w-md2docx、docx 之目錄、圖表編號、樣式名稱或圖片畫質有問題時使用。直接讀改既有 docx 用 role-operator-for-docx。"
---

# md 報告轉 docx 規範

只管「md → docx」這一段；內容之撰寫依各報告類技能。專案已有轉檔模組與範本者沿用，不自造。專案未裝轉檔套件、無範本，或既無 Word 也無可連線之轉檔服務者，不自行加裝，先問下指示者，或改依 skill[role-operator-for-docx] 建 docx。

套件之選項與預設值以 `node_modules/w-md2docx/README.md` 為準；本檔只寫選用之規則與 README 看不出之行為。以下 `<前綴>` 指專案為自家樣式訂定之名稱前綴。

## 1. 不可違反之規則

1. **一次轉一份**：Word 為單一實例，跨行程並行會互相拒絕，並可能遺留 WINWORD 與鎖定檔。多份在同一支指令內依序轉。
2. **不關別人的 Word**：目標 docx 被開啟（同資料夾有 `~$` 開頭之檔）或已有 WINWORD 行程時，停下告知，不強制結束。下指示者開著 docx 審閱時只更新 md，待其指示才重產。
3. **範本用專案自己的**，不帶任何業主字樣（§3）。委託單位在 Word 之樣式清單看到他案業主之名稱，會誤解為抄用他案文件。
4. **樣式名稱帶專案前綴，不與 Word 內建樣式之本地化名稱相同**：繁體中文版 Word 轉檔時會把「目錄標題」這類自訂樣式更名為「目錄標題1」，範本之樣式因而失效；在 styles.xml 內看不出衝突。
5. **要開 `toc` 必給 `fpInTemp`**：不給時用內建範本，其頁尾使目錄檢查失敗而拒絕轉檔。
6. **範本須含 `<w:doNotAutoCompressPictures/>`**（`word/settings.xml`），否則 Word 把過寬之圖降採樣而變糊。
7. **不憑回傳值或檔案存在判定成功**，依 §6 驗實體檔與 document.xml。
8. **md 與 docx 皆為產物**：改來源後重產，不手改。
9. 啟用 `toc` 時套件以 Windows PowerShell 5.1 驅動 Word；全域設定要求避免 PowerShell，專案首次啟用前先徵詢下指示者。受限語言模式（AppLocker、WDAC）之機器不能用 `toc`。

## 2. 參考檔

| 情境 | 讀 |
|---|---|
| 寫 md 之圖、表、交叉引用、留白、欄寬、合併儲存格 | [references/md-syntax.md](references/md-syntax.md) |
| 建立、清理、替換範本；升級轉檔套件後之檢查 | [references/template-hygiene.md](references/template-hygiene.md) |

檢查腳本在本技能之 `scripts/`，以絕對路徑執行（套件自技能根之 node_modules 載入，不需專案安裝）：

```
node <本技能資料夾>/scripts/docxCheck.mjs body <檔.docx> [圖數] [表數]         正文之圖題、表題、引用、殘留、欄位、旗標
node <本技能資料夾>/scripts/docxCheck.mjs styles <檔.docx>...                  樣式清單與被引用之次數
node <本技能資料夾>/scripts/docxCheck.mjs cmp <範本.docx> <產出.docx> <前綴>    範本自訂樣式、更名、HTML 帶入
node <本技能資料夾>/scripts/docxCheck.mjs owner <檔.docx> <字樣>...             全部部件掃描業主字樣
node <本技能資料夾>/scripts/chkTableRunSizes.mjs <檔.docx>...                  同一表內字級不一之表
```

## 3. 範本

- 自他案範本改來者，樣式名稱、表格樣式之別名、頁首頁尾欄位之暫存值、文件屬性、附加範本路徑、自訂 XML 都會帶入他案業主字樣；換用前依 template-hygiene 清理。
- 套件內附之 `src/templates/temp.docx` 不帶業主資訊且已含上述旗標，可直接作專案範本，或自其衍生。它另有 Word 生成之中性自訂樣式（如「表格格線1」「無清單1」，styleId 不帶 `Rpt`），逐個判讀登記即可，不當成混入者刪除。
- 只留 Word 核心預設樣式與產線實際用到者。用到哪些以產出 docx 實查（`docxCheck.mjs styles`），不憑印象。
- 範本之檢查分三條，分開回報：

| 判準 | 對象 | 應 |
|---|---|---|
| 一、範本自訂樣式 | 範本 | 只剩帶專案前綴者（styleId 或名稱擇一）與內建樣式之連結字元樣式；其餘逐個判讀，無業主字樣且產線所用者可保留並登記；範本之樣式名稱在產出中皆仍在（未被更名） |
| 二、業主字樣 | 範本與產出之全部部件 | 他案業主字樣為 0；本案委託單位之名稱只見於產出之正文與封面，範本內為 0 |
| 三、HTML 帶入之樣式 | 產出 | 名稱為 CSS 類別者（`msonormal`、`katex*`、`hljs-*`，md 含數學式或程式碼時出現）另列計數，不算範本問題，不為此刪範本 |

## 4. 轉檔呼叫

```js
import WMd2docx from 'w-md2docx/src/WMd2docx.mjs' // 須以 src 入口匯入

let r = await WMd2docx.cvMdToDocx('./report/報告.md', './report/報告.docx', {
    fpInTemp: '<專案範本之絕對路徑>.docx',
    keepCaption: true, // 圖名與圖同頁、表名與表同頁
    toc: { // 章節、圖、表目錄；是否開啟依專案版式
        titleStyle: '<前綴>目錄標題',
        headStyles: ['<前綴>章標題', '<前綴>節標題', '<前綴>小節標題'],
    },
})
// 檢查 r.toc.warns、r.toc.skip、r.keepCaption.warns
```

- **專案內只有一個轉檔模組**：範本路徑與樣式名稱只寫在該模組，各報告都經它呼叫。`titleStyle`、`headStyles` 一律明寫，不依賴會隨版本改變之預設名稱。
- `headStyles` 所指之樣式範本內沒有時套件另建；已有者其自身須設粗體（不看 `basedOn` 之繼承），否則拋錯。
- `toc` 把第一個標題之前視為封面；報告名稱若寫成唯一之 `#`，會成為目錄第一項，故封面標題以一般段落（帶樣式之 div）寫。全文無標題時不建目錄，原因在 `r.toc.skip`。
- `toc` 或 `keepCaption` 失敗時刪除剛產出之 docx 並 reject；`toc` 逾時後 WINWORD 可能殘留。
- 圖片路徑以 md 所在資料夾解析，缺圖即 reject。Word 每張圖約 0.6 秒，圖多之冊數分鐘、數十 MB 屬正常。
- 以行格線版面之範本（如 `temp.docx`）轉大圖而圖名被擠到次頁時，調高 `optHtml2docx.imgHeightReserveLines`（預設 4）。
- 首次轉檔自網路下載執行檔至套件之 `bin-cache/`；離線機器依 w-html2docx 之 README 設 `W_BIN_MIRROR`。
- 要取得對不上之交叉引用名稱，於 `optMd2html` 給 `funLog`；未給時標準輸出只印筆數。

### 遠端轉檔服務（無 Word 之機器）

服務端以 `WMd2docx.rmApiServer({ port, token })` 跑在 Windows 加 Word 之機器；用戶端以 `WMd2docx.rmApiClient.cvMdTo({ host, port, token, fpInMd, fpOutDocx, fpInTemp, keepCaption, toc })` 送出 md 與其圖，取回 docx。其餘規則與本機相同。

- 權杖不寫進專案檔與 md；用戶端未給時取環境變數 `WMD2DOCX_HOST`、`WMD2DOCX_PORT`、`WMD2DOCX_TOKEN`。
- `health()` 在權杖錯誤時仍 resolve，內容為 `{ success: false, … }`，須看 `success`。`docxReady` 只表示環境條件符合；要確認 Word 真的可用，查 `GET /api/selftest`。
- 用戶端之 `optMd2html`、`optHtml2docx` 只有白名單內之鍵生效，其餘靜默忽略。
- md 內之圖須為相對路徑且在 md 資料夾之下；網址、絕對路徑與 `..` 被拒（400）。
- 錯誤為 `too many conversions are waiting` 或 `the conversion did not start in time`（HTTP 503）者，是排隊已滿或等候 Word 逾時，該件沒有執行：隔幾分鐘再送，不判為轉檔失敗。
- 逾時（預設 10 分鐘，含排隊）不重試；失敗之詳情在服務端日誌，回應只有固定訊息。
- `r.docx.size` 是用戶端量自己寫出之檔，不能佐證服務端成功；同樣依 §6 驗證。

## 5. 執行

1. 動工前：讀專案之報告產製要點（轉檔模組、範本、已裁定之版式）；確認範本已通過 §3；確認 Word 狀態（§1 第 2 點）；確認 md 已審定，或下指示者要求先看 docx。
2. 多份依序轉，每份印出路徑、大小與耗時；預估逾 2 分鐘者依 skill[role-handler-for-schedule-session] 背景執行並明給 `timeout`。產製期間不開 Word，也不跑會啟動 Word 之截圖。
3. 產後 `tasklist //FI "IMAGENAME eq WINWORD.EXE"` 應為空。有者先等數十秒（officecli 截圖會短暫啟動 Word），再確認不是他人所開；確為本次轉檔殘留才結束並記錄。

## 6. 驗證

1. **實體檔**：存在、修改時間晚於本次 md、大小合理。轉檔失敗時舊檔可能仍在，以時間判定。
2. **正文**：`docxCheck.mjs body <檔> <圖數> <表數>`。自行核對者須先串接 `<w:t>` 之文字再計數，因 Word 把一句話拆成多個節點；原始 XML 之大括號多為圖片識別碼。

| 項 | 應 |
|---|---|
| 圖題、表題 | 等於 md 之圖數、表數。以不重複之編號計，開 `toc` 時圖目錄會再列一次 |
| 最後圖號 | 等於圖數 |
| 圖引用、表引用 | 與 md 一致（句型非「如…所示」者自行計） |
| 大括號殘留 | 0。`{名稱}` 殘留表示交叉引用對不上；程式碼與數學式內之大括號不算 |
| drawing | 等於圖數 |
| TOC、SEQ 欄位 | 開 `toc` 者 TOC 存在、SEQ 等於圖題加表題數；未開者沒有屬正常 |
| 不壓縮圖片旗標 | true |
| 媒體數 | 少於圖數為相同圖檔去重；SVG 每張內嵌 svg 與 png 兩份，可大於圖數；回報時說明 |

3. **表內字級**：`chkTableRunSizes.mjs` 列出同一表內字級不一者。多為字級設在 `<table>`、`<tr>` 或類別上，格內行內程式碼不跟隨（改設於標記，見 md-syntax 第 4 節），或 w-md2html 為 1.1.82 以前之版本；表頭與內文刻意不同者屬預期。
4. **樣式與業主字樣**：範本或套件有變動後每份都跑 §3 三條判準；未變動抽一份。
5. **版面**：抽查首欄不換行等欄寬設定；有疑義者以 Word 實排轉圖目視（不與轉檔同時）。
6. 專案之禁字（如手冊不得出現 `e2e`）在串接後之文字上加掃。

## 7. 產物管理與回報

- 報告改名或改版次後，確認無引用即刪除輸出夾內舊檔名之 md 與 docx 並回驗，否則會被當成現行版本誤交。
- 轉檔模組、範本或套件版本改動後，全部報告依序重產並逐份驗證；平時只重產受影響者。
- 回報逐份列：路徑、大小、產出時間、§6 之數字與判定、三條判準之結果、字級不一之表數、未做之項目與原因。
