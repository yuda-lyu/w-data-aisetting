# dispatch-claude：逐版沿革與歷次查核對照表（自 SKILL.md 移入）

本檔收 SKILL.md 開頭之逐版括注、〈失敗處理〉之 Claude Code 2.1.332 版本變動、〈安裝檢查〉之各次對照表與實測紀錄（原文逐字自 SKILL.md 搬移，未刪改；其中「內建 providers N 條」「claude 條目 N 條」等為查核當日之狀態，不代表現況）。SKILL.md 只留現行行為；現行規則與本檔不一致時以 SKILL.md 與套件原始碼為準。各條目標題之括注為搬移來源與日期。

### 2026-12-22 對照（1.0.167；Claude 5.6 系列）

Anthropic 2026-12-21 發布 Opus 5.6（`claude-opus-5-6`）、Sonnet 5.6（`claude-sonnet-5-6`）、Fable 5.2（`claude-fable-5-2`）；Haiku 仍為 5.5。以 Claude Code **2.1.354**（訂閱登入）實跑，以 `modelUsage` 核對服務模型：

| 項目 | 2026-12-22 之結果 |
|---|---|
| 完整型號 | `claude-opus-5-6`、`claude-sonnet-5-6`（帶 `--effort xhigh`）、`claude-fable-5-2`（帶 `--effort max`，讀中文檔並寫檔，9.3 秒）皆成功且服務模型相符 |
| 別名 | `opus`、`sonnet` 已指向 5.6 |
| `--effort` 值域 | 不變：`low, medium, high, xhigh, max` |
| 內建條目 | `claude:opus-5.5`、`claude-api:opus-5.5`、`claude-api:sonnet-5.5`、`anthropic:opus-5.5`、`anthropic:sonnet-5.5` 改名為 `…-5.6`，舊 id 不留；`claude:sonnet` 與 haiku 三條不變 |
| REST（`dispatchApiAnthropic`） | 新終止原因 `schema_enforcement_failed`（只在呼叫端經 `opt.body` 帶結構化輸出或 strict 工具時出現）視為失敗：`errorType: 'incomplete'`、不重試 |
| API 預設 effort | Sonnet 5.6 為 `medium`（5.5 為 `high`）；內建條目皆明給 `high`，不受影響 |
| 思考設定 | Sonnet 5.6 不收 `thinking: { type: 'between_tools' }`（回 400） |
| Opus 5.6 以 API 金鑰計費 | 組織須允許 30 天資料保留，否則回 400 |
| 每百萬 token 定價（輸入／輸出） | Opus 5.6 $4／$20、Sonnet 5.6 $2／$10（同 5.5）；Fable 5.2 $8／$40 |

未驗證：以 API 金鑰計費之兩條路徑（`claude-api:`、`anthropic:`）未對 5.6 發真實請求。

### 開頭段之逐版括注（自 SKILL.md 開頭段搬移，2026-11-30）

使用 `w-dispatch-ai` 的 `dispatchClaude()` 執行 Claude Code（本技能對照 1.0.127〔逐版原始碼核對止於 1.0.112；1.0.113～1.0.127 之變動以套件 README 行為變更紀錄為準；2026-11-30 以 Claude Code 2.1.332 經套件派工函數實跑，旗標、輸出解析與額度字樣皆與前版相同，內建 providers 現為 43 條、claude 條目仍 5 條，見〈失敗處理〉與〈安裝檢查〉2026-11-30 對照〕，**1.0.111、1.0.112 對本轉接器無使用端改變**〔以 `src/` 核對：自 1.0.110 起 `dispatchClaude.mjs`、`dispatchApiAnthropic.mjs` 與 claude 條目皆未動，1.0.112 只動 `dispatchAntigravity` 與條目表之 `oc:opencode/hy4-flash-free`、agy 條目〕，故下列 1.0.110 之改變與〈轉接器契約〉、〈安裝檢查〉2026-11-23（1.0.110）對照仍為現行；`dispatchClaude()` 之固定旗標自 1.0.17 起未變動，**但 1.0.92 起 `timeoutMs`、1.0.105 起 `key`、1.0.109 起 `skipPermissions`／`exe`／`cwd`／`env`／`maxRetries` 給了無效值之處置已改為拒絕或視為未給；1.0.110 起再收嚴：影響計費之 `model`、`crossCheck`、`fetch` 與 `env` 各變數之值給了而無效即回 `params`（`attempts: 0`、不起子程序），REST `dispatchApiAnthropic` 之 `effort`／`body`／`fetch` 同；`resolveProviders`／`resolveCatalogue`／`createAiCaller` 之 `exes` 各值、`env` 值、`pick`、`patch`（含逐 id 之值）、`catalogue` 給了而無效即同步 throw，見〈轉接器契約〉與〈安裝檢查〉2026-11-23（1.0.110）對照**；1.0.73 起每次 spawn 前有機器級守門 `spawnGate`，claude 預設不限，見〈逾時分層〉選項表；1.0.79 起遞補層對**無金鑰**之 `claude` 條目於呼叫前先看額度、用量 ≥95% 即略過（`quotaGate`，遞補層選項、非 `dispatchClaude()` 的自用鍵），見〈逾時分層〉選項表；1.0.49 起 `validate` 改由套件自行判定，見〈轉接器契約〉；1.0.56 起可帶 Anthropic Console 之 API 金鑰改走 API 額度計費，見〈以 Anthropic Console API 額度派工〉；1.0.57 起帶金鑰之失敗結果多帶 `failureKind`，沒額度與上下文過長分開處置，見〈失敗判讀：以 API 回應為準，不查餘額〉）。轉接器會呼叫 `claude -p`、透過 stdin 傳入提示詞、管理逾時與程序樹清理，並一律回傳結果物件，不會因一般 CLI 失敗而 reject。

### 〈失敗處理〉Claude Code 2.1.332 之變動（自 SKILL.md〈失敗處理〉搬移，2026-11-30）

- **Claude Code 2.1.332 之變動（2026-11-30；套件以 `claude:sonnet` 條目原樣加 `--output-format stream-json --verbose` 實跑，見套件 README 第 103 條，本技能未重跑）**：`-p`、`--dangerously-skip-permissions`、`--model`、`--tools`、`--strict-mcp-config`、`--effort`（值域仍為 `low, medium, high, xhigh, max`）、`--output-format`、`--verbose` 皆仍在 `--help`；實跑 2.9 秒成交，`system/init` 之 `apiKeySource` 為 `none`（訂閱登入）、`tools` 只有 Glob／Grep／Read，`result/success` 之 `is_error`、`api_error_status`、`stop_reason` 欄位照舊。**stream-json 新增事件型別 `rate_limit_event`**：套件不解析、不影響結果；自行解析事件流者遇未知型別須略過、不當成錯誤。自 2.1.302 起之 changelog 另載：2.1.311 起 json／stream-json 字串內控制字元改以 `\uXXXX` 跳脫（解析後之值不變）；2.1.323 起 Fable 額度訊息改措辭（說明何時重置；套件之額度字樣解析本輪未見新措辭實例，**依舊措辭自行比對額度字樣者，升版後須重核**，此為推論，未驗）；2.1.326 起對不完整之 `--tools` 規則於啟動時印警告；新旗標 `--safe-mode`（停用 CLAUDE.md、技能等，探測與「只依提示詞行事」之派工可用）、`--permission-prompts none`、`--restricted`——**此三者本技能與套件皆未實測，用前自行驗**。`claude-fable-5-1`＋`max` 之組合未於 2.1.332 重跑（套件本輪以 sonnet 實跑）。

### 〈安裝檢查〉歷次對照表（2026-09-23 至 2026-11-30；自 SKILL.md〈安裝檢查〉搬移，2026-11-30）

2026-11-30 對照（1.0.127）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 101～108 條、套件 `src/providers.mjs` 實計與 2026-11-30 之四家 CLI 更新調研結論核對（套件側以 Claude Code **2.1.332** 經其派工函數最小實跑；**本技能本輪未自行呼叫模型**）。`dispatchClaude()` 之固定旗標與自用鍵無改變，**呼叫方式不變**：

| 項目 | 2026-11-30 之結果 |
|---|---|
| 已驗證 CLI 版本 | Claude Code **2.1.332**（上次對照為 2.1.302）；`w-dispatch-ai` **1.0.127**；旗標與 `--effort` 值域同前，變動詳見〈失敗處理〉 |
| 事件流 | stream-json 新增 `rate_limit_event`（套件不解析、不影響） |
| `getQuotaClaude` | 套件實跑 0.65 秒回 `ok`，視窗為 `7天`、`7天(Fable)` |
| `providers.mjs` | 內建 providers 現為 **43 條**（byKind：opencode 21、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1，2026-11-30 以套件 `providers.mjs` 實計）；claude 條目仍 5 條（`claude:sonnet`、`claude:opus-5.5`、`claude-api:` 3 條），逐欄不變；與 claude 無關之增條：opencode 4 條、agy 2 條、codex 1 條 |

2026-11-23 對照（1.0.110）：以 `w-dispatch-ai` **1.0.110** 之原始碼（`src/readSafeOpt.mjs`、`src/dispatchClaude.mjs`、`src/dispatchApiAnthropic.mjs`、`src/runExecCli.mjs`、`src/resolveProviders.mjs`、`src/resolveCatalogue.mjs`、`src/createAiCaller.mjs`、`src/dispatchAiFallback.mjs`）與 README 行為變更紀錄第 87、88 條核對（**未實際呼叫模型**）。`dispatchClaude()` 之固定旗標與自用鍵不變；**變的是給了無效值之處置再收嚴到影響計費之 opt 與 `env` 各變數之值**——使用端若依賴「無效即退回預設」或「`env` 值為 `null`／數字會被轉成字串」須改為不給該欄或給有效值（要移除 `env` 變數就給 `undefined`）：

| 項目 | 1.0.110 之行為（修前） |
|---|---|
| `model` | 給了而非原始非空字串回 `params`、不起子程序（修前整段 `--model` 不出現、改用 CLI 預設模型）；未給與 `''` 照舊不帶旗標 |
| `crossCheck`、`fetch`（交叉確認） | `crossCheck` 給了而非布林回 `params`（修前視為 `true` 而多發一則 REST 請求；未給仍為 `true`）；`fetch` 給了而非函數回 `params`（修前改走全域 `fetch` 而發出真實請求；未給用全域 `fetch`） |
| `env` 各變數之值（四家 CLI、`runExecCli`、`getQuotaClaude`、`getQuotaCodex`、`filterOpencodeFree`） | 須為字串：`null`、數字、布林、物件、陣列、包裝物件、函數、`Symbol`、`BigInt` 回 `params`、起任何子程序之前判（修前被 Node 轉成字面字串，`Symbol` 使 spawn 拋錯）；**`undefined`（移除該變數）與 `''` 合法** |
| REST `dispatchApiAnthropic` 之 `effort`、`body`、`fetch` | `effort` 不在五值內（大小寫與空白亦拒）、`body` 非一般物件、`fetch` 非函數回 `params`、不送請求（修前依序為：不送而用 API 預設檔位、被略過而用預設 `max_tokens`、改走全域 `fetch`）；未給（`effort` 另含 `''`）照舊 |
| `resolveProviders`／`resolveCatalogue`／`createAiCaller` | `exes` 各值須為非空字串、`env` 值須為字串（`undefined` 為缺值）、`pick` 須為陣列、`patch` 須為物件且逐 id 之值須為一般物件、`catalogue` 須為陣列，給了而無效同步 throw（修前分別為：略過、`String()` 轉成金鑰或停用條目、視同未給而全取含付費條目、略過、改用含付費條目之內建目錄）；未給與空陣列 `pick` 照舊 |
| 遞補層之條目層 `params` 失敗 | 另涵蓋上列 `model`／`crossCheck`／`fetch`／`effort`／`body` 與 `env` 資料屬性之值，於發 `try` 之前判，不發 `try`、`onUsage` 不入帳（`SAFE_SPEC` 新增之列） |
| 仍維持「給了無效視為未給」者 | `maxRetries`、`timeoutMs`、`retryDelayMs`、`extraArgs`、`spawnGate`、`crossCheckModel`、`crossCheckBaseURL`、REST 之 `system`／`headers` 等不改變計費之 opt |

2026-11-23 對照：以 `w-dispatch-ai` **1.0.109** 之原始碼（`src/dispatchClaude.mjs`、`src/readSafeOpt.mjs`、`src/castTimerMs.mjs`、`src/castCountOr.mjs`、`src/gateHints.mjs`、`src/runExecCli.mjs`、`src/cliSpawnGate.mjs`）與 README 行為變更紀錄第 77、79、82、83、86 條核對（**未實際呼叫模型**）。`dispatchClaude()` 之固定旗標（`-p`、`--dangerously-skip-permissions`、`--model`）與自用鍵（`exe`／`model`／`key`／`skipPermissions`／`extraArgs`／`input`／`crossCheck`／`crossCheckBaseURL`／`crossCheckModel`／`fetch`）不變；**變的是給了無效值之處置**——使用端若依賴「無效即退回預設」須改為不給該欄：

| 項目 | 1.0.109 之行為（修前） |
|---|---|
| `skipPermissions` | 給了非布林回 `params`（修前退回 `true`） |
| `exe`、`cwd` | 給了而非非空字串（含 `''`）回 `params`（修前退回 PATH 上之 `claude`／目前目錄） |
| `env` | 給了而非一般物件（含字串、數字、陣列、`Map`、函數、不可讀者）回 `params`，起子程序之前判（修前非物件視為未給、子程序繼承 `process.env`） |
| `maxRetries` | 0～4294967295 之整數或十進位數字字串才採用，`Infinity`、`'0x10'`、小數、超過上限視為未給＝0（修前 `Infinity` 令驗證不過者近乎無限重試） |
| `timeoutMs` | 1.0.92 起：1～2147483647 之整數才採用，其餘用預設 300000，不夾上限（修前超過上限者於 CLI 類被 `execCli` 改用其自有之 120000） |
| 遞補層 `shouldStop`／`minAttemptMs`／守門期限 | 與呼叫端 `spawnGate` 物件之同名鍵以「或」／「取較大者」合併；有期限時探針與排鎖等候受期限約束（見〈逾時分層〉選項表） |
| 遞補層之條目層 `params` 失敗 | 於發 `try` 之前判，不發 `try`、`onUsage` 不入帳 |
| `claude`／`claude-api:` 條目 | `key` 給了而無效即拒絕（1.0.105 起，見〈以 Anthropic Console API 額度派工〉）；內建 providers 當時為 35 條（claude 條目仍 5 條；現況見 2026-11-30 對照） |

2026-11-07 對照：以 `w-dispatch-ai` **1.0.80** 之原始碼與 README 行為變更紀錄第 67 條核對（讀 `src/subQuotaGate.mjs`、`src/quotaLedger.mjs`、`src/claudeLimitUntil.mjs`、`src/dispatchAiFallback.mjs` 檔頭與 `dispatchClaude.mjs` 之自用鍵；**未實際呼叫模型**，讀者耗時為套件同日之本機實測紀錄，本技能未重驗）：

| 項目 | 結果 |
|---|---|
| `dispatchClaude()` 固定旗標與自用鍵 | 固定旗標不變（`-p`、`--dangerously-skip-permissions`、`--model`）；README 第 67 條未載本轉接器之異動，`quotaGate`／`quotaUntilOf` 為遞補層（`dispatchAiFallback`／`createAiCaller`）選項，不是本轉接器的自用鍵、不轉傳，**呼叫方式不變** |
| `quotaGate`（1.0.79） | 擴及**無金鑰之 `claude` 條目**，預設開：額度帳 → `getQuotaClaude` → 任一適用視窗 ≥95% 即略過；模型別視窗只在 model 相符時計入；Claude Code 官方額度字樣的重置時刻會入帳；讀者失敗一律不擋；帶金鑰之 `claude`（`claude-api:`）不適用、行為不變 |
| 額度帳之帳號比對與重探（1.0.82） | 入帳時另記帳號識別（登入 email 之雜湊，帳內不存本文）；讀帳命中後依節流以讀者重探：有帳號識別之帳每 30 分鐘、無者之長視窗（距重置逾 6 小時）每 6 小時，節流起點記於帳、跨行程有效；帳號改變或重探之用量證據已低於門檻即作廢該帳並改依現況判定（換訂閱帳號後最長約 30 分鐘自動恢復）；讀者失敗、取不到帳號或無證據一律維持帳。要立即清帳：`forgetQuota(state 或 store, 'claude')`（`WDispatchAi.forgetQuota`；家族名、精確鍵或 `'*'`）。作廢時記 `quota-ledger-void` 事件（帳號只記雜湊前 8 碼） |
| `providers.mjs` | claude 條目仍 5 條（`claude:sonnet`、`claude:opus-5.5`、`claude-api:` 3 條）；全表 38 條（1.0.78 新增的 1 條為 `ocgo:`，與 claude 無關） |

2026-11-04 對照：以已發布的 `w-dispatch-ai` **1.0.73** 原始碼核對（取自 `npm pack` 之實際程式；**未實際呼叫模型**，守門之 CPU 實測為套件同日之紀錄，本技能未重驗）：

| 項目 | 結果 |
|---|---|
| `dispatchClaude()` 固定旗標與自用鍵 | 固定旗標不變（`-p`、`--dangerously-skip-permissions`、`--model`），`key`／`crossCheck` 等仍在；**新增自用鍵 `spawnGate`**（與 `spawnGateKind` 同為 `runExecCli` 自用、不轉交 `execCli`），**呼叫方式不變** |
| `spawnGate` 預設 | `KIND_DEFAULT_LIMITED` 只有 `opencode`；claude 未給即守門為 no-op（不查 `tasklist`／`ps`、不取樣）。依據為現役 `claude.exe` 之觀察，**未以真實 `claude -p` 派工量測** |

2026-10-18 查核：技能根實裝 `w-dispatch-ai` **1.0.53**，本機 Claude Code 為 **2.1.302**。

2026-10-25 查核：`w-dispatch-ai` **1.0.56** 新增 `key`（CLI）與 kind `api-anthropic`（REST）；於 Claude Code 2.1.302 以 `claude-haiku-5-5` 實測 CLI 帶 `key` 之 `apiKeySource` 為 `ANTHROPIC_API_KEY`、不帶為 `none`，REST 兩條皆成功。技能根 `package.json` 之相依升為 `^1.0.56`。

2026-10-25 追加：`w-dispatch-ai` **1.0.57** 新增 `failureKind`／`failureDetail`、CLI 沒額度之 REST 交叉確認（`crossCheck`、`crossCheckBaseURL`、`crossCheckModel`）、`probeAnthropicKeys`、`*_KEYS` 分號處置（見〈失敗判讀：以 API 回應為準，不查餘額〉）；未帶金鑰之訂閱路徑與其他 kind 不變。技能根 `package.json` 之相依升為 `^1.0.57`。

| 項目 | 結果 |
|---|---|
| `dispatchClaude()` 固定旗標與自用鍵 | 不變（`-p`、`--dangerously-skip-permissions`、`--model`），**呼叫方式不變** |
| 必要預設值 | `claude-fable-5-1` ＋ `--effort max` 維持不變；以 1.0.53 實跑「讀檔（中文）＋寫檔」通過（27 秒、檔案落地）；`--help` 之 `--effort` 值域仍為 `low, medium, high, xhigh, max` |
| `providers.mjs` | `claude:sonnet`、`claude:opus-5.5` 兩條不變（`--tools Read,Glob,Grep --strict-mcp-config --effort high`）；另新增 `agy:claude-sonnet-5-5-high`、`agy:claude-opus-5-5-high`（經 agy 呼叫，額度與 Claude Code 訂閱分開）；全表由 17 條增為 21 條 |
| `validate` | 1.0.49 起由套件自行判定（`src/runExecCli.mjs`）：可回傳 Promise、與子進程共用 `timeoutMs`，拋錯與逾時回 `validation`；規則名打錯仍被靜默忽略 |
| 啟動失敗與重試 | 1.0.48 起子進程未能啟動一律回結果物件（`spawn`，此前部分情形 reject），不重試、遞補鏈整組跳過；`env` 不可讀回 `params`（1.0.109 起 `env` 給了而非物件亦回 `params`，見 2026-11-23 對照） |
| 控制回調 | `coolDetect`／`shouldStop` 為同步契約（回傳 Promise 視同 `false`）；`coolDetect` 宜先排除 `validation` |

本次未於 2.1.302 重驗旗標表其餘項目，僅重查 `--effort` 值域與預設模型可用性。

2026-09-23 查核：npm 最新版為 `w-dispatch-ai` 1.0.34、Claude Code 本機實裝 2.1.280。

| 項目 | 結果 |
|---|---|
| `dispatchClaude()` 固定旗標與選項 | 與 1.0.17／1.0.22 相同（`-p`、`--dangerously-skip-permissions`、`--model`），**呼叫方式不變**；1.0.34 只改了 JSDoc 之模型範例（補上「全名固定版本 vs 別名隨 CLI 指向最新版」的說明） |
| 必要預設值 | `claude-fable-5-1` ＋ `--effort max` 維持不變，當日實跑通過；`--help` 明列 `--effort` 值域為 `low, medium, high, xhigh, max`，`max` 即最深 |
| **唯讀鎖換機制** | 條目由黑名單 `--disallowedTools Write,Edit,NotebookEdit,Bash` 改為白名單 **`--tools Read,Glob,Grep --strict-mcp-config`**——黑名單於 2026-09-23 金絲雀實測被 PowerShell 工具繞過而真的寫出檔案（見「權限」一節） |
| `providers.mjs` | claude 由 1 條增為 2 條：`claude:sonnet`（預設，遞補先試）與新增的 `claude:opus-5.5`（`model: 'claude-opus-5-5'` 寫全名而非別名 `opus`，以免日後新版 Opus 發布時無聲切換）；全表由 20 條縮為 15 條 |

`--effort` 之值域來自 `claude --help`；本技能未在 2.1.280 逐項重驗其餘旗標表，references 內的旗標清單沿用 2.1.258 之查核結果。

2026-09-30 追加查核：npm 最新版 `w-dispatch-ai` 為 **1.0.40**（技能根實裝 1.0.39），本機 Claude Code 為 **2.1.285**。

| 項目 | 結果 |
|---|---|
| 必要預設值 | `claude-fable-5-1` ＋ `--effort max` 維持不變；`--help` 之 `--effort` 值域仍為 `low, medium, high, xhigh, max`，`max` 即最深 |
| **不傳 effort 的實際檔位** | 套件條目註解記載：`-p` 未給 `--effort` 時實測為 `medium`（2.1.285，以 session 紀錄之 effort 欄確認）——所以「不傳」不等於「跑最深」 |
| `providers.mjs` | `claude:sonnet` 與 `claude:opus-5.5` 兩條之 `extraArgs` **新增 `--effort high`**（套件同版把各家條目強度統一為 `high`，以常數單一來源管理）；全表由 15 條增為 17 條 |
| 覆寫條目的陷阱 | 套件註解明寫「條目覆寫 `extraArgs` 時須一併帶上強度常數與防寫常數」——只寫 `--effort max` 會把唯讀白名單一起覆蓋掉 |

本次未於 2.1.285 重驗旗標表其餘項目，僅重查 `--effort` 值域與模型可用性。

### 轉接器契約各列之改前行為（原「修前」括注；自 SKILL.md、dispatch-common.md 移入，2026-11-30）

下表為 SKILL.md〈失敗判讀〉、〈權限〉、〈轉接器契約〉與 `references/dispatch-common.md`〈逾時分層〉各列原有之「修前」括注或子句，自「修前」起至該括注或子句結束，逐字移出（移出時其前後之連接標點「，」「；」「——」酌予一併去掉，使原位語法完整；原位其餘文字未改）。標「已見上表」者，其逐字原文已存於上列〈安裝檢查〉2026-11-23 對照之「1.0.110 之行為（修前）」表或「1.0.109 之行為（修前）」表，不重複搬。各列之現行規則在原位置；現行規則與本表不一致時以 SKILL.md 與套件原始碼為準。

| 原位置 | 被移出之原文（自「修前」起，逐字） |
|---|---|
| SKILL.md〈失敗判讀：以 API 回應為準，不查餘額〉「模型與強度依使用者指定」段，`pick` 須給陣列句 | 修前視同未給而全取、含這六條付費條目 |
| SKILL.md〈權限：先定能力下限，再往下收斂〉，`skipPermissions` 只接受原始布林句 | 修前非布林一律退回 `true` 而悄悄關掉權限閘門 |
| SKILL.md〈轉接器契約〉「1.0.110 起再加三類」段，①（`model`、`crossCheck`、`fetch`） | 修前分別為整段 `--model` 旗標不出現而改用 CLI 預設模型、視為 `true` 而多發一則 REST 請求、改走全域 `fetch` 而發出真實請求 |
| 同段，②（`env` 各變數之值） | 修前被 Node 轉成字面字串 `'null'`／`'123'` 交給子程序，`Symbol` 則使 spawn 拋錯 |
| SKILL.md〈轉接器契約〉選項表 `crossCheck` 列 | 已見上表（「1.0.110 之行為（修前）」表之 `crossCheck`、`fetch`（交叉確認）列） |
| 同表 `fetch` 列 | 已見上表（同表同列） |
| 同表 `exe` 列 | 已見上表（「1.0.109 之行為（修前）」表之 `exe`、`cwd` 列） |
| 同表 `model` 列 | 修前整段旗標不出現而改用 CLI 預設模型，計費隨之改變（上表 `model` 列另有較簡之同義括注，非逐字，故此處仍存全文） |
| 同表 `skipPermissions` 列 | 已見上表（「1.0.109 之行為（修前）」表之 `skipPermissions` 列） |
| 同表 `cwd` 列 | 修前退回目前目錄＝在別的目錄動手 |
| 同表 `env` 列 | 修前非物件視為未給而令子程序繼承 `process.env` |
| SKILL.md〈轉接器契約〉「REST `dispatchApiAnthropic` 之同類收嚴」段，`effort` | 修前不送而由 API 依模型決定檔位 |
| 同段 `body` | 修前被略過而丟掉呼叫端給的 `max_tokens`／`thinking` 等、改用預設 `max_tokens` |
| 同段 `fetch` | 已見上表（「1.0.110 之行為（修前）」表之 `crossCheck`、`fetch`（交叉確認）列） |
| 同段 `dispatchApiTypesafeSystemone` 之 `model` | 修前悄悄改用 `jev-latest` |
| SKILL.md〈轉接器契約〉「條目展開之同類收嚴」段，`exes` | 修前被略過而令條目之 `exe` 維持未給、子程序用 PATH 上之預設執行檔 |
| 同段 `env`（金鑰來源） | 修前數字被 `String()` 轉成金鑰、`null` 被當缺值而悄悄停用條目 |
| 同段 `patch` | 修前整份或該 id 被略過，覆寫之欄位如 `model` 悄悄丟掉 |
| 同段 `catalogue` | 修前改用含付費條目之內建目錄 |
| dispatch-common.md〈逾時分層〉「單次派工還會乘上去的」段，`maxRetries` 句 | 修前 `Infinity` 會令驗證不過者近乎無限重試 |
| dispatch-common.md〈逾時分層〉選項表 `minAttemptMs` 列 | 修前呼叫端之物件優先 |
| 同表 `shouldStop` 列 | 修前呼叫端給了則遞補層之中止請求不能中止守門等待 |

### 頂層 opt 之形狀（1.0.155）

2026-12-14 起（w-dispatch-ai 1.0.155；依套件 README 第 127 條與帳本 R-OWNOPT-1，本技能未自行實跑）：各派工入口之頂層 `opt` 只讀自有屬性、給了而非一般物件即回 `params`。修前：原始值（字串、數字、布林）與陣列視為 `{}` 而改用預設帳號／端點（不報錯）；以 lodash `get` 讀，會讀到原型鏈上之鍵（如 `Object.create({ key })` 之 `key`）；轉傳之鍵（`onStdout` 等）之 getter 拋錯使 async 函數 reject。

### 新增 `claude:haiku-5.5`（1.0.158）

2026-12-15 起（w-dispatch-ai 1.0.158；依套件 README 第 132 條與該條目註解，本技能未自行實跑）：訂閱登入版之 `claude:` 條目 2 → 3 條，新條目置群組最末。套件側以 Claude Code 2.1.347 依條目原樣實跑：簡答 4.4 秒、推理題 2.6 秒答對、讀中文檔 3.2 秒正確、要求寫檔 7.6 秒未落地（Write 未開放）；另以 `--output-format json` 之 `modelUsage` 確認服務模型為 `claude-haiku-5-5`。行為改變：全取（不給 `pick`）之遞補鏈多一條。
