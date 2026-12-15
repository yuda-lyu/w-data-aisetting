# dispatch-codex：歷次查核對照表（自 SKILL.md〈安裝檢查〉移入）

本檔收 SKILL.md 開頭段之逐版括注、〈安裝檢查〉2026-11-30 及更早之各次對照表與實測紀錄、〈模型驗證〉2026-10-27 之舊型錄快照、〈轉接器契約〉與〈沙箱與網路〉內之「修前」括注（原文逐字自 SKILL.md 搬移，未刪改〔僅文中指向 references/ 之相對連結之目標改為相對本檔之路徑〕；其中「全表 N 條」「尚無 terra 條目」「codex 條目 N 條」等為查核當日之狀態，不代表現況）。SKILL.md 只留現行行為；各條目標題之括注為搬移來源與日期。

### 開頭段之逐版括注（自 SKILL.md 開頭段搬移，2026-11-30）

使用 `w-dispatch-ai` 的 `dispatchCodex()` 執行自動化 Codex 任務（本技能對照 1.0.127〔`dispatchCodex()` 自 1.0.110 起無使用端改變，以套件 git 紀錄核對 `src/dispatchCodex.mjs` 自 1.0.110 起未再動；1.0.127 之內建條目表新增 `codex:gpt-6.2-sol`，codex 條目 3 → 4、內建 providers 共 43 條；2026-11-30 以 codex-cli 0.171.0 經套件派工函數實跑，旗標與 `--json` 事件解析皆與前版相同，見〈模型驗證〉與〈安裝檢查〉2026-11-30 對照〕，**1.0.111、1.0.112 對本轉接器無使用端改變**〔以 `src/` 核對：自 1.0.110 起 `dispatchCodex.mjs` 與 codex 條目皆未動，1.0.112 只動 `dispatchAntigravity` 與條目表之 `oc:opencode/hy4-flash-free`、agy 條目〕，故下列 1.0.110 之改變與〈轉接器契約〉、〈安裝檢查〉2026-11-23（1.0.110）對照仍為現行；`dispatchCodex()` 之固定參數自 1.0.17 起未變動，**但 1.0.109 起新增自用鍵 `cleanCodexRefs`（派工後預設清除該次新留下之 `refs/codex/*`）、帶 `--json` 時結果另帶 `raw`／`commands`，且 `sandbox`／`exe`／`cwd`／`env`／`maxRetries` 給了無效值之處置改為拒絕或視為未給；1.0.110 起再收嚴：影響計費之 `model` 給了而非原始非空字串、`env` 各變數之值給了而非字串（`undefined` 與 `''` 合法）即回 `params`（`attempts: 0`、不起子程序），見〈轉接器契約〉與〈安裝檢查〉2026-11-23（1.0.110）對照**；1.0.73 起每次 spawn 前有機器級守門 `spawnGate`，codex 預設不限，見〈逾時分層〉選項表；1.0.79 起遞補層對 `codex` 條目於呼叫前先看額度、用量 ≥95% 即略過（`quotaGate`，遞補層選項、非 `dispatchCodex()` 的自用鍵），見〈逾時分層〉選項表；1.0.49 起 `validate` 改由套件自行判定，見〈轉接器契約〉）。轉接器會呼叫 `codex exec`、透過 stdin 傳入提示詞、設定沙箱政策、略過 Git 儲存庫限制、管理逾時與程序樹清理，並以結果物件回報失敗。

### 〈模型驗證〉2026-10-27 之舊型錄快照（自 SKILL.md〈模型驗證〉搬移，2026-11-30）

Codex 0.163.0 的執行期模型型錄（`codex debug models`，2026-10-27 實查，全表 10 支、其中 `visibility: list` 者 8 支）新增 `gpt-6.1-terra`（priority 3、描述 `GPT-6.1 Terra Codex model.`、脈絡 500K），支援 `low`／`medium`／`high`／`xhigh`／`max`／`ultra`，`default_reasoning_level` 為 **`low`**，所以必須明確傳入 `max`。

（2026-10-27 型錄之完整表〔`gpt-6.1-sol`、`gpt-6-astra`、`gpt-6.1-terra`、`gpt-6-sol`、`gpt-6-luna`、`gpt-5.6-*` 之 priority、預設 effort、脈絡、備註〕移至 [references/codex-model-catalog-log.md](codex-model-catalog-log.md)；重點：`gpt-6.1-sol` priority 1、`gpt-6-astra` 2、**`gpt-6.1-terra` 3＝本技能必要預設值**，其預設 effort 為 `low`，所以必須明傳 `max`。）

### 〈安裝檢查〉2026-11-30、2026-11-23 對照表（自 SKILL.md〈安裝檢查〉搬移，2026-11-30）

2026-11-30 對照（1.0.127）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 101～108 條、套件 `src/providers.mjs` 實計與 2026-11-30 之四家 CLI 更新調研結論核對（套件側以 codex-cli **0.171.0** 經其派工函數最小實跑；**本技能本輪未自行呼叫 Codex**）。`dispatchCodex()` 之固定參數與自用鍵無改變，**呼叫方式不變**：

| 項目 | 2026-11-30 之結果 |
|---|---|
| 已驗證 CLI 版本 | codex-cli **0.171.0**（上次對照為 0.167.0／0.167.1）；`w-dispatch-ai` **1.0.127**；`exec`、`--sandbox`、`--skip-git-repo-check`、`-m`、`-c`／`--config`、`--json`、`-o` 皆仍在 |
| `--json` 與 `commands` | 套件以 `codex:gpt-6.1-terra` 條目原樣加 `--json` 實跑（12.7 秒成交）：事件 `thread.started`、`turn.started`、`item.started`／`item.completed`（`command_execution`）、`item.completed`（`agent_message`）、`turn.completed` 與 1.0.109 之解析一致，`commands[0]` 之 `exitCode`、`output` 正確、`raw` 有，`refs/codex/*` 未新增；另以 `codex:gpt-6.2-sol` 加 `--json` 實跑 9.5 秒成交，結果同形 |
| `getQuotaCodex` | 套件實跑 2.0 秒回 `ok`（視窗 `5小時`、`7天`） |
| `providers.mjs` | codex 條目 3 → **4**（新增 `codex:gpt-6.2-sol`，次序 luna → 6.2-sol → terra → 6.1-sol，既有三條逐欄不變）；內建 providers 現為 **43 條**（byKind：opencode 21、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1，2026-11-30 以套件 `providers.mjs` 實計） |
| 未驗 | 唯讀沙箱之寫檔金絲雀未對 `gpt-6.2-sol` 重測（沿用 sol 條目之實測）；`--trust`（0.169 起未信任目錄）本技能與套件皆未驗 |

2026-11-23 對照（1.0.110）：以 `w-dispatch-ai` **1.0.110** 之原始碼（`src/readSafeOpt.mjs`、`src/dispatchCodex.mjs`、`src/runExecCli.mjs`、`src/dispatchAiFallback.mjs`）與 README 行為變更紀錄第 87、88 條核對（**未實際呼叫 Codex**）。`dispatchCodex()` 之固定參數與自用鍵不變；**變的是給了無效值之處置再收嚴到影響計費之 `model` 與 `env` 各變數之值**——使用端若依賴「無效即退回預設」或「`env` 值為 `null`／數字會被轉成字串」須改為不給該欄或給有效值（要移除 `env` 變數就給 `undefined`）：

| 項目 | 1.0.110 之行為（修前） |
|---|---|
| `model` | 給了而非原始非空字串回 `params`、不起子程序（修前整段 `-m` 不出現、改用 Codex CLI 預設模型）；未給與 `''` 照舊不帶旗標 |
| `env` 各變數之值 | 須為字串：`null`、數字、布林、物件、陣列、包裝物件、函數、`Symbol`、`BigInt` 回 `params`、起任何子程序（含派工前之 git 基準列舉）之前判（修前被 Node 轉成字面字串，`Symbol` 使 spawn 拋錯）；**`undefined`（移除該變數）與 `''` 合法**；額度讀者 `getQuotaCodex` 之 `env` 同 |
| 遞補層之條目層 `params` 失敗 | 另涵蓋 `model` 給了而無效與 `env` 資料屬性之值非字串，於發 `try` 之前判，不發 `try`、`onUsage` 不入帳（`SAFE_SPEC` 新增之列） |
| 仍維持「給了無效視為未給」者 | `maxRetries`、`timeoutMs`、`retryDelayMs`、`extraArgs`、`spawnGate` 等不改變計費之 opt |

2026-11-23 對照：以 `w-dispatch-ai` **1.0.109** 之原始碼（`src/dispatchCodex.mjs`、`src/parseCodexEvents.mjs`、`src/cleanCodexRefs.mjs`、`src/readSafeOpt.mjs`、`src/castTimerMs.mjs`、`src/castCountOr.mjs`、`src/gateHints.mjs`、`src/runExecCli.mjs`、`src/cliSpawnGate.mjs`）與 README 行為變更紀錄第 79、80、82、83、86 條核對（**未實際呼叫 Codex**；`refs/codex/*` 之查證為套件 2026-11-22 對 Codex 0.167.1 之紀錄，本技能未重驗）。`dispatchCodex()` 之固定參數（`exec`、`--sandbox`、`--skip-git-repo-check`、`-m`）不變；**新增自用鍵 `cleanCodexRefs`，並改變給了無效值之處置**——使用端若依賴「無效即退回預設」須改為不給該欄：

| 項目 | 1.0.109 之行為（修前） |
|---|---|
| `--json` | 結果另帶 `raw`（完整事件流）與 `commands`（最後一次嘗試之命令、`exitCode`、`output`），`stdout` 不改；未帶 `--json` 不介入 |
| `cleanCodexRefs` | 預設 `true`：派工後刪該次新出現之 `refs/codex/*`（結果帶 `codexRefsRemoved`）；同 repo 他工作階段同時段新建者亦會被刪；非布林回 `params` |
| `sandbox`、`exe`、`cwd` | 給了而非非空字串（含 `''`）回 `params`（修前退回 `workspace-write`／PATH 上之 `codex`／目前目錄） |
| `env` | 給了而非一般物件（含字串、數字、陣列、`Map`、函數、不可讀者）回 `params`，起任何子程序（含派工前之 git 基準列舉）之前判（修前非物件視為未給、子程序繼承 `process.env`） |
| `maxRetries` | 0～4294967295 之整數或十進位數字字串才採用，`Infinity`、`'0x10'`、小數、超過上限視為未給＝0（修前 `Infinity` 令驗證不過者近乎無限重試） |
| `timeoutMs` | 1.0.92 起：1～2147483647 之整數才採用，其餘用預設 300000，不夾上限 |
| 遞補層 `shouldStop`／`minAttemptMs`／守門期限 | 與呼叫端 `spawnGate` 物件之同名鍵以「或」／「取較大者」合併；有期限時探針與排鎖等候受期限約束（見〈逾時分層〉選項表） |
| 遞補層之條目層 `params` 失敗 | 於發 `try` 之前判，不發 `try`、`onUsage` 不入帳 |
| `providers.mjs` | codex 條目當時為 3 條、內建 providers 當時為 35 條（現況見 2026-11-30 對照：codex 4 條、共 43 條） |

2026-11-13 查核：本機 Codex CLI **0.167.0**，技能根實裝 `w-dispatch-ai` **1.0.90**（npm 最新 1.0.92）；本輪只重驗「Windows 讀非 ASCII 檔案」一節：

| 項目 | 結果 |
|---|---|
| 讀中文檔（`read-only` 沙箱，`gpt-6.1-terra`／low，`--json` 事件比對，實呼 2 次） | `rg -n '^' -- <檔>`、`rg -n -m 3`、`rg -n -C 2 '<字>'`、`cmd /c type` 皆完好（含 1073 行完整檔，逐行與原檔一致、U+FFFD 0）；PowerShell 管線對照組失真（U+FFFD 81）。使用端回報之「`rg` 讀中文註解失真」**未能重現**，條件未留存；詳見該節〈重驗〉 |
| 驗收方式 | 派工加 `--json`，事件流之 `item.completed`（`command_execution`）`aggregated_output` 即 Codex 實際收到之內容（0.167.0 實測），不必翻 session 紀錄 |
| 未重驗 | 旗標表、型錄、沙箱擋寫、`dispatchCodex()` 與 1.0.91～1.0.92 之差異（未比對原始碼）；上表 0.156.1 之 `Get-Content` 等失真結果未於 0.167.0 重測 |

2026-11-07 對照：以 `w-dispatch-ai` **1.0.80** 之原始碼與 README 行為變更紀錄第 67 條核對（讀 `src/subQuotaGate.mjs`、`src/quotaLedger.mjs`、`src/dispatchAiFallback.mjs` 檔頭與 `dispatchCodex.mjs` 之自用鍵；**未實際呼叫模型**，讀者耗時為套件同日之本機實測紀錄，本技能未重驗）：

| 項目 | 結果 |
|---|---|
| `dispatchCodex()` 固定參數與自用鍵 | 不變（`exec`、`--sandbox`、`--skip-git-repo-check`、`-m`；自用鍵 `exe`／`model`／`sandbox`／`extraArgs`／`input`）；`quotaGate`／`quotaUntilOf` 為遞補層選項，不是本轉接器的自用鍵、不轉傳，**呼叫方式不變** |
| `quotaGate`（1.0.79） | 擴及 `codex` 條目（無 `keys` 者），預設開：額度帳 → `getQuotaCodex` → 任一適用視窗 ≥95% 即略過；codex 額度字樣不內建；讀者失敗一律不擋 |
| 額度帳之帳號比對與重探（1.0.82） | 入帳時另記帳號識別（登入 email 之雜湊，帳內不存本文）；讀帳命中後依節流以讀者重探：有帳號識別之帳每 30 分鐘、無者之長視窗（距重置逾 6 小時）每 6 小時，節流起點記於帳、跨行程有效；帳號改變或重探之用量證據已低於門檻即作廢該帳並改依現況判定（換訂閱帳號後最長約 30 分鐘自動恢復）；讀者失敗、取不到帳號或無證據一律維持帳。要立即清帳：`forgetQuota(state 或 store, 'codex')`（`WDispatchAi.forgetQuota`；家族名、精確鍵或 `'*'`）。作廢時記 `quota-ledger-void` 事件（帳號只記雜湊前 8 碼） |
| `providers.mjs` | codex 條目仍 3 條（`codex:gpt-5.6-luna`、`codex:gpt-6.1-terra`、`codex:gpt-6.1-sol`）；全表 38 條（1.0.78 新增的 1 條為 `ocgo:`，與 codex 無關） |

2026-11-04 對照：以已發布的 `w-dispatch-ai` **1.0.73** 原始碼核對（取自 `npm pack` 之實際程式；**未實際呼叫模型**，守門之 CPU 實測為套件同日之紀錄，本技能未重驗）：

| 項目 | 結果 |
|---|---|
| `dispatchCodex()` 固定參數與自用鍵 | 固定參數不變（`exec`、`--sandbox`、`--skip-git-repo-check`、`-m`）；**新增自用鍵 `spawnGate`**（與 `spawnGateKind` 同為 `runExecCli` 自用、不轉交 `execCli`），**呼叫方式不變** |
| `spawnGate` 預設 | `KIND_DEFAULT_LIMITED` 只有 `opencode`；codex 未給即守門為 no-op（不查 `tasklist`／`ps`、不取樣）。依據為現役 `codex.exe` 之觀察，**未以真實 `codex exec` 派工量測** |

2026-10-28 追加：`w-dispatch-ai` **1.0.59** 新增條目 `codex:gpt-6.1-terra`（`sandbox: 'read-only'`、強度 `high`，排在 luna 之後、sol 之前；欄位比照 sol）。`dispatchCodex()` 未變。唯讀沙箱金絲雀未對 terra 重測（沿用 sol 條目之實測）。

2026-10-27 查核：本機 Codex CLI **0.163.0**，技能根實裝 `w-dispatch-ai` **1.0.55**（npm 最新 1.0.57；`dispatchCodex()` 未變）。

| 項目 | 結果 |
|---|---|
| 必要預設模型 | `gpt-6.1-sol` → **`gpt-6.1-terra`**（使用者指定；OpenAI 同日發表）。`-m gpt-6.1-terra -c model_reasoning_effort="max"` 實跑通過，CLI 標頭回報 `model: gpt-6.1-terra`／`reasoning effort: max`；`dispatchCodex`＋`workspace-write` 以 `rg` 讀中文檔並寫檔通過（29 秒） |
| 型錄 | 10 支；`gpt-6.1-terra` 為 priority 3、預設 effort `low`、脈絡 500K（見「模型驗證」） |
| `providers.mjs` | 當時尚無 terra 條目（1.0.59 起才有，見上段），codex 為 `codex:gpt-5.6-luna`、`codex:gpt-6.1-sol` |

本次未重驗旗標表、沙箱與 Windows 讀非 ASCII 檔案之實測表（除上列 `rg` 讀中文外）。

2026-10-18 查核：技能根實裝 `w-dispatch-ai` **1.0.53**，本機 Codex CLI 為 **0.163.0**。

| 項目 | 結果 |
|---|---|
| `dispatchCodex()` 固定參數與自用鍵 | 不變（`exec`、`--sandbox`、`--skip-git-repo-check`、`-m`），**呼叫方式不變** |
| 必要預設值 | `gpt-6.1-sol` ＋ `model_reasoning_effort="max"` 維持不變；以 1.0.53、`sandbox: 'workspace-write'` 實跑「以 `rg` 讀中文檔＋寫檔」通過（69 秒、中文原樣讀回、檔案落地；CLI 標頭回報 `model: gpt-6.1-sol`） |
| 型錄 | 9 支，`gpt-6.1-sol` 仍為 priority 1、預設 effort `low`；`gpt-5.5` 已移除（見「模型驗證」） |
| `providers.mjs` | `codex:gpt-5.6-luna` 與 `codex:gpt-6.1-sol` 兩條不變，皆帶 `sandbox: 'read-only'` 與 `model_reasoning_effort="high"`；全表由 17 條增為 21 條（增加的是 opencode 與 agy 條目） |
| `validate` | 1.0.49 起由套件自行判定（`src/runExecCli.mjs`）：可回傳 Promise、與子進程共用 `timeoutMs`，拋錯與逾時回 `validation`；規則名打錯仍被靜默忽略。「靜默失敗警語」要求的自訂驗證函數因此也可以是 async |
| 啟動失敗與重試 | 1.0.48 起子進程未能啟動一律回結果物件（`spawn`，此前部分情形 reject），不重試、遞補鏈整組跳過；`env` 不可讀回 `params` |
| 控制回調 | `coolDetect`／`shouldStop` 為同步契約（回傳 Promise 視同 `false`）；`coolDetect` 宜先排除 `validation` |

本次未於 0.163.0 重驗旗標表與 Windows 讀非 ASCII 檔案之實測表；`rg` 讀中文於本次探測仍完好。

2026-09-27 補查：技能根實裝 `w-dispatch-ai` 1.0.39，`src/dispatchCodex.mjs` 之參數與固定旗標與 1.0.34 相同（`exe`／`model`／`sandbox`／`extraArgs`／`timeoutMs`／`cwd`／`validate`／`maxRetries`，旗標順序 `exec` → `--sandbox` → `--skip-git-repo-check` → `-m` → `extraArgs`）；Codex CLI 0.156.1。同日實測沙箱內 PowerShell 為受限語言模式與中文讀法（見「Windows 讀非 ASCII 檔案」），並新增「提示詞之限制句」一節。

2026-09-30 查核：npm 最新版為 `w-dispatch-ai` **1.0.40**（技能根實裝 1.0.39）、Codex CLI **0.159.2**。

| 項目 | 結果 |
|---|---|
| `dispatchCodex()` 固定參數與選項 | 與 1.0.17 起各版相同（`exec`、`--sandbox`、`--skip-git-repo-check`、`-m`），**呼叫方式不變** |
| 必要預設模型 | `gpt-6-sol` → **`gpt-6.1-sol`**（使用者指定）。以 `-m gpt-6.1-sol -c model_reasoning_effort="max" --sandbox read-only` 實跑通過，CLI 標頭回報 `model: gpt-6.1-sol`／`reasoning effort: max` |
| 型錄重排 | `gpt-6.1-sol` 升為 priority 1、預設 effort 為 `low`；`gpt-6-sol` 退為 priority 3 並改標為前代（見「模型驗證」） |
| 推理值域 | 沿用 2026-09-23 由 API 400 錯誤訊息取得之權威清單：`none`／`minimal`／`low`／`medium`／`high`／`xhigh`／`max`；型錄另列 `ultra`（編排模式非更深推理） |
| `providers.mjs` | `codex:gpt-6-sol` 已換成 **`codex:gpt-6.1-sol`**（套件同日跟進使用者指示），與 `codex:gpt-5.6-luna` 並存；**兩條都新增自帶推理強度 `['--config','model_reasoning_effort="high"']`**——是 `high` 不是本技能的 `max`，照抄條目要自己覆寫。全表由 15 條增為 17 條 |
| 條目為何寫全名不寫別名 | 套件條目註解記載：Codex 沒有「最新版 sol」之別名（官方 Models 文件未載、`model/list` 各筆亦無別名欄位且 `upgrade` 為 null），不給 `-m` 則改用執行機 `config.toml` 之 model（實測不帶 `-m` 時跑 `gpt-5.6-sol`），故新版發布時**必須手動換 slug** |

Codex 0.152.1 相對 0.149.0 之派工相關差異（沿用前次查核）：`--full-auto` 已移除（實測回 `unexpected argument`），新增 `--enable`／`--disable`／`--approve-for-me`／`--dangerously-bypass-hook-trust`／`--thread-source`／`--color`；詳見 references。**0.156.1 未重新逐項比對旗標表**，Windows elevated 沙箱之行為亦維持 0.149／0.152.1 之查核結論（本機 `setup_marker.json` 存在，`--sandbox read-only` 於 0.156.1 實跑正常）。

### 轉接器契約內之改前行為括注（自 SKILL.md 搬移，2026-11-30）

SKILL.md〈沙箱與網路〉之「`sandbox` 給了而無效即拒絕」段，與〈轉接器契約〉之「1.0.110 起再加兩類」段及選項表各列，原有下列「修前…」括注或子句（兼作危害說明，逐列重複而拉長各列）；現已自 SKILL.md 移出，各處只留規則與版本錨點，並於〈轉接器契約〉開頭段以一句合併之危害例指向本節。下表「被移出之原文」自「修前」起、至該括注或子句結束止（不含外層括號與前後連接之標點），逐字；「原位置」欄括號內為移出後該處之樣子。

| 原位置（節或列名） | 被移出之原文 |
|---|---|
| 〈沙箱與網路〉「`sandbox` 給了而無效即拒絕」段，「**不再退回 `workspace-write`**」之後之全形括注（移出後：「**不再退回 `workspace-write`**。要用預設就不給該欄…」） | 修前要求 `read-only` 之意圖寫錯型別時會被悄悄放寬成可寫 |
| 〈轉接器契約〉「1.0.110 起再加兩類」段，①`model` 句，「——」之後之子句（移出後：「…（數字、物件、包裝物件等）；**`model: ''` 與未給（`undefined`／`null`）照舊不帶旗標**…」；前導之「——」一併移出） | 修前整段 `-m` 旗標不出現而改用 Codex CLI 自己決定之預設模型（計費隨之改變） |
| 〈轉接器契約〉同段，②`env` 各變數之值句，「回 `params`（…）」括注內之前半（移出後：「回 `params`（訊息只寫不合規個數與首個之 `typeof`，不含值與變數名）」；其後之分號一併移出） | 修前被 Node 轉成字面字串 `'null'`／`'123'` 交給子程序，`Symbol` 則使 spawn 拋錯 |
| 〈轉接器契約〉選項表 `exe` 列，行為欄括注（移出後：「（1.0.109 起）」；前導之逗號一併移出） | 修前退回 PATH 上之 `codex` |
| 〈轉接器契約〉選項表 `model` 列，行為欄括注（移出後：「（1.0.110 起）」；前導之逗號一併移出） | 修前整段旗標不出現而改用 Codex 預設模型 |
| 〈轉接器契約〉選項表 `sandbox` 列，行為欄括注（移出後：「（1.0.109 起）」；前導之逗號一併移出） | 修前退回 `workspace-write` |
| 〈轉接器契約〉選項表 `cwd` 列，行為欄括注（移出後：「（1.0.109 起）」；前導之逗號一併移出） | 修前退回目前目錄＝在別的目錄動手 |
| 〈轉接器契約〉選項表 `env` 列，行為欄括注（移出後：「（1.0.109 起，於派工前之 git 基準列舉**之前**即判）」；其後之分號一併移出，前導之逗號保留） | 修前非物件視為未給而令子程序繼承 `process.env` |

與本檔上方既有文字之關係：上列 8 處與〈安裝檢查〉2026-11-23 對照（1.0.110、1.0.109）兩張表內之「修前」文字含義相近而措辭不同，並無整個子句逐字相同者，故 8 處皆於上表逐字存列，不以「已見」代替。相近處為：`sandbox`／`exe`／`cwd` 三列，近於 1.0.109 表「`sandbox`、`exe`、`cwd`」列之「（修前退回 `workspace-write`／PATH 上之 `codex`／目前目錄）」（其中「修前退回 `workspace-write`」之字串另已見該合併括注之開頭，惟該括注為三者合寫、非同一子句）；`env` 列，近於 1.0.109 表「`env`」列之「（修前非物件視為未給、子程序繼承 `process.env`）」；`model` 列與 ① 句，近於 1.0.110 表「`model`」列之「（修前整段 `-m` 不出現、改用 Codex CLI 預設模型）」；② 句，近於 1.0.110 表「`env` 各變數之值」列之「（修前被 Node 轉成字面字串，`Symbol` 使 spawn 拋錯）」；〈沙箱與網路〉段之「`read-only` 之意圖寫錯型別時被放寬成可寫」於本檔他處無對應，僅見於上表。

### 頂層 opt 之形狀（1.0.155）

2026-12-14 起（w-dispatch-ai 1.0.155；依套件 README 第 127 條與帳本 R-OWNOPT-1，本技能未自行實跑）：各派工入口之頂層 `opt` 只讀自有屬性、給了而非一般物件即回 `params`。修前：原始值（字串、數字、布林）與陣列視為 `{}` 而改用預設帳號／端點（不報錯）；以 lodash `get` 讀，會讀到原型鏈上之鍵（如 `Object.create({ key })` 之 `key`）；轉傳之鍵（`onStdout` 等）之 getter 拋錯使 async 函數 reject。

### 新增 `codex:gpt-6-luna`（1.0.158）

2026-12-15 起（w-dispatch-ai 1.0.158；依套件 README 第 132 條與該條目註解，本技能未自行實跑）：codex 條目 4 → 5 條，新條目置群組最前，舊 `codex:gpt-5.6-luna` 因仍在型錄而保留。套件側以 codex-cli 0.174.0 依條目原樣實跑：簡答 5.4 秒、推理題 5.3 秒答對、讀中文檔 16.6 秒正確、寫檔 14.5 秒被唯讀沙箱擋下而未落地。行為改變：全取（不給 `pick`）之遞補鏈首條 codex 由 `codex:gpt-5.6-luna` 改為 `codex:gpt-6-luna`。
