# role-coder-for-test-e2e 沿革與實例:第 70 筆起(2026-12 移入)

索引與使用時機見 [test-e2e-check-history.md](test-e2e-check-history.md).原文逐字移入,未刪改.

## 條目

### 自 SKILL.md〈沿革與版本〉移入

#### 70. 〈沿革與版本〉:參考檔之日期事件已移入本檔之註記

- 主檔現況:該段止於「專案落後現行版者依該檔之舊版分支。」;其後論參考檔之一句移入本筆.該句所述之搬移即第 39～69 筆;其後各參考檔之檔頭(自 SKILL.md 移出之日)與實測段又記有日期,該句已不合現況,且與本檔檔頭所述範圍重複.
- 原文(逐字,整段;置於圍欄內以免其相對連結於本檔失效):

```text
**沿革與版本**：本檔（SKILL.md）只寫現行規則。日期事件、已淘汰之舊版分支（共用層 < 1.0.11、w-component-vue < 2.5.24、Playwright ≤ 1.62 等）與實例數字集中於 [references/test-e2e-check-history.md](references/test-e2e-check-history.md)；共用套件版本以現行版為準（已對 w-package-tools-e2e 1.0.67 核對，2026-11-30），專案落後現行版者依該檔之舊版分支；references/ 內各檔之日期事件與 < 1.0.11 退路亦已移入該檔（第 39～69 筆），各檔只留「（1.0.11 起）」等最低版本錨點。
```

### 自 references/capture-stability.md 移入(2026-12-20)

#### 71. 〈檔頭、〈確定性渲染：旗標組由單一 wrapper 供給〉〉:移出日與核對日

- 原處現況:檔頭改為「之細則」且不記移出日;旗標段之版本錨點只留「已對 w-package-tools-e2e 1.0.67 核對；增減以套件為準」。
- 原文(逐字):

```text
> 本檔為 SKILL.md §8.1、§8.4、§8.5 與 §11.2 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。
（已對 w-package-tools-e2e 1.0.67 核對，2026-11-30；增減以套件為準）
```

### 自 references/*.md 移入(2026-12-20,有日期事件之參考檔依檔名排序之前半)

#### 72. 〈references/baseline-production-gate.md 檔頭〉:移出日

- 原處現況:檔頭刪去移出日與其後之全形分號,其餘不變.
- 原文(逐字):

```text
> 本檔為 SKILL.md §7.6 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。
```

#### 73. 〈references/compare-and-regen.md 檔頭〉:移出日

- 原處現況:檔頭刪去移出日與其後之全形分號,其餘不變.
- 原文(逐字):

```text
> 本檔為 SKILL.md §7.7 與 §7.9 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。
```

#### 74. 〈references/contract-adapters-and-helpers.md 檔頭〉:移出日

- 原處現況:檔頭刪去移出日與其後之全形分號,其餘不變.
- 原文(逐字):

```text
> 本檔為 SKILL.md §3 之〈條件式 adapter〉表與其後之共用實作段之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。
```

#### 75. 〈references/dispatch-and-review-workflow.md 之〈派工模式三條不可省〉節標題〉:移入日

- 原處現況:節標題只留「（原 SKILL.md §1.5）」.
- 原文(逐字):

```text
## 派工模式三條不可省（原 SKILL.md §1.5，2026-12-15 移入）
```

#### 76. 〈references/e2e-setup-contract.md §0、§0.5 表 C1 列、C1 節〉:重跑日與核對日

- 原處現況:只留版本錨點(w-package-tools-e2e 1.0.67、w-playwright 1.0.8)與實跑結果,不留各次重跑之由來與日期;C1 列與 C1 節只留「已對 w-package-tools-e2e 1.0.67 核對」.
- 原文(逐字):

```text
## 0. 最小可執行骨架（clean-room 驗證過，2026-09-01；改經 `w-playwright` 取得與啟動後於 2026-11-28 重跑；旗標組改取自 `w-package-tools-e2e` 後，已於 2026-11-30 以 w-package-tools-e2e 1.0.67、w-playwright 1.0.8 重跑：產圖 2 張、比對 2 passing、改頁面色後比對轉紅，結束後 18090 無監聽）
| C1 | `launchBrowser`、`chromiumLaunchArgs`（確定性渲染旗標組，項目以套件原始碼為準：已對 w-package-tools-e2e 1.0.67 核對〔2026-11-30〕為八項，列於 SKILL.md §8.4；經 `w-playwright` 啟動） | 瀏覽器之取得掛 `before`；`launchBrowser` 之 `autoInstall`、`installDeps` 預設皆 `true`，專案 wrapper 固定傳 `false`（C1） |
測試端、regen 端、探查腳本全部走 wrapper。旗標組改動＝全量重產，先授權（範圍為全部之定點重產，不是全量執行之全量趟，SKILL §7.9 ①）。啟動一律經 `w-playwright`（`launchChromium`；持久設定檔用 `launchChromiumPersistent`），不直接用 `playwright`／`playwright-core`。**呼叫端未給 `--lang` 時 `w-playwright` 補主機系統語系**（影響 `sans-serif` 等 generic 字族之選字，截圖因而隨主機而變；依該套件 README，本技能未重現）：需跨機器一致者在 wrapper 明給 `lang`（或 `args` 之 `--lang=…`）；w-package-tools-e2e 之 `chromiumLaunchArgs` 已含 `--lang=zh-TW`，本節片段與骨架經其帶入（已對 w-package-tools-e2e 1.0.67 核對，2026-11-30）。既有專案由直接啟動改經 `w-playwright` 會使啟動命令列改變（多了 `--lang` 與守門停用之功能；`playwright-core` 版次亦可能不同），依上列旗標組改動辦理（先授權）。
```

#### 77. 〈references/explore-and-probe.md 檔頭〉:移出日

- 原處現況:檔頭刪去移出日與其後之全形分號,其餘不變.
- 原文(逐字):

```text
> 本檔為 SKILL.md §11.3 與 §11.4 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。
```

#### 78. 〈references/fake-clock.md 檔頭〉:移出日

- 原處現況:檔頭刪去移出日與其後之全形分號,其餘不變.
- 原文(逐字):

```text
> 本檔為 SKILL.md §8.2 之〈系統時間戳〉〈盤點寫入時鐘與讀取時鐘〉〈讀取時鐘之盤點含瀏覽器端〉三段之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。
```

#### 79. 〈references/full-run-and-instances.md 之〈規則摘要〉節標題與〈5. 多開：埠位移之臨時實例〉首句〉:移入日

- 原處現況:兩處只留「原 SKILL.md §7.11 全文」「原 SKILL.md §1.5 之……段」.
- 原文(逐字):

```text
## 規則摘要（原 SKILL.md §7.11 全文，2026-12-15 移入）
（原 SKILL.md §1.5 之「同一實例內單鏈；跨實例可並行」段，2026-12-15 移入：）
```

#### 80. 〈references/hit-test-rounded-corners.md 檔頭〉:移出日

- 原處現況:檔頭刪去移出日與其後之全形分號,其餘不變.
- 原文(逐字):

```text
> 本檔為 SKILL.md §5 之「以 `elementFromPoint` 判定點在圓角邊內／外」一項之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。
```
