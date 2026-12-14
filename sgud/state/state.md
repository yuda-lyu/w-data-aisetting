# 狀態(現況)

只記現況,不寫過程(過程入經驗)。接續工作先讀本檔。

## 三個大型編碼技能:核心加參考檔

`role-coder-for-test`、`role-coder-for-validate`、`role-coder-for-test-e2e` 為「核心 `SKILL.md` ＋情境參考檔 `references/`」結構:幾乎每個派工都整篇載入核心,核心每加一段,所有派工之每一回合都多付一次。

| 技能 | 核心字數上限(code point) | 現值 |
|---|---|---|
| role-coder-for-test | 14,000 | 13,977 |
| role-coder-for-validate | 18,300 | 18,292 |
| role-coder-for-test-e2e | 23,700 | 23,172 |

- 新規則先查全庫是否已有等價者;屬特定情境者寫入該情境之參考檔(一情境一檔,開頭寫觸發條件,末尾〈檢核〉同步補一項),並確認 `SKILL.md`〈依任務找章節與參考檔〉表有一列能以任務書或程式碼內之字眼命中它。
- 只有全部改碼或寫測試之任務都會遇到、且不知道就會無警訊出錯者才進核心;核心淨增須先把等量情境內容逐字搬到參考檔(以 `tools/verify-move.mjs` 驗只搬移)。
- validate 核心僅餘 8 字之空間,下一輪凡核心淨增皆須先搬出。
- e2e 之三個大參考檔(`full-run-and-instances.md`、`e2e-setup-contract.md`、`baseline-as-manual.md`)尚未依情境再拆。

## 全域設定稿件

`CLAUDE_global.md` 上限 200 行且小於 25,600 位元組;現為 200 行、25,258 位元組。新增項以技能承載,全域設定只可於原行內加字。

## 本庫工具(`tools/`)

| 工具 | 用途 | 測試 |
|---|---|---|
| `check-skills.mjs` | 技能與設定稿之自檢(含 [中立]:dispatch-* 現行敘述不得含代使用端取捨之字樣;[隱形]:入版控文字檔含不可見或罕見空白字元即提示) | `test-check-skills.mjs` |
| `verify-move.mjs` | 技能或文件「只搬移」之機械驗證(逐字保留、註記檔、過期註記、`--base`、`--refs`;改前沒有任何 .md 時離開碼 2) | `test-verify-move.mjs` |
| `install-settings.mjs` | 由 `settings_global.json` 產生各台之設定 | `test-install-settings.mjs` |

自檢指令:`node tools/check-skills.mjs`(第一行 `CHECK-SKILLS errors=0 warnings=0`)、`node tools/test-check-skills.mjs`、`node tools/test-verify-move.mjs`、`node tools/test-install-settings.mjs`(末行 `RESULT cases=N fail=0`)。
