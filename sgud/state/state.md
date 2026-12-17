# 狀態(現況)

只記現況,不寫過程(過程入經驗)。接續工作先讀本檔,規則與檢查指令見 `sgud/rule/rulebook.md`(條號 R1~R11)。

## 三個大型編碼技能:核心加參考檔(規則帳本 R1、R2、R5)

`role-coder-for-test`、`role-coder-for-validate`、`role-coder-for-test-e2e` 為「核心 `SKILL.md` ＋情境參考檔 `references/`」結構:幾乎每個派工都整篇載入核心,核心每加一段,所有派工之每一回合都多付一次。

| 技能 | 核心字數上限(code point) | 現值 | 餘額 |
|---|---|---|---|
| role-coder-for-test | 14,000 | 13,995 | 5 |
| role-coder-for-validate | 18,300 | 18,285 | 15 |
| role-coder-for-test-e2e | 23,700 | 23,223 | 477 |

- 量測:`node tools/count-core.mjs [--refs]`(第一行 `COUNT-CORE over=0`)。
- test 核心僅餘 5 字、validate 核心僅餘 15 字:下一輪凡核心淨增皆須先搬出等量情境內容(逐字,以 `tools/verify-move.mjs` 驗只搬移);改核心之〈依任務找章節與參考檔〉表以補觸發字眼為主。
- 新規則先查全庫是否已有等價者;屬特定情境者寫入該情境之參考檔,並確認 `SKILL.md` 表有一列能以任務書或程式碼內之字眼命中它。
- 參考檔逾 12,000 code point(`--refs` 標 `REF-OVER`)者目前只在 e2e:`e2e-setup-contract.md`(約 40,500)、`full-run-and-instances.md`(約 26,100)、`baseline-as-manual.md`(約 22,500),另 `test-e2e-check-history.md`(約 12,500,查核沿革)。三個大檔尚未依情境再拆;test 與 validate 之參考檔皆在 12,000 內(最大者 `timer-tests.md` 約 11,830,距上限餘約 170,再增須先拆)。
- 近期新增之情境參考檔:test 之 `brw-browser-behavior-infra.md`、`gd-fault-injection.md`、`gd-masking-tests.md`;validate 之 `L0a之匯入檢查.md`;`role-researcher-for-calculation` 之 `references/reference-solution-traps.md`。test 之 `mocha-cli-quirks.md` 另收原核心內之連接埠細則與〈另一種配置再跑一次全套〉。

## update-pks 內附腳本(R10)

`skills/update-pks/scripts/`:`snapshot.mjs`(安裝前快照自有套件版本)、`check-imports.mjs`(6a 匯入檢查)、`compare-closure.mjs`(6b 版本閉包比對,含自 lockfile 重建安裝前版本;`--graph-entry`／`--alias`／`--max-files` 自專案進入點展開載入圖,未解析項逐項列出、不靜默略過)、`old-set-hook.mjs`(以 `module.registerHooks` 令驅動腳本載入舊版閉包,首次解析時於 stderr 印版本與 package.json 路徑)、`diff-outputs.mjs`(兩份 JSONL 輸出之兩段式比對:先正規化雜湊、僅對不同鍵逐欄,標出僅浮點雜訊之差)、`_lib.mjs`(共用)、`self-test.mjs`(自驗)。`SKILL.md` 之步驟 2、5、6、6a、6b 指向腳本。自驗:`node skills/update-pks/scripts/self-test.mjs`,末行 `RESULT cases=128 fail=0`(本機無 git 時略過版控案例)。載入圖尚未處理 `imports`(`#` 子路徑)、打包器之條件別名、`require.context` 之展開,遇之列為未解析。

## 全域設定稿件(R6)

`CLAUDE_global.md` 上限 200 行且小於 25,600 位元組;現為 200 行、25,258 位元組。新增項以技能承載,全域設定只可於原行內加字。

## 本庫工具(`tools/`)

| 工具 | 用途 | 測試 |
|---|---|---|
| `check-skills.mjs` | 技能與設定稿之自檢(含 [中立]:dispatch-* 現行敘述不得含代使用端取捨之字樣;[隱形]:入版控文字檔含不可見或罕見空白字元即提示) | `test-check-skills.mjs` |
| `verify-move.mjs` | 技能或文件「只搬移」之機械驗證(逐字保留、註記檔、過期註記、`--base`、`--refs`;改前沒有任何 .md 時離開碼 2) | `test-verify-move.mjs` |
| `count-core.mjs` | 三個大型編碼技能之核心字數守門(`--refs` 另列參考檔字數並標逾 12,000 者) | `test-count-core.mjs` |
| `install-settings.mjs` | 由 `settings_global.json` 產生各台之設定 | `test-install-settings.mjs` |

自檢指令:`node tools/check-skills.mjs`(第一行 `CHECK-SKILLS errors=0 warnings=0`)、`node tools/count-core.mjs`、`node tools/test-check-skills.mjs`、`node tools/test-verify-move.mjs`、`node tools/test-count-core.mjs`、`node tools/test-install-settings.mjs`(末行 `RESULT cases=N fail=0`)。

## 已知缺口與待辦

- 規則帳本 R3(表列命中)、R4(條文寫法)、R6(全域設定大小)、R9(本機路徑與使用端專案名)尚無機械檢查,靠人工與主控之 `private-guard`。
- e2e 三個大參考檔之情境再拆(見上)。

## 最近一次驗證

`check-skills` errors=0 warnings=0;`count-core` over=0;五支測試(check-skills、verify-move、install-settings、count-core、update-pks 自驗)皆 fail=0;三個大技能對 HEAD 之 `verify-move --refs` 皆 missing=0 stale=0 refs=0(改動之原行皆附註記)。
