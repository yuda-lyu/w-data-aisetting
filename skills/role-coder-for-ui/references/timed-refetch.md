# 定時重取資料之頁面:寫法、驗收與實測

> 本檔為 SKILL.md §7 之細節;條文與判準在 SKILL.md.

**觸發**:要寫或改以計時器定時重取資料之頁面(監控、看板、佇列、進度),或使用者反映資料停在一段時間以前、同一畫面兩處之時刻不一致,要核對成因或驗收時.

## 1. 成因:背景分頁之計時器會被放慢

Chrome 88 起,分頁同時符合下列四項者,其計時器每分鐘才檢查一次:隱藏逾 5 分鐘、連鎖次數達 5(`setInterval` 與遞迴之 `setTimeout` 皆屬)、靜音至少 30 秒、未用 WebRTC;未達此條件之隱藏分頁為每秒檢查一次.來源:<https://developer.chrome.com/blog/timer-throttling-in-chrome-88>(2026-12-21 核對原文).其他瀏覽器之規則未查.

故「每秒加 1、滿 60 次才重取」於背景分頁可拉長為約 60 分鐘;切回後仍要等滿剩餘之次數.頁面若另有較短間隔之請求,切回後幾秒內即更新,同一項之兩處時刻便互相矛盾.開發時分頁一直在前景,看不到這個錯.

同一篇亦建議:能由對方主動通知者(WebSocket、伺服器推送事件、推播)優先於定時重取.專案已有推播通道者先用推播,定時重取只作後備.

## 2. 寫法

```js
let jobs = [
    { load: loadState, ms: 5000, t: 0, busy: false },
    { load: loadHist, ms: 60000, t: 0, busy: false },
]
let run = async (j) => {
    if (j.busy) return //同一請求仍在途中者不重發
    j.busy = true
    j.t = Date.now() //以發出之時刻計
    try { await j.load() } finally { j.busy = false }
}
let isShown = () => document.visibilityState === 'visible'
let onTick = () => { if (isShown()) jobs.forEach((j) => { if (Date.now() - j.t >= j.ms) run(j) }) }
let onVis = () => { if (isShown()) jobs.forEach(run) } //切回即全部重取, 不分間隔長短

jobs.forEach(run)
let tm = setInterval(onTick, 1000)
document.addEventListener('visibilitychange', onVis)
//卸載時: clearInterval(tm) 與 document.removeEventListener('visibilitychange', onVis) 皆須做
```

- `load` 之失敗由其自身處理(顯示失敗狀態);此處只保證下一輪照常.
- 尚未開始輪詢、或登入驗證未通過者,不掛監聽、不重取.
- 電腦睡眠後喚醒與背景放慢同理:依時刻判定者,喚醒後第一次觸發即重取.
- 重取到之資料會重建可編輯之清單或表單者,另依 SKILL.md §5(不得蓋掉未存之修改).

## 3. 驗收

以真瀏覽器(無頭即可)加假 API,數各請求之次數:

1. 改寫 `document.visibilityState`(`Object.defineProperty(document, 'visibilityState', { value, configurable: true })`)後派發 `visibilitychange`:轉為背景各 0 次,切回各 1 次.
2. 切回後未滿間隔:各 0 次.
3. 把 `Date.now` 前移超過最長之間隔,計時器只走 1～2 次:各 1 次.
4. 停止(卸載)後再派發一次「切回」:各 0 次.
5. **改前之版本跑同一支腳本,第 1 項之切回與第 3 項須判為不合格**;判不出者,腳本沒有鑑別力.

此法只驗判定之邏輯,沒有重現瀏覽器真正放慢計時器之過程.

## 4. 實測(2026-12-21,headless shell Chromium 159.0.8154.6;狀態每 5 秒、歷史每 60 秒)

| 情境 | 計次寫法(狀態／歷史) | §2 之寫法(狀態／歷史) |
|---|---|---|
| 轉為背景 | 0／0 | 0／0 |
| 切回分頁 | **0／0**(不合格) | 1／1 |
| 切回後 1.5 秒內 | 0／0 | 0／0 |
| 時刻前移 61 秒,計時器走約 2 次 | **0／0**(不合格) | 1／1 |
| 停止後再切回 | 未測 | 0／0 |

使用端回報(本庫未複測):監控頁之「最後執行」為現在,同一項之歷史圖停在約 15 分鐘前;改為依時刻判定並於切回時一併重取後,兩者一致.
