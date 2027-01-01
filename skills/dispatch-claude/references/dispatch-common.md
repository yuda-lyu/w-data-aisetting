# 四個 dispatch-* 技能共用段落

dispatch-claude、dispatch-codex、dispatch-antigravity、dispatch-opencode 共用；改此檔即四家同時生效。各家 SKILL.md 已有完成一次派工所需的內容，本檔是細節；兩者不同時以各家 SKILL.md 為準。長 session 或脈絡壓縮之後，派工前重讀該家 SKILL.md：條目 id 與預設模型常改。

下文 `<轉接器函數>` 依序為 `dispatchClaude`、`dispatchCodex`、`dispatchAntigravity`、`dispatchOpencode`。「套件 README」指 `<技能根>/node_modules/w-dispatch-ai/README.md`，很長，以標題搜尋，不整份讀。

## 套件裝在哪

`w-dispatch-ai` 裝在技能根（本技能目錄的上一層，一般是 `~/.claude/skills/`）自己的 `node_modules`，由使用者統一更新。

```javascript
import { createRequire } from 'module';
import path from 'path';
const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..');
const wda = createRequire(import.meta.url)(path.join(skillsRoot, 'node_modules', 'w-dispatch-ai'));   //取回即預設匯出物件，沒有具名匯出
```

- 不在專案裡 `npm install w-dispatch-ai`，也不寫 `import 'w-dispatch-ai'`：專案那份會優先被解析到，使用者在技能根更新的版本就傳不到派工腳本。
- 找不到就請使用者到技能根 `npm i`，不自己找地方安裝。
- 查版本讀 `<技能根>/node_modules/w-dispatch-ai/package.json`；`npm ls`、`require.resolve` 從當前專案解析，看到的可能是別份。

## 第四層權限：提示詞前綴（走工作流時預設禁止寫檔）

工作流層（`dispatchAiWkf` 之 `callAi`、`runFanout`、`runRolePipeline`、`runFanoutPipeline`）會自動在提示詞前加一段「禁止建立、修改或刪除任何檔案」。CLI 權限開滿，模型仍照這段不寫檔，離開碼 0、回覆正常、檔案一個都沒有。

要落檔就傳 `promptPrefix: ''`；只有空字串算關閉，`null`、`undefined`、省略都會加上。直接呼叫 `<轉接器函數>()` 與 `dispatchAiFallback()` 不受影響。

## 逾時與等待：正式派工一律 4 小時，以 detached 行程執行

正式派工（審計、複審、調查、寫測試、跑測試、重構、長報告）一律 `timeoutMs: 14_400_000`。轉接器預設只有 300000（5 分鐘），被砍時 token 已花掉而沒有結果。逾時是上限，提早做完就提早回。例外只有能力探測與單問一句：1～3 分鐘、前景執行。

### 為何不能在工具呼叫裡直接等

Claude Code 的工具呼叫有自己的時限，與 `timeoutMs` 無關。到期可能終止整個行程，也可能轉到背景續跑，因版本與 session 而異，所以一律當作會被終止來安排：

| 呼叫方式 | 預設 | 上限 |
|---|---|---|
| Bash 前景 | 2 分鐘 | 10 分鐘 |
| Bash `run_in_background: true` | 30 分鐘 | 2 小時 |
| `Monitor` | 5 分鐘 | 30 分鐘 |

派工在 2 分鐘、10 分鐘、30 分鐘或 2 小時整斷掉，就是掛在工具呼叫上了，改 `timeoutMs` 沒有用。

### 執行步驟（正式派工一律照做）

指令與派工腳本範本在各家 SKILL.md 的同名節；通用機制（detached、分段等待）之來源為 skill[role-handler-for-schedule-session]〈配方 E〉。走遞補鏈或工作流時用同一支腳本，把 `<轉接器函數>` 換成 `dispatchAiFallback` 或工作流函數。

派工腳本要做到四件事：開頭寫 `node.pid`；以 `try`／`catch` 包住呼叫；不論成敗寫 `result.json`；掛 `onStdout` 邊跑邊寫 `stdout.log`（失敗結果的 `stdout` 只留 500 字元）。

等待指令回報後：

| 輸出 | 處置 |
|---|---|
| `DONE` | 讀 `result.json`，再驗產物；離開碼 0 與非空輸出都不代表做了事 |
| `STILL-RUNNING` | 原指令重掛下一段；累計超過最長總時長（單次 4 小時；遞補鏈與工作流依〈逾時分層〉）才當異常 |
| `CRASHED` | 行程已不在而沒有 `result.json`：讀 `run.log`、`stdout.log` 找原因，找到前不重派 |

- 換了 session：先看 `./tmp/<案名>/`。有 `result.json` 就驗收；沒有但 `node.pid` 的行程還在就重掛等待；兩者皆無才考慮重派。
- 中止先徵詢使用者，再以 `cmd //c "taskkill /F /T /PID <node.pid 之值>"` 連 CLI 子行程一起結束。

### 逾時分層：五層都要放行

任一層先到就被截斷：

| 層 | 預設 | 正式派工怎麼設 |
|---|---|---|
| ①Claude Code 工具呼叫時限 | 見上表 | detached 執行即不作用 |
| ②轉接器 `timeoutMs`（每次嘗試） | 300000 | `14_400_000`；須為 1～2147483647 之整數，其他值不報錯而用預設 |
| ③CLI 自身 | 只有 agy 有（`--print-timeout`） | 見 dispatch-antigravity |
| ④遞補鏈 `budgetMs` | 不限 | 不給；或與下列兩值成套給 |
| ⑤工作流總時長 | 無參數 | `runRolePipeline` 最壞約 M×K×`timeoutMs`（M 階段、K 組條目），先算再決定要不要拆 |

`dispatchAiFallback` 或工作流要限總時長時，三個值一起給（K＝遞補鏈之條目組數）：

```javascript
{ timeoutMs: 14_400_000, minAttemptMs: 14_400_000, budgetMs: K * 14_400_000 + 600_000 }
```

- `budgetMs` 會把每次嘗試壓成 `min(timeoutMs, 剩餘預算)`，給小了 4 小時就白設；等於 `minAttemptMs` 時第一家也開不了工，回 `errorType: 'budget'`，容易被誤認成額度用完，所以要加 10 分鐘餘裕。
- `budgetFor()` 只加總條目自己的 `timeoutMs`，內建條目沒有帶，算出來是「條目數 × 5 分鐘」；不要拿它算 4 小時派工。
- 條目自帶的 `timeoutMs` 蓋過 `defaults` 與 `callOpt`。
- `maxRetries: N` 使總時長變成約 `timeoutMs × (1+N)`，逾時也會重試；正式派工維持預設 0。
- `shouldStop`、`coolDetect` 須為同步函數，回傳 Promise 等於沒有作用。`shouldStop` 只在兩次嘗試之間檢查，不中斷進行中的那一次。
- 條目換金鑰等於從頭重跑：會寫檔的任務只給一把金鑰，否則後一把在已被改過的環境重做。
- `cooldownMs`、`spawnGate`、`quotaGate` 等選項與失敗分流，見套件 README〈Timeout 總覽〉〈CLI spawn 守門〉〈Options for dispatchAiFallback〉。

## 表以外的細節一律查原始碼（當前安裝版）

選項、錯誤分類、內建條目不確定時，讀 `<技能根>/node_modules/w-dispatch-ai/src/`，檔頭註解即實測紀錄；與技能不同時以原始碼為準，並回報技能要修。

| 想知道 | 讀哪個檔 |
|---|---|
| 轉接器選項、固定旗標與順序 | `dispatchClaude.mjs`、`dispatchCodex.mjs`、`dispatchAntigravity.mjs`、`dispatchOpencode.mjs` |
| 內建條目（模型、強度、權限鎖） | `providers.mjs` |
| 何時用 CLI、何時用 REST | `adapters.mjs` 檔頭（只看這次呼叫需不需要工具） |
| `errorType`、`failureKind` 之值與判準 | `getErrorType.mjs`、`failureKind.mjs` 檔頭 |
| 遞補、冷卻、金鑰輪替 | `dispatchAiFallback.mjs` 檔頭 |
| 額度門檻與守門 | `subQuotaGate.mjs`、`cliSpawnGate.mjs` 檔頭 |
| 工作流之防寫前綴 | `wkf/noSideEffectPrefix.mjs`、`wkf/callAiWithFallback.mjs` |

## 派什麼、怎麼驗收：審計／複審／規劃審核類派工先審表，再審方案

「表」是輸入空間表（軸 × 軸，每格寫現況、應然、處置），建法見 skill[role-coder-for-validate]〈Step 1〉。

**派工前**

- 表還沒建好就先建表，不派工；沒有表就派人審方案，等於把漏格帶進實作。
- 被派對象自己讀檔，不把檔案內容貼進提示詞；`validate` 要求回覆引用指定內容，不只驗非空。
- 審查副本只放版控追蹤之檔（如 `git archive`），`.env` 等本機設定不進副本；審查者的輸出寫在副本之外，上一輪的輸出夾先封存，免得讀到別人的結論。
- 待審行為取決於某個依賴（引擎、框架包裝層）時，把該依賴的 `src/` 與 `package.json` 另放入審查副本，並在提示詞寫明位置；否則相關發現只能標為推測。

**提示詞**

- 依序要求：①找表的缺軸、缺格、現況不屬實的格，附 `file:line`；②對標同類成熟產品之作法、檢查同型元素之規則是否一致；③最後才審方案。
- 限制句依各家分開寫：codex 讀檔就是跑 shell，寫「可用唯讀查檔與搜尋指令，不得修改」，不寫「不能執行指令」；opencode 唯讀條目寫「不用 shell，列目錄用 Glob、讀檔用 Read、搜尋用 Grep」（呼叫 shell 會被自動拒絕而整段結束）；claude 靠 `--tools` 白名單。
- 列出不得讀取、不得印出的檔類（使用者層級之套件管理設定檔、`.env`、各 CLI 之憑證檔），並給不必讀檔的替代指令（如 `npm config get registry`）；另以守門 hook 或沙箱封住，收回後查工具呼叫紀錄有沒有讀過。
- 要求「不得連網」時，明列看似唯讀而會連線的指令：`npm view`、`npx <未安裝者>`；另禁 `npm help`、`git help`、`git <指令> --help`（Windows 上會在使用者桌面開瀏覽器，且不會自己關閉），改用 `git <指令> -h`。
- 遇到亂碼或替換字元（U+FFFD）時寫「該處不可讀」，不補寫、不臆測。
- 規格逐字引條文，不摘要：摘要會移動界線，合規的行為會被判成缺陷。
- 審查、盤查類要求每核對完一項就交出該條發現，不留到最後彙整：能寫檔者寫進報告檔（claude 與 codex 的文字輸出到結束才出現，逾時或額度用盡時 stdout 是空的）；opencode 之唯讀條目要它直接印出，中途用盡額度而結束時，先前印出者仍在事件流內。

**收回後**

- 逐條對照原始碼（`file:line`）才採納，採納與駁回都附理由。
- 引用與原文不符時，先查那一次工具輸出是否已失真，再判斷是不是模型引用錯。

## 安裝檢查

`w-dispatch-ai` 由使用者統一更新，見〈套件裝在哪〉。各家 CLI 以自己的 `--version`、`--help` 檢查，要求的最低版本與登入條件見各家 SKILL.md（claude 無另設下限，以 `claude auth status` 確認已登入）。
