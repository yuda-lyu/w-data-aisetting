# 狀態(現況)

只記現況,不寫過程(過程入經驗)。接續工作先讀本檔,規則與檢查指令見 `sgud/rule/rulebook.md`(條號 R1~R14)。

## 全庫(2026-12-22 依模型升級精簡後)

- 43 個技能;每個 `description` 不逾 200 字(R13)。各 `SKILL.md` 之前約 4,000 字可單獨成立(觸發、必守、找章節之表),因為上下文壓縮後每個技能只保留開頭約 5,000 token。
- 網頁設計技能 prototype、redesign、magazine(guide 為工具操作,未動)於 2027-01-01 依 R15 改寫:口味類禁令改為〈設計方向〉與〈套版感〉自我檢查,評審之分數上限移除,固定數值改為起點;不編造、讀得清、不破版、單檔可開等維持必做。同日再加「風格自由，全頁一致，突顯者例外」與〈收斂〉一步(放寬後成品較散)。盲評數字見經驗檔。
- 內容依 R14 只留使用者裁示、自有套件與本機之事實、違反直覺之實測、照常識做會無警訊出錯之處。一般工程常識、勸說、沿革、日期事件、案情已刪;要查改前全文用 `git show <2026-12-22 之前的提交>:<檔>`。
- 刪去之參考檔不會自各台之 `~/.claude/skills` 消失(`sync.bat` 只複製不刪),留著無害:現行 `SKILL.md` 已不指向它們。

## 三個大型編碼技能(R1、R2、R5)

`role-coder-for-test`、`role-coder-for-validate`、`role-coder-for-test-e2e` 為「核心 `SKILL.md` ＋情境參考檔 `references/`」。

| 技能 | 核心字數上限(code point) | 現值 |
|---|---|---|
| role-coder-for-test | 9,500 | 約 9,030 |
| role-coder-for-validate | 11,000 | 約 10,970(下次增補前須先把部分內容移到參考檔) |
| role-coder-for-test-e2e | 14,000 | 約 11,900 |

- 量測:`node tools/count-core.mjs --refs`(第一行 `COUNT-CORE over=0 refsOver=0`);參考檔全部在 12,000 內。
- 新規則先查全庫是否已有等價者;屬特定情境者寫入該情境之參考檔,並確認核心之表有一列能以任務書或程式碼內之字眼命中它。
- 替身、攔截、假伺服器與請求次數之斷言在 `role-coder-for-test/references/stand-ins.md`;服務端點、外部值、序列化、重試之產品端規則在 `role-coder-for-validate/references/服務與外部值.md`.同一主題兩檔各寫一端(測試端、產品端),改其一時核對另一.
- 修前版與變異版之取得有兩法:鏡像(`pre-red-baseline.md` §4)、解析掛鉤換 `src`(同檔 §5);`sandbox-run.md` §3 之掛鉤只管「下游對某套件之匯入」。
- e2e 之套件行為敘述已對 w-package-tools-e2e 1.0.97、w-playwright 之原始碼核對;1.0.104 只另核對其函數表與本技能新寫到之 `withAlertHeld`、`waitUntilExist` 之 `timeout: 0`、`pageHasText`(以真瀏覽器實跑,提示為仿 `domAlert` 之元素)及 `shotOpts`、`sideBySideDir`(讀文件,未實跑)。範例集中在 `references/e2e-setup-example.md`(取代原最小骨架);範例未以真瀏覽器整份實跑,`createBaselineGate` 之拋錯次序已單獨實跑。
- validate 內附 `scripts/audit-own-pkg.mjs`(自有套件使用界線掃描,自驗 `audit-own-pkg.selftest.mjs`);`B1_PUBLIC` 已含 w-component-vue 2.5.111 之公開輔助函數。 規則 F1(檔案函數之回傳值未使用,待判讀)於 8 個自有套件實跑 14 處皆屬實,無誤報(2026-12-23).

- `role-coder-for-test-spec-by-ai`(使用者指名;與 test-e2e 並列):驗文件寫得是否清楚.其數字與決定以實測為據:函數規格一段,三級模型各 3 位,舊版 8 位中 5 位做錯、4 個含糊主題有 7 位列全、1 位(低階)漏 1 個,而測試只現形 1 個,新版 9 位全對;`--restricted` 讀不到工作目錄外之檔、不能執行指令.技能本文另以同法驗過兩題(說明類、規格類各 3 位),第一輪 2 處誤解改後複測消失.

## 交給使用者直接開啟之 HTML(`file://`)

- `role-designer-for-web-prototype`〈檔案管理〉為全庫依據:預設交付單檔;拆檔只用 `file://` 載得進來之方式;交付前以無頭瀏覽器開 `file://` 並收主控台訊息。
- 實測(headless shell):module `src`、行內 module 匯入本機檔、動態 `import()`、Worker、`fetch`／XHR、SVG 外部 `<use>`、本機 `mask-image`、本機 `crossorigin` 資源被擋;一般 script、link、img、`@font-face`、CSS 背景圖可載。
- 未實測:`<script type="text/babel" src>`、`vue3-sfc-loader`、多個 `text/babel` 區塊共用全域之敘述(兩模型盲測一致,未跑)。

## Office 與 PDF 檔案技能

- docx、pptx、xlsx 以 officecli 操作(釘版在 `skills/package.json`),敘述已對 1.0.164 以小檔案實測;未在 Word、PowerPoint 內看過實際呈現,docx 中文字型作法有 Word 測試時段時應補驗一次。
- 與 Claude 內建之同名技能並存、優先用本庫者:本庫只需 Node 且版本一致;內建者另需 LibreOffice、pandoc、Python 套件。內建獨有而本庫沒有者:修訂留痕之核對、合併碎 run、LibreOffice 重算。
- `role-operator-for-pdf`:塗銷存檔須帶 `garbage=deduplicate,compress`,否則字下之原圖仍留在檔內;同一張圖用於多頁者每頁都要塗。已以自建 PDF 實測。

## 內附腳本

| 技能 | 腳本 | 自驗 |
|---|---|---|
| update-pks | `snapshot`、`check-imports`、`compare-closure`、`old-set-hook`、`diff-outputs` | `node skills/update-pks/scripts/self-test.mjs` |
| role-handler-for-ai-event | `watch-gitea-issue.mjs` | `node skills/role-handler-for-ai-event/scripts/self-test.mjs` |
| role-coder-for-validate | `audit-own-pkg.mjs` | `node skills/role-coder-for-validate/scripts/audit-own-pkg.selftest.mjs` |
| role-writer-for-report-convert-to-docx | `docxCheck.mjs`、`chkTableRunSizes.mjs` | `node skills/role-writer-for-report-convert-to-docx/scripts/docxCheck.mjs --self-test` |
| role-designer-for-web-showcase | `render`、`check-layout`、`check-crops` | `node skills/role-designer-for-web-showcase/scripts/selftest.mjs` |

update-pks 步驟 6 之安裝腳本處置在 `references/install-scripts.md`,沒有內附腳本執行,屬文字流程。

## 全域鉤子(`hooks/`,由 `settings_global.json` 登錄、`tools/install-settings.mjs` 安裝)

- `transcript-size-warn.mjs`(UserPromptSubmit、SessionStart):對話紀錄大小提醒。
- `bash-inline-backtick-guard.mjs`(PreToolUse,matcher `Bash`):行內程式碼旗標內有 bash 會做指令替換之反引號者拒絕;其餘與鉤子自身之例外一律放行。
- 已知限制:整條指令判定,反引號在同一串之他指令亦擋;`bash -c "…"`、`eval`、腳本檔、由 stdin 餵直譯器、`deno eval` 不擋;`$( )` 不在判準內。

## 全域設定稿件(R6)

`CLAUDE_global.md` 上限 160 行、13,000 位元組;現約 150 行、12 KB。§0〈情境與技能〉表為各情境之唯一觸發入口;§6、§7、§10、§11、§15 已併入該表,節號不重編(他檔仍以原節號引用其餘各節)。

## 本庫工具(`tools/`)

| 工具 | 用途 | 測試 |
|---|---|---|
| `check-skills.mjs` | 技能與設定稿之自檢:命名、引用、連結、節號、說明長度、全域設定大小與情境表、中立用語、不可見字元 | `test-check-skills.mjs` |
| `verify-move.mjs` | 「只搬移」之機械驗證(精簡輪不適用,見 R2 例外);`--strict` 供一檔拆成數檔:另驗次數、段落、行尾,並分出索引改指(`REPOINT`) | `test-verify-move.mjs` |
| `count-core.mjs` | 三個大型編碼技能之核心與參考檔字數 | `test-count-core.mjs` |
| `install-settings.mjs` | 由 `settings_global.json` 產生各台之設定 | `test-install-settings.mjs` |
| `set-officecli.mjs` | 由 `sync.bat` 執行:關閉該台 officecli 之自動升版並核對版本 | `test-set-officecli.mjs` |

各測試末行為 `RESULT cases=N fail=0`;鉤子另有 `test-bash-inline-backtick-guard.mjs`。

## 已知缺口與待辦

- 規則帳本 R3(表列命中)、R4(條文寫法)、R9(本機路徑與使用端專案名)、R14(內容取捨)沒有機械檢查,靠人工與主控之 `private-guard`。
- 只有使用端回報、本庫未重現者:e2e `touch-and-scroll.md` 之負載下補發事件;validate `對拍工具.md` 之壓縮器重排短名、`服務與外部值.md` 之 MongoDB `$in` 含 `null`;檔案總管刪不掉怪異檔名(指令列之行為已實測);validate `對拍工具.md` 之識別碼依首次出現順序編號;test `pre-red-baseline.md` 之多出紅案、`mutation.md` 之候選數;test `external-fetch-in-tests.md` 之「掛著 `route` 時同網址圖片請求 2 次」(Chromium 159 測得 1 次,161 未測);e2e `touch-and-scroll.md` 第 9 點之「偶會對調」(159 恆為後一指先到);`role-coder-for-vue-ui` §6 第 7 點之「每次拖曳後持續移動不止」;test `external-fetch-in-tests.md` 之「包裝第三方函式庫之元件」一點(出自一個套件之隨機檢查);2026-12-29 收入而條文標「使用端回報」者:test `stand-ins.md` 第 7 點之「回單一位址時改聽全部介面」、第 19 與 21 點,`randomness-locks-concurrency.md` 第 5 點之比率,`external-cli-requests.md` §1 第 13 點;office-com §3 之最近使用清單與 255 字元;command-windows §3 之 WMI 配額次數;vue-ui §6 第 3、10 點;validate `服務與外部值.md` §1 第 5 點。
- 內建於 w-dispatch-ai 之模型條目與供應商目錄會隨時間下架或改價,`dispatch-*` 之模型表以各檔所記之查證日期為準,派工前以該 CLI 之清單指令複查。
