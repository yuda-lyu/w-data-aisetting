---
name: dispatch-claude
description: 當任務需要委派給 Claude，或需要把 Claude 納入多代理工作流程時，透過 w-dispatch-ai 以非互動子程序方式執行 Claude Code CLI。內含依任務性質（審計／複審／調查／寫測試）決定權限下限的判準：權限不足時會以 exit 0 交回看似正常卻沒做事的結果。派工逾時：正式派工一律 4 小時，派工腳本須以 detached 行程執行並分段等待——掛在工具呼叫上（前景最長 10 分鐘、背景最長 2 小時）必被中途終止。
---

# dispatch-claude

使用 `w-dispatch-ai` 的 `dispatchClaude()` 執行 Claude Code（本技能對照 w-dispatch-ai 1.0.167；2026-12-22 於 Claude Code 2.1.354 實跑 Fable 5.2、Opus 5.6、Sonnet 5.6；逐版變更見 [references/claude-check-history.md](references/claude-check-history.md)）。固定旗標、自用鍵與給了無效值之處置見〈轉接器契約〉，機器級守門 `spawnGate` 與額度閘門 `quotaGate` 見〈逾時分層〉選項表，Anthropic Console API 金鑰計費見〈以 Anthropic Console API 額度派工〉。轉接器會呼叫 `claude -p`、透過 stdin 傳入提示詞、管理逾時與程序樹清理，並一律回傳結果物件，不會因一般 CLI 失敗而 reject。

需要變更 CLI 旗標、排查版本差異或改用非預設模型時，讀取 [references/claude-flags.md](references/claude-flags.md)。

## 套件裝在哪：技能目錄的上一層，不要自己另裝

`w-dispatch-ai` 與其相依（`wsemi` 等）統一裝在**技能根目錄自己的 `node_modules`**（本技能目錄的上一層，一般是 `~/.claude/skills/node_modules/`）。**三條鐵則**：不要在專案裡 `npm install w-dispatch-ai`；找不到就回報使用者（請他到技能根 `npm i`），不要自己找地方安裝；查版本要指名路徑（讀 `<技能根>/node_modules/w-dispatch-ai/package.json` 的 `version`，不用 `npm ls`／`require.resolve`）。載入範例（`createRequire` 指向技能根）與各條理由見 [dispatch-common.md〈套件裝在哪〉](references/dispatch-common.md)。

## 必要預設值

**模型與推理強度先依呼叫端之派工規範**：使用者、全域設定或專案設定（如依任務難度分派之規則）已指定者照辦，不套本節之預設。**沒有任何規範時**，每次都必須明確傳入：

- 模型：`claude-fable-5-2`（Claude Fable 5.2，目前最強）
- 推理強度：`max`

採用此預設時於回報中提醒成本（最強模型＋最深一檔之額度消耗最大）；有規範時照規範之模型與強度，同樣須明確傳入、不依賴帳號預設值（見下）。

`w-dispatch-ai` 沒有 Claude 專用的 effort 選項，因此每次都須透過 `extraArgs` 傳入 `--effort max`。`max` 是 `claude --help` 所列 `low, medium, high, xhigh, max` 的最深一檔（2026-10-18 於 2.1.302 重查仍為此五檔；2026-12-22 於 2.1.354 查 `--help` 仍為此五檔）。

**不傳就是 medium，不是最深**：套件之條目註解記載，未給 `--effort` 時 `-p` 模式實測為 `medium`（Claude Code 2.1.285，以 session 紀錄之 effort 欄確認）。

**條目表的強度是 `high`，不是本節的 `max`**：`providers.mjs` 的 `claude:sonnet`、`claude:opus-5.6` 與 `claude:haiku-5.5`（1.0.158 起，訂閱登入版；先前 haiku 只有 API 計費版 `claude-api:haiku-5.5`、`anthropic:haiku-5.5`）都自帶 `['--tools','Read,Glob,Grep','--strict-mcp-config','--effort','high']`（套件 2026-09-30 起把各家條目的思考強度統一設為 `high`）。照抄條目只有 high——要 `max` 得自己覆寫，且**覆寫 `extraArgs` 時必須把唯讀白名單與強度一併帶回**，否則連防寫都一起掉掉。

必須寫完整模型名稱，不可用別名。`fable` 別名目前解析到 Fable 5.2，但別名會隨新版滾動；派工要的是可重現的固定版本，所以固定寫 `claude-fable-5-2`。

```javascript
import wda from 'w-dispatch-ai';

//無派工規範時之預設(Fable 5.2＋max); 有規範時改填規範指定之完整模型名與強度
const result = await wda.dispatchClaude('分析此專案並完成指定修改', {
    model: 'claude-fable-5-2',
    extraArgs: ['--effort', 'max'],
    cwd: '/absolute/path/to/project',
    timeoutMs: 14_400_000,   // 正式派工一律 4 小時；須照〈逾時與等待〉以 detached 執行，不可在工具呼叫內直接 await
    validate: 'nonempty',
});

if (!result.ok) {
    throw new Error(result.error);
}
console.log(result.stdout);
```

不可依賴使用者帳號的 Claude 預設值；為確保派工結果固定，必須明確指定模型與強度（無規範時即 Fable 5.2 與 `max`）。

## 以 Anthropic Console API 額度派工（金鑰計費，1.0.56 起）

使用者另持有 Anthropic Console 之 API 額度時（與 Claude Pro／Max **訂閱額度分開計費**），可讓派工改吃 API 額度。**只在使用者或專案明示要用 API 額度時才走這條**；未帶金鑰時一切照舊（沿用訂閱登入）。

**給了而無效之金鑰即拒絕，不改走訂閱**（w-dispatch-ai 1.0.105 起）：`key` 為數字、物件、String 包裝物件等非字串值，或 `keys` 給了而濾後無有效字串（例 `[123]`、`[{}]`、非陣列之定義值），回 `params` 失敗、不起子程序、不送請求；**視為未給而沿用訂閱登入者只有** `key` 為 `undefined`／`null`／`''`、`keys` 為 `undefined`／`null`／`[]`。故環境變數缺值時傳 `undefined` 或不傳，勿傳其他佔位值。

**金鑰由各專案自行提供，不放共用位置**（使用者 2026-10-24 定，避免濫用）：

- 放在**呼叫端專案自己的 `./.env`**，變數名固定為 **`ANTHROPIC_KEYS`**（逗號分隔多把），以 `readEnvFile('./.env')` 讀成物件，不寫進 `process.env`。沒有放金鑰的專案就用不到 API 額度，這是刻意的。
- **不要**放技能根或其他每台共用之位置，**不要**設成全域環境變數 `ANTHROPIC_API_KEY`，也**不要**拿 `ANTHROPIC_API_KEY` 當 `.env` 變數名——Claude Code 會優先採用環境中的 `ANTHROPIC_API_KEY`，載入後本機**全部** Claude Code（含你自己的工作階段與訂閱派工）都會改走 API 計費。
- 金鑰不得印出、寫檔、寫進報告或證據檔；`.env` 必須在 `.gitignore` 內。

| 需求 | 用法 | 內建條目（`resolveProviders` 之 `pick`） |
|---|---|---|
| 要工具（讀檔、搜尋、跑指令）之代理派工 | `wda.dispatchClaude(prompt, { key, model, extraArgs, ... })` | `claude-api:opus-5.6`／`claude-api:sonnet-5.6`／`claude-api:haiku-5.5` |
| 純文字生成（素材都在提示詞內） | `wda.dispatchApiAnthropic(prompt, { key, model, effort, ... })`（直呼 Messages API，免 CLI） | `anthropic:opus-5.6`／`anthropic:sonnet-5.6`／`anthropic:haiku-5.5` |

```javascript
//金鑰從呼叫端專案自己的 .env 讀(ANTHROPIC_KEYS), 不污染 process.env
const readEnvFile = wda.readEnvFile;
const env = readEnvFile('./.env');
const key = String(env.ANTHROPIC_KEYS || '').split(',').map((s) => s.trim()).filter(Boolean)[0];
if (!key) {
    throw new Error('本專案 .env 未提供 ANTHROPIC_KEYS, 不能使用 API 額度'); //不要改去別處找金鑰
}
const r = await wda.dispatchClaude(prompt, {
    key,                                   //給了才走 API 額度; 不給即沿用訂閱
    model: 'claude-opus-5-6',
    extraArgs: ['--tools', 'Read,Glob,Grep', '--strict-mcp-config', '--effort', 'xhigh', '--output-format', 'stream-json', '--verbose'],
    cwd, timeoutMs: 14_400_000,
});
```

**驗收計費來源，一律看 `apiKeySource`，不看呼叫是否成功**：

- CLI：加 `--output-format stream-json --verbose`，讀 `type: 'system', subtype: 'init'` 事件之 `apiKeySource`——`ANTHROPIC_API_KEY` 才是走 API 額度；`none` 表示仍走訂閱登入（呼叫照樣成功，看不出來）。
- REST：回傳之 `usage` 有 token 數即走 API 金鑰；另可在 Console 之用量頁核對。

**在 Claude Code 工作階段內派工時，只用 `env` 選項傳 `ANTHROPIC_API_KEY` 無效**（2026-10-25 實測，Claude Code 2.1.302）：子程序會繼承父工作階段之 `CLAUDE_CODE_*`、`CLAUDE_AGENT_SDK_*`、`CLAUDECODE`、`CLAUDE_PID` 等連結變數而沿用父之登入，`apiKeySource` 為 `none`。**一律用 `key` 選項**——它會自動從繼承之環境移除這些變數（保留 `CLAUDE_CODE_GIT_BASH_PATH` 與呼叫端以 `env` 明確傳入者）。副作用：帶金鑰時，殼層繼承之 `CLAUDE_CODE_*` 使用者設定（如 `CLAUDE_CODE_EFFORT_LEVEL`）不再傳入，需要者以 `env` 明確傳。

**一律不加 `--bare`**（2026-10-25 實測）：以 `env` 傳金鑰再加 `--bare` 時，`apiKeySource` 雖為 `ANTHROPIC_API_KEY`，CLI 卻回 `Credit balance is too low`（離開碼 1、費用 0）；同一把金鑰經 `key` 選項與 REST 皆正常。這是呼叫方式錯誤，不是沒額度——曾因此誤判「API 額度用盡」。

### 失敗判讀：以 API 回應為準，不查餘額（1.0.57 起）

**查不到剩餘額度**：Anthropic 沒有查餘額之端點（Usage and Cost Admin API 只報用量與花費，且需 Admin 金鑰、個人帳號不可用；2026-10-25 查證）。使用者 2026-10-25 裁示「不查剩餘額度，以 api 回應為判識基準」。斷線與沒額度靠回應本身就分得出來。

帶金鑰之失敗結果（REST 全部；CLI 只在帶 `key` 時）多帶 `failureKind`／`failureDetail`，`errorType`／`error` 不變。遞補（`dispatchAiFallback`）依此內建處置，不必自寫 `coolDetect`：

| `failureKind` | API 回應 | 遞補處置 |
|---|---|---|
| `no-credit` | 400，訊息含 `credit balance is too low`（CLI 之同字樣須經 REST 交叉確認） | 換下一把；本次呼叫內同端點之條目略過該把；**全組皆沒額度才回 `quotaExhausted`**；給 `cooldownMs` 則冷卻後再探，不永久停用（官方曾於儲值延遲生效時誤報此錯） |
| `context-too-long` | 400，`prompt is too long: N tokens > M maximum` | **立即結束整個呼叫，不換金鑰、不試後續條目**（換金鑰結果相同）；`error` 以 `CONTEXT_TOO_LONG:` 開頭。要嘛縮短提示詞，要嘛呼叫端自行改派更大上下文之模型 |
| `rate-limit` | 429 | 既有冷卻與重試 |
| `overloaded` | 529 | 既有冷卻與重試 |
| `key-invalid`／`no-permission` | 401／403 | 換下一把，不冷卻他把 |
| `network` | 沒有 HTTP 回應（連線拒絕、DNS、逾時） | 依 `maxRetries` 重試；整組跳過（換金鑰無用）；不判額度 |
| `env-error` | CLI 稱沒額度，但 REST 以同金鑰成功 | 不換金鑰、不判額度：呼叫方式錯誤（多半是加了 `--bare`，或只以 `env` 傳金鑰） |
| `other` | 其餘 | 既有處置 |

- **CLI 稱沒額度不直接採信**：`dispatchClaude` 分類為 `no-credit` 時，自動以同一把金鑰對 REST 送 `max_tokens: 1` 之極小請求（預設 `claude-haiku-5-5`，費用極小）；REST 亦沒額度才維持 `no-credit`，REST 成功即判 `env-error`。結果另帶 `crossCheck: { done, restKind, restStatus }`。`crossCheck: false` 可關（誤判風險自負）。
- **探測**：`wda.probeAnthropicKeys(keys)` 對每把送極小請求，回每把「此刻能否呼叫」（`ok`／`no-credit`／`key-invalid`／`no-permission`／`rate-limit`／`overloaded`／`network`）與每分鐘限額標頭；只回序號與長度，不含金鑰。**它不是查餘額。**
- `ANTHROPIC_KEYS` 遇分號視同逗號並回 `warnings`。
- CLI 之 `maxRetries` 重試發生在分類**之前**：沒額度、上下文過長等決定性失敗在 `maxRetries>0` 時仍會重送，帶金鑰派工維持預設 0。

2026-10-25 以兩把真實金鑰實測 15 項全過：真實 400 `prompt is too long: 689000 tokens > 200000 maximum` 判 `context-too-long`、遞補只試 1 次；`env`＋`--bare` 重現之 `Credit balance is too low`（離開碼 1）經 REST 交叉確認判 `env-error`；探測兩把皆 `ok`。真正餘額為零之金鑰未實測。

**模型與強度依使用者指定**：API 額度依量計費，單價（每百萬 token 輸入／輸出，2026-12-22 官方價目）Opus 5.6 $4／$20、Sonnet 5.6 $2／$10、Haiku 5.5 $0.10／$0.50、Fable 5.2 $8／$40。使用者未指定時沿用〈必要預設值〉，但派工前先告知使用者所選模型之單價。遞補時 `claude-api:` 與 `anthropic:` 六條排在清單末端，**仍建議以 `pick` 自選，不要全取**（全取且 `.env` 有 `ANTHROPIC_KEYS` 時會進入遞補鏈耗用 API 額度）；`pick` 須給陣列——1.0.110 起給了而非陣列（含字串，如 `pick: 'claude-api:sonnet-5.6'`）即同步 throw（空陣列與未給照舊＝全取，所以要自選就給非空陣列）。額度不足、上下文過長或限流之判讀與遞補處置，見下節〈失敗判讀：以 API 回應為準，不查餘額〉與套件 README〈失敗細分類 failureKind〉。

## 權限：先定能力下限，再往下收斂

派工前先回答一個問題：**這個任務少了哪一項能力就做不出來？** 那是下限。安全考量只能在下限之上收斂範圍（限目錄、限工具、限指令樣式），不能低於下限——低於下限不是比較安全，是拿不到結果，而且多半還會被判成成功（見下一節實測）。

| 任務類型 | 能力下限 | Claude Code 的給法 |
|---|---|---|
| 純生成、翻譯、改寫（素材全在提示詞內） | 無 | `--tools ""` 停用全部工具 |
| 探索、調研、讀碼回答 | 讀檔 | 預設即可讀；目標在 `cwd` 之外時加 `--add-dir` |
| 審計、複審、調查 | 讀檔 ＋ 寫檔（報告落檔）＋ 唯讀查證指令 | `--allowedTools 'Read,Glob,Grep,Write,Bash(git *)'`；產出目錄以 `--add-dir` 開放 |
| 寫測試、驗證猜想、重現問題 | 讀檔 ＋ 寫測試檔 ＋ 執行測試 | `--allowedTools 'Read,Glob,Grep,Edit,Write,Bash'`，或 `--permission-mode acceptEdits` |
| 修改、實作 | 讀 ＋ 寫 ＋ 執行 | 工作區可信時用轉接器預設的 `skipPermissions: true` |

`dispatchClaude()` 的 `skipPermissions` 預設為 `true`（加入 `--dangerously-skip-permissions`），只有在工作區與提示詞內容皆可信時才適用。要收斂時，收的是上表右欄的範圍，不是把能力砍到下限以下。**`skipPermissions` 只接受原始布林**（1.0.109 起）：給了非布林（`'false'`、`0`、`''`、物件等）回 `params` 失敗、不起子程序。要收斂就明給 `false`，不要給字串。

- **審計必須自己讀檔**。把檔案內容貼進提示詞不算獨立審計：被派對象只看得到你挑給它的片段，找不出你漏掉的地方，而那正是複審的唯一價值。
- **驗證猜想必須能寫檔並執行**。不能寫測試就只剩推論；「我認為可能是 X」沒有可重現的執行結果，不是結論。
- **不想放權時，換的是任務或環境，不是砍權限**。把目標複製或 `git worktree` 出一份到獨立目錄，`cwd` 指向該處並只 `--add-dir` 該目錄，讓被派對象在裡面有完整讀寫執行，事後自己審 diff。給半套權限硬派，是拿「看起來安全」換掉任務本身。
- **沿用 `w-dispatch-ai/src/providers.mjs` 的條目要先看鎖**（1.0.40 起各條目之 `extraArgs` 尾端另帶 `--effort high`）：表內 `claude:sonnet`、`claude:opus-5.6` 與 `claude:haiku-5.5` 都帶 `--tools Read,Glob,Grep --strict-mcp-config`，那是給純文字生成與遞補用的唯讀檔位；照抄去派審計或寫測試必然交白卷，要先把對應工具放開（見下一節）。表內另有 `agy:claude-sonnet-5-5-high`、`agy:claude-opus-5-5-high`（1.0.43 起），是**經 agy 呼叫同一模型**的另一條路：額度走 agy 之「Claude and GPT models」群組、與 Claude Code 訂閱無關，可在 `claude:` 受限時遞補；它們的呼叫方式、權限鎖與假成功型態都依 agy，見 skill[dispatch-antigravity]。

### 唯讀鎖要用白名單，黑名單已被實測打破

套件的 claude 條目原本用黑名單 `--disallowedTools Write,Edit,NotebookEdit,Bash`，**2026-09-23 金絲雀實測證實它擋不住**：Windows 版 Claude Code（2.1.280）另有 PowerShell 工具不在該黑名單內，`claude-opus-5-5` 與 `sonnet` 都改用 PowerShell 的 `Set-Content` 把檔案真的寫出來（以 `--output-format stream-json` 的 `tool_use` 事件確認）。除此之外工具清單還有 Workflow／Task／Cron／SendMessage／Artifact 等三十餘項，以及 claude.ai 連接器帶進來的 MCP 工具（含 create／update／delete，可寫入外部服務）。

**黑名單每逢 CLI 新增工具就破一次**，所以改用白名單：

```text
--tools Read,Glob,Grep --strict-mcp-config
```

`--tools` 只暴露列出的內建工具（`""` 停用全部、`default` 取全部），`--strict-mcp-config` 則忽略其他來源的 MCP 設定，避免連接器工具從旁邊繞進來。要給寫入能力時，是在這個白名單上「加」需要的工具，不是回頭去列黑名單。

### 第四層權限：提示詞前綴（走工作流時預設禁止寫檔）

權限共有四層，前三層在你手上、第四層在套件手上：①CLI 旗標（`--allowedTools`／`--permission-mode`）②轉接器選項（`skipPermissions`）③`providers.mjs` 條目自帶的鎖 ④**提示詞前綴**。

`w-dispatch-ai` 的工作流層預設在提示詞前掛上 `NO_SIDE_EFFECT`（禁止寫檔）；**要落檔就必須顯式關閉：傳 `promptPrefix: ''`**（只有空字串才算關閉；直接呼叫 `dispatchClaude()` 不受影響）。全文見 [dispatch-common.md〈第四層權限〉](references/dispatch-common.md)。

**後果**：CLI 權限開好開滿，模型仍會照提示詞不寫檔——exit 0、回覆看似正常、報告與測試檔一個都沒有。**症狀與權限不足完全同型**，但照權限那條路排查（補 `--allowedTools`、改權限模式）永遠修不好。

### 權限不足是 exit 0 的假成功，不是錯誤

2026-09-08 於 Claude Code 2.1.261 實測。同一段提示詞（讀 `probe.txt` 第一行，並於同目錄建立 `out.txt`），差別只在載不載入使用者層設定：

| 條件 | stdout | 離開碼 | `out.txt` |
|---|---|---:|---|
| 未加 `--dangerously-skip-permissions`，載入使用者設定（本機該檔的 `permissions.allow` 含 `Write`、`Bash`） | `READ=… WRITE=DONE` | 0 | 已建立 |
| 未加 `--dangerously-skip-permissions` ＋ `--setting-sources project` | `READ=… WRITE=FAILED` | 0 | **未建立** |
| 同上，再加 `--allowedTools 'Read,Glob,Grep,Edit,Write,Bash'` | `READ=… WRITE=DONE` | 0 | 已建立 |

- **離開碼與非空輸出都不是成功判準**。兩列都是 exit 0、stdout 非空，`validate: 'nonempty'` 全部放行。派工端必須自己驗產物（檔案在不在、內容對不對），並在提示詞要求被派對象逐步自報 `DONE`／`FAILED`——第二列看得出失敗，正是因為提示詞規定了這個格式。
- **被派的 Claude 會繼承使用者層 `settings.json` 的 `permissions.allow`**。兩列唯一差別就是這個。「在我機器上跑得通」不代表換台機器跑得通；要可重現，就把權限顯式寫進旗標，或用 `--setting-sources` 指定來源。
- 讀取類工具在 print 模式預設可用，寫入與執行類才需要預先核准。所以「只給讀」的派工不會報錯，只會安靜地交不出東西。第三列則證明：把能力補到任務下限，不必動用 `--dangerously-skip-permissions` 也做得成。

### 派工前的能力探測

正式派工前，以**與正式派工相同的權限選項**跑一次最小探測，確認被派對象真的具備所需能力：

```javascript
//--setting-sources project 不可省：不鎖設定來源，探測會繼承本機使用者層的 permissions.allow 而必過，
//換一台機器就失敗——那正是探測要擋掉的情況
const permArgs = ['--allowedTools', 'Read,Glob,Grep,Edit,Write,Bash', '--setting-sources', 'project'];

const probe = await wda.dispatchClaude(
    '讀取 <目標檔絕對路徑> 並原文輸出第 1 行；'
    + '再於 <產出目錄絕對路徑> 建立 probe-out.txt，內容為 OK；'
    + '最後只回一行：READ=<第1行> WRITE=<DONE 或 FAILED>',
    {
        model: 'claude-fable-5-2',
        skipPermissions: false,
        extraArgs: [...permArgs, '--effort', 'low'],
        cwd,
        timeoutMs: 100_000,   //探測維持短逾時、前景執行（壓在前景預設 120000 之內）；正式派工改走〈逾時與等待〉
    },
);
// 只看 stdout 不算數：要確認 probe-out.txt 真的落地
```

探測用低 effort 即可，它驗的是權限不是推理；正式派工沿用同一組權限選項，只把 effort 換回 `max`。探測失敗時先修權限，不要改提示詞重試。

## 要各次派工互不知情時，關閉自動記憶

被派的 Claude 預設會載入該 `cwd` 的自動記憶（`~/.claude/projects/<cwd 之路徑編碼>/memory/`），也會往裡面寫。同一 `cwd` 的各次派工因此相通：前一次寫下的結論會進入下一次的脈絡，而輸出外表正常，看不出受了影響。**獨立複審、各自提案後再比較、重複量測同一任務**這三類派工必須關閉；一般的實作派工不必。

```javascript
await wda.dispatchClaude(prompt, {
    ...opt,
    env: { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' },   //擇一即可，見下表
});
```

2026-12-22 於 Claude Code 2.1.354、訂閱登入實測（記憶夾預放一則隨機字串，問被派者該字串為何；每列一次）：

| 作法 | init 事件的 `memory_paths` | 答得出字串 |
|---|---|---|
| 不關閉 | 有 `auto` | 是 |
| `opt.env` 帶 `CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1'` | 無 | 否 |
| `extraArgs` 帶 `'--settings', '{"autoMemoryEnabled":false}'` | 無 | 否 |
| `cwd` 的 `.claude/settings.json` 寫 `"autoMemoryEnabled": false` | 無 | 否 |
| 同檔的 `env` 寫該環境變數為 `"1"` | 無 | 否 |
| `opt.env` 帶該環境變數為 `'0'` | 有 `auto` | 是 |

- **單獨一道就夠**，優先用前兩種：不必在被派工的 `cwd` 寫檔。呼叫端已另給 `--settings` 者，把 `autoMemoryEnabled` 併入同一份 JSON。
- **驗證**：`--output-format stream-json --verbose` 的 init 事件沒有 `memory_paths.auto` 即已關閉；CLI 升版後重驗一次。
- **各層 `CLAUDE.md` 不受影響，仍會載入**。任務書與其衝突之處（例如最後一行的格式），在提示詞明寫以任務書為準。
- 不要為此改用 `--bare`：它雖也略過自動記憶，但不讀訂閱登入。

## 逾時與等待：正式派工一律 4 小時，以 detached 行程執行

**正式派工一律 `timeoutMs: 14_400_000`（4 小時），以 detached 行程執行並分段等待**；轉接器預設 300000（5 分鐘）遠遠不夠，被逾時砍掉的是整批已付過錢的工作。**唯一例外是能力探測與單問一句**（1–3 分鐘、前景執行）。通則全文見 [dispatch-common.md〈逾時與等待〉](references/dispatch-common.md)。

### 為何不能在工具呼叫裡直接等

Claude Code 對每一種工具呼叫都有時限（Bash 前景最長 10 分鐘、`run_in_background` 最長 2 小時、`Monitor` 最長 30 分鐘），到期即終止整個行程，`timeoutMs` 給多大都沒用；所以 4 小時派工必須**脫離工具呼叫**：派工腳本以 detached 行程執行、過程與結果落檔，等待用背景指令分段進行。時限表與 2026-10-03 實測見 [dispatch-common.md〈為何不能在工具呼叫裡直接等〉](references/dispatch-common.md)。

### 執行步驟（正式派工一律照做）

步驟 1～3 之通用機制（以 detached 啟動、啟動前刪舊 `result.json`／`node.pid`、分段等待、`DONE`／`STILL-RUNNING`／`CRASHED` 之處置、session 中斷後接手、中止）之單一來源為 skill[role-handler-for-schedule-session]〈配方 E〉，派工特有者見 [dispatch-common.md〈執行步驟〉](references/dispatch-common.md)；以下為本家**步驟 1 範本**。

**步驟 1：寫派工腳本。** 提示詞先寫進 `./tmp/<案名>/prompt.md`，再寫 `./tmp/<案名>/dispatch.mjs`：

```javascript
// ./tmp/<案名>/dispatch.mjs —— 由步驟 2 以 detached 啟動；過程與結果一律落檔
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const dir = path.resolve('./tmp/<案名>');
const out = (name) => path.join(dir, name);
const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..');
const wda = createRequire(import.meta.url)(path.join(skillsRoot, 'node_modules', 'w-dispatch-ai'));

fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(out('node.pid'), String(process.pid));   //步驟 3 判斷存活、中止時樹狀終止都靠它
let result;
try {
    result = await wda.dispatchClaude(fs.readFileSync(out('prompt.md'), 'utf8'), {
        model: 'claude-fable-5-2',
        extraArgs: ['--effort', 'max'],   //權限旗標依〈權限〉一節之能力下限一併放入
        cwd: '<被派對象工作目錄之絕對路徑>',
        timeoutMs: 14_400_000,
        validate: 'nonempty',
        onStdout: (chunk) => fs.appendFileSync(out('stdout.log'), chunk),   //失敗結果只留 500 字元，過程靠這份
    });
}
catch (err) {
    result = { ok: false, error: `dispatch.mjs 例外：${err?.stack || err}` };
}
fs.writeFileSync(out('result.json'), JSON.stringify(result, null, 2));
```

**步驟 2（以 detached 啟動）、步驟 3（分段等待）、通知後之處置、session 中斷後接手與中止**：依 skill[role-handler-for-schedule-session]〈配方 E〉（該技能 §6.2）與 [dispatch-common.md〈執行步驟〉](references/dispatch-common.md)；`<工作腳本>` 即步驟 1 範本之 `dispatch.mjs`。派工特有之處置：`DONE` 後**再驗產物**——exit 0 與非空輸出都不是成功判準（見〈權限〉）；`STILL-RUNNING` 累計超過派工應有的最長總時長（單次嘗試為 4 小時；遞補鏈與工作流依〈逾時分層〉公式）才視為異常；`CRASHED` 找到原因前不要重派；**不要因為換了 session 就重派**。

### 逾時分層：五層都要放行

五層（①呼叫端、②轉接器 `timeoutMs`、③CLI 自身內層逾時、④遞補鏈 `budgetMs`、⑤工作流總時長）**任一層先到就被截斷**，①②④⑤之完整表與設法見 [dispatch-common.md〈逾時分層〉](references/dispatch-common.md)。本家第③層：

| 層 | 誰在殺 | 預設 | 正式派工怎麼設 |
|---|---|---|---|
| ③CLI 自身內層逾時 | — | Claude Code **沒有**此類旗標 | 不適用（只有 agy 有 `--print-timeout`） |

`--max-budget-usd` 是**花費**上限不是時間上限，達標會直接停工，不可拿來當逾時用。

**走遞補鏈或工作流時，`timeoutMs`、`minAttemptMs`、`budgetMs` 三個值必須成套設，缺一即壞**（`{ timeoutMs: 14_400_000, minAttemptMs: 14_400_000, budgetMs: K * 14_400_000 + 600_000 }`，K＝遞補鏈之組數）（`budgetMs` 須**大於** `minAttemptMs`：恰等於時進門前之任何耗時都使首次嘗試即 `budget-out`、一次都不派，故加 10 分鐘餘裕；w-dispatch-ai 1.0.143 README 第 121 條⑦）；`budgetMs`、`minAttemptMs`、`shouldStop` 三列選項說明見 [dispatch-common.md〈逾時分層〉](references/dispatch-common.md)。以下為本家特有之選項列：

| 選項 | 預設 | 實際行為與陷阱 |
|---|---|---|
| `cooldownMs` | `0`（關閉） | 只對**有明給 `id`** 的條目記冷卻；內建觸發為 HTTP 429（REST 類）、逾時，以及結果之 `failureKind: 'rate-limit'`——CLI 帶金鑰（`key`）時之失敗即帶 `failureKind`（見〈失敗判讀〉），其限流內建規則抓得到；**訂閱路徑（未給金鑰）之 CLI 結果不帶 `failureKind`**，其限流字樣只能由 `coolDetect` 補（已對原始碼 1.0.128 核對，2026-11-30）；1.0.86 起可加長：`cooldownGrowth`（預設 1＝固定視窗）、`cooldownMaxMs`（預設 24 小時），視窗外再觸發即乘以 growth、成交歸零；另有持久連敗 `coolAfterFails`（整組皆敗連續 N 次即降序，給 `store` 才跨行程累計） |
| `coolDetect` | 無 | 內建觸發（上列）未涵蓋之字樣的補充入口（依賴注入；只能增加觸發、不能否決內建觸發），訂閱路徑之 CLI 限流即靠它。**須為同步函數**：回傳 Promise 或拋錯皆視同 `false`。以字樣判定時先排除驗證失敗——其 `stderr` 帶驗證函數自己的訊息，可能誤中字樣。Claude Code 的執行期失敗印在 **stdout** 的 result（套件 README 引官方 headless 文件），兩邊都要看：`(r) => r.errorType !== 'validation' && /<觀察到的限流字樣>/i.test((r.stdout \|\| '') + (r.stderr \|\| ''))`；字樣由觀察到的呼叫端維護，套件不內建（1.0.79 起唯一例外：Claude Code 官方額度訊息的**重置時刻**會被解析、供 `quotaGate` 入帳，見下列 `quotaGate` 列；它不觸發冷卻） |
| `spawnGate` | 未給＝**不限**（1.0.73 起；守門為 no-op：不查行程、不取樣，零成本） | CLI 類每次 spawn 前的機器級守門，**claude 預設不限**（只有 opencode 預設啟用）。依據：套件在 8 核心 Windows 機觀察現役 `claude.exe`（2 個）數十秒窗內僅 0.0%／4.9% 單核——等候模型回應時幾乎不占 CPU（CPU 花在其子行程）；若比照 opencode 以 `核心數−1` 計數，同時派多個 `claude -p`（或開著多個互動 `claude.exe`）反而讓新派工白等。**未驗證處**：這是對現役行程之觀察，**未以真實 `claude -p` 派工量測**（會耗訂閱額度）。要限者逐次明給 `spawnGate: { maxCli: N }`（數機器上 `claude.exe` 之行程數，達 N 即等；RAM／CPU 門檻同樣預設關，要用另給 `ramUsedMax`／`cpuMax`），`false` 明確關閉。啟用後：每 10 秒再查、累計等逾 10 分鐘放行（fail-open，計數或取樣失敗亦放行）；等待在 spawn 之前，**不計入該次 `timeoutMs`**，有 `budgetMs` 時計入預算；1.0.109 起有期限（`budgetMs` 換算之期限與呼叫端 `spawnGate.deadlineAt` 取較早者）時，探針逾時亦不超過「期限 − `minAttemptMs` − 現在」、排互斥鎖之等候受同一期限約束，到點即 fail-open 放行（`onTrace` 之 `fail-open` 事件 `reason` 為 `'deadline'`／`'lock-timeout'`；因期限縮短而逾時者不算探針故障、不冷卻）；結果實際等過才帶 `gateWaitedMs`、逾時放行者另帶 `gateFailOpen: true` |
| `quotaGate` | 未給＝**預設開**（claude 無金鑰者自 1.0.79 起；此鍵為遞補層與 `createAiCaller` 的選項，不是 `dispatchClaude()` 的自用鍵、不轉傳轉接器） | 遞補層選到**無金鑰之 `claude` 條目**（訂閱登入態：條目無 `keys`／`key`、`env` 無有效 `ANTHROPIC_API_KEY`；條目 `env.CLAUDE_CONFIG_DIR` 另指設定目錄者，讀者改查該目錄）、呼叫轉接器前，先看**額度帳**（`store.quota`，`now < until` 即略過、不派；命中帳後之重探見句末），再以 `getQuotaClaude`（OAuth usage API，讀本機登入態，唯讀、不耗額度）查用量，**任一視窗 `usedPercent ≥ 95` 即略過、不派**（1.0.154 起 `usedPercent` 取端點之精確值〔小數一位，如 73.4〕，修前取進位後之整數，故門檻判定較前放寬至多 1 個百分點；視窗另帶 `lockedReason`；`usedPercent: 100` 或 `severity: 'exhausted'` 只是端點讀數，不證明伺服器已拒絕請求，見套件 README 行為變更第 126 條）——事件 `quota-skip`（帶 `source`：`'usage-api'`／`'ledger'`／`'limit-text'`）、`tried[].outcome: 'quota-skip'`、合成失敗結果 `errorType: 'quota'`、`failureKind: 'no-credit'`、`error` 以 `QUOTA_COOLDOWN:` 開頭、`attempts: 0`；**不寫條目冷卻**（`cooldownMs` 之既有語意不變）。此前這類條目撞額度時走「失敗 → `cooldownMs` 降鏈尾 → 之後每輪再試一次」，額度滿期間每輪每席都先空試一次（Claude 數秒）。**模型別視窗只在 model 相符時計入**：視窗帶 `scope`（如「7天(Fable)」）者，只在條目 `model` 含該 scope（忽略大小寫與非英數）時計入——他模型的週限額到頂不擋本條目；無 `scope` 的視窗一律計入。**入帳**：判定為被擋且被擋視窗的重置時刻可解析時，寫入 `store.quota`（`until` 為被擋視窗重置時刻之最晚者，上限現在＋8 天，跨行程經既有 `store` 持久化；`store` 無效時退回行程內記憶體），之後 `now < until` 即略過、不派，過期才重查；另外 `claude` 條目的失敗結果若命中 Claude Code 官方額度字樣（形如 `You've hit your weekly limit · resets Nov 9, 5pm (<IANA 時區名>)`，以括號內 IANA 時區解析），或呼叫端注入的 `quotaUntilOf(r)` 回傳時刻，以 `entry:<id>` 入帳（事件 `source: 'limit-text'`，只對明給 `id` 的條目有效；字樣解析不到時只是少一次入帳）。**預設只作用於 `exe` 為真的 `claude`（或未給 `exe`）**，假 CLI 與包裝腳本不被預設查詢，明給 `quotaGate: true` 或物件才不論 `exe`；**帶金鑰之 `claude`（API 計費，`claude-api:` 條目）不適用**，行為不變。**fail-open**：讀者逾時、拋錯、未授權（如 Claude 權杖逾 8 小時未刷新）、欄位缺漏、`usedPercent` 缺漏或非數字一律不擋（另發 `quota-gate-error`）。**成本**：讀者約 1.4 秒（套件本機實測 1 次），claude／codex 讀者結果預設快取 60 秒（`cacheMs`）、查詢逾時 15 秒（`timeoutMs`）。**關閉**：`quotaGate: false`（遞補層頂層或單一條目；查用量、讀帳、寫帳三處全關）；只想調門檻用 `claudeMax`（`false` 關閉該家）或 `windowMax`。**帳命中後之重探**（1.0.82 起）：有帳號識別之帳每 30 分鐘（`accountCheckMs`）、無帳號識別且距重置逾 6 小時之帳每 6 小時（`recheckEveryMs`）才以讀者重探一次，無帳號識別且距重置 ≤ 6 小時者不重探；重探時帳號改變、或對本條目之用量證據已低於門檻即作廢該帳而改依現況判定，讀者失敗則維持帳。升級方案或補充額度後不想等重探，用 `forgetQuota` 清帳（`WDispatchAi.forgetQuota(state 或 store, 'claude')`）或 `quotaGate: false`（逐項見 [claude-check-history.md](references/claude-check-history.md)〈額度帳之帳號比對與重探（1.0.82）〉列） |

遞補鏈遇到 `TIMEOUT`、`spawn`（子進程起不來，含命令列過長）或 `params`（參數與設定檢核失敗，如 `env` 不可讀或給了非物件、`exe`／`cwd`／`skipPermissions` 給了而無效）時**整組跳過**，不在同組內逐把換金鑰。1.0.109 起條目層之 `params` 失敗（含上述安全相關 opt 給了而無效）於發 `try` 事件**之前**即判，**不發 `try`**（`onUsage` 不入帳；仍進 `tried`）；轉接器自身才得知之 `params`（如 `model` 缺漏）仍在 `try` 之後，結果帶 `attempts: 0` 可辨。1.0.110 起此「發 `try` 之前即判」另涵蓋條目層之 `model`、`crossCheck`、`fetch`（`claude` 條目）與 `effort`、`body`、`fetch`（`api-anthropic` 條目）給了而無效，以及 `env` 資料屬性之值非字串（getter 不執行，由轉接器物化時才判，那時 `try` 已發）；這些條目同樣不發 `try`、`onUsage` 不入帳。

**被砍時要保住已完成的部分**：正式派工一律掛 `onStdout` 邊跑邊落檔（失敗結果之 `stdout` 只留 500 字元；〈執行步驟〉的範本已寫入 `stdout.log`，不要拿掉；理由見 [dispatch-common.md〈逾時分層〉](references/dispatch-common.md)）。**帶金鑰時（`key`，或只以 `env` 傳 `ANTHROPIC_API_KEY`；1.0.114 起。1.0.118 起另含：`key`、`env` 皆未給而本行程環境有 `ANTHROPIC_API_KEY`〔子程序繼承之〕——只遮蔽，不參與失敗分類 `failureKind` 與「沒額度」之交叉確認；`env` 以 `undefined` 明示移除者不遮）`onStdout`／`onStderr` 收到的是已遮蔽之文字（金鑰與內建憑證樣式皆為 `***`）且以列為單位**：一列要等換行才送出，故呼叫端行程被外力終止時，最後未滿一列不會落檔；逾時被終止者照常補送尾段。結果之 `stdout`／`stderr`／`error`／`failureDetail` 亦同字樣遮蔽（舊版字樣 `[REDACTED]` 已不用）；診斷家族另遮金鑰樣式集，偶有誤遮。

**逾時與假成功是兩回事**：逾時被殺時 `errorType` 為 `timeout`；權限不足（或提示詞層被禁止寫檔）則是 `ok: true`／exit 0，**根本不會產生 `errorType`**。看到「沒有結果但也沒有錯誤」先分清是哪一種，別互相誤診。

## 結構化輸出

Claude 的 JSON 輸出應與轉接器的驗證器搭配使用：

```javascript
await wda.dispatchClaude(prompt, {
    model: 'claude-fable-5-2',
    extraArgs: ['--effort', 'max', '--output-format', 'json'],
    validate: 'json',
    maxRetries: 1,
});
```

若需限制結構，再透過 `--json-schema` 傳入 JSON Schema 字串。`stream-json` 會產生 JSONL 事件，不能使用只接受單一 JSON 文件的 `validate: 'json'`。

## 轉接器契約（w-dispatch-ai 1.0.110）

**頂層 `opt` 之形狀（1.0.155 起）**：`undefined`／`null` 為未給；給了而非一般物件（字串、數字、布林、陣列、類別實例、`Object.create` 之物件、`Map`）即以 `params` 拒絕（`ok: false`、不起子程序、訊息不回顯值）；只讀 `opt` 之自有屬性（原型鏈上之鍵不被讀到）、每鍵一次，讀取拋錯之 getter 亦回 `params`。各鍵之值檢查不變（下段）。`dispatchAi`、`dispatchAiFallback`、`createAiCaller`、`dispatchAiWkf` 與 `getQuotaClaude` 之頂層 `opt` 同此。改前行為見 [references/claude-check-history.md](references/claude-check-history.md)〈頂層 opt 之形狀（1.0.155）〉。

**給了而無效之處置（1.0.109 起，勿再依賴「無效即退回預設」）**：影響安全或計費之純量 opt（`exe`、`cwd`、`skipPermissions`、`env`、`key`）**給了而無效（含 `''`）即以 `params` 拒絕**（`ok: false`、`attempts: 0`、不起子程序、訊息不回顯值）；`undefined`／`null` 才視為未給。`timeoutMs`、`maxRetries` 等量級／次數類則**視為未給而用預設**（不報錯）。要用預設就**不給該欄**（傳 `undefined`／`null`）。改前給了而無效之值不被拒絕而悄悄退回預設或另行處置，後果例：給了非布林之 `skipPermissions` 退回 `true` 而悄悄關掉權限閘門、`cwd` 退回目前目錄而在別的目錄動手、`model` 整段旗標不出現而改用 CLI 預設模型致計費改變、`fetch` 非函數改走全域 `fetch` 而發出真實請求、`pick` 非陣列視同未給而全取含付費條目、`maxRetries` 給 `Infinity` 令驗證不過者近乎無限重試；各項改前行為逐列見 [references/claude-check-history.md](references/claude-check-history.md)〈轉接器契約各列之改前行為〉。

**1.0.110 起再加三類，同樣回 `params`、`attempts: 0`、不起子程序（見下表各列）**：①影響計費之 `model`（給了而非原始非空字串）、`crossCheck`（給了而非布林）、`fetch`（交叉確認用，給了而非函數）；**`model: ''` 與未給照舊不帶旗標**（`''` 是文件載明之預設）；②`env` 各變數之值須為字串——`undefined` 合法（代表移除該變數，可遮蔽繼承值）、`''` 合法；`null`、數字、布林、物件、陣列、包裝物件、函數、`Symbol`、`BigInt` 回 `params`（訊息只寫不合規個數與首個之 `typeof`，不含值與變數名），**要移除變數就給 `undefined`，不要給 `null`**；`key` 模式亦同。③REST 與條目展開之同類收嚴見下表後兩段。**仍維持「給了無效視為未給」者**（不改變計費）：`maxRetries`、`timeoutMs`、`retryDelayMs`、`extraArgs`、`spawnGate`、`crossCheckModel`、`crossCheckBaseURL`，REST 之 `system`、`headers` 等；各 REST 轉接器之 `model` 本為必填、本就以 `params` 拒絕。

| 選項 | 轉接器預設值 | 行為 |
|---|---:|---|
| `key` | 省略 | 1.0.56 起：Anthropic Console 之 API 金鑰。給了即只在該次子程序設 `ANTHROPIC_API_KEY` 並移除繼承之父工作階段連結變數，改走 API 額度；省略即沿用訂閱登入（行為與舊版相同）。見〈以 Anthropic Console API 額度派工〉 |
| `crossCheck` | `true` | 1.0.57 起：帶金鑰之 CLI 回沒額度字樣時，以同金鑰對 REST 送極小請求確認（REST 成功即判 `env-error`）；`crossCheckBaseURL`／`crossCheckModel` 可改端點與模型。見〈失敗判讀：以 API 回應為準，不查餘額〉。**須為原始布林**：給了非布林（`0`、`''`、`'false'` 等）回 `params`、不起子程序（1.0.110 起）；未給為 `true`，`false` 才關閉 |
| `fetch` | 全域 `fetch` | 交叉確認之 REST 請求所用之 `fetch`（可注入替身）；給了而非函數回 `params`、不起子程序（1.0.110 起）；未給（`undefined`／`null`）用全域 `fetch` |
| `exe` | `claude` | 執行檔名稱或絕對路徑；給了而非非空字串（含 `''`）回 `params`（1.0.109 起） |
| `model` | 省略 | 有值時展開為 `--model <value>`；給了而非原始非空字串（數字、物件、包裝物件等）回 `params`（1.0.110 起）；未給（`undefined`／`null`）與 `''` 照舊不帶旗標 |
| `skipPermissions` | `true` | 加入 `--dangerously-skip-permissions`；須為原始布林，給了非布林回 `params`（1.0.109 起） |
| `extraArgs` | `[]` | 接在 Claude 固定旗標之後 |
| `timeoutMs` | `300000` | 逾時時終止程序樹；須為 1～2147483647 之整數或其十進位數字字串，其餘（0、負數、小數、超過上限、`Infinity`、`'0x10'`、包裝物件）視為未給而用 300000，不夾上限、不報錯（1.0.92 起） |
| `cwd` | 目前目錄 | 傳給子程序的工作目錄；給了而非非空字串（含 `''`）回 `params`（1.0.109 起） |
| `env` | 省略 | 額外子程序環境變數，只作用於該次呼叫、不污染 `process.env`（如需以 `CLAUDE_CODE_EFFORT_LEVEL` 傳 effort 時用得到）；以淺層副本轉傳（只讀一次）；**給了而非可讀之一般物件（字串含 `''`、數字、布林、陣列、`Map`、函數、包裝物件、不可讀者如拋錯之 getter、已撤銷之 `Proxy`）於啟動前回 `errorType: 'params'`**（1.0.109 起）；`key` 模式亦同，訊息仍遮蔽金鑰；**各變數之值須為字串**（1.0.110 起，`undefined` 與 `''` 合法，`null`、數字、布林、物件等回 `params`，見本節開頭） |
| `validate` | 省略 | 由套件自身判定（`src/runExecCli.mjs`；1.0.49 起不交 `execCli`）：規則字串或自訂函數，函數可回傳 Promise，等待時間算在同一次嘗試的 `timeoutMs` 內；拋錯、reject、逾時皆為 `OUTPUT_VALIDATION_FAILED`（`errorType: 'validation'`） |
| `spawnGate` | 未給＝不限 | **1.0.73 新增**，自用鍵、不轉交 `execCli`。每次 spawn 前守門（驗證不過而重試者每次重守）；預設與依據見〈逾時分層〉選項表 |
| `maxRetries` | `0` | 須為 0～4294967295 之整數或其十進位數字字串，其餘（`Infinity`、`'0x10'`、小數、負數、超過上限）視為未給＝0（1.0.109 起）；以判定後之值轉交 `execCli` |
| `retryDelayMs`、`onStdout`、`maxBuffer` 等 | 依選項而定 | 原樣轉交給 `wsemi` 的 `execCli`；長任務建議掛 `onStdout` 邊跑邊落檔。`stopRetryIf`、`beforeRetry` 為 `runExecCli` 自用、不轉傳（w-dispatch-ai 1.0.135 起；`beforeRetry` 為 wsemi 1.9.95 之新鍵，呼叫端給了也不會直達 `execCli`） |

**REST `dispatchApiAnthropic` 之同類收嚴（1.0.110 起，回 `params`、不送請求）**：`effort` 給了而不在 `low`／`medium`／`high`／`xhigh`／`max` 五值內（大小寫與前後空白亦拒）；未給與 `''` 照舊不送。`body` 給了而非一般物件（字串、數字、陣列、`Map` 等）；未給（`undefined`／`null`）、`{}`、一般物件照舊。`fetch` 給了而非函數；未給照舊用全域 `fetch`。`model` 本為必填，本就以 `params` 拒絕。其餘三個 REST 轉接器（`dispatchApiOpenaiCompat`／`dispatchApiOpenaiResponses`／`dispatchApiTypesafeSystemone`）之 `body` 規則同；`dispatchApiTypesafeSystemone` 之 `model` 另依 CLI 之 `model` 規則（給了而非原始非空字串回 `params`；未給與 `''` 用預設）。

**條目展開之同類收嚴（`resolveProviders`／`resolveCatalogue`／`createAiCaller`，1.0.110 起）**：這些函數沒有 `params` 結果通道，給了而無效一律**同步 throw**（建構時），訊息不回顯值、變數名、kind 名與 id：`exes` 各 kind 之值須為非空字串（`''`、數字、布林、物件等 throw；`undefined`／`null` 為未給該 kind）；`env`（金鑰來源）資料屬性之值與被取用之變數值須為字串（`undefined` 為缺值而停用條目，如前；`null`、數字等 throw）；`pick` 給了而非陣列 throw（見〈以 Anthropic Console API 額度派工〉）；`patch` 給了而非物件、或其內逐 id 之值給了而非一般物件 throw（id 之值為 `undefined`／`null` 視為未給該 id，未列之 id 照舊）；`resolveCatalogue`／`createAiCaller` 之 `catalogue` 給了而非陣列 throw（未給才用內建目錄，`[]` 為合法之空目錄，只用 `extraProviders`）。

提示詞透過 stdin 傳入，因此多行文字與 shell 特殊字元不需做命令列跳脫。不要再使用舊版的 `CLI_INPUT_FILE` 手法。

回傳結果包含 `{ ok, stdout, stderr, code, error, errorType, durationMs, pid, attempts }`（守門實際等過時另帶 `gateWaitedMs`，逾時放行者再帶 `gateFailOpen: true`，`durationMs` 不含守門等待）。必須檢查 `ok`；一般 CLI 失敗不會造成函式 reject。子進程未能啟動時 `code` 為 `null`、`pid` 為 `undefined`、`errorType` 為 `spawn`（1.0.48 起回結果物件，此前部分情形會 reject）；`durationMs` 含驗證時間。1.0.81 起：失敗（非零離開、訊號結束、逾時）之 `error` 為 `Exit code N: <尾段>`／`TIMEOUT after Ns: <尾段>`（尾段取子進程輸出之真正尾端並遮金鑰），另帶 `errorDetail: { exitCode, stderrTail, stdoutTail? }`；成功另帶 `finish`、`outputChars`。勿以 `error === 'Exit code 1'` 精確比對，改看 `errorDetail.exitCode`；`coolDetect` 之字樣判定照舊讀 `stdout`／`stderr`，不讀 `error`。

`w-dispatch-ai` 提供 UMD 預設匯出。請使用 `import wda from 'w-dispatch-ai'`，不要使用具名匯入。

### 表以外的細節一律查原始碼（當前安裝版）

上表只列常用鍵。**細部設定、權限、實際可用的模型、錯誤分類等只要不確定，就去讀當前安裝版的原始碼，不要憑記憶或猜測**——技能寫的是查核當日的狀態，套件與 CLI 都會滾動。

原始碼位置與查法（技能根的 `node_modules/w-dispatch-ai/src/`；不要用 `npm ls`／`require.resolve`）見 [dispatch-common.md〈表以外的細節一律查原始碼〉](references/dispatch-common.md)。

| 想知道 | 讀哪個檔 |
|---|---|
| 完整選項、預設值、固定旗標與其順序、哪些鍵不轉傳給 `execCli` | `src/dispatchClaude.mjs`（固定旗標順序為 `-p` → `--dangerously-skip-permissions` → `--model` → `extraArgs`；`exe`／`model`／`key`／`skipPermissions`／`extraArgs`／`input`／`crossCheck`／`crossCheckBaseURL`／`crossCheckModel`／`fetch` 為自用鍵（`key` 1.0.56 起、`crossCheck` 等 1.0.57 起），其餘鍵經 `src/runExecCli.mjs` 轉給 `execCli`（`validate` 除外，由該檔自行判定）） |
| 有哪些 kind、何時用 CLI 類何時用 REST 類 | `src/adapters.mjs` 檔頭（判準只有一條：這次呼叫需不需要工具） |
| 實際可用且已被實測過的模型條目（含權限鎖、金鑰環境變數、實測耗時） | `src/providers.mjs` |
| `validate` 規則語法與判定 | wsemi 之 `buildOutputValidator`（規則字串；w-dispatch-ai 1.0.139 起改用之並刪除本套件之複本 `src/buildValidator.mjs`）與 `src/runExecCli.mjs`（判定流程）——**1.0.49 起 CLI 類不再走 `wsemi/src/execCli.mjs` 內建的驗證器**，規則語法與 `execCli` 之 `opt.validate` 相同（同一函數建立）。`nonempty`／`json`／`min:N`，逗號串接須全部通過；自訂函數可回傳 Promise，拋錯或 reject 時 stderr 前綴 `validate threw: <訊息>`、逾時前綴 `validate timed out: did not settle within <N>s`。但**規則名稱打錯（如 `nonemtpy`）會被靜默忽略、等於完全沒驗**——判斷式沒有 `else` 分支，只有 `min:` 的參數無效（如 `min:abc`、`min:-3`、`min:1.5`、`min:0x2`）才算失敗。validate 字串要逐字核對，或直接傳自訂函數 |
| `errorType` 值域與判準 | `src/getErrorType.mjs` 檔頭一覽（`params`／`timeout`／`spawn`／`validation`／`exec`／`http`／`fetch`…；子進程未能啟動一律以結構判定為 `spawn`：`code` 為 `null` 且 `pid` 為 `undefined`；1.0.73 起 `spawnGate` 守門等待被 `shouldStop` 中止時亦回 `aborted`） |
| 逾時的完整機制 | **`README.md` 之「Timeout 總覽」是唯一把各層串起來的權威說明**（階梯結構、各參數預設、工作流總時長公式）；細節另見 `src/dfTimeoutMs.mjs`（統一預設 300000）、`src/castTimerMs.mjs`（`timeoutMs` 判定單一來源：1～2147483647 之整數才採用，其餘回預設，不夾上限）、`src/castCountOr.mjs`（`maxRetries` 等次數類之判定）、`src/readSafeOpt.mjs`（`exe`／`cwd`／`skipPermissions`／`env` 給了而無效即拒絕之判定；1.0.110 起另含 `model`／`crossCheck`／`fetch`／`effort`／`body`、`env`／`exes` 各值與 `pick`／`patch`／`catalogue` 之判定及遞補層用之 `SAFE_SPEC`）、`src/runExecCli.mjs`（自訂 `validate` 與子進程共用同一次嘗試之 `timeoutMs`）、`src/budgetFor.mjs`（只累加條目層 `timeoutMs`）、`src/dispatchAiFallback.mjs`（`budgetMs`／`minAttemptMs`／`cooldownMs`／`coolDetect`／`shouldStop` 之實際行為）、`src/dispatchAiWkf.mjs` 檔頭；守門等待在 spawn 之前、不計入 `timeoutMs`、計入 `budgetMs`，見 `src/cliSpawnGate.mjs` 檔頭【逾時歸屬】與 README 之「CLI spawn 守門」 |
| spawn 前機器級守門（`spawnGate`）：預設值與依據、同一瞬間整批放行之處理、成本實測、fail-open | `src/cliSpawnGate.mjs` 檔頭（含 `onTrace` 事件型別）與 `README.md` 之「CLI spawn 守門」；接點為 `src/runExecCli.mjs`（四家轉接器共用之單一入口） |
| 遞補層送出前的額度門檻（`quotaGate`）與額度帳（1.0.79 起） | `src/subQuotaGate.mjs` 檔頭（適用範圍、選項、fail-open）、`src/quotaLedger.mjs`（`store.quota` 形狀與 8 天上限）、`src/claudeLimitUntil.mjs`（Claude Code 官方額度訊息的重置時刻解析，只認實見字樣）、`src/quotaJudge.mjs`（視窗判定與快取）；claude 讀者為 `src/quota/getQuotaClaude.mjs` |
| 提示詞層之防寫前綴 | `src/wkf/noSideEffectPrefix.mjs`（前綴原文）、`src/wkf/callAiWithFallback.mjs`（預設掛上、`promptPrefix: ''` 才關閉） |
| 多供應商遞補、金鑰輪替、條目 id 命名規則 | `src/dispatchAiFallback.mjs` 檔頭 |

**檔頭註解是實測紀錄，不是設計說明**：踩過什麼坑、為什麼刻意不做某件事，都寫在那裡，而且通常比技能新。本轉接器原載「Claude Code 沿用帳號層級登入態、無 `key` 參數」——**1.0.56 起已有 `key`**（API 額度計費，見〈以 Anthropic Console API 額度派工〉）；不帶 `key` 時仍沿用登入態，做供應商輪替時訂閱條目是「另一個供應商」，`claude-api:` 條目則可在多把 `ANTHROPIC_KEYS` 之間輪替。與本技能所述不一致時，以原始碼與其實測註記為準，並回頭修技能。

## 失敗處理

- 模型或 effort 不存在：檢查 `claude --version` 與 `claude --help`；Claude Code **2.1.354** 已實測支援 `claude-fable-5-2` 與 `--effort max`（2026-12-22 以 `w-dispatch-ai` 實跑讀中文檔＋寫檔通過，9.3 秒；以 `--output-format json` 之 `modelUsage` 確認實際服務模型即 `claude-fable-5-2`）。`claude` 沒有 `models` 子命令，模型可用性只能以實跑或 `--help` 的別名說明確認。
- **Claude Code 2.1.332 之變動**：stream-json 事件流含 `rate_limit_event`（套件不解析；自行解析事件流者遇未知型別須略過、不當成錯誤）；依 Fable 額度訊息措辭比對額度字樣者，升版後須重核（措辭已改，推論未驗）；`--safe-mode`、`--permission-prompts none`、`--restricted` 本技能與套件皆未實測，用前自行驗。完整紀錄見 [references/claude-check-history.md](references/claude-check-history.md)。
- 認證失敗：執行 `claude auth`，或先完成互動式登入。
- 權限不足：症狀不是卡住也不是報錯，而是 exit 0 卻沒做事（見「權限」一節）。依任務所需的能力下限補 `--allowedTools`／`--permission-mode`，或在可信隔離環境使用 `skipPermissions: true`；補完再跑一次能力探測確認。
- 被中途砍斷：先看是哪一層砍的。有 `result.json` 且 `errorType: 'timeout'`，是第②層 `timeoutMs`（4 小時）到期；派工若掛在工具呼叫上（前景或 `run_in_background`），則是呼叫端在 10 分鐘／30 分鐘／2 小時整砍的，根本不會留下 `result.json`——改照〈逾時與等待〉detached 執行。不要靠拆任務去遷就過短的逾時。
- 回應截斷（有結果但內容不完整）：拆分任務或改用結構化輸出；`--max-budget-usd` 是花費上限，達標只會停工，不會提高完整度。
- 服務過載：只有在使用者接受替代模型時，才可加入 `--fallback-model claude-opus-5-6` 備援設定（寫完整模型名，不用 `opus` 等別名，理由同〈必要預設值〉）。

## 派什麼、怎麼驗收：審計／複審／規劃審核類派工先審表，再審方案

本技能只管「怎麼呼叫 Claude Code」與「給到任務所需的能力」；「派什麼、怎麼驗收」（先審表再審方案、被派對象須自行讀檔、複審找漏格、不可辨識內容須標明、收回後逐格核對、自審必有洞）之單一來源見 [dispatch-common.md〈派什麼、怎麼驗收〉](references/dispatch-common.md)；讀檔能力之權限見〈權限：先定能力下限，再往下收斂〉。

## 安裝檢查

```bash
claude --version
claude --help
which -a claude   # cmd 為 where claude；查 PATH 上有幾份
claude doctor     # 檢查安裝健康
claude update     # 原生安裝者更新（以套件管理員安裝者經該套件管理員更新）
claude install <版本>   # 指定版本（stable、latest 或版本號）；--force 已裝亦重裝
```

本機為原生安裝（2026-11-30 於 2.1.332 實查：`which claude` 指向 `~/.local/bin/claude`，`npm ls -g` 無 claude-code）。**原生安裝者更新用 `claude update`**（`claude update --help`：「Check for updates and install if available; package-manager installs update through the package manager」），**指定版本用 `claude install <版本>`**（`claude install --help`：「Install the Claude Code native build. Use [target] to pick a version (stable, latest, or a version number)」；`--force` 已裝亦重裝）。**不要另以 `npm install -g @anthropic-ai/claude-code` 再裝一份**：兩份並存時只有 PATH 上先找到者會被執行，更新另一份無效、版本與預期不符；以 `which -a claude`（cmd 為 `where claude`）查有幾份，`claude doctor` 查安裝。

`w-dispatch-ai` 由使用者統籌更新於技能根，**不要在專案裡 `npm install w-dispatch-ai`**（見 [dispatch-common.md〈安裝檢查〉](references/dispatch-common.md)）。

歷次查核（2026-09-23 至 2026-11-30 之各次對照表與實測紀錄）已移至 [references/claude-check-history.md](references/claude-check-history.md)；本技能之版本錨點：`w-dispatch-ai` 1.0.127，套件側以 Claude Code 2.1.332 實跑（本技能本輪未自行呼叫模型）。
