---
name: role-designer-for-web-prototype
description: "製作網頁、登陸頁、互動原型、儀表板或後台畫面、HTML 簡報、動態示範、圖表頁等獨立 HTML 產物時使用；沒說「網頁」但成品是視覺化前端也適用。規定設計方向之定法、受眾分級、單檔交付（雙擊可開）、變體與截圖評審。雜誌風用 web-magazine，既有系統改版用 web-redesign，報告用圖用 web-showcase 或 web-guide，要無障礙合規或量化驗收另加 web-spec。"
---

# 網頁、原型、簡報與工作畫面

從零產出獨立 HTML 產物之基底。**視覺由你決定**：本技能只固定交付條件與事實正確，其餘是參考與提醒，不是風格規定。使用者之品牌、既有設計系統與明確指示優先於本技能。

| 情況 | 技能 |
|---|---|
| 一般網頁、原型、儀表板、簡報、動態示範 | 本技能 |
| 雜誌風、編輯感頁面 | 以 skill[role-designer-for-web-magazine] 為準，共用部分由它指回本技能 |
| 使用者要求無障礙合規、Persona 依據、量化驗收指標 | 本技能，另加 skill[role-designer-for-web-spec] |
| 改造既有 production 系統之 UI | skill[role-designer-for-web-redesign] |
| 報告用亮點圖、功能指引圖 | role-designer-for-web-showcase、role-designer-for-web-guide |

| 產物 | 參考 |
|---|---|
| **頁面**（被閱讀：登陸頁、行銷、作品集、活動；簡報每一張） | [references/page-craft.md](references/page-craft.md) |
| **工作畫面**（被使用：儀表板、後台、監控、設定、清單；原型裡的 App 介面） | [references/app-screens.md](references/app-screens.md) |
| 看截圖評審 | [references/critique.md](references/critique.md) |

## 工作順序

1. **判定**：產物屬頁面或工作畫面、受眾分級、交付形式。資訊不足（沒有對象、內容或調性）才一次問完；有 PRD、codebase 或明確內容就直接開工。
2. **蒐集脈絡**：使用者素材與設計系統、既有頁面、指定參考。同時有程式碼與截圖時以程式碼為準，並沿用其框架。擴充既有 UI 時，新元素要與原有元素分不出來。
3. **定設計方向**（下節），連同受眾分級、框架與假設告訴使用者。有人可確認時先給方向再做；被派工或無人值守時直接往下做，在回報列出假設。
4. **實作**：先把首屏與最關鍵之一塊做到位，看過截圖、確定方向成立，再展開其餘。規模大而方向未定時，先交這一版給使用者看。
5. **看截圖修**：依 critique.md 看成品，改到自己願意具名交出去；再對〈交付前檢查〉。

## 設計方向

動手前先想清楚「這一件該長什麼樣子」，寫成一小段，之後每個選擇都對著它檢查。

1. **從主題出發**：這個題目的材料、地方、儀式、工具、印刷品、資料本身長什麼樣？從中找出只屬於它的視覺語言。把名字換成競爭者仍然成立的方向，再想一個。
2. **想過不只一個**：至少比較兩三個差異明顯的方向（差在概念、構圖、氛圍，不只換色），選最貼題而且有把握做到精緻的那一個，不是最安全的那一個。
3. **訂出自己的系統**，一項一兩句，寫理由：

| 項 | 要決定的 |
|---|---|
| 氛圍 | 幾個具體的形容（「午後的裝訂工坊：紙屑、側光、銅尺」），以及為什麼適合這群人 |
| 色 | 底、面、墨、強調各自的角色與來源；亮、暗或混用；要不要漸層、光 |
| 字 | 字族、對比方式、字級節奏；中文與數字各用什麼 |
| 形 | 圓角、線條、邊框、圖樣；直角、柔和或混用的理由 |
| 深度 | 平面、陰影、玻璃、疊層、紋理、立體；光從哪裡來 |
| 版面 | 密度、留白、對稱或不對稱、主角是誰 |
| 圖像 | 照片、插圖、繪製、資料圖形、純字；畫風一種 |
| 動態 | 靜態、回饋、進場、一段招牌動作；各為了什麼 |

4. **分寸依題目調**：活動頁、品牌頁可以大膽、有戲；整天開著的工作畫面要安靜、耐看，但同樣要有質感。題目指定某種感覺（溫暖、奢華、好玩……）時，就把它做足，不要因為怕出錯而做成一張白底灰字的表。
5. **方向一致勝過逐條正確**：陰影、漸層、玻璃、細線、襯線斜體、徽章、大圓角、單色極簡都是合法工具，用得有理由、全頁同一套邏輯就是好設計。

### 套版感：自我檢查，不是禁令

模型會不自覺地回到幾種「平均值」。下列手法沒有錯，出現時只問一句：**這是這個題目要的，還是我順手放的？** 說不出理由就換掉；幾樣同時出現，多半代表方向還沒定。

- 整組外觀：紫藍漸層加發光；奶油底、赤陶色、大斜體襯線、滿頁細線；深藍底加霓虹青；白底、灰框圓角卡、藍按鈕。
- 構圖：置中標題加小膠囊徽章加兩顆按鈕；三張同樣的圖示卡；每段都是「小標、標題、一段灰字」。
- 裝飾：01／02／03 編號、彩色左邊條、漂浮色塊、與內容無關的線條插畫、每張卡同樣的淡入與上浮。
- 文字：「重新定義」「無縫」「一站式」、三連短句、沒人說過的推薦語。

避開它們的方法是把主題想得更具體，不是把手法拿光：**單薄空洞的乾淨頁面，不會比有瑕疵但豐富的頁面好**。

### 一定要做到

這幾項與風格無關，錯了就是壞掉：

- **不編造**：客戶、推薦語、數據、獎項、評分沒有來源就不寫；缺的內容寫明 `[價格]`、`[客戶名稱]`，示意資料標「示意」。使用者已給的內容完整呈現，不縮成幾句；想加段落先問。
- **看得懂**：首屏說得出這是什麼、給誰；主要動作找得到，而且真的連到需求指定的地方（沒有後端時用帶好主旨的 `mailto:`，不做假付款表單）。
- **讀得清**：內文、灰字、壓在圖或色塊上的字，在截圖上都讀得清楚。
- **不破版**：390 到 1920 沒有溢出、重疊、截字、落單的一兩個字；手機是重新排過的，不是縮小的桌機版。
- **圖像完成**：正式交付不留灰框圖。依序用使用者素材、可用的生成工具、以 SVG／CSS／canvas 為主題繪製，或以字與色成立；不拿無關的圖冒充。
- **同一件事只有一種說法**：同一數字、名稱、狀態色在全頁一致，總數由明細算出。

### icon

有指定就沿用。沒有指定時挑一套線條粗細與方向相配的圖示庫（Lucide、Material Design Icons、Font Awesome Free 等）或自己畫，全站同一套；圖示要幫助辨識，不是填空。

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

**所有分級都做**：手機按得到、互動有回饋、按鈕用 `<button>`、連結用 `<a>`、`<html lang>` 依內容語系（繁中 `zh-Hant-TW`）。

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

**變體**：使用者要比較、或方向還沒定時才做，兩到三個，差在概念、版型、互動，不只換色，其中至少一個放膽。沒有要求時把力氣集中在一個做到好。純視覺比較（按鈕、字體、卡片）用並排畫布；有流程者用可點擊原型加 Tweaks。

**Tweaks 面板**：有變體或使用者要自己調時提供。右下角浮動，標題固定寫「Tweaks」，關閉時完全隱藏；放主題色、字級、深色、密度、變體切換。狀態能由網址參數帶入，供截圖逐一取得。

**互動原型**：第一個畫面就是產品，不做封面或開場；手機 App 用裝置外框（390×844）；主要路徑可點完；狀態含 hover、active、focus、disabled、loading、empty、error。

**簡報**：1920×1080 固定畫布等比縮放、置中留黑邊；← →、Space 換頁；按鈕放在縮放容器外；目前頁存 `localStorage`，重新整理停在原頁。編號一律從 1 起：每張 `<section>` 加 `data-screen-label="01 Title"`，畫面上顯示「5 / 12」。文字不小於 24px，每張一個主角，全份同一套視覺系統。

**動態示範**：直接進主內容，附播放暫停與可拖曳進度條。動畫手段由輕到重：CSS → 框架狀態加 `requestAnimationFrame` → 自寫時間軸（畫面只由時間 t 決定，可拖曳）→ 動畫函式庫（Popmotion、GSAP 等），夠用就好。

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
- [ ] 1440、768、390 截圖每張看過（工作畫面另加 1920×1080 與目標系統視窗），看到的問題已修
- [ ] 成品與自己寫的設計方向一致；〈套版感〉各項出現者都說得出理由
- [ ] 〈一定要做到〉逐項過：沒有編造之資料，沒有灰框圖，缺的內容有標明
- [ ] 工作畫面：總數由明細算出、`console.assert` 無失敗、顏色表示好壞
- [ ] 有動效：第一幀就有首屏內容；動效跑完後重拍，沒有因揭示未觸發而缺的內容
- [ ] 甲、或乙經要求：無障礙項目全數通過並附檢測結果

**回報**只寫：設計方向與為什麼適合這個題目（工作畫面加上它回答的問題與發現）、自己覺得仍不足之處、哪些圖等待真實照片、還缺哪些內容與未接上的動作、受眾分級與無障礙範疇。沒做的檢查直說沒做。用設計語言解釋決定，不複述做了什麼。
