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
| R6 | `CLAUDE_global.md` 只留不寫就會做錯之事,並有大小上限 | `node tools/check-skills.mjs` | 已做(大小與情境表為機械;內容取捨靠人工) |
| R7 | 技能名、引用與連結之一致 | `node tools/check-skills.mjs` | 已做(機械) |
| R8 | dispatch-* 現行敘述中立;入版控文字檔無不可見字元 | `node tools/check-skills.mjs` | 已做(機械) |
| R9 | 公開庫衛生(金鑰樣式、內網位址、本機路徑、使用端專案名) | `node tools/check-skills.mjs`;主控之 `private-guard` | 部分(`check-skills` 只擋金鑰樣式與內網位址) |
| R10 | update-pks 內附腳本之寫法與自驗 | `node skills/update-pks/scripts/self-test.mjs` | 已做(機械) |
| R11 | 工具各有離線測試,且測試對工具本身之變異有鑑別力 | `node tools/test-*.mjs` | 已做 |
| R12 | 擴充時先盤點零碎與過時,必要時重整 | 報告之盤點表;`verify-move`(保全與 `--refs`)、`check-skills`、`count-core`;情境演練 | 部分(盤點與演練靠人工) |
| R13 | 技能說明不逾 200 字,先寫何時用 | `node tools/check-skills.mjs` | 已做(機械) |
| R14 | 只寫模型原本不會之事(以盲測判定) | 盲測題與答案;`count-core` | 部分(人工) |
| R15 | 口味寫成方向與自問,不寫成禁令;禁令只給錯了就壞掉之事,並附理由 | 同題成品盲評 | 部分(人工) |

## R1 三個大型編碼技能之核心字數上限

- 範圍與上限(code point):`role-coder-for-test` 9,500;`role-coder-for-validate` 11,000;`role-coder-for-test-e2e` 14,000(2026-12-22 依模型升級精簡後調低)。
- 量法:`SKILL.md` 以 utf8 讀入後取 `Array.from(全文).length`(含 frontmatter、連結與換行;CRLF 之 `\r` 亦計)。
- 為何:這三個技能幾乎每個派工都整篇載入核心,核心每加一段,所有派工之每一回合都多付一次;且上下文壓縮後每個技能只保留開頭約 5,000 token,必守之規則須在檔首約 4,000 字內。
- 盤點:`node tools/count-core.mjs`;判準:離開碼 0,三行皆 `OK`;`OVER` 或 `MISSING` 即不合規。上限調整須使用者裁示,同步改本條、`tools/count-core.mjs` 之 `CAPS` 與其測試。
- 淨增核心之唯一做法見 R2。

## R2 核心淨增須先搬出等量情境內容

- 規則:要加入核心者,先把等量之情境內容逐字搬到該技能之參考檔,核心只留觸發、一句原則與連結;只有全部改碼或寫測試之任務都會遇到、且不知道就會無警訊出錯者才進核心。
- 盤點:`node tools/verify-move.mjs --base HEAD skills/<技能> --refs --notes <註記檔>`;判準:第一行 `missing=0 stale=0 refs=0`;凡改動之原行(觸發行補字、表格列補字、索引說明縮短)須各附註記與理由,註記檔格式 `{"allow":[{"line":"原行","reason":"理由"}]}`。
- 三個大技能每輪結案前各跑一次,註記檔與輸出隨報告附上。
- 例外:依 R14 精簡(刪除模型已會之事、合併重述)之輪次不適用本條之逐字保留,改以 R14 之盲測與獨立誤刪檢查把關。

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

## R6 `CLAUDE_global.md` 之內容與大小上限

- 上限 160 行且不逾 13,000 位元組(每個 session 與每個子代理都整份載入);只寫不寫就會做錯之事(R14),情境之知識以技能承載,本檔只在 §0〈情境與技能〉表加一列。
- 節號不重編(各專案、套件與技能以節號引用本檔);整節移走者於 §0 註明已併入何處。
- 盤點:`node tools/check-skills.mjs`([全域]:大小、情境表之技能名);判準:`errors=0`。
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
- `hooks/` 內擋工具呼叫之鉤子同樣各有專屬測試(擋放各案、鉤子自身例外放行)。
- 盤點:`node tools/test-check-skills.mjs`、`node tools/test-verify-move.mjs`、`node tools/test-install-settings.mjs`、`node tools/test-count-core.mjs`、`node tools/test-bash-inline-backtick-guard.mjs`。

## R12 擴充時先盤點零碎與過時,必要時重整

- 依據:使用者 2026-12-19 指示「因多次擴充調整全域技能,可能技能之內容過於破碎或未清理舊資訊,容易導致誤讀,故若有必要就可進行重整,也請紀錄至相關文件中」;處理方式由主控定。
- 規則:擴充技能(依 issue 或回饋加規則)之前,先盤點該技能之 `SKILL.md` 與 `references/`(至少本輪要改之節、〈依任務找章節與參考檔〉表與相關參考檔),不只照提案加句。盤點項:同一主題散在多節或多個參考檔、新舊兩說並存、條目已被後來之規則取代而未刪、觸發表與內文不符、指向錯(技能名、節號、檔名)、過時之版本或旗標、核心已近字數上限而以補丁式短句堆疊。
- 判準(命中任一才於本輪重整該技能之相關部分):①讀者照現文可能做錯;②同一規則須讀兩處以上才完整;③核心已達上限而新內容只能擠進去。只命中「可以更精簡」者不重整,列入盤點表即可。
- 作法:以搬移、合併重複、刪除已被取代之舊條為主,不改規則語意(須改語意者另列並說明依據,交主控);不寫原始碼行號與位置式指向;沿革與實測紀錄放 `references/`;核心字數依 R1、R2。
- 分段:重整範圍逾一個技能之一半、或須改多個技能之分工者,本輪只交盤點結果與重整計畫(逐項之位置、問題、處置、預估字數變化),不動手重整,由主控複審後另派;擴充照常完成。
- 驗收:①逐行保全:`node tools/verify-move.mjs --base HEAD skills/<技能> --refs --notes <註記檔>`,改前每一非空行須在改後某檔出現,未出現者逐條註記為補字、改寫、被取代、重複或過時與依據(註為補字者另以子序列核對確為只增字);②指向:`node tools/check-skills.mjs` 與 `verify-move --refs`;③情境演練:以本輪各 issue 之情境各走一次,讀者自觸發表能否找到新規則、找到後照做是否正確。
- 紀錄:盤點表(位置、問題、判準命中項、處置)與驗收結果入報告;`sgud/state/state.md` 記重整後之現況與列而未做之項。

## R13 技能說明(description)之長度與寫法

- 規則:`description` 不逾 200 字(code point),先寫[何時用],再寫[做什麼];細節、典型錯誤、版本資訊寫進內文。
- 為何:Claude Code 之技能清單總預算為 context 之 1%,超出時從最少用之技能起截掉說明;說明一長,不常用之技能就只剩名稱而不再自動觸發(曾發生 42 個技能中 24 個說明被截)。
- 漏用會出錯之技能另列於 `CLAUDE_global.md` §0〈情境與技能〉表,不只靠說明觸發。
- 盤點:`node tools/check-skills.mjs`(逾量為錯誤)。

## R14 只寫模型原本不會之事

- 規則:一般工程常識、語言與工具之基本用法、勸說文字、沿革不寫進全域設定與技能;只寫①使用者之裁示,②自有套件與本機之事實,③違反直覺之實測結果,④照常識做會無警訊出錯之處。
- 判準:對擬刪或擬收之條文出情境題(不提示答案),以現行派工所用之模型在空目錄、無工具、不載入任何設定下作答;各模型皆自行答對者不寫,任一答錯或說不知者保留。題目與答案留存於主控之任務夾。
- `SKILL.md` 之前 4,000 字須能單獨成立(觸發、最重要之規則、找章節之表):壓縮對話後每個技能只保留前約 5,000 token。
- 誤刪檢查(必做):精簡後每組派一位未參與者,拿改前版逐條比對,判為「仍在、本來就會、已過時、誤刪、存疑」並列新增錯誤;主控核對後補回。最常丟失者有兩種:併句時丟掉之例外(「除非…」「真正的…可以」),與數值規則之主詞(「網頁」「任何文字」);寫法上另以小檔案實測改寫後之技術敘述。
- 時機:派工所用之模型換代時,或某技能逾上限時,重做一次。

## R15 口味寫成方向與自問,不寫成禁令

- 規則:設計、文筆等沒有唯一正解之條文,寫①先定什麼(方向、氛圍、色、字、形、深度、版面、圖像、動態),②為什麼,③容易落入之套版樣子(「出現時自問是不是題目要的」);不寫「不論方向一律禁止某手法」,不以分數上限或固定數值處罰某手法。
- 絕對語氣(「一律」「不得」「禁止」)只給錯了就是壞掉者:編造資料、讀不清、破版、連結無效、無法交付,以及使用者之裁示。
- **精簡時,禁令所附之理由與例外一併保留,或連同禁令刪掉**:只刪說明而留禁令,語氣變硬、適用範圍變寬(2026-12-22 之精簡即如此)。
- 判準:改動這類條文前後,各以同一批題目產出成品,由不知來源之評審兩兩比較,左右對調再評一次;判準先寫定。改後未較佳者不採。

## 各檢查工具與指令

| 工具 | 指令 | 判準(第一行或末行) |
|---|---|---|
| `check-skills.mjs` | `node tools/check-skills.mjs` | `CHECK-SKILLS errors=0 warnings=<不增>` |
| `count-core.mjs` | `node tools/count-core.mjs [--refs]` | `COUNT-CORE over=0` |
| `verify-move.mjs` | `node tools/verify-move.mjs --base HEAD skills/<技能> --refs [--notes <註記檔>]` | `VERIFY-MOVE missing=0 stale=0 refs=0` |
| `verify-move.mjs --strict`(一檔拆成數檔) | `node tools/verify-move.mjs <改前夾> <改後夾> --strict [--notes <註記檔>]` | `missing=0 strict=0`;`REPOINT`、`ADDED` 逐行過目 |
| `install-settings.mjs` | 各台同步時執行;預覽 `--dry` | 見其測試 |
| 各測試 | `node tools/test-<工具>.mjs` | 末行 `RESULT cases=N fail=0` |
| 反引號守門鉤子 | `node tools/test-bash-inline-backtick-guard.mjs` | 末行 `RESULT cases=N fail=0` |
| 擴充前盤點(R12) | 報告之盤點表;`node tools/verify-move.mjs --base HEAD skills/<技能> --refs --notes <註記檔>` | `missing=0 stale=0 refs=0`;盤點表無空格 |
| update-pks 自驗 | `node skills/update-pks/scripts/self-test.mjs` | 末行 `RESULT cases=N fail=0` |
| ai-event 監看程式自驗 | `node skills/role-handler-for-ai-event/scripts/self-test.mjs` | 末行 `RESULT cases=N fail=0` |
