# 塗銷與替換文字

作法：mupdf 逐字取出整頁文字後自行比對，以 `applyRedactions` 把字從頁面內容移除；替換時再用 pdf-lib 依原字之基線、字級、粗細、顏色寫上新字。整段程式照用，只改開頭四個值。

| 用途 | `replacement` | 移除範圍 |
|---|---|---|
| 替換文字 | 新字 | 只移除文字，底下之背景圖、底色、底線保留 |
| 隱私塗銷 | 空字串 | 文字、壓在字上之圖片像素（清成白色）、完全落在塗銷區內之線條 |

不要改掉的三點：

- 不用 `page.search()` 比對：中文換行處沒有空白，詞跨行就找不到而漏塗；跨行命中之分組也不可靠，新字會寫兩次。
- 跨行之一處要分段塗銷，併成一個大框會誤塗他字。
- 存檔給 `garbage` 選項：不給時，塗銷前之原圖仍以未引用物件留在輸出檔內，可被取出。

## 程式

接在 SKILL.md §3〈載入〉與 §5〈中文字型〉之後：

```javascript
const target = '<要替換的字>', replacement = '<新字>'   // replacement 給空字串 = 隱私塗銷(只移除, 不寫新字)
const pages = null                                      // null 為全部頁; 只處理特定頁時給 0 起算的索引, 例 [2] 為第 3 頁
const input = fs.readFileSync('<輸入.pdf>')
const rotations = (await PDFDocument.load(input)).getPages().map((p) => p.getRotation().angle)

// 比對規則: 區分大小寫; 目標中的空白可對到原文的空白或換行; 中日韓字之間容許換行或空白
const wide = (c) => c.codePointAt(0) >= 0x2e80        // 中日韓文字與全形符號
const tc = [...target.trim()]
let pattern = ''
tc.forEach((c, i) => {
    if (/\s/.test(c)) { if (!/\s/.test(tc[i - 1])) pattern += '\\s+'; return }
    pattern += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (tc[i + 1] && !/\s/.test(tc[i + 1]) && (wide(c) || wide(tc[i + 1]))) pattern += '\\s*'
})
const re = new RegExp(pattern, 'g')
const box = (seg) => {   // 一段字的外框(mupdf 頁面空間)
    const xs = seg.flatMap((ch) => ch.quad.filter((v, j) => j % 2 === 0)), ys = seg.flatMap((ch) => ch.quad.filter((v, j) => j % 2 === 1))
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
const warns = new Map()  // 相同警告合併計數, 最後一起印
const warn = (msg) => warns.set(msg, (warns.get(msg) || 0) + 1)

// 1) mupdf: 逐頁取每個字 -> 比對 -> 每處依行切段, 每段一個塗銷區 -> 套用; 同時記下原字的基線、字級、字重、顏色
const md = new mupdf.PDFDocument(input)
const found = []
for (const i of pages || [...Array(md.countPages()).keys()]) {
    const page = md.loadPage(i)
    const chars = []
    let text = '', map = [], line = null                       // map[k]: text 第 k 個字對應 chars 的索引, 行與行之間補的 \n 為 -1
    page.toStructuredText('preserve-whitespace').walk({
        beginLine: (bbox, wmode, dir) => { line = { wmode, dir }; text += '\n'; map.push(-1) },
        onChar: (c, origin, font, size, quad, color) => { text += c; map.push(chars.length); chars.push({ c, origin, font, size, quad, color, line }) },
    })
    const occurrences = [...text.matchAll(re)]
    if (!occurrences.length) continue
    if (rotations[i] !== 0) throw new Error(`第 ${i + 1} 頁有旋轉, 本配方不適用, 停下回報使用者`)
    const m = mupdf.Matrix.invert(page.getTransform())       // mupdf 頁面空間 -> PDF 使用者空間
    for (const o of occurrences) {
        const segs = []                                        // 依行切段: 跨行的一處會有兩段
        for (const k of map.slice(o.index, o.index + o[0].length)) {
            if (k < 0 || !chars[k].c.trim()) continue
            const last = segs[segs.length - 1]
            if (last && last[0].line === chars[k].line) last.push(chars[k]); else segs.push([chars[k]])
        }
        const rects = segs.map(box)
        const first = segs[0][0]
        if (replacement && (first.line.wmode !== 0 || Math.abs(first.line.dir[1]) > 0.001 || first.line.dir[0] < 0)) throw new Error(`第 ${i + 1} 頁「${target}」是直書或斜排, 本配方不適用, 停下回報使用者`)
        if (replacement && segs.length > 1) warn(`第 ${i + 1} 頁「${target}」跨行, 新字只寫在第一段的位置`)
        for (const r of rects) page.createAnnotation('Redact').setRect(r)   // 每段各一個塗銷區; 不要併成一個大框, 跨行時會誤塗他字
        const [ox, oy] = first.origin                          // 第一個字的基線起點
        found.push({ pageIndex: i, x: m[0] * ox + m[2] * oy + m[4], y: m[1] * ox + m[3] * oy + m[5], width: rects[0][2] - rects[0][0], size: first.size, bold: first.font.isBold(), color: first.color })
    }
    if (replacement) page.applyRedactions(false, mupdf.PDFPage.REDACT_IMAGE_NONE, mupdf.PDFPage.REDACT_LINE_ART_NONE)   // 替換: 只移除文字
    else page.applyRedactions(false)                           // 隱私塗銷: 連同圖片像素與線條; 參數改 true 會加畫黑框
}
if (!found.length) throw new Error(`找不到「${target}」`)

// 2) pdf-lib: 依原字的基線、字級、字重、顏色寫新字; 不會重排, 新字較寬會蓋到後文、較窄會在後文前留空白, 先比寬度
// garbage 必給: 否則塗銷前之原圖會以未引用物件留在輸出檔內
const doc = await PDFDocument.load(md.saveToBuffer('garbage=deduplicate,compress').asUint8Array())
if (replacement) {
    const font = await embedCjk(doc)
    const bold = found.some((h) => h.bold) ? await embedCjk(doc, 'msjhbd.ttc', 'MicrosoftJhengHeiBold') : null
    for (const h of found) {
        const f = h.bold ? bold : font
        const w = f.widthOfTextAtSize(replacement, h.size)
        if (w > h.width * 1.05 || w < h.width * 0.95) warn(`第 ${h.pageIndex + 1} 頁: 新字寬 ${w.toFixed(1)}, 原字寬 ${h.width.toFixed(1)}, ${w > h.width ? '會蓋到後文' : '後文前會留空白'}`)
        doc.getPage(h.pageIndex).drawText(replacement, { x: h.x, y: h.y, size: h.size, font: f, color: rgb(...h.color) })
    }
}
fs.writeFileSync('<輸出.pdf>', await doc.save())
for (const [msg, n] of warns) console.warn(n > 1 ? `${msg}(共 ${n} 處)` : msg)
const perPage = {}
for (const h of found) perPage[h.pageIndex + 1] = (perPage[h.pageIndex + 1] || 0) + 1
console.log(`「${target}」${replacement ? `替換為「${replacement}」` : '已塗銷'}共 ${found.length} 處; 各頁處數 ${JSON.stringify(perPage)}`)
```

## 限制（遇到時回報使用者）

| 情形 | 結果 |
|---|---|
| 新字與原字寬度不同 | PDF 不會重排：較寬會蓋到後文，較窄會留空白，程式會警告。差太多就改字級或用字 |
| 一處跨行之替換 | 新字只寫在第一段之位置，下一行開頭留空白，程式會警告 |
| 原字不是微軟正黑體 | 新字一律以微軟正黑體寫入；原檔嵌入之字型通常只含用到的字，不能拿來寫新字 |
| 頁面有旋轉、文字直書或斜排 | 程式在寫入前報錯停下 |
| 掃描頁、OCR 過之掃描頁 | 替換不適用：看得到的字在圖片裡。OCR 過者可塗銷，但只清得到文字層對齊之處，須逐處目視；沒有文字層者用下節 |
| 之後還要擷取文字 | 新字排在該頁文字最後，連同前後文搜尋會對不上 |

## 塗銷圖片

圖內之電話、人名沒有文字可比對：以 `onImageBlock(bbox)` 取圖片外框（只塗局部時由轉圖後量得之像素座標換算），`page.createAnnotation('Redact').setRect(框)` → `page.applyRedactions(false)` → 同樣帶 `garbage=deduplicate,compress` 存檔。**同一張圖用在多頁者每頁都要塗**，漏一頁則原圖仍在檔內。

## 驗收

依 SKILL.md §6，另注意：

- 原字必須抽不到；「應出現之字」只放新字本身，不連前後文。
- 新字之位置、字級、粗細、顏色以兩個渲染器目視。
- 隱私塗銷：塗銷處底下之圖片已清成白色，並完成 §6 第 3 項。
