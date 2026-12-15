# 四個 dispatch-* 技能共用段落（單一來源）

本檔為 dispatch-claude、dispatch-codex、dispatch-antigravity、dispatch-opencode **四個 dispatch-* 技能共用之單一來源；改此檔即四家同時生效**（安裝時整個 `skills/` 目錄一併複製，跨技能連結不會斷）。各家 SKILL.md 保留同名節標題（他處以節名引用），節內只留一句核心規則、本檔連結與該家特有之差異；各家 SKILL.md 之「本家補充」「本家差異」優先於本檔通則。

**轉接器函數對照**（下文以 `<轉接器函數>` 表示）：

| 技能 | 轉接器函數 |
|---|---|
| dispatch-claude | `dispatchClaude` |
| dispatch-codex | `dispatchCodex` |
| dispatch-antigravity（agy） | `dispatchAntigravity` |
| dispatch-opencode | `dispatchOpencode` |

節目錄：〈套件裝在哪〉、〈第四層權限〉、〈逾時與等待〉（含〈為何不能在工具呼叫裡直接等〉、〈執行步驟〉、〈逾時分層〉）、〈表以外的細節一律查原始碼〉、〈派什麼、怎麼驗收〉、〈安裝檢查〉。

## 套件裝在哪：技能目錄的上一層，不要自己另裝

`w-dispatch-ai` 與其相依（`wsemi` 等）統一裝在**技能根目錄自己的 `node_modules`**——也就是**本技能目錄的上一層**（技能根有自己的 `package.json` 管這些相依），一般是 `~/.claude/skills/node_modules/`。

```javascript
import { createRequire } from 'module';
import path from 'path';

//技能根＝本技能目錄的上一層（本技能目錄之絕對路徑由載入本技能時取得）
const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..');
const req = createRequire(import.meta.url);
const wda = req(path.join(skillsRoot, 'node_modules', 'w-dispatch-ai'));
//取回的就是預設匯出物件本身（不會再包一層 default）：wda.KINDS／wda.<轉接器函數>／wda.budgetFor 直接可用
```

**三條鐵則**：

- **不要在專案裡 `npm install w-dispatch-ai`**。專案若另有一份，`import 'w-dispatch-ai'` 會優先解析到專案那份（通常較舊），**使用者更新技能根的版本就永遠傳不到你這裡**——他以為在測新版，你實際跑的是另一份。
- **找不到就回報使用者**（請他到技能根 `npm i`）。不要自己找地方安裝，也不要改用其他路徑硬湊。
- **查版本要指名路徑**：直接下 `npm ls w-dispatch-ai` 或 `require.resolve('w-dispatch-ai')` 都是**從當前專案解析**，看到的可能是別份。要確認真正被載入的那一份，讀 `<技能根>/node_modules/w-dispatch-ai/package.json` 的 `version`。

## 第四層權限：提示詞前綴（走工作流時預設禁止寫檔）

`w-dispatch-ai` 的工作流層（`dispatchAiWkf` 之 `callAi`／`runFanout`／`runRolePipeline`／`runFanoutPipeline`）**預設會在提示詞前掛上 `NO_SIDE_EFFECT`**，其內文明寫「禁止建立、修改或刪除任何檔案…任何寫入磁碟的動作都不會被採用」（唯讀查閱不在此限）。

**要落檔就必須顯式關閉**：傳 `promptPrefix: ''`。注意**只有空字串才算關閉**，傳 `null`／`undefined`／省略都會回退成掛上。直接呼叫 `<轉接器函數>()` 不受影響——該前綴只在工作流層自動掛。

（權限共有四層，前三層在你手上、第四層在套件手上；各家前三層之內容與「後果」之症狀不同，見各家 SKILL.md 本節。）

## 逾時與等待：正式派工一律 4 小時，以 detached 行程執行

**轉接器預設 300000（5 分鐘）遠遠不夠**：審計要把模組讀完、複審要逐格核對、寫測試還得把測試跑起來，單次派工超過 1 小時已是常態。被逾時砍掉時 token 早就燒完卻拿不到任何結果——**逾時砍掉的不是等待時間，是整批已經付過錢的工作**，重派還要再付一次。

**正式派工一律 `timeoutMs: 14_400_000`（4 小時）。逾時是上限不是固定等待**——提早做完就提早回，給大不吃虧；給小才會兩頭空。適用於所有正式派工：審計、複審、調查、寫測試、跑測試、多檔重構、產長報告，以及任何要求逐項核對者。**唯一例外是能力探測與單問一句**：維持 1–3 分鐘、前景執行——探測本來就要快失敗。

### 為何不能在工具呼叫裡直接等

Claude Code 對每一種工具呼叫都有時限，到期即終止整個行程，`timeoutMs` 給多大都沒用：

| 呼叫方式 | 預設 | 上限 |
|---|---|---|
| Bash 前景 | 120000（2 分鐘） | 600000（10 分鐘） |
| Bash `run_in_background: true` | 1800000（30 分鐘） | 7200000（2 小時） |
| `Monitor` | 300000（5 分鐘） | 1800000（30 分鐘） |

2026-10-03 實測：`run_in_background` 設 `timeout: 60000` 的指令於 60 秒整被終止、沒給 `timeout` 的指令於 30 分鐘整被終止（通知皆為 stopped after reaching its background time limit）；同日以 `nohup … &` 自前景 Bash 啟動的 node 行程，在該次工具呼叫結束後照常跑完並寫出結果檔。所以 4 小時派工必須**脫離工具呼叫**：派工腳本以 detached 行程執行、過程與結果落檔，等待則用背景指令分段進行。

### 執行步驟（正式派工一律照做）

**通用機制之單一來源是 skill[role-handler-for-schedule-session]〈配方 E〉**（該技能 §6.2，檔案 [role-handler-for-schedule-session/SKILL.md](../../role-handler-for-schedule-session/SKILL.md)）：以 detached 啟動（前景 Bash `nohup`、PID 檔）、**啟動前刪上一輪之 `result.json` 與 `node.pid` 並回驗不存在**、分段等待之指令（背景 Bash，`timeout` 明給 `7200000`，每段至多 6900 秒）、`DONE`／`STILL-RUNNING`／`CRASHED` 之通用處置、換 session 後之接手、中止之 `taskkill`，指令與理由皆依該處，本檔與各家 SKILL.md 不再重述。本節其餘只列派工特有者；`<工作腳本>` 即步驟 1 之 `./tmp/<案名>/dispatch.mjs`。

**步驟 1：寫派工腳本**（各家範本在其 SKILL.md 之本節）：提示詞先寫進 `./tmp/<案名>/prompt.md`，再寫 `./tmp/<案名>/dispatch.mjs`。腳本須：①開頭寫 `./tmp/<案名>/node.pid`（`process.pid`；步驟 3 判斷存活、中止時樹狀終止都靠它）；②以 `try`／`catch` 包住呼叫，例外也寫成結果；③結束時不論成敗寫 `./tmp/<案名>/result.json`；④掛 `onStdout` 邊跑邊落檔（`stdout.log`）——失敗結果只留 500 字元，過程靠這份，被砍時才不會什麼都不剩。

走遞補鏈或工作流時，同樣用這支腳本包住整個呼叫（把 `<轉接器函數>` 換成 `dispatchAiFallback` 或工作流函數），步驟 2、3 不變。

**步驟 2：以 detached 啟動**（配方 E 之①）：用前景 Bash 執行，立即返回；**不要**用 `run_in_background` 跑派工本身，那會讓它受〈為何不能在工具呼叫裡直接等〉之時限約束。啟動前先刪上一輪之 `result.json`、`node.pid` 並回驗不存在，理由見配方 E（舊 `result.json` 使步驟 3 立即回 `DONE`、舊 `node.pid` 使存活判斷看到舊 PID）；刪除由 agent 於啟動前做，不放在 `dispatch.mjs` 開頭。

**步驟 3：分段等待**（配方 E 之②）：用背景 Bash，`timeout` 必須明給 `7200000`（不給就是 30 分鐘）；迴圈在第 6900 秒自行結束，趕在上限之前回報。

通知回來後依輸出的第一個字處置（通用處置依配方 E，派工特有者如下）：

| 輸出 | 意義 | 處置 |
|---|---|---|
| `DONE` | `result.json` 已寫出 | 讀它，**再驗產物**——exit 0 與非空輸出都不是成功判準（各家補充之判準見其 SKILL.md〈權限〉類之節；codex 為〈沙箱與網路〉） |
| `STILL-RUNNING` | 本段到期，派工仍在跑 | 原指令重掛下一段。累計超過派工應有的最長總時長（單次嘗試為 4 小時；遞補鏈與工作流依〈逾時分層〉之公式）仍未結束，才視為異常回報 |
| `CRASHED` | 行程已結束卻沒有 `result.json`（被外力終止、機器休眠、node 崩潰） | 讀 `run.log` 與 `stdout.log` 找原因；**找到原因前不要重派** |

**session 中斷或重開後**：派工照跑，不受影響（2026-10-03 實測：由 `claude -p` 的 Bash 工具以 `nohup` 啟動的行程，在該 `claude` 行程結束後照常跑完）；只有機器重開會中斷它。接手時先看 `./tmp/<案名>/`：有 `result.json` → 直接驗收；沒有、但 `node.pid` 的行程仍存活 → 重掛步驟 3；兩者皆無才考慮重派。**不要因為換了 session 就重派**——那正是浪費 token 的主因。

**中止**：依配方 E（Windows 用 `cmd //c "taskkill /F /T /PID <node.pid 之值>"`，`/T` 連同 CLI 子行程一起結束；中止前先徵詢使用者）；其他平台以 `kill` 終止該 PID 及其子行程。

### 逾時分層：五層都要放行

**任一層先到就被截斷**（套件 README 之「Timeout 總覽」明訂②④⑤的數值須嚴格遞增）：

| 層 | 誰在殺 | 預設 | 正式派工怎麼設 |
|---|---|---|---|
| ①呼叫端（Claude Code 的工具呼叫時限） | harness 終止整個行程 | 見〈為何不能在工具呼叫裡直接等〉之表，最長 2 小時 | 派工照〈執行步驟〉detached 執行，此層即不作用；只有等待受它約束，所以等待要分段 |
| ②轉接器 `timeoutMs`（單次嘗試） | 逾時終止程序樹 | 300000 | `14_400_000`（須為 1～2147483647 之整數或其十進位數字字串；其餘〔0、負數、小數、超過 2147483647、`Infinity`、`'0x10'`、包裝物件〕視為未給而用預設 300000，不夾上限、不報錯，1.0.92 起；`14_400_000` 在範圍內） |
| ③CLI 自身內層逾時 | （各家不同） | （各家不同） | 見各家 SKILL.md〈逾時分層〉之第③層列：claude、codex、opencode 之 CLI 皆**沒有**此類旗標，agy 有 `--print-timeout` |
| ④單一名額之遞補鏈 `budgetMs` | 預算用盡即停止遞補 | `null`（不限） | 要嘛不給，要嘛 ≥ `鏈組數 K × 14_400_000 ＋ 600_000`（須大於 `minAttemptMs`，恰等於時首次即 `budget-out`）；給小了會把第②層壓下去（agy 另含第③層，見其 SKILL.md） |
| ⑤工作流總時長 | 無獨立參數，由結構推導 | 無（刻意） | `runRolePipeline` 最壞 ≈ M×K×`timeoutMs`。K=4、M=3 配 4 小時就是 **48 小時**——先算再決定要不要拆階段 |

**最常見的假象**：`timeoutMs` 明明給了 4 小時，派工卻在 2 分鐘、10 分鐘、30 分鐘或 2 小時整斷掉——全是第①層砍的：派工掛在前景，或掛在 `run_in_background` 上（沒給 `timeout` 是 30 分鐘，給滿也只有 2 小時）。**只改 `timeoutMs` 沒用，派工一定要照〈執行步驟〉detached 執行**。

**單次派工還會乘上去的**：`timeoutMs` 是**每次嘗試**的上限，不是總時長；自訂 `validate` 的等待也算在同一次嘗試內（`src/runExecCli.mjs`）。`maxRetries: N`（N 須為 0～4294967295 之整數或其十進位數字字串；`Infinity`、`'0x10'`、小數、負數、超過上限視為未給＝0，1.0.109 起）時總時長約 `timeoutMs × (1+N)`，再加重試間隔（`retryDelayMs` 預設 5000，實際間隔為 `retryDelayMs × 已嘗試次數`、單次上限 15000）；**`TIMEOUT` 會被重試，每次耗滿 `timeoutMs`**；1.0.86 起有 `budgetMs` 時，每次重試之逾時以剩餘預算封頂、剩餘不足 `minAttemptMs` 即不再重試（1.0.85 以前不受 `budgetMs` 約束）。不重試、立即中止的只有確定性失敗：`ENOENT`（命令不存在、不存在的 `.cmd`／`.bat`、npm shim 的入口檔缺失）、exit code 2（參數錯誤）、`cwd` 不存在，以及子進程根本起不來的同步錯誤（命令列過長、權限不足、非有效執行檔、參數含空字元；這類結果 `code` 為 `null`、`errorType` 為 `spawn`）。

**走遞補鏈或工作流時，三個值必須成套設，缺一即壞**（以下皆為 `w-dispatch-ai/src/dispatchAiFallback.mjs` 之實際行為）：

```javascript
{ timeoutMs: 14_400_000, minAttemptMs: 14_400_000, budgetMs: K * 14_400_000 + 600_000 }  // K＝遞補鏈之組數；＋600_000 為餘裕：budgetMs 須大於 minAttemptMs(w-dispatch-ai 1.0.143 README 第 121 條⑦)
```

選項表（`budgetMs`、`minAttemptMs`、`shouldStop` 三列四家相同〔agy 之 `budgetMs` 列另有附註，見其 SKILL.md〕；`cooldownMs`、`coolDetect`、`spawnGate`、`quotaGate` 因各家不同，列在各家 SKILL.md 本節）：

| 選項 | 預設 | 實際行為與陷阱 |
|---|---|---|
| `budgetMs` | `null`（不限） | 有給時**每次嘗試的逾時被壓成 `min(timeoutMs, 剩餘預算)`**；給得比 `timeoutMs` 小，4 小時等於白設；1.0.86 起 `0` 與負數為「已無時間」（不送出、回 `budget`），小數取整；被預算封頂而逾時之嘗試回 `budget`（事件 `budget-cut`），不記冷卻、不計連敗 |
| `minAttemptMs` | 20000 | **只有給了 `budgetMs` 才作用**。與 `timeoutMs` 同值時，第一家跑完剩餘必然不足 → 第二家永遠不開工；若 `budgetMs` 又給小了，**連第一次嘗試都不會發生**，直接回 `budget exhausted`（`errorType: 'budget'`），極易被誤讀成「額度用完」。1.0.109 起：呼叫端另給 `spawnGate.minAttemptMs` 時，取兩來源有效（正整數）值之**較大者**，守門與暫時性重試之預算判斷同一規則（小數如 `1500.5` 現視為無效） |
| `shouldStop` | 無 | 4 小時派工中途要止損的唯一手段：於每次嘗試之間，**以及 `spawnGate` 守門等待中**檢查，回 `ABORTED`／`errorType: 'aborted'`。它不會中斷進行中的那一次嘗試（守門等待尚未 spawn，所以可中止）；同為**同步契約**，回傳 Promise 視同 `false`（等於從不止損）。1.0.109 起：呼叫端另給 `spawnGate.shouldStop` 時兩來源以「**或**」合併（任一回傳恰為 `true` 即中止） |

**`budgetFor()` 有陷阱，不要照抄**：它**只累加條目自己的 `timeoutMs`**，讀不到你寫在 opt／`defaults` 的那一個；而套件內建的 providers 條目**刻意不帶 `timeoutMs`**，所以 `budgetFor(內建條目)` 恆為「條目數 × 300000」（1.0.53 內建 21 條就是 105 分鐘）——比你的 4 小時還小，反而把它壓下去。要用它就得先把 `timeoutMs: 14_400_000` 逐條寫進每個條目，否則直接寫 `K × 14_400_000`。（opencode 之版本另有補充，見其 SKILL.md。）

**工作流層的覆寫順序**（細者覆蓋粗者）：`dispatchAiWkf` 的 `defaults` → 各工作流 `callOpt` → 階段／名額規格 → provider 條目。把 4 小時寫在 `defaults`、而某條目自帶較小的 `timeoutMs` 時，**條目會贏**。另外 1.0.49 起呼叫層的 `validate`（含寫在 `defaults` 者）會與工作流的 `parse`／`check` **取交集**，兩者皆過才算過——此前被靜默忽略，舊設定升版後可能開始擋下回覆而換家。

**與套件內建規劃的關係**：`w-dispatch-ai/src/providers.mjs` 檔頭的 timeout 規劃以「單一 AI 工作約 15 分鐘」估出 `timeoutMs: 1_200_000`，那是一般複雜任務的估法；**正式派工以本節的 4 小時為準**，不要照抄 20 分鐘把它調回去。套件內部四層（②～⑤）的權威整合說明在套件 README 的「Timeout 總覽」一節；第①層是呼叫端的事，README 不涵蓋。

**被砍時要保住已完成的部分**：失敗結果的 `stdout` 只會留 500 字元（`wsemi/src/execCli.mjs`；驗證失敗者同，見 `src/runExecCli.mjs`），所以正式派工一律掛 `onStdout` 邊跑邊落檔——〈執行步驟〉的範本已寫入 `stdout.log`，不要拿掉，否則被砍就真的什麼都不剩。（有金鑰時 `onStdout` 收到已遮蔽文字等補充，依各家 SKILL.md。）

## 表以外的細節一律查原始碼（當前安裝版）

原始碼就在**技能根的 `node_modules/w-dispatch-ai/src/`**（見「套件裝在哪」一節）。**不要用 `npm ls` 或 `require.resolve` 查**——那兩者從當前專案解析，可能指到另一份。

各家「想知道／讀哪個檔」之對照表在各家 SKILL.md 本節（四家相同之列：「有哪些 kind、何時用 CLI 類何時用 REST 類」→ `src/adapters.mjs` 檔頭；「提示詞層之防寫前綴」→ `src/wkf/noSideEffectPrefix.mjs` 與 `src/wkf/callAiWithFallback.mjs`）。

## 派什麼、怎麼驗收：審計／複審／規劃審核類派工先審表，再審方案

本節是把設計複審、架構審查、規劃審核派給任何對象時「派什麼、怎麼驗收」。所稱「表」是輸入空間表：先列軸，每軸成員以 grep 自系統取得，軸與軸做笛卡兒積，每格填「現況／應然／處置」，建法見 skill[role-coder-for-validate]〈Step 1〉。

- **被派對象必須能自行讀檔**：不能讀檔就不是獨立審查，先解決讀檔（見各家 SKILL.md 之〈權限：先定能力下限，再往下收斂〉；codex 為〈靜默失敗警語〉與〈沙箱與網路：先定能力下限，再往下收斂〉），不得改成把檔案內容貼進提示詞充數。派長任務前先以「讀某檔並原文引用第 N 行」做最小探測；`validate` 須要求回覆引用指定內容，不只驗非空。
- **同一份外審提示詞派給不同家時，讀檔方式依各家種類分開寫**：codex 讀檔即執行 shell，明示「可用唯讀之查檔與搜尋指令、不得修改」（可用之讀法見 dispatch-codex），不寫「不能執行指令」；opencode 唯讀條目（`bash: ask`）勿用 shell，列目錄用 Glob、讀檔用 Read、搜內容用 Grep（模型自行呼叫 shell 會被 `ask` 自動拒絕，整段工作階段即結束）；Claude 之唯讀靠 `--tools` 白名單。各家細節見其 SKILL.md 之〈權限〉或〈提示詞之限制句〉。
- **審查副本與輸出夾分開**：各審查者之輸出寫在審查副本之外；審查副本避開正在跑變異（就地改寫原始碼）之工作樹，免後一位審查者讀到前一位之結論或變異碼（變異期間之讀寫限制見 skill[role-coder-for-test] 之 `mutation.md` 第 11 點）；**唯讀不擋讀取**，副本須排除被 git 忽略之本機設定檔（如 `.env`，可能含金鑰），以只含追蹤檔之方式建立（如 `git archive`）。
- **審查輸出夾於下一輪派工前整夾封存（改名或複製），不得清空後重建**：上一輪之原始報告、比對紀錄與探測檔隨清夾而遺失，只能憑對話脈絡重寫發現清單（僅還原轉述，不還原原文）。
- **審查提示詞轉述規格（跨套件規格、需求條文）時，逐字引條文、不改寫摘要**：摘要會移動規格之界線，審查者據以把合規之行為判為缺陷，浪費一輪核對。典型錯誤形狀：規格寫「整數類限安全整數、實數類只要有限」，提示詞摘成「超出安全整數之整數無效」，審查者把「實數接受大於安全整數之有限數」判為缺陷。
- **任務書依檔類列出不得讀取、不得印出之檔，並給不必讀檔之替代，再以機制擋**：列檔類（使用者層級之套件管理設定檔〔含倉庫之認證權杖〕、`.env`、各 CLI 之憑證檔）而不貼其內容；替代給指令（如以 `npm config get registry` 查倉庫位址，不讀設定檔）。只靠提示詞之禁令是一層：另以守門 hook 或沙箱封住這些路徑，收回後檢查工具呼叫紀錄有無讀過這類路徑。why：被派對象讀檔即跑 shell，「確認設定」時可能整檔讀入，權杖隨即進其日誌與回報。
- **要求審查者每核對完一項即輸出該條發現**，不留到最後一次交出；額度中途用盡時仍有產出可收。
- **複審的價值在找出我漏掉的格**，不在評價我已列的方案——方案再好也補不了輸入空間的漏格。提示詞必依序要求：①挑戰表的完整性（缺軸、缺格、格內現況不屬實者，附 `file:line`）；②審對標（同類成熟產品之作法與本系統之差異）與對稱性（同型元素之規則是否一致）；③最後才審方案與步驟。
- **讀到不可辨識之內容時要標明，不得臆測**：提示詞須要求被派對象遇到亂碼、替換字元（U+FFFD）或無法解碼之中文註解時，明寫「該處不可讀」，不補寫、不臆測引用；收回後把回覆中之引用與原文逐字比對，不符者先查該次工具輸出是否已失真（如 codex 之 `commands[].output`），再判斷是讀檔失真或模型引用出錯。
- **表還沒建好就先建表，不派工**：沒有表就派人審方案，等於把漏格帶進實作。
- **收回後逐格核對原始碼**（`file:line`）才採納，不整批接受，也不整批駁回；採納／駁回逐條附理由。
- **自審的表一定有洞**：曾有一張自認完整的互動矩陣，交外部複審後仍被找出 30 格缺口，且全部屬實。所以派工不是「請你確認我對」，是「請你找我漏的格」；自己檢查過也不能跳過複審。

## 安裝檢查

`w-dispatch-ai` 裝在技能根、由使用者統籌更新（見「套件裝在哪」），**不要在專案裡 `npm install w-dispatch-ai`**。

各家 CLI 本身之安裝與版本檢查指令，以及各次查核紀錄，見各家 SKILL.md 本節與其 `references/<家>-check-history.md`。
