# 產製管線與內容檔之契約

專案已有共用模組者以其為準；新專案依此建立。

## 1. 資料流

```
spec/流程_<系統>_<瀏覽|編輯>.md ──parseSpec──▶ cases[{ head, title, kind, description, imgs[] }]
test/pics/<流程前綴>/<流程前綴>-<圖鍵>.png ──genFigs──▶ report/pics/（檔名沿用；窄圖墊寬）
src/content/<流程前綴>.mjs（figs、text、skipImgs）＋ config.mjs ＋ 報告總則之共用資料 ──genMd──▶ report/<報告名>.md ──genDocx──▶ .docx
```

- 一個共用模組 `mkManual(呼叫端位置, config)` 回傳 `{ genFigs, genMd, genDocx, run }`；路徑自模組檔位置推導，不依工作目錄。各分冊只有 `config.mjs`、薄殼與 `content/`，新增分冊即抄薄殼改 config。
- `config`：`systemName`、`version`、`flows[{ chapter, spec, lead? }]`（`lead` 為自訂章導文）、`dirProject?`（spec 與標準圖位於另一專案時之根路徑，產物仍在本分冊）。
- genDocx 走專案共用之轉檔模組，依 skill[role-writer-for-report-convert-to-docx]。
- 另備兩支可重跑之工具，與共用模組同步維護：派工前盤查（每案例圖鍵與夾內檔案之多少，title、description 之 lint 風險）、交付後核對（SKILL.md §7）。

## 2. parseSpec

- 案例於「## 重要流程」段內以 `- **E2E-NNN**` 起始；其後帶文字（如「（已廢止」）者略過。
- 流程前綴取自 spec 之「檔名前綴 `xxx-`」或「test/pics/xxx/」。流程前綴、title、description 缺一即拋錯；`- kind:` 之值須為「正常」或「非正常」，否則拋錯並指出案例與 spec 檔（舊 spec 依 skill[role-coder-for-spec] 補上）。
- 圖鍵：視覺段內以反引號標示且以該案例編號開頭者，依出現順序去重；不看檔案系統，pending 由 `skipImgs` 處理。
- 節序：對每份 spec 先濾出已撰寫之案例，再排正常、非正常。

## 3. 內容檔

```js
export default {
    'E2E-001': {
        figs: { 1: '主選單點選○○系統圖', 2: '預設畫面圖' }, // k 為圖鍵之順序，略過 skipImgs 後重新從 1 編號
        text: '使用者登入後，可於左側主選單點選「○○系統」，如{fig:1}所示。進入後預設畫面為…，如{fig:2}所示。',
        skipImgs: ['E2E-001-9-xxx'], // 選填
    },
}
```

- 尚未撰寫之案例不列，不以空物件佔位；genMd 略過並提示。
- 多人並行時各寫 `content/<流程前綴>.<片段>.mjs`，載入器合併，同一案例見於兩檔即拋錯。收回後以工具併回單一檔：依案例編號重組，先以深比對確認併檔前後逐案例相同，才寫入並刪片段。

## 4. genMd 之檢核

一律拋錯，不降級為警告，訊息指出案例、第幾張與圖鍵：

- content 之案例不在 spec；案例無可用之圖；標準圖檔不存在（提示先產圖或列入 `skipImgs`）。
- figs 項數與 spec 可用圖數不符；第 k 張缺圖名；第 k 張未被引用；引用不存在之 `{fig:n}`。
- 圖名末字非「圖」；含案例編號、流程前綴、序號之樣式（如 `/E2E|[a-z]+-[a-z]+-[a-z]|\d{3}-\d/`）、底線、`{}`、`|`。畫面之英文名詞（PGA、JRA2017-stlIY、Enter 鍵）與半形括號不擋。
- 圖名或表名全冊重複（指出兩處，提示改語意前置語）。
- 該章無預設導文而 config 未給 `lead`。

末行固定印 `genMd >> <md 路徑> (案例 N 節, 圖 M 張)`；有未撰寫者另印一行提示。

md 之標記（空段落、表格、自動編號）依 skill[role-writer-for-report-convert-to-docx] 之 `references/md-syntax.md`；封面仿專案既有報告；沒有可仿者水平置中、分字級，以專案之空段落標記撐開，末加分頁。

## 5. genFigs 與窄圖墊寬

- 只複製已撰寫案例所引用之圖；標準圖有任何變動後重跑即同步，md 不必改。
- 寬小於最小圖寬之截圖（手機、窄視窗），以透明像素左右對稱墊寬，內容不縮放；否則 Word 會把它放大到版面寬度，畫面字變成其他圖之 2～3 倍。大圖以調色盤 PNG 壓縮者，接在墊寬之後。
- **最小圖寬取該專案寬版視窗中較窄者**（寬版有 1600 與 1280 時取 1280），不用自繪圖之字級公式：該公式之值約 700，墊了幾無差別。定值前量 docx 之實際顯示尺寸（`word/document.xml` 之 `<wp:extent cx cy>`，EMU ÷ 360000 為公分）。
- 對照清單（如 `report/pics/_figs.json`）每張記標準圖之雜湊、產物之雜湊、是否墊寬、是否重新編碼。核對：原樣者兩雜湊相同；墊寬者來源雜湊等於當前標準圖，且中央區與標準圖逐像素相同（重新編碼者只核對雜湊）。

## 6. lint 與文件

新裁定之放行詞（畫面上之資料項名稱）同時登記於禁詞裁決表與 lint；裁定、新增之冊與新寫法登記於手冊原則文件。lint 命中由 spec 帶入之詞時改 spec 與測試檔，不放行。
