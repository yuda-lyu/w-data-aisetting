# 規則帳本(藍圖)

以規則為單位記「本庫之技能與設定稿須長成什麼樣」,附盤點指令與判準。與 `sgud/state/state.md` 比對即知尚未做到者。規則列為規則者(含狀態為未做或部分)是未完成之預期功能,不是死碼。

公開庫限制(同 R9):不寫金鑰、權杖、內網位址、帳號、使用端專案名稱與案情、本機路徑。

## 索引

| 條 | 規則 | 檢查 | 狀態 |
|---|---|---|---|
| R1 | 三個大型編碼技能之核心字數上限 | `node tools/count-core.mjs` | 已做(機械) |
| R2 | 核心淨增須先搬出等量情境內容(逐字) | `node tools/verify-move.mjs --base HEAD skills/<技能> --refs` | 已做(機械) |
| R3 | 新規則之落位:先查全庫,屬情境者入參考檔,表有一列命中 | Grep 全庫;`--refs` 驗連結 | 部分(表列命中靠人工審) |
| R4 | 條文寫法(長度、內容限制、實測先於敘述) | 新增行之盤點指令(見該條) | 部分(人工) |
| R5 | 單一參考檔字數(12,000 code point) | `node tools/count-core.mjs --refs` | 已做(機械,逾量者需說明) |
| R6 | `CLAUDE_global.md` 之大小上限 | `wc -lc CLAUDE_global.md` | 部分(人工;無工具擋) |
| R7 | 技能名、引用與連結之一致 | `node tools/check-skills.mjs` | 已做(機械) |
| R8 | dispatch-* 現行敘述中立;入版控文字檔無不可見字元 | `node tools/check-skills.mjs` | 已做(機械) |
| R9 | 公開庫衛生(金鑰樣式、內網位址、本機路徑、使用端專案名) | `node tools/check-skills.mjs`;主控之 `private-guard` | 部分(`check-skills` 只擋金鑰樣式與內網位址) |
| R10 | update-pks 內附腳本之寫法與自驗 | `node skills/update-pks/scripts/self-test.mjs` | 已做(機械) |
| R11 | 工具各有離線測試,且測試對工具本身之變異有鑑別力 | `node tools/test-*.mjs` | 已做 |

## R1 三個大型編碼技能之核心字數上限

- 範圍與上限(code point):`role-coder-for-test` 14,000;`role-coder-for-validate` 18,300;`role-coder-for-test-e2e` 23,700。
- 量法:`SKILL.md` 以 utf8 讀入後取 `Array.from(全文).length`(含 frontmatter、連結與換行;CRLF 之 `\r` 亦計)。
- 為何:這三個技能幾乎每個派工都整篇載入核心,核心每加一段,所有派工之每一回合都多付一次。
- 盤點:`node tools/count-core.mjs`;判準:離開碼 0,三行皆 `OK`;`OVER` 或 `MISSING` 即不合規。上限調整須使用者裁示,同步改本條、`tools/count-core.mjs` 之 `CAPS` 與其測試。
- 淨增核心之唯一做法見 R2。

## R2 核心淨增須先搬出等量情境內容

- 規則:要加入核心者,先把等量之情境內容逐字搬到該技能之參考檔,核心只留觸發、一句原則與連結;只有全部改碼或寫測試之任務都會遇到、且不知道就會無警訊出錯者才進核心。
- 盤點:`node tools/verify-move.mjs --base HEAD skills/<技能> --refs --notes <註記檔>`;判準:第一行 `missing=0 stale=0 refs=0`;凡改動之原行(觸發行補字、表格列補字、索引說明縮短)須各附註記與理由,註記檔格式 `{"allow":[{"line":"原行","reason":"理由"}]}`。
- 三個大技能每輪結案前各跑一次,註記檔與輸出隨報告附上。

## R3 新規則之落位

- 先 Grep 全庫是否已有等價規則,有者只補不足,不並列近義句。
- 屬特定情境者寫入該情境之參考檔(一情境一檔,開頭寫觸發條件,末尾〈檢核〉同步補一項;無合適者才新建),並確認 `SKILL.md`〈依任務找章節與參考檔〉表有一列能以任務書或程式碼內之字眼命中該檔。
- 指向他技能之引用寫 `skill[名]`,不寫路徑。
- 盤點:`--refs` 驗連結目標存在與 § 對得到標題;「表有一列命中」須人工讀表核對。

## R4 條文寫法

- 每條三行內:規則(動詞開頭、可執行)＋為何(一句)＋必要時一句典型錯誤形狀。
- 不寫日期、案名、項次編號、套件內部行號、使用端專案名、本機路徑、內網位址。
- 敘述工具或平台行為者先實測再寫;不能實測者寫「使用端回報」;實測與回饋不符時以實測為準並於報告寫明。
- 回饋不必全收:收「不知道就會無警訊出錯」與「已在兩個以上套件重複出現」者;不收單一套件之細節、與既有規則同義、常識、一次性之工具用法;不收者於報告列理由。
- 盤點新增行:`git diff -U0 -- skills sgud tools | grep '^+'` 後以 `grep -E` 搜日期(`20[0-9]{2}-[0-9]{2}-[0-9]{2}`)、`[A-Z]:[/\\]` 開頭之路徑、`[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+`、`Gitea`、項次字樣;未入版控之新檔另以 Grep 工具逐檔搜。命中者逐項判讀(既有舊文不在本輪新增範圍者不順手改)。

## R5 單一參考檔字數

- 規則:單一參考檔因某輪增補而逾 12,000 code point 者,依情境拆為兩檔,或於報告說明不拆之理由。
- 盤點:`node tools/count-core.mjs --refs`,標 `REF-OVER` 者;不影響離開碼。
- 現況見 state.md(e2e 之數個大檔先於本規則即逾量,尚未依情境再拆)。

## R6 `CLAUDE_global.md` 之大小上限

- 上限 200 行且小於 25,600 位元組;新增項以技能承載,全域設定只可於原行內加字。
- 盤點:`wc -lc CLAUDE_global.md`;判準:行數 ≤ 200 且位元組 < 25,600。
- 該稿是要編修之稿件,不是遵循之規範;本輪任務書未授權者不得改。

## R7 技能名、引用與連結

- 技能名須為 `role-<角色,英文 er 或 or 結尾>-for-<用途>`;例外 `dispatch-*`、`fetch-*`、`manage-*`、`update-pks`;改名依 README〈技能命名規則〉並登錄 `tools/renamed-skills.json`。
- 技能內 `skill[名]` 須為既有技能;markdown 相對連結目標須存在;`§N.M` 自我引用須對得到本技能內某份 .md 之編號標題;同名同步區塊須逐字相同。
- 盤點:`node tools/check-skills.mjs`;判準:第一行 `CHECK-SKILLS errors=0`,`warnings` 不增。

## R8 中立與不可見字元

- `skills/dispatch-*/` 之現行敘述不得含代使用端取捨之字樣(模型之資料政策只標示,是否使用由使用端依其專案決定);各版查核之歷程紀錄檔與官方逐字引用除外。
- 入版控之文字檔不得含罕見空白或不可見字元(寫入時 `\uXXXX` 被解碼成字面字元者亦屬此類:以 `String.fromCharCode` 組字再寫)。
- 盤點:`node tools/check-skills.mjs`([中立]、[隱形])。

## R9 公開庫衛生

- 本庫為 GitHub 公開庫:追蹤檔不得含金鑰樣式;內網位址只可出現於 `CLAUDE_global.md` 與 `skills/.npmrc` 之 registry 一行;技能、`sgud/`、README、註解皆不得寫使用端之專案名、計畫名、業主或本機路徑(需求出處寫「使用端」與回饋編號即可)。
- 盤點:`node tools/check-skills.mjs`([公開]);主控之 `private-guard` 印出 `WARN-LOCAL` 者,其所指檔若本輪有改動,順手改寫該處。
- 只有 `sgud/` 入版控並隨發布流程;`CLAUDE*.md` 維持不入版控。

## R10 update-pks 內附腳本

- `skills/update-pks/scripts/*.mjs`:只用 node 內建模組、不連網、不執行安裝;不認得之參數只印用法並離開碼 2;`SKILL.md` 之步驟指向腳本,不另貼同功能之指令。
- 盤點:`node skills/update-pks/scripts/self-test.mjs`(於要放 `./tmp/` 之專案根執行);判準:末行 `RESULT cases=N fail=0`。

## R11 工具之離線測試

- `tools/` 內每個工具各有 `test-<工具>.mjs`,於 `./tmp/test-<工具>/` 以純 fs 自建夾具、以子行程執行工具;末行 `RESULT cases=N fail=0`;工具之測試須含用法錯誤(離開碼 2、無檢查輸出)、邊界與負例。
- 新增或修改工具後,對工具本身植入變異(判定符號、計數方式、離開碼、各參數之缺值檢查),逐一以其測試判殺,存活者補案。
- 盤點:`node tools/test-check-skills.mjs`、`node tools/test-verify-move.mjs`、`node tools/test-install-settings.mjs`、`node tools/test-count-core.mjs`。

## 各檢查工具與指令

| 工具 | 指令 | 判準(第一行或末行) |
|---|---|---|
| `check-skills.mjs` | `node tools/check-skills.mjs` | `CHECK-SKILLS errors=0 warnings=<不增>` |
| `count-core.mjs` | `node tools/count-core.mjs [--refs]` | `COUNT-CORE over=0` |
| `verify-move.mjs` | `node tools/verify-move.mjs --base HEAD skills/<技能> --refs [--notes <註記檔>]` | `VERIFY-MOVE missing=0 stale=0 refs=0` |
| `install-settings.mjs` | 各台同步時執行;預覽 `--dry` | 見其測試 |
| 各測試 | `node tools/test-<工具>.mjs` | 末行 `RESULT cases=N fail=0` |
| update-pks 自驗 | `node skills/update-pks/scripts/self-test.mjs` | 末行 `RESULT cases=N fail=0` |
| ai-event 監看程式自驗 | `node skills/role-handler-for-ai-event/scripts/self-test.mjs` | 末行 `RESULT cases=N fail=0` |
