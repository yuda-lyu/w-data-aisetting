---
name: role-designer-for-web-guide
description: "製作、修改、審查報告或手冊用之功能指引圖(又稱操作說明圖、功能說明圖、畫面標註圖、callout 圖),或對其紅框、灰引線、功能文字之位置與間距不滿時使用:取景、框選、標籤用字、排版規則,以及以自有套件 w-guidechart 產製.亮點展示圖用 role-designer-for-web-showcase;操作手冊之逐步標準圖用 role-coder-for-test-e2e."
---

# 功能指引圖製作規範

功能指引圖是放在報告或手冊內之畫面概覽圖:一張圖取一頁之全畫面,以紅框圈出各功能區,以灰色引線接到四周之功能文字,說明這一頁有哪些功能、叫什麼.它含既有功能,不是成果展示.

排版(間距、順序、避讓)由自有套件 `w-guidechart` 處理.本技能管取什麼景、框什麼、叫什麼、設定怎麼寫,以及套件回答不了而須目視之部分.鍵名、預設值與碼以套件 README 及 `WGuidechart.defaultStyle`、`WGuidechart.defaultLayout` 為準(本檔已對 1.0.56 核對).

## 0. 不可違反

1. **全畫面取景**.只有疊圖才以 `views[].crop` 裁取重要區域,寫 `[x1, y1, x2, y2]`(截圖座標整數;格式不對會靜默當成全畫面,超出截圖或功能區落在外面為 `E_CROP`);裁切後之圖放進報告會過小,也排不下引線與文字.
2. **框住可見內容之聯集**,不框整欄或整區之空白;框不切過圖示,框線不壓字.
3. **排版交給套件之規則**.先調全域設定使多數圖變好,個案才用功能區覆寫,並在設定檔註明理由.
4. **`issues` 須為 0,`notes` 逐條判讀**.自動檢核只管幾何;框得對不對、名稱對不對,須逐張以原尺寸目視.
5. **瀏覽器只經 `w-playwright` 啟動**再注入,不自行另裝或直接啟動 `playwright`(會失去 Windows 帳號鎖定之守門).
6. 圖中功能含既有者,報告不把它寫成本期成果.

**工作順序**:定頁面與功能區 → 寫設定檔(§5)→ 取景並繪製 → 讀 `issues`、`notes`(§6)→ 逐張目視 → 調設定重繪 → 放入報告(§1).

**分工**:

| 情境 | 技能 |
|---|---|
| 亮點展示圖(固定畫布,一圖一主張) | skill[role-designer-for-web-showcase] |
| 操作手冊之標準圖(每步一張、一個紅框,由 e2e 測試產製) | skill[role-coder-for-test-e2e]、skill[role-writer-for-report-e2e-to-manual] |
| 圖名與引圖句之寫法 | skill[role-writer-for-report-final]〈亮點與配圖〉 |
| 使用者說「重新設計」指引圖 | 本技能,不走 skill[role-designer-for-web-redesign] |

## 1. 在報告中之位置與圖名

- 成果類報告中,指引圖放在各節介紹完本期成果之後,以「當前之畫面」帶出,引圖句說明「圖中以紅框圈選功能區、以引線註明其功能」.是否使用此類圖由裁定者或專案決定,無人裁定就列入待裁示.
- 圖名預設「○○之功能指引圖」,全報告不重複,與報告之圖清單一致.
- 裁定者指定沿用某份既有圖之樣式時,先量該圖之框色、線寬、引線色、字型與字級,以 `style` 覆寫;排版仍依本技能.

## 2. 樣式與畫布

- 預設樣式(以 1600 寬之全畫面截圖為準):紅框 `#FF0606` 線寬 5、無填色;引線灰 `#999999` 線寬 3,一段斜線接一段水平線;功能文字微軟正黑體、黑色、36px,寫在水平線上方;截圖原尺寸嵌入並加柔和陰影,使白底頁面有邊界.
- 同一份報告各圖之畫布寬須相同,放進報告後字級才一致.預設畫布寬為截圖寬加 2×`ext`(1600 寬者為 1800);截圖寬不同(含裁切)時以 `canvasW` 統一,較窄者左右補白.

## 3. 取景

- 截取不含紅框之畫面;操作手冊之標準圖已帶紅框,不可沿用.
- 預設視窗 1600×900、`deviceScaleFactor` 1.自備 `env.openPage` 時視窗須固定且倍率為 1,回傳之頁面不可與他用共享(取景後套件會關閉其 context).
- 資料載完與動畫停止由 `open` 自己等,套件只等字型就緒與連續兩次截圖相同.頁面有持續動畫(輪播、載入圖示)時先在 `open` 內停掉,不得已才設 `capture.settle: 'fonts'`.
- `E_SETTLE` 表示畫面一直在變:先查動畫與載入,不先加大 `capture.settleMs`(它是等待上限,不是固定等待).
- 頁面狀態要能重現(例如回放既有 e2e 之錄製資料,不連正式環境),重繪時畫面才不變.

## 4. 框與標籤

- 以頁面內之 DOM 量測,不寫死座標.`find` 恰給一種:

| 寫法 | 何時用 |
|---|---|
| `{ sel }` | 有穩定選擇器;取第一個可見者 |
| `{ at: [x, y], minW?, minH? }` | 無穩定選擇器;由該點往上取第一個寬高達門檻之祖先 |
| `{ fn, arg? }` | 自訂矩形,回傳視窗座標 `{ x1, y1, x2, y2 }`;`fn` 在頁面內執行,不可引用外部變數,值由 `arg` 傳入 |
| `{ union: [find, …] }` | 一個功能區由數個分離元素組成;任一成員量不到即 reject,不會略過.`pad` 只認最外層,`mode` 寫在各成員(寫在外層無效而不報) |

- `mode: 'fit'`(預設)只計元素內之內容,不計元素自身之底色與邊框:canvas 會量不到,按鈕與卡片只框到文字.要含外框者用 `mode: 'box'`.
- 兩框間距至少 6px.相鄰兩區之內容太近、分框必有一框壓字時,合為一框,以「甲與乙」命名.
- 每圖功能區建議不超過 10 個;12 個以上可能排不下.
- 標籤用畫面上之名稱或 spec 之畫面元素名稱,描述功能而非元件型別;畫面原文屬專案禁用語者加「」引用或改寫為其功能.標籤與圖名一併納入專案 lint 之掃描範圍.
- `views[].name` 是輸出檔名,只收英數開頭之安全檔名.中文圖名放自有之鍵(如 `cap`),套件不讀,由報告產線讀取.

## 5. 產製

安裝(來源依全域設定 §5.1):`npm i w-guidechart w-playwright`.

```js
import wpw from 'w-playwright'
import WGuidechart from 'w-guidechart'

await wpw.ensureChromium() //受管之 headless shell; 該機器未安裝時才下載

let conf = {
    dirWork: './guide-work', //shots/、data/、svg/、png/ 置於其下(png 可另以 dirPng 指定)
    env: { launchBrowser: () => wpw.launchChromium() },
    style: {}, layout: {}, //全域覆寫; views[] 內亦可給
    views: [{
        name: 'home',
        cap: '首頁之功能指引圖', //使用端自有之鍵
        open: (page, helpers) => page.goto('http://localhost:8000/'), //開到取景之狀態並等資料載完
        regions: [
            { label: '查詢列', find: { sel: '.toolbar' } },
            { label: '清單', find: { sel: '#list', mode: 'box' } },
        ],
    }],
}

let res = await WGuidechart(conf, { capture: true, debug: true })
if (res.some((r) => r.issues.length > 0)) process.exitCode = 1 //套件不設離開碼
```

- 只改 `style`、`layout` 或功能區覆寫時省略 `capture`,沿用已存之截圖與量框;改了 `find` 或增刪功能區須重新取景(`E_STALE`).
- 選填鍵寫錯時多半靜默改用預設(如顏色寫成 `rgb(…)`,只收 `#rgb`、`#rrggbb`、英文色名),開 `opt.debug` 看警告.例外:`dirPng`、`opt.names` 與 `opt` 本身無效時直接 `E_ARG`;`opt.names: []` 是處理零張,不是全部.
- 無命令列,只以 `WGuidechart(conf, opt)` 呼叫.設定檔是程式碼,以使用端權限執行.
- 輸出隨瀏覽器版本與系統字型而變;套件只在 Windows 11 驗證過.

## 6. 結果之判讀

`res` 每圖一筆 `{ name, w, h, issues, notes, decisions, files }`.`decisions` 為各標籤之排版結果,其 `side`、`tier`、`anchor`、`x`、`join` 可照抄為覆寫值(`anchor.at` 為 `null` 者除外);`files.svg` 可再以 Inkscape 微調.

| 碼 | 處置 |
|---|---|
| `NO_PATH` | 以 `anchor`、`x`、`dx`、`side` 調整 |
| `TIER_OVERFLOW` | 先減少功能區或合框 |
| `CANVAS_TOO_WIDE` | 以 `ext`、`canvasW` 使各圖一致 |
| `BOX_TOO_CLOSE` | 合框或改 `find` |
| 其餘 `issues`(標籤相疊、引線相交、引線遮字等) | 功能區覆寫 |
| `LEAD_THROUGH_BOX`(注意) | 確認穿框無法避免,例如分頁列夾在兩框之間 |
| `TIER_NEAR`(注意) | 該側已改為靠近落點排列,確認仍可讀 |
| `FONT_FALLBACK`(注意) | 換到有該字型之機器產製,或確認替代字型可接受 |
| `E_BOX_NOT_FOUND` | 依 §4 查 `mode` 與 `union` 之成員 |
| `E_BROWSER` | 原因在 `cause.code`;`E_BROWSER_MISSING` 為未執行 `ensureChromium()` |

## 7. 排版規則(套件已實作)

知道規則才知道要調哪個鍵;括號內為設定鍵.

1. 標籤一律先排上方第 1 層.上方放不下才把 1～3 個換到下方,仍不足才加層,每側至多 4 層.
2. 同層間距平分、左右對稱,先排在截圖寬之內;超過時才往兩側擴展(`spread`、`edge`、`minGap`、`ext`).
3. 同層之左右順序依引線自紅框出發之 x 位置,由左往右.
4. 引線起點之優先序:上方層為上緣、右緣、左緣;下方層為底緣、右緣、左緣.
5. 引線不穿過他框、不貼著他框走、彼此不相交.無法避免時才穿框,列為注意,不為此改排下方.
6. 下方層之斜線會經過文字,套件自動把文字避開並加長水平線.
7. 平分後引線太平躺而無路可走時,該側改為靠近落點排列.
8. 左右側只在功能區指定 `side` 時才用.

功能區覆寫:`side` 強制側別;`tier` 強制層(0～3);`anchor: { edge, at }` 強制起點;`ax` 起點在框緣上之偏好(0～1);`x` 水平線左端;`dx` 自動位置再位移;`join` 接水平線之 `l`、`r` 或 `auto`.

## 8. 交付前檢查

- [ ] 每張 `issues` 為 0,`notes` 逐條判讀過
- [ ] 每張以原尺寸目視:框不切圖示、不壓字;引線不會過長而對不上;標籤對得上功能區
- [ ] `res` 各筆之 `w` 相同
- [ ] 標籤與圖名已過專案 lint;圖名與報告之圖清單一致
- [ ] 報告內之圖與產出之 png 相同,位置與引圖句依 §1
