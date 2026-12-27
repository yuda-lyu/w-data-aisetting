---
name: role-designer-for-web-prototype
description: "製作網頁、登陸頁、互動原型、儀表板或後台畫面、HTML 簡報、動態示範、圖表頁等獨立 HTML 產物時使用；沒說「網頁」但成品是視覺化前端也適用。規定受眾分級、單檔交付（雙擊可開）、AI 味禁令、變體與截圖評審。雜誌風用 web-magazine，既有系統改版用 web-redesign，報告用圖用 web-showcase 或 web-guide，要無障礙合規或量化驗收另加 web-spec。"
---

# 網頁、原型、簡報與工作畫面

從零產出獨立 HTML 產物之基底。使用者之品牌、既有設計系統與明確指示優先於本技能所有預設。

| 情況 | 技能 |
|---|---|
| 一般網頁、原型、儀表板、簡報、動態示範 | 本技能 |
| 雜誌風、編輯感頁面 | 以 skill[role-designer-for-web-magazine] 為準，共用部分由它指回本技能 |
| 使用者要求無障礙合規、Persona 依據、量化驗收指標 | 本技能，另加 skill[role-designer-for-web-spec] |
| 改造既有 production 系統之 UI | skill[role-designer-for-web-redesign] |
| 報告用亮點圖、功能指引圖 | role-designer-for-web-showcase、role-designer-for-web-guide |

| 產物 | 動工前讀 |
|---|---|
| **頁面**（被閱讀：登陸頁、行銷、作品集、活動；簡報每一張） | [references/page-craft.md](references/page-craft.md) |
| **工作畫面**（被使用：儀表板、後台、監控、設定、清單；原型裡的 App 介面） | [references/app-screens.md](references/app-screens.md) |
| 所有產物之驗收 | [references/critique.md](references/critique.md) |

## 工作順序

1. **判定**：產物屬頁面或工作畫面、受眾分級、交付形式。資訊不足（沒有對象、內容或調性）才一次問完；有 PRD、codebase 或明確內容就直接開工。
2. **蒐集脈絡**：依序用使用者素材與設計系統、既有頁面、指定參考。同時有程式碼與截圖時以程式碼為準，並沿用其框架。擴充既有 UI 時先說出你讀到的視覺語彙讓使用者確認，新元素要與原有元素分不出來。什麼參考都沒有時，告知使用者會影響品質，再自建暫行系統。
3. **先寫決定，等使用者確認**，才寫程式（被派工或無人值守而沒有人能確認時，把決定寫成假設後續做，並在回報列出）：
   - 頁面：「主張 → 證據」清單、概念一句、純文字稿。工作畫面：一個問題、一個發現、最常做的任務、只有這個產品才有的元素。
   - 受眾分級與無障礙範疇、框架、配色角色與取色來源、字體與理由、字級、外邊距與段落間距、圓角（直角或全圓選一次；工作畫面緊或柔）、招牌動作、圖像來源、你的假設。
4. **先交 v0**：核心結構、色與字的 token、首屏真實標題、關鍵區塊 placeholder、假設清單。不含完整狀態與動效。
5. **完整實作**：token → 首屏（桌機與手機都先做對）→ 各段或各區塊 → 圖像 → 各種狀態 → 動效最後。遇到會改變方向的選擇先問。
6. **驗收**：截圖、評審、修正，最多三輪；再對〈交付前檢查〉。

## 受眾分級

動工前判定並寫進決定；分不清（如政府研究單位對外之數據平台）就問使用者，不自行假設。本表是四級定義之唯一主處，他技能只引用標籤。

| 分級 | 判準 | 無障礙 |
|---|---|---|
| **甲　政府機關對民眾公開網站** | 政府機關（含所屬機構）對一般民眾提供資訊或服務 | **必做** |
| **乙　其他對外公開網站** | 企業官網、活動頁、產品頁 | 預設不做；使用者或客戶明確要求時比照甲 |
| **丙　科研數據呈現** | 以研究成果、監測或實驗數據之呈現為主 | 不做 |
| **丁　單位內部使用系統** | 後台、監測系統、內部工具、內部儀表板 | 不做 |

**無障礙項目**（只在甲、以及乙經要求時；等級依該案規範，未指定時問使用者，預設 WCAG 2.1 AA）：

- 報讀語意：landmark、標題層級、`alt`、`aria-label`／`aria-expanded`／`aria-live`、skip link、`lang`。
- 鍵盤與焦點：全部可達可操作、順序符合視覺、可見的 `:focus-visible`、對話框圈住焦點並歸還、藏起的內容用 `inert` 或 `hidden`。
- `prefers-reduced-motion: reduce` 拿掉位移、縮放、視差與自動播放，保留變色與淡化。
- 對比：內文 4.5:1、大字與非文字元素 3:1；不只靠顏色傳達。觸控目標 44×44（本庫內規，高於 WCAG 2.2 AA 之 24×24）。
- 以 axe-core、Lighthouse 或該案指定之工具檢測。

**可讀性基本功**（所有分級都做，不當合規門檻）：字夠大、灰字與照片上的字在截圖上讀得清、手機按得到、互動有回饋、按鈕用 `<button>`、連結用 `<a>`、`<html lang>` 依內容語系（繁中 `zh-Hant-TW`）。

## 設計原則

### 避開 AI 味設計

下列是每次都適用的預設禁令，不論方向；工作畫面之放寬見 app-screens.md §13。

- **標題超過兩行**（任何寬度，中文主標約 14 字以內）；首屏沒有一個說清楚這是什麼的 `h1`；段落沒有標題。
- **標題上方的小標或膠囊徽章**、小字距大寫標籤、裝飾用等寬字（真正的程式碼可用）、裝飾編號（01／02、Step 1）、標題內以斜體、襯線、上色、底線或膠囊標出的強調字。
- **細線**：分隔線、1px 外框盒、格線、十字準線。改用空間、色階、尺度；4px 以上粗條可當圖形。真正的表格與表單欄位可以有線。
- **漸層**（背景、按鈕、文字）、光暈、玻璃與模糊、靜止元素的陰影。陰影只給選單、對話框等浮起的東西；照片上文字的中性遮罩是漸層之唯一例外。
- **紫與靛色系；奶油黃底配赤陶、磚紅、鐵鏽色。**
- **字型 Inter、Roboto、Arial、Fraunces、system-ui**；超過兩種字體。
- **icon 在頂部的功能卡、一排相同卡片、彩色左邊條圓角卡、浮動膠囊導覽**。
- **emoji** 當 icon 或裝飾（例外：品牌本身就用；裝置外框狀態列）。
- **漸層色塊、漂浮形狀、灰條拼的假介面、通用線條插畫**。
- 左右外邊距不等；一段的一半空著；超過約半屏的空白帶。
- 無意義的統計數字；編造之 logo 牆、推薦語、人數、評分。

替代方案從品牌與主題取得，不是換另一套流行配方。拿掉裝飾後的空間用**更大的主角、使用者給的完整內容、為主題做的圖、整片平塗色域**填，不用另一種裝飾填；乾淨但單薄的頁面輸給豐富的頁面。

**品牌破例**：品牌、既有設計系統或使用者明確要求用到上列手法時照用，並在交付回報寫明條目與理由。

### Placeholder 與真實性

- 缺 icon 用 `[icon]` 方塊，缺頭像用首字母色塊，缺圖在 v0 標 `16:9 image`。**正式交付不留灰框圖**：依序用使用者素材 → 可用的生成工具 → 程式精繪主題物件 → 純字與色。
- 缺資料先向使用者要；取得前寫明 `[價格]`、`[客戶名稱]`，不用 lorem ipsum 或看似真實的假名假數字。使用者已給的內容完整呈現，不縮成幾句；想加段落先問。
- 沒有結帳或表單後端時，主要按鈕連到需求指定的目的地，或用帶好主旨的 `mailto:`；不做假付款表單。

### icon

使用者或品牌有指定就沿用。沒有指定時預設不載圖示庫，以 `[icon]` 標示；確有需要（如工作畫面、拋棄式原型）才依序用 Font Awesome Free（通用）→ Material Design Icons（Material 風）→ Lucide（細線、開發者工具風），全站一套、線框、14–20px、灰色，不放在彩色圓圈或方塊裡。沒有合適的就留 placeholder，不硬塞。

## 檔案管理

交給使用者之 HTML 雙擊（`file://`）就要能用，不架本機伺服器。

- **預設單檔**：CSS、JS、資料、圖片（data URI）都內嵌；CDN 照用。約 1000 行以上、難以維護才拆。
- **內嵌之 JS 以明文置於 `<script>` 內**，不用 `<script src="data:…">`：程式達 MB 級時每次滑鼠事件都停頓，且沒有錯誤訊息。要寄給他人者也不把程式存成 base64 或壓縮內容、開啟時才解開執行（與惡意附件之特徵相同）。
- 內嵌之程式或資料含 `</script`、`<!--` 時，把其「<」寫成 `\x3C`（JSON 區塊內寫 `\u003C`）。只處理 `</script` 不夠：`<!--` 與 `<script` 並存時整段程式不執行，其後之頁面消失，也沒有錯誤。
- 以 node 產生單檔者不自己組標籤：自有套件 `w-package-tools` 之 `genInlineScript(code)` 回傳已處理上列字樣之 `<script>` 標籤（資料寫成 `window.DATA = …`；含 `import`、`export` 或純 JSON 者拋錯）；Vue 2 之 `.vue` 以 `rollupVueToHtml(src, tar, { bInline: true })` 直接產單檔（不給 `bInline` 時會先清空輸出夾，且 Vue 取自 CDN）。
- **拆檔只用**：一般 `<script src>`（每檔包 IIFE，只經 `window` 匯出；兩檔頂層同名 `const` 會使後一檔整個不執行）、`data.js`（`window.DATA = …`）、`<link rel="stylesheet">`、`<img>`、CSS `background-image` 與 `@font-face`。本機檔不加 `crossorigin`，加了就被擋。
- **`file://` 下不可用**：`type="module"` 之 `src` 與匯入本機檔、動態 `import()`、`Worker`、`fetch`／XHR 讀本機檔、`<script type="text/babel" src>`、`vue3-sfc-loader`、讀 `<iframe>` 子頁 DOM、把本機圖畫進 canvas 後匯出。SVG 外部 `<use>` 與 CSS `mask-image` 指向本機檔時不拋 `pageerror`，只在主控台留訊息而圖不見。
- **交付前以 `file://` 開一次**：無頭瀏覽器收主控台訊息與 `pageerror`，並看截圖。
- 檔名有描述性（`Landing Page.html`）；重大修改另存 `… v2.html` 保留舊版；多個變體用單檔加 Tweaks，不分檔。使用者素材先複製到本地，不 hotlink。過程檔放 `./tmp/<案名>/`。

## 交付形式

**變體**：互動原型至少三個，由守在設計系統內到大膽，差在版型、視覺、互動或概念，不只換色；大膽來自概念與尺度，不來自禁令裡的裝飾。純視覺比較（按鈕、字體、卡片）用並排畫布；有流程者用可點擊原型加 Tweaks。

**Tweaks 面板**：右下角浮動，標題固定寫「Tweaks」，關閉時完全隱藏。放主題色、字級、深色、密度、變體切換，即使沒要求也加一兩個有創意的選項。狀態能由網址參數帶入，供截圖逐一取得。

**互動原型**：第一個畫面就是產品，不做封面或開場；手機 App 用裝置外框（390×844）；主要路徑可點完；狀態含 hover、active、focus、disabled、loading、empty、error。

**簡報**：1920×1080 固定畫布等比縮放、置中留黑邊；← →、Space 換頁；按鈕放在縮放容器外；目前頁存 `localStorage`，重新整理停在原頁。編號一律從 1 起：每張 `<section>` 加 `data-screen-label="01 Title"`，畫面上顯示「5 / 12」。文字不小於 24px，每張一個主角，全份背景色最多兩種。

**動態示範**：直接進主內容，附播放暫停與可拖曳進度條。動畫手段由輕到重：CSS → 框架狀態加 `requestAnimationFrame` → 自寫時間軸（畫面只由時間 t 決定）→ Popmotion。不用 GSAP、Framer Motion、Lottie，除非使用者要求。

## 框架與 CDN

使用者指定 → 沿用 codebase → 都沒有時用 React；純展示用原生 HTML/JS。無建置工具，CDN 版本鎖到精確版號，用開發版以取得警告：

```html
<!-- React 18（19 起無 UMD） -->
<script src="https://unpkg.com/react@18.3.1/umd/react.development.js" integrity="sha384-hD6/rw4ppMLGNu3tX5cjIb+uRZ7UkRJ6BPkLpg4hAu/6onKUg4lLsHAs9EBPT82L" crossorigin="anonymous"></script>
<script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js" integrity="sha384-u6aeetuaXnQ38mYT8rp6sbXaQe3NL9t+IBXmnYxwkUI2Hw4bsp2Wvmx4yRQF1uAm" crossorigin="anonymous"></script>
<script src="https://unpkg.com/@babel/standalone@7.29.0/babel.min.js" integrity="sha384-m08KidiNqLdpJqLq95G/LEi8Qvjl/xUYll3QILypMoQ65QorJ9Lvtp2RXYGBFj1y" crossorigin="anonymous"></script>
<!-- Vue 3：Composition API 寫在 setup()；Vue 2：Options API -->
<script src="https://unpkg.com/vue@3.5.13/dist/vue.global.js"></script>
<script src="https://unpkg.com/vue@2.7.16/dist/vue.js"></script>
```

- 其他需要才載，前綴 `https://cdn.jsdelivr.net/npm/`：`echarts@5.5.1/dist/echarts.min.js`、`chart.js@4.4.7/dist/chart.umd.min.js`、`d3@7.9.0/dist/d3.min.js`、`@fortawesome/fontawesome-free@6.7.2/css/all.min.css`、`@mdi/font@7.4.47/css/materialdesignicons.min.css`；Lucide `https://unpkg.com/lucide@0.469.0`；Popmotion `https://unpkg.com/popmotion@11.0.5/dist/popmotion.min.js`。Tailwind 只在使用者要求時用。
- 同頁多個 `text/babel` 區塊預設共用全域，`const` 會被轉成 `var`：同名者後面的靜默蓋掉前面的。樣式物件一律以元件命名（`cardStyles`），不取名 `styles`。加了 `data-type="module"` 才各自獨立，此時以 `Object.assign(window, {…})` 匯出。
- 不用 `scrollIntoView`（嵌在 iframe 預覽時會捲動外層），改 `scrollTo`。
- 所有顏色走 CSS custom properties，元件內不寫色碼。

## 交付前檢查

- [ ] 以 `file://` 開啟：畫面已渲染、圖示與圖片都在，主控台無錯誤無警告（Babel standalone 固定發出之一則除外）；內嵌大型程式者另移動滑鼠與捲動一次，確認無停頓
- [ ] 1440、768、390 截圖每張看過（工作畫面另加 1920×1080 與目標系統視窗），評審以 `ROUND n` 寫下，前三個問題已修
- [ ] 預設禁令逐條過；任何寬度的標題都在兩行內；破例已寫理由
- [ ] 沒有編造之資料，沒有灰框圖，缺的內容有標明
- [ ] 工作畫面：總數由明細算出、`console.assert` 無失敗、顏色表示好壞
- [ ] 有動效：第一幀就有首屏內容；動效跑完後重拍，沒有因揭示未觸發而缺的內容
- [ ] 甲、或乙經要求：無障礙項目全數通過並附檢測結果

**回報**只寫：概念與可互動的東西（工作畫面為問題與發現）、最後一輪評審分數與仍不足處（低於 7.5 直說）、品牌破例、哪些圖等待真實照片、還缺哪些內容與未接上的動作、受眾分級與無障礙範疇。沒做的檢查直說沒做。用設計語言解釋決定，不複述做了什麼。
