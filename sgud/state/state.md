# 狀態(現況)

只記現況,不寫過程(過程入經驗)。接續工作先讀本檔,規則與檢查指令見 `sgud/rule/rulebook.md`(條號 R1~R12)。

## 三個大型編碼技能:核心加參考檔(規則帳本 R1、R2、R5)

`role-coder-for-test`、`role-coder-for-validate`、`role-coder-for-test-e2e` 為「核心 `SKILL.md` ＋情境參考檔 `references/`」結構:幾乎每個派工都整篇載入核心,核心每加一段,所有派工之每一回合都多付一次。

| 技能 | 核心字數上限(code point) | 現值 | 餘額 |
|---|---|---|---|
| role-coder-for-test | 14,000 | 13,975 | 25 |
| role-coder-for-validate | 18,300 | 18,037 | 263 |
| role-coder-for-test-e2e | 23,700 | 23,661 | 39 |

- 量測:`node tools/count-core.mjs [--refs]`(第一行 `COUNT-CORE over=0`)。
- test 核心僅餘 25 字、validate 核心餘 263 字、e2e 核心餘 39 字:下一輪凡核心淨增皆須先搬出等量情境內容(逐字,以 `tools/verify-move.mjs` 驗只搬移);改核心之〈依任務找章節與參考檔〉表以補觸發字眼為主。
- 新規則先查全庫是否已有等價者;屬特定情境者寫入該情境之參考檔,並確認 `SKILL.md` 表有一列能以任務書或程式碼內之字眼命中它。
- 參考檔逾 12,000 code point(`--refs` 標 `REF-OVER`)者目前只在 e2e:`e2e-setup-contract.md`(約 42,200)、`full-run-and-instances.md`(約 26,100)、`baseline-as-manual.md`(約 22,500),另 `test-e2e-check-history_202611.md`(約 12,500,自原單一沿革檔拆出、未新增內容)。三個大檔尚未依情境再拆;test 與 validate 之參考檔皆在 12,000 內(最大者 `timer-tests.md` 約 11,900,距上限餘約 100,再增須先拆)。
- e2e 查核沿革:`references/test-e2e-check-history.md` 為索引,條目 1～69 在 `test-e2e-check-history_202611.md`,70 起在 `test-e2e-check-history_202612.md`(約 6,900);第 70 筆收原核心〈沿革與版本〉段論參考檔日期之一句,該句已不合現況。新條目續編筆號、寫入期間最新之檔,任一檔逾 15,000 code point 時依移入期間再拆並同步索引之表。參考檔之日期事件已全部移入沿革檔:第 71 筆為 `capture-stability.md`,第 72～80 筆為依檔名排序之前半(至 `hit-test-rounded-corners.md`),第 81～89 筆為後半。
- e2e 之套件行為敘述已對 w-package-tools-e2e 1.0.94 核對(錨點:`SKILL.md`〈沿革與版本〉、`references/capture-stability.md`、`references/e2e-setup-contract.md`、`references/scenario-playbook.md`、`references/red-box-rules.md`)。`e2e-setup-contract.md` 之 C2 服務範例先 `reserveE2ePorts`、一次性啟動狀態存 Promise(首次失敗之後同樣失敗),`createServiceManager` 範例用 `failureMode:'sticky'`;C7 範例與最小骨架在找不到任何紅框目標或框夾邊後過小時拋錯。
- 近期新增之情境參考檔:test 之 `brw-browser-behavior-infra.md`、`gd-fault-injection.md`、`gd-masking-tests.md`;validate 之 `L0a之匯入檢查.md`、`序列化與寫入確認軸.md`;`role-researcher-for-calculation` 之 `references/reference-solution-traps.md`。test 之 `mocha-cli-quirks.md` 另收原核心內之連接埠細則與〈另一種配置再跑一次全套〉。e2e 新增 `touch-and-scroll.md`(觸控長按以 CDP 注入、觸控捲動不用 `synthesizeScrollGesture` 之 touch 型、真滑鼠停著再捲動之補發事件;§0 表一列與 §4.1 表之 L2.5 列命中)。test 新增處:`wiring-tests.md`(同一觸發兩條路徑綁定而去重)、`mutation.md` 第 33 點(`--bail` 驅動器判殺須另 `--grep` 單跑)、`timer-tests.md` §10(負載試驗取整機獨占測試閘);其中本輪三處皆未動核心,命中靠既有 §0 列(接線列、變異驗證列、§8 觸發句)。
- e2e 依 R12 盤點後之擴充:`references/waits-and-sync.md` 第七項〈點擊之目標與座標於點擊當下取自當下之狀態;條件式步驟不可默默略過〉(與既有之「切頁後點擊前以 `elementFromPoint` 確認最上層」相鄰;核心 §0 表 §4.4 列、§4.4 摘要「其餘七項」、§12 act 列命中);`references/touch-and-scroll.md` 第 6 點(觸控快速移動後放開其後第一次輕點不送 `click`、放開前停住才送;真滑鼠在既有選取上起拖成原生拖放而不送 `mouseup`／`click`;§0 觸控列命中);`references/capture-stability.md`〈Timing flake 自己修〉之「失敗之步每次不同」排查;`references/explore-and-probe.md` 第 3 點指向第七項。
- e2e `references/capture-stability.md`〈Timing flake 自己修〉之〈負載下必紅之兩種量測時點〉(Gitea #365:會自動消失之元素之位置與停留時間量測排在截圖之後;整段畫面文字或結構相等之斷言而就緒判準只涵蓋主要內容):§0 表截圖列以「toast 停留」「畫面文字比對」字眼命中,檢核有對應列。① 之順序效應本庫以最小頁面確認,② 與使用端之修法未以注入延遲掃閾值。同檔依 R12 整理:移出日期(歷程第 71 筆)、SMIL 填黑舊說改為靜態影格、「references 七步」改具名檔;`SKILL.md` §10 觸發段刪兩個與 §0 表／§8.1 重複之詞以容納觸發字。
- ui(無核心上限,`SKILL.md` 約 15,800 code point):§4 第 16 條(容器於過場中逐幀改變尺寸而子元件依其尺寸繪製者須同幀跟上;尺寸偵測改同步發出、逐幀量測於後建之 ResizeObserver 回呼內讀),§0 表、§7 勾選與 frontmatter 各有對應;第 14 條與第 16 條互指;`references/transition-resize-measurements.md`(第 16 條之本庫實測與使用端回報、量測腳本要點)。第 15 條 ④ 補連續拖曳前清除選取之指向。
- ui §4 第 17 條(投影表示面板浮起;與鄰區並排、同一層之面板不加投影;驗收為 `box-shadow` 與面板外緣像素,點狀網格背景取逐欄中位數),§0 表末列、§7 勾選、frontmatter 有對應;實測(本庫夾具與使用端回報)在 `references/measurements.md` §3。
- ui §4 第 18 條(多段資訊併成一行之文字,各語意片段 `white-space: nowrap`、分隔號在前一片段之末、只在片段之間換行;行數增加者交使用者裁示;驗收為各片段 `getClientRects().length` 皆為 1 並以拿掉 nowrap 之版本為負對照),§0 表、§7 勾選、觸發條件有對應(2026-12-20 主控直改,#366);frontmatter description 約 1,011／1,024 字元,已近上限,下次增條時先精簡摘要句。
- ui §4 第 19 條(圖示、標籤與文字併排之垂直對齊:墨跡中心只取字形本體、版面位移四個小數位置量、差平均不超過 0.5px、±1px 內;Gitea #377),§0 表末列、§7 勾選有對應;量法與本庫實測(1 倍、模擬 4 倍、啟動參數 1.5／2／4 倍)在 `references/measurements.md` §4。回饋所述「svg 與底色不取整」未重現(三者皆取整,差值跳動來自兩者小數部分不同)。未加 description 觸發字(既有「調整定位」與 redesign 之「對齊」已命中)。引號、全形括號、底線字之墨跡範圍未量(只量方括號);實體高倍螢幕未驗。
- redesign 第 7 條:清單改以真瀏覽器逐一操作取得(含嵌入子元件、資料實際樣態、「現行行為→處置」表),流程表 A 列、第 21、22 條有對應;「視覺校正」指向 ui §4 第 19 條(Gitea #376)。
- update-pks `references/post-update-checks.md` b 點增「自有 UI 套件之互動行為改變時」(以行為關鍵字 Grep 使用端規格與測試中描述舊行為之字樣、依實測改寫;內部屬性 `tabindex`／`role` 改動時另查以之為錨之定位),〈檢核〉一勾;e2e `references/selector-pitfalls.md`〈可點層不等於可見層〉補「寫進測試之定位器不以元件內部焦點屬性為錨」與一勾(2026-12-20 主控直改,#367)。
- ui §4 之各條額外觸發以 §0 表為單一路由(〈觸發〉段只留概括一句);第 14、15 條之實測數字與日期移至 `references/measurements.md` §1、§2,第 15 條之可行解法(拿掉遮罩 `tabindex`、拿掉圈限、加旗標)仍留條文。
- validate 另兩處:`references/自有套件使用界線.md`〈提擴充「行為」前之同類比對〉(全域設定 §4 第 2 點指向 L0e;命中靠表之 wsemi、w-* 列);`references/失敗回傳方式之改變.md` 之「回呼改等資源關閉完成才呼叫」(須含資源開啟失敗一格;表列已補字眼,Step 6「清理路徑」項之指向改由表列承載)。

## 交給使用者直接開啟之 HTML(`file://`)

- `role-designer-for-web-prototype`〈檔案管理〉為全庫依據:預設交付單檔;拆檔只用 `file://` 載得進來之方式(一般 `<script src>` 包 IIFE、`data.js`、`<link>`、`<img>`);交付前以無頭瀏覽器開 `file://` 並收主控台訊息。`patterns-react.md`、`patterns-vue3.md` 之拆檔範例與 `app-screens.md`、`patterns-advanced.md`、`motion.md` 相關句已同步;magazine 之 `patterns-react.md`、`patterns-vue3.md` 拆檔與載入句亦同步(vue2 未改);redesign、command-windows §10.2 只加指向。
- web-spec 之 axe 開發期範例(`SKILL.md`、`references/accessibility-wcag-aa.md`)於 localhost、127.0.0.1 與 `file://` 執行;prototype `references/critique.md` 之截圖經 `w-playwright` 之 headless shell(不起安裝版瀏覽器)。
- 實測(本庫,headless shell):module `src`、行內 module 匯入本機檔、動態 `import()`、Worker、`fetch`／XHR、SVG 外部 `<use>`、本機 `mask-image`、本機 `crossorigin` 資源被擋;一般 script、link、img、`@font-face`、CSS 背景圖可載。`text/babel src` 與 `vue3-sfc-loader` 僅依原理推論;React、Vue 3 之實際原型離線取不到套件,未實跑。
- 未改而列回饋:各 `text/babel` 區塊作用域之敘述未實測;magazine `patterns-vue2.md` 之跨 `<script>` 範例未用 IIFE;prototype 參考檔「`file://` 下載不進來」之措辭與 React 參考檔「多個元件檔案」之稱法。

## update-pks 內附腳本(R10)

`skills/update-pks/scripts/`:`snapshot.mjs`(安裝前快照自有套件版本)、`check-imports.mjs`(6a 匯入檢查)、`compare-closure.mjs`(6b 版本閉包比對,含自 lockfile 重建安裝前版本;`--graph-entry`／`--alias`／`--max-files` 自專案進入點展開載入圖,未解析項逐項列出、不靜默略過)、`old-set-hook.mjs`(以 `module.registerHooks` 令驅動腳本載入舊版閉包,首次解析時於 stderr 印版本與 package.json 路徑)、`diff-outputs.mjs`(兩份 JSONL 輸出之兩段式比對:先正規化雜湊、僅對不同鍵逐欄,標出僅浮點雜訊之差)、`_lib.mjs`(共用)、`self-test.mjs`(自驗)。`SKILL.md` 之步驟 2、5、6、6a、6b 指向腳本;6b 之載入圖(`--graph-entry`)全文在 `references/load-graph.md`,6b-g 之 `old-set-hook`、`diff-outputs` 操作細則在 `references/old-set-and-diff.md`,6b-b 至 6b-f 在 `references/post-update-checks.md`,步驟 5、6a、6b 之典型錯誤形狀在 `references/failure-shapes.md`,核心只留觸發、一句原則與指向(`SKILL.md` 約 13,200 code point;6b-g 之其餘判準仍在核心)。自驗:`node skills/update-pks/scripts/self-test.mjs`,末行 `RESULT cases=138 fail=0`(本機無 git 時略過版控案例)。閉包比對(`--old-dir`)併用 `--graph-entry` 時,入口含載入圖內到達之該套件檔,及深層匯入而舊版有、新版已無之檔(列為「移除」);深層匯入而新版仍有檔、`exports` 不匯出該子路徑者,列於「無法對應檔案之深層匯入」。已知缺口:閉包比對只比頂層副本(巢狀副本不併入);`exports` 有匯出而目標檔不存在者只見於載入圖之「未解析」;載入圖尚未處理 `imports`(`#` 子路徑)、打包器之條件別名、`require.context` 之展開,遇之列為未解析。

## update-pks 步驟 6 之安裝腳本處置(Gitea #361)

全文在 `references/install-scripts.md`,核心步驟 6 只留觸發(`npm warn install-scripts`)、一句原則與指向,步驟 7 有對應回報列。載入前先依 `package.json` 判定進入點:有進入點者實際載入(作法同 6a);無進入點、命令列進入點或進入點即安裝腳本者不載入,只確認檔案存在並判定產物;被重裝而產物未更新者與載入失敗者同列使用端裁示。本步驟沒有內附腳本執行,屬文字流程。步驟 6 之 `npm i` 失敗字樣為 `npm error`(舊版 `npm ERR!`)。

## 全域鉤子(`hooks/`,由 `settings_global.json` 登錄、`tools/install-settings.mjs` 安裝)

- `transcript-size-warn.mjs`(UserPromptSubmit、SessionStart):對話紀錄大小提醒。
- `bash-inline-backtick-guard.mjs`(PreToolUse,matcher `Bash`,時限 10 秒;Gitea #379):指令含行內程式碼旗標(`node`、`python`、`py`、`deno`、`bun` 之 `-e`、`-p`、`-pe`、`-c`、`--eval`、`--print`,python 合寫如 `-Ic`)**且**有 bash 會做指令替換之反引號者,回 `permissionDecision: deny`;其餘與鉤子自身任何例外一律放行。判定依 bash 引號規則(單引號、`$'…'`、註解、heredoc 定界符、`$( )`、`${…}`、算術式)。每次呼叫實測約 60～66 ms(同機空 node 啟動約 53～60 ms,兩趟各 10 次取中位數)。
- 驗證:`node tools/test-bash-inline-backtick-guard.mjs`(子行程餵 JSON;末段與本機 bash 對照,找不到 bash 印 skip);安裝與登錄在 `tools/test-install-settings.mjs` 第 11 段。**尚未在任何一台實際掛載**(須 `sync.bat` 後),宿主收到 deny 即擋下工具呼叫一節依 PreToolUse 協定與既有守門寫法,未以本鉤子實掛驗證。
- 現行行為(已知限制):整條指令判定,反引號在同一串之他指令亦擋(`node -e '…' && echo "…"` 一類);`bash -c "…"`、`eval`、腳本檔、由 stdin 餵直譯器、`deno eval` 子命令不擋;`${x-…}` 之預設值於執行期因 `x` 已設而不展開者照擋;`$( )` 之指令替換不在判準內。

## 全域設定稿件(R6)

`CLAUDE_global.md` 上限 200 行且小於 25,600 位元組;現為 200 行、25,472 位元組(LF 計;餘 128)。新增項以技能承載,全域設定只可於原行內加字。§8.1 禁用表之「修改檔案局部」列含行內 `node -e`/`python -c` 寫檔,改用法與 why 在 `role-handler-for-command-windows` §2.9。§8.1 `cd`／`cat` 系與 §8.2 `grep -r` 之典型錯誤形狀已下放至該技能 §2.10(全域只留規則與一句短因)。

§12.1〈執行狀態〉條末併有「回覆中提到之檔案」之寫法(Gitea #373):寫成宿主可開之連結、要使用者看畫面之 HTML／圖以預設程式開啟、不宣稱未驗證之點擊或開啟效果、不架本機伺服器;細節(各宿主行為、開啟指令、派工與子代理不開、範例回覆)在 `role-handler-for-command-windows` §10,其 §0 表一列、description 觸發與完成前勾選一項已對應。§10.1 中 VS Code 外掛之行為標「使用端回報」或「未驗證」,本庫未實點;開啟指令依使用端實測,本庫未實跑。

## role-handler-for-ai-event 內附腳本

`skills/role-handler-for-ai-event/scripts/`:`watch-gitea-issue.mjs`(盯 Gitea issue 並發事件至本機事件中樞;stdout 於起動時印一行 `START`〔issue、對象、pid、間隔、到期時刻、已通知之留言數〕,因已關閉或到期而結束時印一行 `EXIT`,不含網址與權杖)、`self-test.mjs`(自驗:假 Gitea＋隔離之測試中樞,斷言埠不是正式中樞之預設埠、事件根不在家目錄之 `.w-manage-ai` 下)。自驗:`node skills/role-handler-for-ai-event/scripts/self-test.mjs`,末行 `RESULT cases=12 fail=0`。`SKILL.md` §3 之中樞更新規則:只有中樞之行為或訊息協定有改動才重啟中樞;中樞重啟後,在跑之接收端自行重連收件。

## 本庫工具(`tools/`)

| 工具 | 用途 | 測試 |
|---|---|---|
| `check-skills.mjs` | 技能與設定稿之自檢(含 [中立]:dispatch-* 現行敘述不得含代使用端取捨之字樣;[隱形]:入版控文字檔含不可見或罕見空白字元即提示) | `test-check-skills.mjs` |
| `verify-move.mjs` | 技能或文件「只搬移」之機械驗證(逐字保留、註記檔、過期註記、`--base`、`--refs`;改前沒有任何 .md 時離開碼 2) | `test-verify-move.mjs` |
| `count-core.mjs` | 三個大型編碼技能之核心字數守門(`--refs` 另列參考檔字數並標逾 12,000 者) | `test-count-core.mjs` |
| `install-settings.mjs` | 由 `settings_global.json` 產生各台之設定 | `test-install-settings.mjs` |
| `set-officecli.mjs` | 由 `sync.bat` 第 6 步末執行:關閉該台 officecli 之自動升版(使用者 2026-12-22 裁示)並核對執行檔與 npm 套件之版本;失敗只印 `WARN` | `test-set-officecli.mjs`(11 案) |

自檢指令:`node tools/check-skills.mjs`(第一行 `CHECK-SKILLS errors=0 warnings=0`)、`node tools/count-core.mjs`、`node tools/test-check-skills.mjs`、`node tools/test-verify-move.mjs`、`node tools/test-count-core.mjs`、`node tools/test-install-settings.mjs`、`node tools/test-set-officecli.mjs`、`node tools/test-bash-inline-backtick-guard.mjs`(末行 `RESULT cases=N fail=0`)。

## 已知缺口與待辦

- 規則帳本 R3(表列命中)、R4(條文寫法)、R6(全域設定大小)、R9(本機路徑與使用端專案名)尚無機械檢查,靠人工與主控之 `private-guard`。
- e2e 三個大參考檔之情境再拆(見上)。
- e2e `references/touch-and-scroll.md` 第 4 點(真滑鼠停著再捲動、負載下偶發補發)只有使用端回報,本機閒置時量得之補發為 5/5(程式捲動)與 0/5(觸控捲動);負載下之重量須取整機獨占測試閘後另量。無觸控硬體機器之行為未測。
- test 核心(13,975／14,000)幾無餘裕:再增觸發字須先搬出等量核心內容。
- validate `references/對拍工具.md` §5 第 11 點(壓縮器重排短名)與 `references/序列化與寫入確認軸.md` 之未確認寫入典型形狀、test 之 CRLF／LF 並存工作樹與「停留置於終止步驟之後致偶發紅」,僅使用端回報,本庫未重現(本機無壓縮器與資料庫)。
- e2e 之存疑而未改者(待裁示或待實例):定點重產「版控取回」遇未提交之標準圖改動時可能遺失(`compare-and-regen.md`、`unfixable-values-masking.md`,全量趟另有輪次副本);`selector-pitfalls.md` 之 `page.mouse.click` 技法未提示核心 §4.3 之降級須經使用者同意;`baseline-as-manual.md` 之截圖取景與 `waits-and-sync.md` 之目標帶入視野,措辭有張力(適用情境不同)。
- e2e C7 範例與最小骨架之紅框聯集含尺寸為 0 之目標矩形(與套件 1.0.94 `captureStableWithBox` 同行為):多目標中有一個不顯示時,框被拉到畫面左上,已列回饋,範例未改。
- R12 盤點而未重整(只命中「可以更精簡」):ui §4 第 7、9、10 條之典型錯誤形狀內含像素數字(敘事用,未移);ui 第 15 條全條偏長(四項比對與焦點圈限之解法擠在一段)。
- ui 第 14 條之「`transitionend` 才掛載」未提子元素之事件冒泡、減少動態或無過場時不觸發(列於回饋,未實測)。
- ui 第 16 條之同步發出只核實 wsemi `domDetect` 之 `sync`(技能根所裝版本之原始碼);以其為底之元件庫尺寸指令是否轉傳此選項,技能根未裝該元件庫,未核(條文要求使用端先讀該元件之原始碼)。e2e touch-and-scroll 第 6 點之「慣性捲動」成因為提出端所述,本機 headless shell 看不到放開後之捲動量。
- update-pks 依 R12 盤點而未重整(只命中「可以更精簡」):frontmatter `description` 偏長且「所列之」指代在該欄內無清單;首段、注意事項之沿革與日期;6a〈為何不放命令列引數〉之歷史敘述;6a 之判準與腳本印出之用法重複(內容一致);閉包併用載入圖之內容見於核心、`references/load-graph.md` 與腳本用法三處(內容一致);腳本末行格式之省略;`references/load-graph.md` 檔頭之位置式指向「第 2 條」;6b-g 未連到 `diff-outputs.mjs` 之檔;`_lib.mjs` 與 `self-test.mjs` 檔頭註解未列 `diff-outputs.mjs`;`references/old-set-and-diff.md` 長句。
- command-windows `references/event-log.md` 其餘條目仍是 Windows 10 之實測;轉碼改 node 與 `grep -a`(成因為 `wevtutil` 輸出內含 NUL 位元組,非中文字元)已於 Windows 11 重量並註明。

## 最近一次驗證

鉤子新增輪:`check-skills` errors=0 warnings=0、`count-core` over=0、測試 check-skills 94、install-settings 23、verify-move 50、count-core 23、bash-inline-backtick-guard 164 案 fail=0。以下為各技能前次結果:`check-skills` errors=0 warnings=0(42 技能、224 份 .md);`count-core` over=0;`verify-move`(web-spec、magazine、prototype 三技能,`--base HEAD`,附註記檔,`--refs`)missing=0 stale=0 refs=0(redesign、command-windows 為前次結果,其後未改);工具測試 check-skills 94 案、verify-move 50 案 fail=0(install-settings、count-core 為前次結果,其受測檔未改)。web-spec 之 axe 條件以兩檔之條文區塊在無頭 Chromium 實跑(`file://` 改前不跑、改後跑;模擬之正式站名改前後皆不跑)。全域稿之 `verify-move` 為前次結果。test-e2e 之 `verify-move`(missing=0 noted=45)為前次結果,該技能其後未改。e2e 之 C2、`createServiceManager`、C7 範例與最小骨架以 w-package-tools-e2e 1.0.94 抽出實跑並對拍修前版(服務之保留後占用、他人服務先占、紅框目標缺漏;C10 表格雙擊)。C6 範例碼改貼靜態影格後之逐像素比對(對 1.0.93 之 `captureStable`,4 情境全相同)為前次結果。update-pks 自驗(138 案)與 ai-event 監看程式自驗(12 案)為前次結果,其受測檔其後未改。
