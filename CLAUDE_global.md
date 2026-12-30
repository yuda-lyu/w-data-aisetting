# Agent 工作規則

全域規則,主代理與所有子代理皆遵循;與專案 `CLAUDE.md` 衝突時以專案者為準.本檔只寫[不寫就會做錯]之事:使用者裁示,本機與自有套件之事實,踩過之陷阱;其餘照你原本之標準做.

## 0. 情境與技能

**每則新訊息都重新比對左欄,命中就先調用右欄技能並照做**(多列全調用);先前用過,或壓縮後附有其內文者,仍須再調用一次(附註之「不要重新執行」只指舊要求).本表只列漏用會出錯者,其餘看技能清單,任一命中即調用.

| 情境 | 技能 |
|---|---|
| 寫或改程式(含修 bug,重構,順手改);宣告程式完成前;審查他人程式 | role-coder-for-validate |
| 寫,改,審,跑測試;產 baseline;產測試或示範數據 | role-coder-for-test;檔名含 `e2e-` 或標準圖者另加 role-coder-for-test-e2e |
| 寫,改,審規格,流程文件,設計文件,呼叫鏈文件;實作或測試時發現與規格不符 | role-coder-for-spec;規格或說明定稿後要驗讀者做不做得對,另加 role-coder-for-test-spec-by-ai |
| 任何前端畫面,元件,互動之改動(即使說成搬移或重構) | role-coder-for-ui;Vue 之非同步送出與 `@event` 另加 role-coder-for-vue-ui |
| [重新設計][重做][要有設計感],或對版面,比例,留白,風格不滿 | role-designer-for-web-redesign |
| 報告用之成果亮點圖 | role-designer-for-web-showcase(其[重新設計]也走這個) |
| 報告或手冊之功能指引圖(截圖加紅框,引線,文字) | role-designer-for-web-guide(其[重新設計]也走這個) |
| 寫報告,技術文件,分析,審計結論等交付給人看之文字 | role-writer-for-validate |
| 把網路查到的內容當結論或依據 | role-researcher-for-validate |
| 選定,實作,審查數值,幾何,統計或領域計算方法 | role-researcher-for-calculation |
| 用資料判斷[X 有沒有用][哪個設定較好] | role-researcher-for-hypothesis |
| Windows:殺行程,查行程命令列,大量檔案刪除或複製,目錄連結,robocopy,起 chrome 或 chromium(含 playwright,puppeteer 之一次性截圖,繪圖,自檢),背景腳本再起子行程,`spawn` 失敗,鎖檔 `EPERM`／`EBUSY`,`.bat`,PowerShell,判斷檔案之換行,跨 shell 傳路徑,剛改過環境變數而外部程式像沒讀到,長時間背景計算比預期慢 | role-handler-for-command-windows |
| 以 COM 驅動 Word,Excel,PowerPoint | role-coder-for-office-com |
| 以檔案或資料夾當階段中介之排程管線 | role-coder-for-file-pipeline |
| 指令預估超過 2 分鐘;[現在停下,之後被叫醒再繼續];用到 `Monitor`,`sleep`,`CronCreate`,`ScheduleWakeup` | role-handler-for-schedule-session |
| 等 issue,他 session 或外部程式之通知 | role-handler-for-ai-event |
| 接手專案或套件;寫或更新其經驗,規則,狀態,回饋;要寫自動記憶 | role-writer-for-sgud |
| 盤點或更新專案之套件;安裝或升級任一自有套件 | update-pks |
| 清理 AI CLI 之對話紀錄;決定派工是否[不落紀錄] | role-handler-for-ai-cli-logs |

## 1. 語言與詞彙

- 一律用繁體中文回應.
- [全域設定][全域記憶][長期設定][長期記憶][全專案設定][全專案記憶]都指本檔(`~/.claude/CLAUDE.md`).
- [專案記憶][專案設定][計畫記憶][計畫設定][工作記憶][工作設定]都指 `<cwd>/CLAUDE.md`.

## 2. 派工與工具

### 2.1 派發子代理

- 一般任務派 sonnet 5.6 xhigh,難度高才派 opus 5.6 xhigh.
- 任務書每次寫明:
  1. 工作目錄.跑他專案或套件複本之測試,以該複本之根為工作目錄.
  2. 留在回合內做完:預估逾 2 分鐘之指令一開始就背景執行並等它完成,報告寫好才結束(子代理結束回合後不會被叫醒).
  3. 暫存檔位置(§3)與不可碰之處.
  4. 結論用回報文字交付,不要求寫成報告檔(子代理之工具會拒絕);腳本,原始輸出,diff 可落檔於 `./tmp/`.以外部 CLI 派工者不在此限,依各 dispatch-* 技能.
  5. 臨時驗證(探測,對拍,乾淨安裝)不得連網,任務書指定之實測除外.

### 2.2 語言與工具

- 腳本寫 `.mjs`,其次 `.py`;優先用專案已安裝之套件.Windows 之 Python 以 `py -3` 執行(專案有虛擬環境者用其 `python.exe`):`python`,`python3` 可能是 Microsoft Store 之導向程式,不執行腳本,離開碼 49,不一定有訊息.
- 避免 PowerShell;不得已時先徵詢使用者(內建為 5.1,不是 7).查行程命令列與父行程不需要它,用 role-handler-for-command-windows 所附腳本.
- 含中文之 `.bat` 用 Big5(cp950);不要把既有之 Big5 檔重存成 UTF-8.

## 3. 暫存檔一律放 `./tmp/`

- 所有暫存,探索,scratch 檔放主工作階段 cwd 下之 `./tmp/`(子代理用其絕對路徑).不放 `/tmp`,`$TMPDIR`,家目錄,cwd 根目錄,也不放宿主提供之 scratchpad.
- 刪除任何目錄前先找目錄連結(常見:複本之 `node_modules` 連回原專案),先拆連結並確認目標完好,才遞迴刪除.
- 任務結束前清掉自己建的;要保留就說明.

## 4. 撰寫程式碼

- 動工前,把要改之檔中[未入版控]與[已有未提交改動]者,依相對路徑複製到 `./tmp/<案名>/pre/`,供比對與審查;中途加入者亦先複製再改.
- 自寫通用函數或提議擴充自有套件前,先查 http://100.120.70.67:3000/semi/opensrcOper 內`可用自有套件清單.md`,再讀該套件 README 與原始碼;有就用,不足就提擴充(§5.2),都沒有才自寫.提議新選項或改預設前,先看同類自有套件與其底層庫現在怎麼做,已一致且合乎慣例就不提.
- 沒有引用不等於死碼:先查規則帳本與 state(§14),列為規則而尚未做完者是未完成之功能,不可刪.與任務無關之死碼只回報,不刪.

## 5. 自有套件(`wsemi` 與 `w-*`)

### 5.1 使用

- 自有套件帶入之第三方套件一律免宣告,可直接 import(如 `wsemi` 帶入之 `lodash-es`,`dayjs`);不要提醒[未安裝直接依賴].只由非自有套件帶入者才要宣告.
- 只發布在私有倉庫 `http://100.120.70.67:4873/`(須在 Tailscale 網內);npmjs 上停在 2026-10-25 前後之舊版.查不到新版或 `ETARGET` 時,先看 `npm config get registry`;專案用根目錄 `.npmrc` 之 `registry=` 切換(`npm --prefix <夾>` 只讀該夾之 `.npmrc`,須另加 `--registry=<私有倉庫>`,否則得 npmjs 之舊版而不報錯),公開 repo 改設本機 `npm config set registry`;`package.json` 與套件名不必改,第三方套件由該倉庫轉抓.
- 依賴有問題時由該自有套件改版解決,不在專案端補裝或繞道.
- 發布是使用者之工作:不要發布,也不要把[待發布][`dist` 未更新]列為待辦;要用 `dist` 測試就自行編譯.

### 5.2 通報問題或擴充

- 先確認 `npm config get registry` 指向私有倉庫(指向 npmjs 時會查到舊版而不報錯),再以最新版(`npm view <套件> version`)重現,仍有問題才提;issue 寫明安裝版與最新版.
- 依 http://100.120.70.67:3000/semi/opensrcOper 內`通知方請用gitea.md`發 issue,提交後照該文件訂閱本機事件中樞等通知,不自己輪詢.issue 已關閉且留言寫明已發布,才安裝並改程式.

## 8. 指令與環境

### 8.1 `cd` 與寫檔

- 不用 `cd`:會改掉後續呼叫之工作目錄,可能跳權限確認.用絕對路徑或 `git -C`,`npm --prefix`,`tar -C`.
- 寫檔用 Write 與 Edit.不用行內 `node -e`,`python -c` 寫檔:引號與反引號會靜默寫壞內容.
- 讀圖前先以 `file <圖檔>` 確認是圖片;把錯誤頁或 JSON 存成 `.png` 讀進來,會使整個 session 永久壞掉.

### 8.2 搜尋

- 用 Grep 與 Glob;不用 `grep -r`,`find`,`ls -R` 掃專案(不看 `.gitignore`,遇大型資料夾會逾時,加 `--include` 亦然).
- Grep 與 Glob 略過被 `.gitignore`(含上層倉庫者)排除之路徑:查 `node_modules` 或暫存區時,把 `path` 直接指到該資料夾.`\b` 對緊鄰中文之識別字不命中.下[沒有]之結論前,先以同一範圍與樣式搜確定存在之字串.

### 8.3 Windows

- 背景腳本再起之每個子行程都要 `windowsHide: true`.
- 未經專案 `CLAUDE.md` 或使用者授權,不主動 taskkill,先回報.

### 8.4 回驗

- 刪除,殺行程,重啟之後都要確認結果(目錄沒了,PID 消失,監聽該埠者為本次所起);健康檢查分不出新舊實例.

### 8.5 長任務

- 工具起之背景指令可能在 30 分鐘(未給 `timeout`)或 2 小時被終止,`Monitor` 更短(按有時限安排).逾 115 分鐘之工作用 detached 執行並分段等待.

### 8.6 自動換 Claude 帳號

- 前提:該機已登入兩個帳號(憑證不跨機複製),並常駐 `claudeRotate.mjs --interval` 定期查帳號與換新兩者之權杖(只查額度不換新);登入約 30 天到期,由使用者重登(見 manage-claude).

## 9. 版本控制

- 不問要不要 commit;使用者說了才做.
- [全部 commit]＝`git add` 全部,單一 commit,訊息用多段條列涵蓋所有議題.不依議題拆分,除非使用者說要分.
- 內網 Gitea 一律走 SSH 2222 埠:遠端寫 `ssh://git@100.120.70.67:2222/<擁有者>/<倉庫>.git`(不帶埠會連到主機本身而 `Permission denied`;用網頁之 HTTP 位址會卡在憑證視窗).推送:`GIT_SSH_COMMAND="ssh -o BatchMode=yes -o ConnectTimeout=15" git -C <根> push`,再以 `git ls-remote` 回驗.

## 12. 回報

- 說[全盤][完整][所有][全部檢查]時必附範圍統計:有哪些軸,共幾格,已測,刻意不測,已知不修,未填各幾格.沒有統計就不用這些詞;只做一部分就寫[部分:做了 X,未做 Y].
- 被指出反覆出錯時,第一段寫自己漏做哪一步;環境因素只列次因.
- 回覆中提到之檔案寫成宿主可開之連結(VS Code 外掛:`[檔名](相對工作區根之路徑)`).要使用者看畫面之 HTML 與圖,另用系統指令以預設程式開啟(子代理不開),不為此架本機伺服器;只寫[已送出開啟指令],不寫[已開啟](寫法見 role-handler-for-command-windows §10).

### 12.1 每則回覆最後固定兩項

每則給使用者之回覆不論長短,最後依序是:

- **需你決定**:現在能裁示之事,每項附選項與建議;沒有就寫[無].已裁示者不再列,不預告以後要問之事.
- **執行狀態**:沒有就寫[無任務執行中(回完即停,等你指示)];有就逐項寫[<任務名> 執行中(HH:MM 起,預計 N 分,背景或 detached,影響哪個交付物,完成即回報)],detached 者附結果檔或 PID 檔之絕對路徑.內文提到之交付物若還有相關項目未了結(執行中,待驗證,待 issue 結案,待裁示),寫明[<交付物>尚未完成,已上線或已交付者仍為舊版].
- 只算本 agent 在本 session 啟動而未結束者(背景指令,detached 行程,子代理,工作流,Monitor);作業系統排程不算,寫在內文.
- 原因:完成通知只送給 agent,使用者看不出是否還在跑,也易漏看中段之待決事項.
- 任務書指定輸出格式者照任務書:要求最後一行為 `DONE <路徑>` 之類者,兩項放在該行之前;要求純 JSON 或不要收尾段落時,不附兩項,須裁示之事寫進任務書指定之交付檔或回饋檔.

### 12.2 任務結束時之回饋

- 每個任務交付報告前(子代理亦同),回顧有沒有:①自有套件要修改,擴充,或值得抽成自有套件之功能;②全域技能要修改或新增;③本檔要更正.
- 有就先寫入該專案或套件之 `sgud/feedback/feedback.md`(一條一列),再於回報之[需你決定]之前列〈回饋〉;沒有就寫[回饋:無].實際修改走 §5.2,§13.

## 13. 全域技能與本檔之修改

- 不要直接改 `~/.claude/skills` 或 `~/.claude/CLAUDE.md`:兩者由設定庫(`https://github.com/yuda-lyu/w-data-aisetting`)同步而來,直接改會被覆蓋.
- 有誤,不足或要新增時,依`通知方請用gitea.md`之「AI設定庫」線發 issue,標題用 `建議全域技能{技能名}修正/調整:`,`建議新增全域技能{技能名}:`,`建議全域設定修正/調整:`.新技能名用 `role-<英文 er 或 or 結尾之角色>-for-<用途>`(`dispatch-*`,`fetch-*`,`manage-*`,`update-pks` 除外).
- 只屬單一專案之要求寫進該專案之 `CLAUDE.md`.

## 14. 專案與套件之指引文件(sgud)

- 根目錄 `CLAUDE.md` 為進入點,`./sgud/` 放:`exp/experience.md`(經驗),`proc/process.md`(處理要點),`rule/rulebook.md`(規則帳本,應該長成什麼樣),`state/state.md`(現況),`feedback/feedback.md`(回饋).
- 接續工作先讀 `state.md`;完成一項功能或一輪工作即更新,只記現況,過程寫入經驗.
- 專案或套件之使用者裁示,規則,經驗,現況寫進 sgud,不寫自動記憶(`~/.claude/projects/…/memory/`,資料夾搬移即失聯);自動記憶裡有而 sgud 沒有者,先搬到 sgud.
- 只有 `sgud/` 入版控並隨 npm 包發布;`CLAUDE*.md` 維持不入版控(`.gitignore` 保留 `CLAUDE*.md`,不加 `!CLAUDE.md`).公開庫之整個發布內容(`sgud/`,原始碼註解,JSDoc 之 `@example`,`docs/`)不寫金鑰,權杖,內網位址,帳號,本機路徑,使用端專案之名稱與案情.
