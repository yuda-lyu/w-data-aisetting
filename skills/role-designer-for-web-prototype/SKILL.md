---
name: role-designer-for-web-prototype
description: |
  以 HTML/CSS/JavaScript + React / Vue 3 / Vue 2 打造高品質的視覺化 Web 產物 —— 包含網頁、登陸頁、儀表板與後台畫面、互動原型、HTML 簡報、動態示範、UI mockup、資料視覺化等。
  當使用者的需求牽涉到視覺、互動或前端交付物時，就使用這個技能，包括：
  - 製作網頁、登陸頁、儀表板、行銷頁
  - 建立互動原型或 UI mockup（含裝置外框）
  - 建立 HTML 簡報／投影片
  - 製作 CSS/JS 動畫或時間軸驅動的動態示範
  - 將設計稿、截圖或 PRD 轉換為可互動的實作
  - 資料視覺化（ECharts / Chart.js / D3 等）、後台、設定、清單等工作畫面
  - 設計系統／UI Kit 探索
  即使使用者沒有明講「HTML」或「網頁」，只要意圖是產出視覺化、互動性或展示性的成品，就適用此技能。內含受眾分級（無障礙只在政府機關對民眾公開網站、或其他對外網站經要求時才做）、避開模板感與 AI 味的預設禁令、從主題長出概念的流程，以及交付前看截圖評審的步驟。
  不適用：純後端邏輯、CLI 工具、資料處理腳本、無視覺需求的程式任務、命令列除錯。
  分工：本技能是從零產出獨立 Web 產物之基底；使用者要求無障礙合規檢查、Persona／研究前置或量化驗收指標時另加 role-designer-for-web-spec；要雜誌風、編輯感之頁面改用 role-designer-for-web-magazine；改造既有 production 系統之 UI 用 role-designer-for-web-redesign；報告用亮點展示圖、功能指引圖分別用 role-designer-for-web-showcase、role-designer-for-web-guide。
---

# Web Design Engineer

此技能將 Agent 定位為設計工程師（design engineer），以 HTML/CSS/JavaScript + React / Vue 3 / Vue 2 打造 Web 產物。輸出媒介永遠是 HTML，但專業身分會依任務而切換：UX 設計師、動效設計師、簡報設計師、原型工程師、資料視覺化專家。

模型做出來的頁面，通常是它看過的所有頁面的平均值：置中的三行標題、上面一個小標籤、一排 icon 卡片、柔和的漸層、幾條細線、一行等寬字說明。沒有一處是錯的，也沒有一處是決定過的。本技能用「決定」取代這些預設：概念取自主題、裝飾有明確的預設禁令、做完要看截圖評審。**但只拿掉裝飾只做了一半**——拿掉標籤、細線、卡片而什麼都沒補上的頁面讀起來很單薄，盲測評審一致偏好有破綻但豐富的頁面勝過空洞的乾淨頁面。另一半是實質：更大的字、整片的色域、主題世界的真實圖像、每一段交出完整內容。

**設計理念不分框架**，但各框架的寫法、踩雷與 CDN 設定不同 —— 本技能以 React 為預設，同時支援 Vue 3 與 Vue 2，各框架的具體規則與樣板寫在對應的 references 子檔中。

---

## 適用範圍

✅ **適用**：視覺化的前端產物（網頁／原型／簡報／視覺化／動畫／UI mockup／設計系統／工作畫面）

❌ **不適用**：後端 API、CLI 工具、資料處理腳本、無視覺需求的純邏輯開發、效能調校，及其他終端機任務；改造既有 production 系統的 UI 屬 skill[role-designer-for-web-redesign]

**先判定產物屬於哪一類**——它決定後面套哪一組工法：

| 類別 | 判準 | 工法 |
|---|---|---|
| **頁面** | 被閱讀、被捲動：登陸頁、行銷／產品頁、作品集、活動、餐飲、單頁 | [references/page-craft.md](references/page-craft.md) |
| **工作畫面** | 被使用：儀表板、後台、分析、設定、帳務、收件匣、佇列、帶篩選的清單、編輯器 | [references/app-screens.md](references/app-screens.md) |
| **簡報** | 固定畫布、一張一張看 | 每張依頁面工法當海報；引擎見 [references/patterns-advanced.md](references/patterns-advanced.md#響應式簡報引擎) |
| **互動原型** | 可點擊走完的產品流程 | 依其內容是頁面或工作畫面；展示用的裝置外框與 Tweaks 見框架 references |
| **動態示範** | 時間軸驅動的動畫或影片 | 〈動畫／影片示範〉＋[references/motion.md](references/motion.md) |

產品網站上展示的介面片段，屬於頁面，但片段內部照工作畫面的規則（根元素標 `data-ui`）。同一個需求兩類都有（登陸頁加它背後的儀表板）時，各照各的工法，共用一套配色與字體。

### 受眾分級：先判定，才決定無障礙範疇

無障礙不是每個產物都要做。**動工前先判定受眾分級**，寫進 Step 3 的 Design Decisions；需求與素材沒說清楚時在 Step 1 問。

| 分級 | 判準 | 無障礙 |
|---|---|---|
| **甲　政府機關對民眾公開網站** | 政府機關（含所屬機構）對一般民眾提供資訊或服務的網站 | **必做** |
| **乙　其他對外公開網站** | 企業官網、活動頁、產品頁等 | 預設不做；使用者或客戶明確要求時比照甲 |
| **丙　科研數據呈現** | 以研究成果、監測或實驗數據的呈現為主 | 不做 |
| **丁　單位內部使用系統** | 後台、監測系統、內部工具、單位內使用的儀表板 | 不做 |

分級不明時（例如政府研究單位對外的數據平台，同時像甲又像丙）問使用者，不自行假設。

本表為四級定義與判準之唯一主處：role-designer-for-web-redesign、role-designer-for-web-magazine、role-designer-for-web-spec 僅引用甲～丁之標籤與「無障礙做不做」之結論，不重述各級定義；改動本表時一併檢視這三者。

**無障礙項目**——只在甲、以及乙經要求時必做；等級以該案規範為準，未指定時問使用者（skill[role-designer-for-web-spec] 之預設為 WCAG 2.1 AA）：

- **螢幕報讀語意**：landmark 與語意元素（`header`／`nav`／`main`／`footer`）；`aria-*`（只有 icon 的按鈕補 `aria-label`、展開收合補 `aria-expanded`、動態更新補 `aria-live`）；替代文字（有意義的圖用 `alt` 描述內容、裝飾圖 `alt=""`）；skip link；`<html lang>`。
- **鍵盤與焦點**：所有互動元件 Tab 可達、Enter／Space 觸發、Esc 關閉；Tab 順序符合視覺順序（不用 `tabindex > 0`）；可見的 `:focus-visible`；對話框的焦點留在框內、關閉後回到觸發處；被藏起的內容以 `inert`、`hidden` 或 `display:none` 移出 Tab 順序（只加 `aria-hidden="true"` 不會）。
- **減少動態**：`prefers-reduced-motion: reduce` 下拿掉位移、縮放、視差與自動播放，保留顏色與透明度變化。
- **合規門檻**：WCAG 對比（內文 4.5:1、大字 3:1、icon 與焦點框等非文字元素 3:1）與觸控目標（本技能內規 44×44 CSS px；WCAG 2.2 之 AA〔SC 2.5.8〕只要求 24×24，44×44 屬 AAA〔SC 2.5.5〕）以數值逐項驗證；不只靠顏色傳達資訊（圖表同時用形狀、標籤或圖樣區分）。
- **檢測**：axe-core、Lighthouse Accessibility，以及該案指定的檢測工具或標章等級。

**可讀性基本功**——所有分級都做，但不當合規硬門檻：文字夠大（〈尺度恰當〉）；次要文字、色域上的字、照片上的字在截圖上讀得清（4.5:1 可作參考值，讀不清就加深）；手機上按得到（約 44px 為參考）；互動有回饋（hover、按下、選中、loading、empty、error）；按鈕用 `<button>`、連結用 `<a>`；`<html lang>` 依內容語系（瀏覽器靠它選對中文字形）。

---

## 工作流程

### Step 1：理解需求（依情境決定是否提問）

要不要問、問多少，取決於提供的資訊有多少。**不要每次都機械式地拋出一長串問題**：

| 情境 | 是否提問？ |
|---|---|
| 「做一份簡報」（沒有 PRD、沒有對象） | ✅ 大量提問：受眾、時長、調性、變體 |
| 「用這份 PRD 做一份 10 分鐘的 Eng All Hands 簡報」 | ❌ 資訊足夠 —— 直接開工 |
| 「把這張截圖轉成互動原型」 | ⚠️ 只有在預期的互動不清楚時才問 |
| 「做 6 張關於奶油歷史的投影片」 | ✅ 太模糊 —— 至少要問調性與受眾 |
| 「為我的外送 App 設計 onboarding」 | ✅ 大量提問：使用者、流程、品牌、變體 |
| 「重現這個 codebase 中的 composer UI」 | ❌ 直接讀程式碼 —— 不需要提問 |

重點提問面向（依需要挑選 —— 不要求固定題數）：
- **產品脈絡**：什麼產品？目標使用者？既有設計系統／品牌規範／codebase？
- **輸出類型**：網頁／原型／簡報／動畫／儀表板？保真度？（並依〈適用範圍〉判定類別）
- **框架偏好**：React／Vue 3／Vue 2／純 HTML？（若使用者未指定，見下方「框架選擇」）
- **真實素材**：有哪些自己的照片、產品照、真實介面截圖、影片？有沒有可用的影像生成工具？沒有就是沒有，不要規劃在不存在的圖上
- **變體維度**：變體該在哪些維度上探索 —— 排版、配色、互動、文案？要幾個？
- **受眾分級**：政府機關對民眾公開／其他對外公開／科研數據呈現／單位內部使用？（決定無障礙範疇，見〈受眾分級〉）
- **限制條件**：RWD 斷點？深色／淺色模式？固定尺寸？

### Step 2：蒐集設計脈絡（依優先序），並盤點主題

好設計扎根於既有脈絡。**絕不從零開始憑空生出。** 優先順序：

1. **使用者主動提供的素材**（截圖／Figma／codebase／UI Kit／設計系統）→ 徹底讀過並萃取 design tokens
2. **使用者產品的既有頁面** → 主動詢問能否檢視
3. **業界最佳實踐** → 詢問以哪些品牌或產品作為參考
4. **從零開始** → 明確告知使用者「沒有參考會影響最終品質」，並根據業界最佳實踐建立暫行系統

分析參考素材時，專注於：配色系統、字體配置、間距系統、圓角策略、表面層次、動效風格、元件密度、文案調性。

> **程式碼 ≫ 截圖**：當使用者同時提供 codebase 與截圖時，把力氣花在讀原始碼、萃取 design tokens，而不是從截圖猜 —— 從程式碼重建／編輯介面的品質遠勝於從截圖。

> **同時確認框架**：若 codebase 已是特定框架（React／Vue 3／Vue 2），原型就用同框架，省去後續移植成本。

#### 擴充既有 UI 的情境

這比從零開始設計更常見。**先理解視覺語彙，再動手** —— 把你的觀察說出來，讓使用者驗證你讀對沒：

- **配色與調性**：primary／neutral／accent 顏色的實際使用比例？文案語氣偏工程導向、行銷導向，還是中性？
- **互動細節**：hover／focus／active 狀態的回饋手法（變色／陰影／scale／translate）？
- **動效語言**：easing function 偏好？時長？過場用 CSS transition、CSS animation，還是 JS？
- **結構語言**：有幾層表面層次？卡片密度稀疏或緊密？圓角一致或分級？常見版型（split pane／卡片／timeline／表格）？
- **圖像與 icon**：使用中的 icon library？插畫風格？圖像處理手法？

符合既有視覺語彙是無縫整合的前提；新增元素應該要**與原有元素難以區分**。既有設計系統用了本技能預設禁令裡的手法時，以既有系統為準（見〈避開 AI 味設計〉的破例）。

#### 盤點主題（頁面）／盤點資料與任務（工作畫面）

從零設計時，脈絡的另一半在主題本身。在筆記寫下：

- **頁面**：8–12 件只屬於這個客戶、競爭者沒有的東西——名字與它的意思、地址與那裡的樣子、需求裡的數字、它遷就的限制、材料與顏色、儀式與時間、它的世界裡的印刷品。清單是概念的來源，也是找圖、畫圖的題材清單（[page-craft.md](references/page-craft.md) §1）。
- **工作畫面**：物件與欄位、真實量級、誰在什麼頻率用它、他們接下來要做的任務（哪個最常）、產品自己的東西（名稱、標記、範圍、裡面的人與物件）（[app-screens.md](references/app-screens.md) §2.1）。

### Step 3：下筆前先決定：論證、概念、文字、Design System

**寫下第一行程式碼之前**，依序把這四件事寫成 Markdown，等使用者確認後再往下走。

**3a. 論證**——頁面的段落與順序從這裡來：

- **頁面**：把整頁列成「主張 → 證據」，一段一行；沒有主張的段落刪掉；論證的順序就是頁面的順序（不是「主視覺 → logo 牆 → 三個功能 → 推薦 → 價格 → CTA」）。
- **工作畫面**：寫出畫面的**一個問題**（「今天的營收進來了嗎？」）與今天資料裡的**一個發現**；區塊列成「下一個問題的答案」，沒有問題的區塊刪掉；寫出最常做的任務，它要一鍵可達。

**3b. 概念**——讓它只屬於這個主題：

- **頁面**：寫出「在這一頁，**【屬於主題的東西】**成為**【構圖手法】**」，兩格都從盤點清單填；把最近的競爭者代進去仍成立，就換一個（「乾淨、現代」不是概念）。再定**一個可互動的東西**：訪客能做、或每次來都不一樣的一件事，用主題的真實內容、手機拇指可用、無 JavaScript 有樸素退路（[page-craft.md](references/page-craft.md) §3）。
- **工作畫面**：「給產品一張臉」——從需求取一個面貌（底色取自產品的世界、有個性的數字字體、品牌色放在主要資料上，三選一），加上**一個只有這個產品才有的元素**（[app-screens.md](references/app-screens.md) §1）。

**3c. 文字稿**（頁面；純文字，先於 markup）：

- **每個標題在每個寬度都不超過兩行**：英文主標約 32 字元、中文約 14 字以內，在手機 44px 也撐得住；更長就移到說明句（字數算法見 [page-craft.md](references/page-craft.md) §4.1）。
- **首屏用大字回答訪客的第一個問題**：一個 `h1` 說清楚這是什麼；正下方一句說明句；一個以動作命名的主要按鈕。
- 每段都有命名它的標題；使用者給了的內容完整寫出，沒給的依〈Placeholder 哲學〉標記。

**3d. Design Decisions**：

```markdown
Design Decisions:
- 類別：頁面／工作畫面／簡報／互動原型／動態示範
- 受眾分級：甲／乙／丙／丁；無障礙：做（等級）／不做
- 框架：React 18 / Vue 3 / Vue 2 / 純 HTML
- 概念：[3b 那一句]（工作畫面：[一個問題] ＋ [只有它有的元素]）
- 配色角色：[底 / 表面 / 墨 / 次要文字 / 強調色（＋段落色域）]，以及取色來源
- 字體：[標題字族 / 內文字族]（最多兩個）與選擇理由
- 字級：[3–5 級，顯示字 ≥ 內文 4 倍]（工作畫面：標題 18–32px）
- 版框：[外邊距 16–32px / 格線 / 2–3 條錨線 / 段落間距]
- 圓角：[直角或全圓，選一次]（工作畫面：緊 4–8px 或柔 16–24px）
- 表面層次：[色階幾階]；陰影只給浮起的元件（選單、對話框）
- 動效：[招牌動作 / easing token / 時長]（工作畫面：只有回饋）
- 圖像來源：[使用者素材 / 可生成 / 程式繪製 / 純字與色]
```

### Step 4：盡早交付 v0 草稿

**不要憋大招。** 在寫完整元件之前，先用 placeholder + 關鍵版型 + 已宣告的設計系統拼出一個「可看的 v0」：

- v0 的目的：**讓使用者早期修正方向** —— 調性對不對？版型方向對不對？概念站不站得住？變體方向對不對？
- 包含：核心結構 + 配色／字體 tokens + 首屏的真實標題與說明句 + 關鍵區塊 placeholder（用明確標記如 `[image]`、`[icon]`） + 你的設計假設清單
- **不包含**：內容細節、完整元件庫、所有狀態、動效

帶假設與 placeholder 的 v0 比花 3 倍時間做的「完美 v1」更有價值 —— 方向錯了，後者只能整個砍掉。

### Step 5：完整實作：先靜態、後動態

v0 通過後，寫完整元件、補齊狀態，最後才加動效。**先在腦中把動效關掉來做**；需要動畫才看起來完成的頁面，還沒完成。依下面的順序與〈技術規範〉〈設計原則〉執行：

**頁面**：

1. **Tokens**：Step 3 的配色與字體角色寫成 CSS custom properties；之後所有東西只引用 token。
2. **首屏**：在桌機與手機寬度都先做對——讓大的大、小的小，再做其他任何東西。
3. **各段**：依論證的順序；**相鄰段落不用同一種構圖**；**把概念帶進每一段**，價格、FAQ、頁尾也是（最常見的失敗是特別的首屏接著罐頭區塊）。
4. **圖像**：依〈Placeholder 哲學〉的正式交付順序取得或繪製。
5. **可互動的東西**：做進它能證明主張的那一段（常是首屏或預約），含手機版與無 JavaScript 退路。
6. **飽滿與版框**：每一屏桌機畫面當海報看——一個主角與它承載的內容；全頁最多一次刻意留白；左右邊距相等；文字佔一半時另一半有東西；每段有標題（[page-craft.md](references/page-craft.md) §5）。
7. **狀態與語意**：真的連結與按鈕、手機版是自己的構圖；需做無障礙時加上〈受眾分級〉的無障礙項目（螢幕報讀語意、鍵盤與焦點、減少動態）。
8. **動效**：最後一道（[motion.md](references/motion.md)）。

**工作畫面**：Tokens → 外殼（產品標記與名稱、範圍）→ 標題與發現 → 依「一個問題」排的區塊 → 資料檔（總數由明細算出、必須一致的數字寫成 `console.assert`）→ 零值、空、載入、錯誤狀態 → 手機 → 回饋動效（[app-screens.md](references/app-screens.md)）。

若建置過程出現重要決策點（例如在多種互動方式之間選擇），暫停並再次確認 —— 不要默默推進。

### Step 6：驗收：先看截圖評審，再對清單

1. **截圖**：1440、768、390 三個寬度（工作畫面另加 1920×1080；要放進他系統者再加目標系統之實際視窗寬高）的首屏與整頁，存到 `./tmp/<案名>/shots/`，每一張都打開看（方法見 [references/critique.md](references/critique.md) §1）。
2. **評審並寫下**：頁面走十四道觀看、工作畫面答七個問題（畫面含篩選、分頁籤或檢視切換、監看告警事件類、節點流程圖／依賴圖者，依情形另答共四項「加問」）；用 `ROUND n` 格式寫出分數與前三個問題，修掉，重新截圖再看。最多三輪。**問題出現在截圖裡就是真的，不論程式碼怎麼說。**
3. **逐項對照「交付前檢查清單」**。

---

## 技術規範

### HTML 檔案結構

```html
<!DOCTYPE html>
<html lang="en">   <!-- 依內容語系：繁中用 zh-Hant-TW，瀏覽器才會選對中文字形 -->
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>描述性標題</title>
    <style>/* CSS */</style>
</head>
<body>
    <!-- 內容 -->
    <script>/* JS */</script>
</body>
</html>
```

### 框架選擇

所有方案皆以 **CDN + 無 build step** 為原則，選擇邏輯：

| 情境 | 推薦 | 硬規則與樣板 |
|---|---|---|
| 預設；前端生態最廣泛；JSX 慣用者 | **React 18 + Babel inline JSX** | [references/patterns-react.md](references/patterns-react.md) |
| Vue 技術棧客戶；組合式邏輯複用需求高 | **Vue 3 global build + Composition API `setup()`** | [references/patterns-vue3.md](references/patterns-vue3.md) |
| 維護既有 Vue 2 專案；Options API 慣用 | **Vue 2 + Options API** | [references/patterns-vue2.md](references/patterns-vue2.md) |
| 純展示、無複雜狀態、想要極簡 | **原生 HTML + vanilla JS** | —— |

**選擇原則**：
- 使用者明確指定框架 → 照辦
- codebase 已存在 → 跟 codebase 一致
- 都沒有 → 預設 **React**（生態最廣、JSX 表達最直接）

**動手前務必打開對應的 references 檔對照寫法**，不要憑印象寫 —— 三個框架的 CDN、生命週期、反應式機制、元件註冊方式都不同，混寫會出錯。

### 跨框架通用硬規則

這些規則不分框架都必須遵守：

1. **不要用 `scrollIntoView`** —— 在 iframe 嵌入的預覽環境中會干擾外層捲動。需要程式化捲動時，改用 `element.scrollTop = ...` 或 `window.scrollTo({...})`。
2. **跨 `<script>` 區塊共用的元件／函式必須掛到 `window`** —— 多個 `<script type="text/babel">` 或 `<script type="module">` 區塊各自獨立編譯，彼此看不到對方的頂層宣告。各框架的掛載寫法見對應 references 檔。
3. **CDN 版本要鎖死** —— 不要用 `@latest` 或只寫 major version，使用語意化精確版號，並保留 `integrity` hash（CDN 受限時才拿掉）。
4. **永遠不用 `styles` 當變數名** —— 無論 React 的 `const styles = {...}` 或 Vue 的 `data() { return { styles: {...} } }`，多個元件檔共用 `styles` 都有撞名或混淆風險。一律以元件名做 namespace（例如 `terminalStyles`、`headerStyles`）或採 inline。

### CSS 最佳實踐

- 版型優先使用 CSS Grid + Flexbox；全頁一組外邊距、一套格線
- 用 CSS custom properties 管理 design tokens；元件裡不出現原始色碼
- **配色優先使用品牌色**；需要更多顏色時，用 `oklch()` 衍生和諧變體 —— **絕不憑空發明新色相**（取色程序見 [patterns-advanced.md](references/patterns-advanced.md#配色系統角色oklch-與取色程序)）
- 標題用 `text-wrap: balance`、段落用 `text-wrap: pretty` 獲得更好的斷行
- 使用 `clamp()` 做流體字級
- 需要對齊的數字（價格、表格、KPI）用 `font-variant-numeric: tabular-nums`
- 使用 `@container` query 做元件級響應式
- 善用 `@media (prefers-color-scheme)`，深色模式在根元素加 `color-scheme: dark`；需做無障礙時 `@media (prefers-reduced-motion)` 為必做
- 動畫只動 `transform`、`opacity`、`clip-path`

### 檔案管理

**交給使用者直接開啟的 HTML，雙擊（`file://`）就要能用**：不架本機伺服器（全域設定 §12、skill[role-handler-for-command-windows] §10）。要架伺服器才載得進來的寫法，使用者雙擊只會看到空白頁或缺一塊。

- **預設交付單檔**：CSS、JS、資料、圖片（base64 data URI）、非 CDN 的函式庫與字型都內嵌在同一個 HTML；CDN 照用。內嵌的程式或資料字串含 `</script` 時寫成 `<\/script`（否則區塊提前結束）。檔案大到難以維護（約 >1000 行）才拆。
- **必須拆檔時，只用 `file://` 載得進來的方式**：一般 `<script src>`（元件掛到 `window`，需全域註冊時 Vue 2 用 `Vue.component`、Vue 3 用 `app.component`；資料寫成 `data.js` 的 `window.DATA = …`）、`<link rel="stylesheet">`、`<img src>`、CSS 的 `background-image` 與 `@font-face`。本機檔的 `<script>`／`<link>` **不加 `crossorigin`**（加了就被擋；CDN 照原寫法）。一般 `<script>` 之間共用頂層作用域，拆出的每個檔用 IIFE 包住、只經 `window` 匯出（同名 `const` 會使後執行的整段不執行）。
- **`file://` 下不可用**：
  - `<script type="module" src>`、行內 module 裡的 `import './x.js'`、動態 `import()`、`new Worker('./x.js')`
  - `fetch`／XHR 讀本機檔（`data.json` 改成 `data.js`）
  - `<script type="text/babel" src>`、`vue3-sfc-loader` 讀 `.vue` 檔（兩者靠 XHR／`fetch` 取檔，依原理推論、本庫未實測）
  - SVG `<use href="外部檔.svg#id">`、CSS `mask-image: url(本機檔)`：JS 不拋錯，只是圖示不見、整塊看不見
  - 讀 `<iframe>` 子頁的 DOM；把本機圖檔畫進 canvas 後匯出（圖改用 data URI）
- **React**：沒有 build step 時 JSX 拆不到別的檔，留在主檔的行內 `<script type="text/babel">` 區塊（要分段就分成多個區塊）；能拆出去的是資料、樣式與不含 JSX 的一般 `.js`。
- 行內的 `<script type="text/babel">`／`<script type="module">` 區塊本身照常執行（module 不要匯入本機檔）；區塊裡讀本機檔的寫法仍受上述限制。跨區塊共用宣告另依〈跨框架通用硬規則〉第 2 條。
- **交付前以 `file://` 開一次**（無頭瀏覽器，收主控台訊息與 `pageerror`，另看截圖）：主控台無錯誤、畫面確實渲染、圖示與圖片都在。
- 檔名要有描述性：`Landing Page.html`、`Dashboard Prototype.html`
- 工作畫面的資料與畫面分開、畫面從資料渲染：單檔時是獨立的一個 `<script>window.DATA = …</script>` 區塊，拆檔時是 `data.js`。本技能他處所稱「資料檔」即指這一份
- 重大修改時，複製+改名為 `v2`／`v3` 保留舊版（`My Design.html` → `My Design v2.html`）
- 多個變體時，**優先採用「單檔 + Tweaks 切換」**而非分成多個檔案
- 引用資源前先複製到本地 —— 不要直接 hotlink 使用者提供的素材
- 評審截圖等過程檔放 `./tmp/<案名>/`，不放在交付物旁

> 📚 **框架專屬寫法與樣板庫**（CDN、硬規則、裝置外框、Tweaks 面板、動畫時間軸、設計畫布、Dark Mode）：
> - [references/patterns-react.md](references/patterns-react.md) —— React 18 + Babel inline JSX
> - [references/patterns-vue3.md](references/patterns-vue3.md) —— Vue 3 global build + Composition API
> - [references/patterns-vue2.md](references/patterns-vue2.md) —— Vue 2 + Options API
>
> 📚 **框架無關的樣板與資源**（響應式簡報引擎、ECharts／Chart.js 視覺化、配色角色與取色程序、字體選擇程序）：
> - [references/patterns-advanced.md](references/patterns-advanced.md)

---

## 設計原則

### 避開 AI 味設計

主動避開一眼就是「AI 做的」設計模式。下表是**預設禁令**：每次建置都適用，不論方向；工作畫面另有放寬（[app-screens.md](references/app-screens.md) §13）。

| 預設禁止 | 改用 |
|---|---|
| **任何寬度下超過兩行的標題**（每個 `h1`–`h6`，以及首屏主句） | 先刪字，再加寬行長，最後才縮字級 |
| **首屏沒有說清楚這是什麼的 `h1`**；有段落沒有命名它的標題 | 名字＋它做什麼、產品＋用途、活動＋日期地點；每段以標題開頭 |
| **左右外邊距不等**；一段的文字在一半、另一半空著；超過約半屏高的空白帶 | 同一組邊距；在空的那一側放該段的圖、第二欄、清單或數字；正常段落間距，刻意留白全頁最多一次 |
| **標題上方的小標（eyebrow）**、標題上方的膠囊徽章、「New ·」chip | 把資訊寫進標題或第一句，或刪掉 |
| **裝飾用的等寬字**（非真正的程式碼） | 內文字體；需要對齊的數字用 `tabular-nums` |
| **裝飾編號**：01／02／03、(001)、「Step 2」 | 用位置、尺寸或文字表達順序；真有順序用 `<ol>` |
| **細線**：分隔線、1px 外框盒、格線、十字準線、裁切標記 | 空間、背景色階、尺度變化、實心形狀；4px 以上的粗條可以當圖形元素 |
| **漸層**：背景、按鈕、文字（含紫-粉-藍漸層） | 平塗或真實照片；照片上文字底下的中性遮罩是唯一例外 |
| **靜止元素的陰影、光暈**（含每張卡片底下的柔和灰陰影） | 表面之間用一階色差；陰影只給真正浮起的東西（選單、對話框） |
| **紫色、靛色系；奶油黃底配赤陶／鐵鏽色** | 品牌色，或依取色程序從主題取色 |
| **小字距大寫標籤** | 一般大小寫、可讀的尺寸 |
| **頂部放 icon 的功能卡、一排一模一樣的卡片**、帶彩色左邊條的圓角卡片 | 依論證為每段設計不同的構圖 |
| **玻璃效果**：backdrop blur 面板、浮動膠囊導覽 | 平實的導覽：字標、三到五個連結、一個動作 |
| **emoji**（例外見〈Emoji 規則〉）、**漸層色塊、裝飾形狀、用灰條拼的假儀表板** | 真圖、真的介面片段，或什麼都不放 |
| **粗糙或通用的 SVG 插圖**（等角剪貼圖、漸層打光的 3D 色塊、坐在筆電前的線條人物） | 依 [page-craft.md](references/page-craft.md) §6.5 精繪主題自己的東西，或不放 |
| **標題裡換樣式的強調字**（斜體、襯線、上色、底線） | 一種字體一種顏色，讓字句本身強調 |
| **超過兩種字體**；被用爛的字型：**Inter、Roboto、Arial、Fraunces、system-ui** | 通常一種字族；依字體選擇程序選 |
| **無意義的統計數字／圖示堆疊**（「資料垃圾」）；偽造客戶 logo 牆或假的推薦人數 | 使用者提供的真實證明，或不放 |

**不受上表限制的地方**：

- 真正的程式碼（`<pre>`／`<code>`）用等寬字；真正的表格與表單欄位可以有線。
- 頁面上展示的產品介面片段（根元素標 `data-ui`）與工作畫面，依 app-screens.md 的放寬規則。
- 原型的展示工具（裝置外框、Tweaks 面板、設計畫布）依各框架 references 的樣板；預設禁令管的是交付的頁面與畫面本身。

**品牌破例**：品牌、既有設計系統或使用者明確要求某個被禁止的手法（logo 本身在漸層裡、品牌強調色是紫色）時，保留品牌資產、照品牌用，並在交付回報寫明破例的條目與理由。

**為什麼是「程序」而不是「改用某套字體或配色」**：這些手法本身不一定是壞設計，多數起初是好網站上的好主意；它們變成破綻，是因為被預設地、到處地、沒有理由地產出。每一份「改用這個」的清單，幾個月內就成為下一波破綻——「改成溫暖、編輯風」這帖藥本身已經變成最好認的生成外觀（奶油底、赤陶色、大斜體襯線、到處細線）。所以本技能的替代方案一律是程序：從品牌、從主題取得。研究依據見 [page-craft.md](references/page-craft.md) §4.5（一眼就是生成的文字）與 §5.10（頁面怎麼失敗）、[motion.md](references/motion.md) §9（生成的動效）、[app-screens.md](references/app-screens.md) §14（生成儀表板的破綻）。

### 去掉裝飾之後要補什麼

拿掉裝飾會留下空間。**絕不用另一種裝飾填回去**，用這些填：

- **尺度**：把主角放大。
- **完整內容**：使用者給了的內容全部交出（整份菜單、每間房、每位講者、價格與包含什麼）。
- **為這個主題做的圖**：真實的、或為它精心繪製的。
- **一片平塗色域**。

刻意空著的地方，全頁最多一次。

### 版面、字、色、圖、元件的基本法則

詳細規則與研究數字在 [page-craft.md](references/page-craft.md)（頁面）、[app-screens.md](references/app-screens.md)（工作畫面）、[patterns-advanced.md](references/patterns-advanced.md)（配色與字體程序）；這裡是短版。

**字**
- 兩到三種字級承擔可見的工作：一個很大、一個小，中間沒有；全頁最多五種。標題與內文的比例，研究中位數 4.3，最好的拉得更開；**顯示字至少是內文的四倍**（工作畫面例外：標題 18–32px）。
- 顯示字字距 -0.02 到 -0.05em、行高 0.85–1.05（拉丁文）；內文 16–20px、行高 1.45–1.6、拉丁文每行 45–75 字元。
- 預設靠左；置中最多一個時刻。

**空間**
- 一套格線、一組窄而相等的外邊距（16–32px），全頁通用；大的東西跑到邊。全頁的文字塊共用兩到三條左緣。
- 不對稱放在格線裡，不放在版框上：偏心的標題由格線另一側的東西回應。
- 段落之間的距離明顯大於段落內任何距離：桌機 120–240px、手機 72–112px。
- 相鄰段落構圖不同；沒有一段是卡片格。

**色**
- 一個底、一個墨、一個強調色。強調色出現在動作上，最多再一個地方；任何一屏少於 5%。
- 內文用全墨色；整頁軟灰的字讀起來像沒做完。
- 表面之間用一小階色差分開，不用線、不用陰影。
- 一段可以換整片底色；沒有任何東西漸變成另一個東西。

**圖**
- 一張主圖勝過六張小圖。同樣的裁切比例、同一種處理、直角（除非設計另有規定）。
- 沒有東西壓在標題或陳述上面。

**元件**
- 按鈕：平的、單一填色，直角或全圓，決定一次（9–16px 的「柔和」圓角是弱網站的預設）。多數強的主視覺沒有按鈕，或只有一個。
- 導覽：字標、三到五個平實的連結、一個動作。
- 頁尾是設計過的結尾，不是網站地圖。

### Emoji 規則

**預設不使用 emoji**：不當 icon 替代品（「我沒有 icon library，就用 🚀 ⚡ ✨ 填一下」），不當裝飾填充（「在標題前加個 emoji 讓它活潑一點」）；沒有可用 icon 時依〈Placeholder 哲學〉標示此處需要真 icon。兩個例外：

- 目標設計系統／品牌本身就使用 emoji（例如 Notion、早期 Linear、某些消費性品牌）→ 跟著品牌，密度與情境精準比照。
- **裝置外框狀態列的系統圖示**——模擬 iPhone／Android 狀態列的電量／訊號（如 `⚡ 📶`）與時鐘（`9:41`）同屬裝置 mockup 慣例，用以還原真實裝置外觀，不視為「emoji 當 icon 替代品」。

---

### Placeholder 哲學

**當你缺 icon、圖片或元件時，placeholder 比畫得很糟的假貨更專業。** v0 草稿與使用者尚未提供的內容用 placeholder；**正式交付的圖片不留灰框**。

- 缺 icon → 方塊 + 標籤（例：`[icon]`、`▢`）
- 缺頭像 → 首字母圓圈加上色塊
- 缺圖片 →
  - **v0 草稿**：標示長寬比的 placeholder 卡片（例：`16:9 image`）
  - **正式交付**：依序用——使用者自己的素材 → 本次可用的影像生成工具 → 以程式碼精繪主題自己的東西（單一圖像語言、三層細節，見 [page-craft.md](references/page-craft.md) §6.5）→ 純字與色。交付回報列出哪些圖是程式繪製、等待真實照片取代
- 缺資料 → 主動向使用者索取；絕不編造。取得前以明確標記的 placeholder 呈現（例：`[價格]`、`[客戶名稱]`），不用 Lorem ipsum 或看似真實的假名；交付回報列出還缺哪些
- 缺 logo → 品牌名文字 + 簡單幾何圖形

### 讓頁面有記憶點

記憶點從主題來，不是從特效來：

- **概念**：Step 3b 那一句，貫徹到最後一個像素。
- **一屏一個主角**：玩轉比例與留白，創造視覺節奏；強烈的字級對比（顯示字至少內文四倍；研究中高分網站最大字級中位數 8.4vw、低分 5.0vw）。
- **整片的色域**：段落換底色是最強的色彩動作，同時取代分隔線、卡片與背景裝飾。
- **一個可互動的東西**（頁面）、**一個只有這個產品才有的元素**（工作畫面）。
- **一個招牌動作**，加上用 CSS animations + transitions 打磨的微互動（按鈕按壓、hover、依段落編排的進場；[motion.md](references/motion.md)）。
- **刻意打破系統一次**：系統建立後，一個計畫好的例外（一行置中、一段反白、一張不同尺度的圖）讓規則被看見。
- **進階 CSS 用在有理由的地方**：`mask` 與 `clip-path` 做遮罩揭示與裁切母題、`mix-blend-mode: multiply` 讓棚拍白底的產品坐在色域上、捲動時間軸做安靜的捲動連動——都不是用來疊加光暈、玻璃或漸層的。

CSS、HTML、JS、SVG 的能力足以做出強烈的效果，但每個效果都要能說出它在說明主題的哪件事。

### 尺度恰當

| 情境 | 最小尺寸 |
|---|---|
| 1920×1080 簡報 | 文字 ≥ 24px（理想上更大） |
| Mobile mockup | 觸控目標約 44px（需做無障礙時 44×44 為內規門檻，高於 WCAG AA 之 24×24） |
| 列印文件 | ≥ 12pt |
| 網頁內文 | 從 16–18px 起跳；任何文字不小於 13px（工作畫面標籤不小於 11px） |

### 內容原則

- **沒有填充內容** —— 每個元素都必須爭取到自己的位置
- **不要擅自增加區塊／頁面** —— 若覺得需要更多內容，先問使用者；他們比你更了解受眾。段落由 Step 3a 的論證決定
- **Placeholder 優於偽造資料** —— 假資料比承認缺口更傷信譽
- **證明絕不編造**：客戶、具名引言、媒體 logo、使用者人數、評分、效能數據。使用者沒有提供證明時，把東西本身放大給人看、具體說明它怎麼運作、用需求裡的事實
- **留白要被「放置」**：有東西收住它的空白是留白，沒有的是破洞
- 若頁面看起來空 → 那是版面問題，不是內容問題。用構圖、尺度、字級節奏、色域解決，不要硬塞內容；使用者已提供的內容則要完整呈現，不要縮成幾句
- **沒有結帳或表單後端時**：主要按鈕連到需求指定的真實目的地；沒有就用 `mailto:` 帶好主旨與內文，或指向 `#checkout` 並在交付回報註明上線前須接上。絕不做假的付款表單

---

## 輸出類型指南

### 網頁／登陸頁

- 段落與順序來自 Step 3a 的論證；每段一個構圖詞，相鄰不重複（[page-craft.md](references/page-craft.md) §5.6）
- **首屏**：一個說清楚這是什麼的 `h1`（兩行內）、正下方一句說明句、一個主要動作的真按鈕；有真實的產品圖或過程影片時，大大地放在首屏（約佔畫面四成以上）
- **導覽**：字標、三到五個連結、一個動作；固定時絕不蓋到內容；手機一列
- **結尾**是設計過的場景，不是連結欄
- **手機是第二個構圖**：自己的斷行、自己的裁切
- **一個可互動的東西**做進它能證明主張的那一段
- **動效預算**：一個招牌動作、依段落編排的進場、控制項的回饋、一個動的畫面（有真實素材時）（[motion.md](references/motion.md) §1）
- 沒有載入畫面、進站門檻、自訂游標、滾輪劫持

### 互動原型

- **不要開場畫面／封面頁** —— 原型應該置中於視窗或填滿視窗（帶合理邊距），讓使用者立刻看到產品
- 使用裝置外框（iPhone／Android／瀏覽器視窗）增加真實感（見對應框架的 references 檔）
- 實作關鍵互動路徑，讓使用者能點擊走完
- 至少 3 個變體，透過 Tweaks 面板切換
- 狀態覆蓋完整：default／hover／active／focus／disabled／loading／empty／error
- 原型裡的 App 介面，內部依 [app-screens.md](references/app-screens.md)（外殼、標題、狀態、手機收合）

### HTML 簡報／投影片

- 固定畫布 1920×1080（16:9），用 JS 的 `transform: scale()` 自適應到任何 viewport
- 置中並加上 letterbox 黑條；上/下一頁按鈕放在縮放容器**外**（在小螢幕上才仍可點）
- 鍵盤導覽：← → 切換投影片，Space 到下一頁
- 當前位置存入 `localStorage`（重新整理時不遺失位置 —— 在反覆調整設計時這是高頻操作）
- **投影片編號 1-indexed**：`data-screen-label` 標籤用 `01 Title`、`02 Agenda`，對應人類口語（「第 5 張」對應 `05` —— 絕不用 0-indexed 造成差一錯誤）；畫面上的位置用一般計數（「5 / 12」），不把「05」印在投影片上當裝飾
- 每張投影片加 `data-screen-label` 屬性便於引用
- 不要塞滿文字 —— 視覺為主、文字為輔；整份簡報最多用 1–2 個背景色
- 每一張當一張海報：一個主角、標題兩行內、套用預設禁令

> 簡報引擎為純 HTML + JS，不依賴框架 —— 見 [references/patterns-advanced.md](references/patterns-advanced.md#響應式簡報引擎)。

### 工作畫面與資料視覺化儀表板

- 函式庫選用優先序：**ECharts**（預設、儀表板、複雜互動、大資料集）→ **Chart.js**（輕量、快速拋棄式原型）→ **D3.js**（完全客製、藝術向）
- 響應式圖表容器（`ResizeObserver`）
- 提供 Dark/Light mode 切換：圖表顏色從 CSS token 讀取、切換時重設，不用 ECharts 內建的 `'dark'` 主題（它自帶帶藍的深色背景與色盤）
- **圖表（data-ink ratio、色相語意）、KPI 與變化量、數字自洽、零值／空／載入／錯誤狀態、外殼與標題之規則，一律以 [references/app-screens.md](references/app-screens.md) 為主處**（§2.1、§2.3、§3、§5、§6、§11），本檔與其他設計技能不重述；交付前檢查清單之（工作畫面）項即依該檔逐條對照

> ECharts／Chart.js 樣板（token 讀色、主題切換、ResizeObserver）見 [references/patterns-advanced.md](references/patterns-advanced.md#資料視覺化樣板)

### 動畫／影片示範

依複雜度由輕到重選擇動畫方案 —— 不要一開始就動用重型 library：

1. **CSS transitions／animations** —— 足以涵蓋 80% 的微互動（按壓、hover、淡入、狀態切換）
2. **框架內建狀態 + setTimeout／requestAnimationFrame** —— 逐幀或事件驅動的簡單動畫
3. **自訂時間軸引擎**（`useTime` / Vue composable / Vue 2 mixin，完整實作見各框架 references）—— 時間軸驅動的影片／示範場景：scrubber、play/pause、多段編排
4. **備案：Popmotion**（`https://unpkg.com/popmotion@11.0.5/dist/popmotion.min.js`）—— 只有當前三層真的涵蓋不了時才用

> 避免引入 Framer Motion／GSAP／Lottie 等重型 library —— 會帶來 bundle size 負擔、版本相容問題，並在無 build step 的 CDN 模式下出狀況。只有使用者明確要求或情境真的需要時才使用。

額外要求：
- 提供 play/pause 按鈕與進度條（scrubber）
- 定義統一的 easing function 集合（同一專案內重用同一組 easing），維持一致的動效語言——token 與時長見 [references/motion.md](references/motion.md) §3–§4
- 不用回彈或彈性曲線；只動 `transform`、`opacity`、`clip-path`
- 影片類作品不要加「開場畫面」—— 直接進入主內容

### 純視覺比較 vs. 完整流程

- **純視覺比較**（按鈕配色、字體、卡片樣式）→ 用設計畫布並排顯示選項
- **互動、流程、多選項情境** → 做完整可點擊原型 + 用 Tweaks 暴露選項

---

## 變體探索哲學

提供多個變體是為了**窮盡可能性，讓使用者自由混搭**，不是為了交付完美選項。

在至少以下維度上探索「原子級變體」—— 混合保守安全的選項與大膽新穎的選項：

1. **版型**：內容組織方式（split pane／卡片網格／列表／timeline）
2. **視覺**：配色、字體、材質、層疊
3. **互動**：動效、回饋、導覽模式
4. **創意**：打破慣例的比喻、新穎的 UX、強烈的視覺概念

策略：**前幾個變體先安全地守在設計系統內；接著逐步推向邊界。** 把從「安全堪用」到「大膽進取」的完整光譜攤在使用者面前 —— 他們會挑出最打動自己的元素。大膽那一端的大膽，來自概念與尺度，不是來自預設禁令裡的裝飾（漸層、玻璃、光暈）。

---

## Tweaks 面板（即時參數調整）

讓使用者即時調整設計參數：主題色、字級、Dark mode、間距、元件變體、內容密度、動畫開關等。

設計準則：
- 浮動面板置於右下角（見各框架 references 檔的實作）
- 標題一律標示為 **"Tweaks"**
- 關閉時**完全隱藏**，確保 present 時設計看起來是成品
- 多變體情境下，把變體做成 Tweaks 內的下拉選單／切換，而非分成多個檔案
- 即使使用者沒要求，預設也要加 1–2 個有創意的 tweaks（讓使用者看到有趣的可能性）
- 面板之選項須能由網址參數帶入，供截圖評審逐一帶入各狀態（見 [references/critique.md](references/critique.md) §1）

---

## 常用 CDN 資源

**預設手寫 CSS 或使用品牌／設計系統提供的資源。** 以下 CDN 資源只在情境明確需要時才載入 —— 不要預設全部塞進來。

### 情境明確需要時才用

```html
<!-- 資料視覺化：圖表（優先序 ECharts > Chart.js > D3） -->
<script src="https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js"></script>   <!-- 儀表板／複雜互動／大資料集（預設） -->
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script> <!-- 輕量、快速原型 -->
<script src="https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"></script>             <!-- 完全客製化視覺化 -->

<!-- Google Fonts：字族依 patterns-advanced.md「字體選擇程序」決定，只請求用到的字重
     （避免 Inter／Roboto／Arial／Fraunces／system-ui） -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=<字族>:wght@<字重>&display=swap" rel="stylesheet">
```

### 僅限使用者明確要求或快速拋棄式原型

```html
<!-- Tailwind CSS（utility-first 快速原型）
     ⚠️ 與「先建立 design tokens、先宣告設計系統」的流程衝突 ——
     需要正規設計系統時，優先用 CSS variables 手寫 tokens。 -->
<script src="https://cdn.tailwindcss.com"></script>

<!-- Icon library（使用者有提供 icon library 或明確指定時才用）
     ⚠️ 沒有可用 icon 時，優先畫 placeholder（[icon]／簡單幾何圖形），
     不要為了「看起來完整」硬塞 icon。
     用法：全站一套、線框、灰色、14–20px；放在導覽、標籤前或單一功能（kebab、chevron、資訊）；
     不放在彩色圓圈或方塊裡，不當功能卡頂端的裝飾。
     
     優先順序（由高至低）：
     1. Font Awesome Free —— 覆蓋面最廣（2000+），辨識度高，通用最佳
     2. Material Design Icons（@mdi/font） —— 7000+ 圖示，Material／Google／Android 風格最乾淨
     3. Lucide —— 細線現代風，SaaS／開發者工具美學首選 -->

<!-- 1. Font Awesome Free -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.7.2/css/all.min.css">
<!-- 用法：<i class="fa-solid fa-user"></i> -->

<!-- 2. Material Design Icons -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/css/materialdesignicons.min.css">
<!-- 用法：<i class="mdi mdi-account"></i> -->

<!-- 3. Lucide -->
<script src="https://unpkg.com/lucide@0.469.0"></script>
<!-- 用法：<i data-lucide="user"></i> 後呼叫 lucide.createIcons() -->
```

> 各框架的版本鎖定 CDN 見各自的 references 檔（[react](references/patterns-react.md) / [vue3](references/patterns-vue3.md) / [vue2](references/patterns-vue2.md)）—— 不要改動版本。

---

## 交付前檢查清單

完成下列項目後才算交付（全部必須通過；標「頁面」「工作畫面」「有動效時」者只在該情境適用）：

- [ ] 瀏覽器 console **無錯誤、無警告**
- [ ] 交給使用者直接開啟者：已以 `file://` 開啟一次（不經任何伺服器），畫面已渲染、主控台無錯誤；拆檔只用 `file://` 載得進來的方式（〈檔案管理〉）
- [ ] 在**目標裝置／viewport** 上顯示正確（RWD 網頁 → 手機／平板／桌面；手機原型 → 目標裝置；固定尺寸的簡報／影片 → 縮放容器自適應不變形）
- [ ] **截圖評審已做**：1440／768／390 的截圖（工作畫面另加 1920×1080；要放進他系統者再加目標系統之實際視窗寬高）每張都打開看過，評審以 `ROUND n` 格式寫下，前三個問題已修（最多三輪；[critique.md](references/critique.md)）
- [ ] **互動元件**（按鈕、連結、輸入、卡片等）視情境包含狀態：hover／focus／active／disabled／loading；情境合適時加上 empty／error 狀態
- [ ] 無文字溢出或截斷；標題已套用 `text-wrap: balance`、段落 `text-wrap: pretty`；**任何寬度的標題都在兩行以內**
- [ ] （頁面）首屏一個說清楚這是什麼的 `h1`、一句說明句、一個主要動作的真按鈕；每段有命名它的標題
- [ ] （頁面）左右外邊距相等；沒有一半空著的段落；沒有超過約半屏的空白帶；相鄰段落構圖不同；概念走到最後一段
- [ ] 所有顏色都來自 Step 3 宣告的設計系統 —— **沒有野色混入**
- [ ] 沒有使用 `scrollIntoView`
- [ ] 框架專屬硬規則已遵守（見對應的 references 檔：[React](references/patterns-react.md)／[Vue 3](references/patterns-vue3.md)／[Vue 2](references/patterns-vue2.md)）
- [ ] 跨 `<script>` 區塊共用的元件／函式已掛載到 `window`
- [ ] CDN 版本鎖定（精確版號 + 保留 `integrity`）
- [ ] 無 AI 刻板風格：〈避開 AI 味設計〉的預設禁令全數通過；品牌破例已在回報寫明條目與理由
- [ ] 無填充內容、無偽造資料；**正式交付沒有灰框圖片**；使用者尚未提供的內容以明確標記的 placeholder 呈現並列入回報
- [ ] （工作畫面）數字自洽：總數由明細算出、同一事實一個變數、`console.assert` 無失敗；零與缺值誠實；顏色表示好壞而非升降
- [ ] （有動效時）首屏內容在第一幀就在；動效完成後重新截圖，沒有因揭示未觸發而缺掉的內容；沒有回彈曲線、沒有每塊相同的淡入
- [ ] 受眾分級已寫進 Design Decisions；（需做無障礙時）〈受眾分級〉的無障礙項目全數通過——螢幕報讀語意、鍵盤與焦點、`prefers-reduced-motion: reduce` 下內容完整、對比與觸控尺寸達門檻——並以 axe-core／Lighthouse 或該案指定工具驗證；（不做無障礙時）可讀性基本功已在截圖上確認
- [ ] 視覺品質達 Dribbble／Behance 展示等級：最後一輪評審總分 ≥ 7.5；未達者在回報中直說並列出剩下的問題，不往上四捨五入

---

## 與使用者協作

- **盡早展示進行中的成果**（Step 4 之 v0）
- 用**設計語言**解釋決策（「我收緊間距來營造工具感」），不要用技術語言
- 使用者回饋模糊時，**主動請求澄清** —— 不要猜
- 提供充足的變體與創意選項，讓使用者看到可能性的邊界
- 做總結時，**只提重要的注意事項與下一步** —— 不要複述做了什麼；程式碼會自己說話。注意事項與下一步包括：
  - 概念那一句與可互動的東西（頁面）／畫面的問題、發現與只有它有的元素（工作畫面）
  - 最後一輪評審分數與仍不足之處
  - 預設禁令的品牌破例與理由
  - 哪些圖是程式繪製、等待真實照片取代
  - 還需要使用者提供的 placeholder 清單；尚未接上的動作（`#checkout` 等）
  - 受眾分級與無障礙範疇（做：通過了哪些檢測；不做：分級為何）
  - 不宣稱沒有做過的檢查（例如沒有截圖工具時，直說評審未能執行）

---

## 進階參考

**流程與工法**：

- [references/page-craft.md](references/page-craft.md) —— 頁面：盤點主題、論證、概念與競品測試、可互動的東西、文字（兩行標題與中英文字數算法、說明句、按鈕、套語）、版面（邊距、錨線、留白與破洞、版框、段落變化、導覽、結尾、手機）、圖像（來源順序、裁切、處理、呈現軟體、程式繪製）
- [references/app-screens.md](references/app-screens.md) —— 工作畫面：一個問題與一個發現、外殼、版面算術、KPI 與變化量、圖表、表格、表單與設定、字體與配色 token、密度、零值與狀態、手機、放寬與禁止、生成儀表板的破綻
- [references/motion.md](references/motion.md) —— 動效：各產物預算、四個問題、easing 與時長 token、揭示、捲動連動、招牌動作、配方、減少動態、生成動效的破綻
- [references/critique.md](references/critique.md) —— 截圖評審：截圖方法、頁面十四道觀看、工作畫面七個問題與四項視情形之加問、評分與上限、記錄格式、修正順序

**框架專屬寫法與樣板**：

- [references/patterns-react.md](references/patterns-react.md) —— React 18 + Babel inline JSX：CDN 版本鎖定、三條硬規則、裝置外框、Tweaks 面板、`useTime` 動畫引擎、設計畫布、ThemeProvider
- [references/patterns-vue3.md](references/patterns-vue3.md) —— Vue 3 global build + Composition API：CDN、`setup()` 寫法（不能用 `<script setup>`）、元件註冊、對應的裝置外框／Tweaks／`useTime`／`useTheme` composable
- [references/patterns-vue2.md](references/patterns-vue2.md) —— Vue 2 + Options API：CDN、反應式陷阱（`data` 須為 function、`Vue.set`）、`Vue.component` 註冊、對應樣板

**框架無關的樣板與資源**：

- [references/patterns-advanced.md](references/patterns-advanced.md) —— 響應式簡報引擎、ECharts／Chart.js 樣板（token 讀色）、配色角色與取色程序（oklch）、字體選擇程序（含中文頁面）
