---
name: dispatch-claude
description: 委派任務給 Claude Code CLI(claude -p):經 w-dispatch-ai 之 dispatchClaude 執行.凡要把審計、複審、調查、寫測試、實作派給 Claude 或納入多代理流程、改用 Anthropic API 金鑰計費、排查派工中途斷掉或離開碼 0 卻沒做事,先調用本技能.內容:模型與強度、權限下限、4 小時 detached 派工、驗收.
---

# dispatch-claude

以 `w-dispatch-ai` 的 `dispatchClaude()` 非互動執行 Claude Code CLI。提示詞走 stdin，長度與跳脫不必處理；CLI 失敗不會 reject，一律回結果物件。

## 必守

1. 正式派工一律給 4 小時並以 detached 行程執行，不掛在工具呼叫上。例外只有能力探測與單問一句（1～3 分鐘、前景）。
2. `ok: true`、離開碼 0、有回覆，都不代表做了事。權限不足時 Claude 照常回覆，只是檔案沒寫。一律驗產物。
3. 模型與強度每次明給。權限先滿足任務所需能力，再收斂範圍。
4. `w-dispatch-ai` 只從技能根載入（下方範本）；不在專案裡安裝，找不到就請使用者到技能根 `npm i`。
5. 使用者或專案沒有明示時，不用 API 金鑰計費；任何情況都不加 `--bare`（不讀訂閱登入）。

## 必要預設值

使用者、全域設定或專案設定已有派工規範者（模型、強度）照規範。沒有規範時用 `claude-fable-5-2` 加 `effort: 'max'`，並在回報提醒這是額度消耗最大的組合。

- 強度以 `effort` 給（`low`、`medium`、`high`、`xhigh`、`max`）；不給時 `-p` 曾測得只用 `medium`。`effort` 與 `readOnly` 須 `w-dispatch-ai` 1.0.172 以上，較舊者會默默忽略（唯讀失效），版本不足先請使用者更新技能根。
- 模型寫完整名稱（如 `claude-opus-5-6`、`claude-sonnet-5-6`），不用 `opus` 等別名。
- 指定的模型不能用時回報，不自行換模型。使用者同意替代時才加 `--fallback-model <完整模型名>`。

## 逾時與等待：正式派工一律 4 小時，以 detached 行程執行

Claude Code 的工具呼叫有自己的時限（前景最長 10 分鐘；背景因版本而異，常為 2 小時），到期可能終止整個行程，`timeoutMs` 給多大都沒用。

### 執行步驟（正式派工一律照做）

**步驟 1**：提示詞寫進 `./tmp/<案名>/prompt.md`，派工腳本寫成 `./tmp/<案名>/dispatch.mjs`：

```javascript
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const out = (name) => path.join(path.resolve('./tmp/<案名>'), name);
fs.writeFileSync(out('node.pid'), String(process.pid));   //等待與中止都靠它
const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..');
let result;
try {
    const wda = createRequire(import.meta.url)(path.join(skillsRoot, 'node_modules', 'w-dispatch-ai'));
    result = await wda.dispatchClaude(fs.readFileSync(out('prompt.md'), 'utf8'), {
        model: 'claude-fable-5-2',
        effort: 'max',
        extraArgs: [],                             //權限旗標依〈權限〉之表放入；唯讀任務改給 readOnly: true
        // skipPermissions: false,                 //預設 true；要收斂權限時才給 false
        cwd: '<被派對象工作目錄之絕對路徑>',
        timeoutMs: 14_400_000,
        validate: 'nonempty',                      //規則名打錯會被忽略而不報錯；需讀檔之任務改傳函數，要求回覆引用指定內容
        onStdout: (chunk) => fs.appendFileSync(out('stdout.log'), chunk),   //失敗結果的 stdout 只留 500 字元；文字格式在回合結束才輸出，過程要留就叫它邊做邊寫報告檔
    });
}
catch (err) {
    result = { ok: false, error: `dispatch.mjs 例外：${err?.stack || err}` };
}
fs.writeFileSync(out('result.json'), JSON.stringify(result, null, 2));
```

**步驟 2**：前景 Bash 啟動，立即返回。先刪上一輪的結果檔，否則等待會讀到舊結果；印得出 PID 才算啟動成功，否則看 `run.log`。

```bash
d=./tmp/<案名>; rm -f "$d/result.json" "$d/node.pid"; [ ! -e "$d/result.json" ] && [ ! -e "$d/node.pid" ] && nohup node "$d/dispatch.mjs" > "$d/run.log" 2>&1 &
for i in $(seq 1 30); do [ -s ./tmp/<案名>/node.pid ] && break; sleep 1; done; cat ./tmp/<案名>/node.pid
```

**步驟 3**：背景 Bash 分段等待，`run_in_background: true`、`timeout: 7200000`（不給只有 30 分鐘）：

```bash
d=./tmp/<案名>; end=$(( $(date +%s) + 6900 )); while [ ! -f "$d/result.json" ] && node -e "process.kill(+process.argv[1],0)" "$(cat "$d/node.pid")" 2>/dev/null && [ "$(date +%s)" -lt "$end" ]; do sleep 30; done; if [ -f "$d/result.json" ]; then echo DONE; elif [ "$(date +%s)" -ge "$end" ]; then echo STILL-RUNNING; else echo CRASHED; tail -20 "$d/run.log"; fi
```

- `DONE`：讀 `result.json`，再到磁碟驗產物。
- `STILL-RUNNING`：原指令重掛下一段。
- `CRASHED`：從 `run.log`、`stdout.log` 找到原因前不重派。
- 自己是子代理時不能以背景任務收尾，要留在回合內等到結果。

遞補鏈、工作流之總時長與其他處置見 [dispatch-common.md](references/dispatch-common.md)〈逾時與等待〉。

## 權限：先定能力下限，再往下收斂

先問這個任務少了哪項能力就做不出來，那是下限。收斂只收範圍（目錄、工具、指令樣式），不低於下限；不想放權就把目標複製或 `git worktree` 到獨立目錄，在裡面給完整權限，事後審 diff。

| 任務 | 給法（旗標是 `extraArgs` 的內容；末列以外都加 `skipPermissions: false`） |
|---|---|
| 純生成、翻譯（素材全在提示詞） | `'--tools', ''` |
| 讀碼回答、唯讀審查（結果走 stdout） | 選項 `readOnly: true`；目標在 `cwd` 外以 `extraArgs` 加 `--add-dir` |
| 審計、複審、調查（要落檔報告） | `'--allowedTools', 'Read,Glob,Grep,Write,Bash(git *)'`；產出目錄以 `--add-dir` 開放 |
| 寫測試、重現問題 | `'--allowedTools', 'Read,Glob,Grep,Edit,Write,Bash'` |
| 修改、實作 | 預設的 `skipPermissions: true`；工作區與提示詞都可信才用 |

- 唯讀用 `readOnly: true`（只開放讀檔三工具並排除 MCP 工具），不用 `--disallowedTools` 列黑名單（Windows 上模型會改用 PowerShell 工具寫檔）。
- 權限一律明寫在旗標，不靠本機使用者設定的 `permissions.allow`；探測時加 `--setting-sources project` 排除它。
- 內建條目（`claude:sonnet`、`claude:opus-5.6`、`claude:haiku-5.5` 等）自帶 `readOnly: true` 與 `effort: 'high'`，直接拿去派要落檔的任務會交白卷；要落檔就明給 `readOnly: false`，再依上表給旗標。`extraArgs` 不可再帶 `--effort`，`readOnly: true` 時也不可帶 `--tools`、`--allowedTools` 等工具範圍旗標，否則以 `params` 失敗。
- 走工作流函數（`dispatchAiWkf`）要落檔時加 `promptPrefix: ''`：預設會在提示詞前加禁止寫檔的句子，症狀與權限不足相同，改權限修不好。

**能力探測**：長任務或新的權限組合，先以相同權限選項跑一次最小任務（前景、`timeoutMs: 100_000`、`effort: 'low'`）：讀某檔第 1 行原文輸出，在產出目錄建 `probe-out.txt`，最後回一行 `READ=<第1行> WRITE=<DONE 或 FAILED>`；再確認檔案真的在。失敗時修權限，不改提示詞重試。

## 派什麼、怎麼驗收

派審計、複審、規劃審核前，讀 [dispatch-common.md](references/dispatch-common.md)〈派什麼、怎麼驗收〉：先建輸入空間表再派、提示詞依「找表的缺格 → 對標 → 審方案」的順序要求、任務書列出不得讀取的檔、收回後逐條對照原始碼才採納。

## 要各次派工互不知情時，關閉自動記憶

獨立複審、各自提案後比較、重複量測同一任務時，加 `env: { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' }`；否則同一 `cwd` 的前一次結論會經自動記憶進入下一次。驗證：`--output-format stream-json --verbose` 的 init 事件沒有 `memory_paths.auto` 即已關閉，CLI 升版後重驗一次。各層 `CLAUDE.md` 仍會載入，任務書與其衝突處（如最後一行格式）在提示詞寫明以任務書為準。

## 以 Anthropic Console API 額度派工（金鑰計費）

與訂閱額度分開計費，只在使用者或專案明示時用。使用者沒指定模型時沿用〈必要預設值〉，派工前先告知單價（美元，每百萬 token 輸入／輸出）：Opus 5.6 4／20、Sonnet 5.6 2／10、Haiku 5.5 0.10／0.50（提示超過 100K token 時 0.50／2.50）、Fable 5.2 8／40。

**金鑰存放（使用者裁示）**：只放呼叫端專案自己的 `./.env`，變數名固定 `ANTHROPIC_KEYS`（逗號分隔多把），以 `wda.readEnvFile('./.env')` 讀取，不寫進 `process.env`。不放技能根等共用位置；不用 `ANTHROPIC_API_KEY` 當變數名或全域環境變數，否則本機所有 Claude Code 都會改走 API 計費。`.env` 須被 git 忽略；金鑰不印出、不寫進任何檔。專案沒有金鑰就不用 API 額度，不去別處找。

```javascript
const key = String(wda.readEnvFile('./.env').ANTHROPIC_KEYS || '').split(',').map((s) => s.trim()).filter(Boolean)[0];
if (!key) throw new Error('本專案 .env 未提供 ANTHROPIC_KEYS');
result = await wda.dispatchClaude(prompt, { key, model, effort, extraArgs: [/* 權限 */ '--output-format', 'stream-json', '--verbose'], cwd, timeoutMs: 14_400_000 });
```

- 一律用 `key` 選項。在 Claude Code 工作階段內只以 `env` 傳 `ANTHROPIC_API_KEY`，子程序會沿用父工作階段的登入，仍走訂閱而呼叫照樣成功。
- 驗收計費來源看 init 事件的 `apiKeySource`：`ANTHROPIC_API_KEY` 才是 API 計費，`none` 是訂閱。
- 帶 `key` 時，繼承來的 `CLAUDE_CODE_*` 設定不會傳入子程序，需要的以 `env` 明給。
- 不需要工具的純文字生成改用 `wda.dispatchApiAnthropic(prompt, { key, model, effort })`，直接呼叫 API。
- 條目 `claude-api:*`（CLI）與 `anthropic:*`（REST）排在內建清單末端；`resolveProviders` 不給 `pick` 就是全取，`.env` 有金鑰時會用到付費條目，所以一律給 `pick` 陣列。

### 失敗判讀：以 API 回應為準，不查餘額

沒有查剩餘額度的端點；使用者裁示以 API 回應為判斷基準。

Max、Ultra、Team 方案每月贈送 API 額度，須先在 claude.ai 的 Billing 設定連結一個 Console 組織才會入帳；先於自購額度扣抵，每個計費週期重置，不累積。以 `key` 執行的 `claude -p` 算在內，由 GitHub Action、IDE 擴充、桌面版起的不算。剩餘金額只顯示在 Console 的 Billing 頁；要自己估算，派工加 `--output-format json`，從已知餘額扣掉各次的 `total_cost_usd`（整個工作階段的累計，續接時先減去前次的值）。

帶金鑰的失敗結果另有 `failureKind`：

| `failureKind` | 意義與處置 |
|---|---|
| `no-credit` | 這把金鑰沒額度（CLI 的說法已自動以 REST 交叉確認；`w-dispatch-ai` 1.0.182 起，`json` 或 `stream-json` 輸出已有計費紀錄者屬做到一半用盡，不論確認結果皆歸此類）；遞補會換下一把 |
| `env-error` | CLI 說沒額度但 REST 成功，且輸出沒有計費紀錄：呼叫方式錯了（多半是加了 `--bare` 或只用 `env` 傳金鑰），不是沒額度 |
| `context-too-long` | 提示詞太長；換金鑰沒用，縮短提示詞或換上下文更大的模型 |
| `rate-limit`、`overloaded`、`network` | 稍後再試，不當成沒額度 |
| `key-invalid`、`no-permission` | 金鑰或權限問題，換一把或回報 |

要先知道金鑰能不能用，以 `wda.probeAnthropicKeys(keys)` 探測（每把送一個極小請求，回傳不含金鑰）。其餘見套件 README〈Claude以API金鑰計費〉。

## 轉接器契約

- 固定旗標順序：`-p`、`--dangerously-skip-permissions`（`skipPermissions` 為 `true` 時）、`--model`、`readOnly` 與 `effort` 之旗標、`extraArgs`。自用選項有 `exe`、`model`、`key`、`skipPermissions`、`readOnly`、`effort`、`extraArgs`、`crossCheck`、`fetch`；`timeoutMs`、`cwd`、`env`、`validate`、`maxRetries`、`onStdout` 等四家相同。
- 影響安全或計費的選項（`exe`、`cwd`、`env`、`model`、`key`、`skipPermissions`、`readOnly`、`effort`、`extraArgs`）給了無效值，回 `errorType: 'params'`、不啟動；要用預設就不給該欄。`skipPermissions`、`readOnly` 只收布林，`extraArgs` 只收字串陣列，`env` 的值只收字串（要移除某變數給 `undefined`，不給 `null`）。
- `timeoutMs`、`maxRetries` 等給了無效值不報錯，直接用預設（5 分鐘、0 次）。`validate: 'json'` 只能配 `--output-format json`，不能配 `stream-json`。
- 結果為 `{ ok, stdout, stderr, code, error, errorType, durationMs, pid, attempts }`。失敗時 `error` 帶輸出尾段，不以全等比對，看 `errorType` 與 `errorDetail.exitCode`。逾時為 `errorType: 'timeout'`；訂閱額度用盡為 `errorType: 'quota'`（`w-dispatch-ai` 1.0.168 起），算得出重置時刻時另帶 `limitUntil`，此時產物可能只做了一半，不要拿來驗收，等重置後重派；權限不足不會有 `errorType`。
- `dispatchAiFallback(prompt, opt)` 只收兩個引數，選項誤放第三引數會被靜默忽略，派工以 5 分鐘逾時執行。`resolveProviders` 的回傳要檢查 `missing`（條目名打錯）與 `skipped`（缺金鑰）。
- 遞補層的訂閱條目預設先查額度，任一視窗用量達 95% 就略過（`errorType: 'quota'`、`attempts: 0`）；換帳號後以 `wda.forgetQuota(store, 'claude')` 清帳。直接呼叫 `dispatchClaude()` 不查。
- 不切換使用中帳號，只讓這次派工用另一個已登入的訂閱帳號（例如把即將重置的剩餘額度用完）：依 skill[manage-claude] §11。

其他選項與細節依 [dispatch-common.md](references/dispatch-common.md)〈表以外的細節一律查原始碼〉。
