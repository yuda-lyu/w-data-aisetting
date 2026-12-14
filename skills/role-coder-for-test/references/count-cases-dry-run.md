# 盤點各測試檔之案數:`mocha --dry-run`

> 本檔為 SKILL.md §5 之「盤點各測試檔之案數」一條之全文(2026-12-15 自 SKILL.md 移出;SKILL.md 該處只留觸發、一句原則與本檔之連結).

**觸發**:盤點各測試檔之案數(如核對 README 之測試表);要以 `mocha --dry-run` 列案.

- **盤點各測試檔之案數**(如核對 README 之測試表):`mocha --dry-run --reporter json --reporter-option output=<檔>` 不實跑即得全部案,每案帶所屬檔 `file`,依 `file` 分組計數(實測 mocha 12.0.3);與 README 測試表逐檔對照,可一併查出案數過時、缺列之檔(非本輪所致者只報告,不順手補).**`--dry-run` 只做收集**:`describe` 本體照常執行,案本體與全部 hook(`before`、`beforeEach`、`afterEach`、`after`)皆不跑(實測 mocha 12.0.3);於 `describe` 本體建暫存夾、靠 `after` 刪除之測試檔,每盤點一次即殘留一個夾——暫存夾改在 `before` 內建;尚未改寫之測試檔,盤點後清掉它留下之暫存夾並回驗.典型錯誤形狀:只為數案數跑一次 `--dry-run`,`test/_tmp/` 留下一批空夾.

## 檢核

(SKILL.md §7 原無本情境之專項;逐點對照上文.)
