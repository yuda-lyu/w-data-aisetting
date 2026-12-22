# md 端語法（以 w-md2docx 轉檔時）

語法由 w-md2html 處理；屬性全集與合併規則見 `node_modules/w-md2html/README.md`〈Table Markup〉〈Figure and Table Numbering〉。本檔寫報告用之範例與 README 未載者。報告正文不寫轉檔套件之名稱。

## 1. 範例

```html
<div style="padding:2rem 0; text-align:center;">
    <img style="width:100%; max-width:700px;" src="pics/申請流程圖.png" />
    <div style="padding-top:0.5rem;">圖n 申請流程圖</div>
</div>

<div style="text-align:center;" data-for="br"></div>

<div style="margin:1rem 0; text-align:center; page-break-after:avoid;">表n 模組位置表</div>
<div data-for="tab" data-style-th="font-size:9pt; mso-line-height-rule:exactly; line-height:11pt;" data-style-td="font-size:9pt; mso-line-height-rule:exactly; line-height:11pt;" data-style-th-0="white-space:nowrap;" data-style-td-0="white-space:nowrap; text-align:center; vertical-align:middle;" data-merge-v="0" data-merge-keep="true"></div>

| 系統 | 模組 | 說明 |
|---|---|---|
| 系統甲 | `unit01` | 說明一 |
| 系統甲 | `unit02` | 說明二 |

<div style="margin:1rem 0;" data-for="br"></div>
```

內文引用寫「申請流程如{申請流程圖}所示」。

## 2. 自動編號與交叉引用

- 圖題寫字面之 `圖n 名稱`、表題寫 `表n 名稱`（`n` 即字母 n，不寫成 `圖1`），轉檔時依序編號；內文以 `{名稱}` 引用，名稱須完全一致。圖題在圖下、表題在表上。
- 圖題獨立一行且不加粗：包在 `**…**` 內，或同一行後面接內文，都會使名稱多出字元而引用不到。
- **引用對不上時不中斷轉檔**，只印 `warning: N reference(s) match no figure/table name`，`{名稱}` 字面留在 docx；轉檔後以 `docxCheck.mjs body` 查大括號殘留。
- 編號以名稱為鍵，產 md 之程式須在重名或名稱含 `{`、`}` 時拋錯。正文要寫 `{n}` 這類語法時用反引號包住。
- 自行寫死編號者，docx 端只認「圖1 名稱」（標號後空一格）；「圖1：名稱」不算圖題。開 `toc` 時編號須由 1 依序。

## 3. 留白

- 純空段落會被丟掉；封面上下、圖與圖之間、表下需要空行處，一律用 `<div data-for="br"></div>`。
- 圖外框之留白用 padding。

## 4. 表格

- 標記為表格前之空 div，**同一表格只放 1 個**（多個會疊加），與表格同層；找不到表格時標記被靜默移除。欄索引由 0 起算。
- 儲存格字級以標記設定，或寫在 th、td 之行內 style；設在 `<table>`、`<tr>` 或類別上者，格內行內程式碼不跟隨而字級不一。docx 內程式碼不呈等寬字，要區分時用 `data-style-code="background-color:#e8e8e8;"`。
- 合併儲存格：各列重複填同一內容，以 `data-merge-v`、`data-merge-h` 合併，不手寫 html 表格。跨整列之分類列須與其他列不同樣式，或須與下一列同頁者，標記做不到，才以 html 表格寫。
- 短欄不折行：5 字以內一律 `white-space:nowrap`，6 至 10 字酌情；不換行欄加總不超過內文寬（A4 直式約 37 字），超過時依序減少不換行之欄、縮小字級與邊距、長表頭以 `<br>` 斷為 2 行。
- 格內換行用 `<br>`。

## 5. 圖片

- 路徑以 md 所在資料夾解析；md 圖語法之路徑含空白時用角括號：`![說明](<圖 資料夾/a.png>)`，否則整段被當成文字。
- 圖以固定最大寬度顯示，窄圖會被放大；墊寬在產圖時做（自繪圖依 skill[role-writer-for-report-final]〈產圖規範〉，操作手冊截圖依 skill[role-writer-for-report-e2e-to-manual]）。
