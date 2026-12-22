---
name: role-operator-for-pdf
description: "處理任何 .pdf 檔時使用：讀文字、轉圖片、建立中文 PDF、加字與浮水印、合併拆頁、填表單、加解密、塗銷、替換文字。提到 PDF 或指名 .pdf 檔即觸發。一律用技能根之 npm 套件（mupdf、pdf-lib、fontkit、unpdf），不用 Python；與 anthropic-skills:pdf 同時可用時優先用本技能。"
---

# 以 npm 套件讀寫 PDF

## 1. 規則

1. **只用技能根已裝之套件**：不改用 Python（pypdf、pdfplumber、PyMuPDF、fontTools），不在專案另裝，也不裝 poppler。各機版本要一致。找不到套件時，請使用者到技能根執行 `npm i`。
2. **不覆寫輸入檔**。輸出路徑由使用者指定；未指定時放 `./tmp/<案名>/` 並於回報寫明。
3. **動手前先盤點**：加密、數位簽章、頁面旋轉、表單欄位、每頁有無文字層。有簽章者先告知使用者，任何修改都會使簽章失效。
4. **中文字型預設微軟正黑體，禁用標楷體 `kaiu.ttf`**：標楷體靠 hinting 拼筆畫，pdf.js 系檢視器（Firefox、VS Code 預覽、多數網頁檢視器）會畫成破字。使用者指定標楷體時先說明此事。
5. **塗銷與替換文字一律照 [references/replace-text.md](references/replace-text.md) 之配方**，不自己用 `page.search()` 寫：它找不到跨行之中文，會漏塗。用方塊蓋字不算塗銷。
6. **交付前照 §6 驗收**，沒做之項目寫在回報。

## 2. 依任務找作法

| 任務 | 用 | 見 |
|---|---|---|
| 讀全文、逐字座標與字型 | mupdf | §4.2 |
| 看版面、圖表、掃描頁 | mupdf 轉 PNG 後以 Read 看 | §4.9 |
| 建立中文 PDF；加字、頁碼、浮水印、圖片 | pdf-lib＋fontkit | §4.3、§5 |
| 合併、拆頁、刪頁、插頁、旋轉、重排 | pdf-lib（API 同官方文件） | §3 |
| 填表單 | pdf-lib＋fontkit | §4.4、§5 |
| 塗銷、替換文字 | mupdf＋pdf-lib | references/replace-text.md |
| 加密、解密 | pdf-lib 加密、mupdf 解密 | §4.5 |
| Office 檔或網頁轉 PDF | 這些套件沒有排版引擎，不可把文字重排成 PDF 充數；由原程式匯出，Word 見 skill[role-operator-for-docx] | |
| 掃描頁要產生文字層 | 須 OCR，不在本技能範圍，回報使用者 | |

## 3. 載入

腳本寫在 `./tmp/<案名>/`，以 node（24 以上）執行，開頭固定：

```javascript
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { pathToFileURL } from 'url'

const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..')   // 技能根: 本技能目錄的上一層
const req = createRequire(path.join(skillsRoot, 'package.json'))  // 以套件名稱載入; 用絕對路徑 require 套件資料夾會找不到模組
const { PDFDocument, rgb, degrees } = req('@cantoo/pdf-lib')      // pdf-lib 之維護分支, 另有加密功能
const fontkit = req('fontkit')
const mupdf = await import(pathToFileURL(req.resolve('mupdf')).href)   // 有 top-level await, 不能 require
```

查套件版本時讀 `<技能根>/node_modules/<套件>/package.json`。

## 4. 各任務之要點

### 4.1 座標

pdf-lib 之原點在左下、y 向上；mupdf 在裁切框左上、y 向下。mupdf 轉 pdf-lib 用反矩陣，不用「頁高 − y」（有裁切框偏移或旋轉時會錯）：

```javascript
const m = mupdf.Matrix.invert(page.getTransform())
const rect = mupdf.Rect.transform(rectMupdf, m)
const [px, py] = [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
```

### 4.2 讀文字

- 全文：`page.toStructuredText('preserve-whitespace').asText()`。逐字：同物件之 `walk({ onChar(c, origin, font, size, quad, color) {} })`，`origin` 為基線起點，`font.isBold()`，`color` 為 0～1 之 RGB 陣列。
- `page.search(字)` **預設區分大小寫**，不分時第二參數給 `'ignore-case'`；找不到跨行之中文，回傳空不代表沒有這個詞。只用於粗估。
- 某頁抽不到字，即為掃描頁，轉圖後看。整頁都是圖而抽得到字，即為 OCR 過之掃描頁：看得到的字在圖裡，替換文字層不會改變畫面，停下回報；塗銷可做，見 [replace-text.md](references/replace-text.md)〈塗銷圖片〉。
- 圖片外框：`page.toStructuredText('preserve-images').walk({ onImageBlock(bbox) {} })`。
- 公式、表格、圖內數字抽出後常錯位，引用前回頁面圖核對。表格沒有現成擷取工具，依逐字座標自行分欄分列。

### 4.3 建立與加字

- `drawText` 不分頁，`maxWidth` 只在空白處斷行。中文以 `font.widthOfTextAtSize` 逐字累加自行換行與分頁，英數連續段不切開。
- 在既有頁面加東西前先轉圖找空白處；`drawImage` 會整塊蓋住底下內容。

### 4.4 表單

`setText(中文)` 後，扁平化或存檔前以中文字型產生外觀：`field.updateAppearances(font)` 或 `form.updateFieldAppearances(font)`。不給字型不會報錯，中文會靜默變成問號。沒有欄位之「表單」改用加字。

### 4.5 加密與解密

```javascript
// 加密(AES-256)
const doc = await PDFDocument.load(fs.readFileSync('<輸入.pdf>'))
await doc.encrypt({ userPassword: '<開啟密碼>', ownerPassword: '<權限密碼>' })
fs.writeFileSync('<加密.pdf>', await doc.save())
// 解密: 用 mupdf
const md = mupdf.Document.openDocument(fs.readFileSync('<加密.pdf>'), 'application/pdf')
if (md.needsPassword() && !md.authenticatePassword('<密碼>')) throw new Error('密碼不符')
fs.writeFileSync('<解密.pdf>', md.saveToBuffer('encrypt=none').asUint8Array())
```

不要用 pdf-lib「帶 `password` 載入再 `save()`」解密：輸出仍殘留 `/Encrypt`，檢視器打得開，pdf-lib 再載入卻拋 `EncryptedPDFError`。加密檔要做其他修改時先解密。

### 4.9 頁面轉圖片

```javascript
const bytes = fs.readFileSync('<輸入.pdf>')
const pageIndex = 0, scale = 1.5
// mupdf: 看內容用這個
const pix = mupdf.Document.openDocument(bytes, 'application/pdf').loadPage(pageIndex)
    .toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false, true)
fs.writeFileSync('<輸出-mupdf.png>', pix.asPNG())
// pdf.js(unpdf): 驗收時另畫一張; 頁碼從 1 起算; 不需另裝 pdfjs-dist
const { renderPageAsImage } = req('unpdf')
const png = await renderPageAsImage(new Uint8Array(bytes), pageIndex + 1, { canvasImport: async () => req('@napi-rs/canvas'), scale })
fs.writeFileSync('<輸出-pdfjs.png>', Buffer.from(png))
```

- 多頁時先抽文字定位，只轉要看之頁。Read PNG 前先以 `file` 確認是 `PNG image data`。
- Read 工具可直接開整份 PDF，但每頁都會送進上下文，只適合數頁之檔。帶 `pages` 參數需要 poppler，沒裝時回「pdftoppm is not installed」，改用本節轉圖即可。

## 5. 中文字型

```javascript
// 找字型檔: 系統字型與個人安裝字型兩處; 找不到就停下回報, 不默默換字型
function findFont(fileName) {
    const dirs = [path.join(process.env.WINDIR || 'C:/Windows', 'Fonts'), path.join(process.env.LOCALAPPDATA || '', 'Microsoft/Windows/Fonts')]
    for (const d of dirs) {
        const p = path.join(d, fileName)
        if (fs.existsSync(p)) return p
    }
    throw new Error(`此機未安裝字型檔 ${fileName}(已找 ${dirs.join(' 與 ')})`)
}

// 嵌入中文字型(子集化, 檔案數十 KB); TTC 必須指定 postscriptName, 故包一層 create
async function embedCjk(doc, fileName = 'msjh.ttc', postscriptName = 'MicrosoftJhengHeiRegular') {
    const bytes = fs.readFileSync(findFont(fileName))
    const ft = fontkit.create(bytes, postscriptName || undefined)
    const t = ft['OS/2'].fsType
    if (t.noEmbedding || t.bitmapOnly) throw new Error(`${ft.postscriptName} 的授權禁止嵌入 PDF`)
    doc.registerFontkit({ ...fontkit, create: (b) => fontkit.create(b, postscriptName || undefined) })
    return doc.embedFont(bytes, { subset: !t.noSubsetting })
}
```

- 用 `fontkit`，不用 pdf-lib 文件建議之 `@pdf-lib/fontkit`：後者子集化中文字型必定失敗（`reading 'pos'`）。
- 粗體：`embedCjk(doc, 'msjhbd.ttc', 'MicrosoftJhengHeiBold')`。新細明體 `mingliu.ttc`（`PMingLiU`）可用。
- 不用 `NotoSansTC-VF.ttf`：可變字型，會取到極細字重。
- 查 TTC 內之名稱：`fontkit.create(bytes).fonts.map((f) => f.postscriptName)`。

## 6. 交付關卡

1. 重開輸出檔：頁數正確，應出現之字抽得到，應消失之字抽不到（比對前去除全部空白與換行）。
2. **以 mupdf 與 pdf.js 各畫一張（§4.9）逐張看**：破字、方框、蓋到原有內容、位置。只看 mupdf 會漏掉 pdf.js 系檢視器之破字。驗收圖放 `./tmp/`，不落交付夾。
3. 隱私塗銷另查文件資訊與 XMP、書籤、註解、表單值、附件，並確認圖片內之字已清除。
4. 加密檔：不給密碼打不開、給密碼打得開。畫圖檢查用加密前之版本。

## 7. 授權

`mupdf` 為 AGPL-3.0（或商用授權），其餘為 MIT。本機當工具用沒有額外義務；要把含 mupdf 之程式散布或做成對外網路服務時，先告知使用者。
