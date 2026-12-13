# dispatch-antigravity：逐版沿革與歷次查核對照表（自 SKILL.md 移入）

本檔收 SKILL.md 開頭段之逐版括注、〈安裝檢查〉2026-11-30 及更早之各次對照表與實測紀錄、〈必要預設值〉之 Hydrogen 與 3.8 Flash 沿革段、〈轉接器契約〉等處之改前行為括注（原文逐字自 SKILL.md 搬移，未刪改〔僅文中指向 references/ 之相對連結之目標改為相對本檔之路徑〕；其中「全表 N 條」「尚無／僅 N 條 agy 條目」「agy 條目 N 個」等為查核當日之狀態，不代表現況）。2026-11-13 查核表末列之「**已知與 1.0.92 不符待另案更正**」（`timeoutMs` 無效值改用預設、`--print-timeout` 推導不再封頂）已於 2026-11-23 更正於 SKILL.md〈逾時分層〉與〈轉接器契約〉。SKILL.md 只留現行行為；各條目標題之括注為搬移來源與日期。

### 開頭段之逐版括注（自 SKILL.md 開頭段搬移，2026-11-30）

使用 `w-dispatch-ai` 的 `dispatchAntigravity()` 執行自動化 Antigravity 任務（本技能對照 1.0.127〔1.0.113～1.0.127 對 agy 轉接器之固定旗標與自用鍵無改變，`src/dispatchAntigravity.mjs` 自 1.0.112 起未再動（以套件 git 紀錄核對）；變的是額度群組判定與內建條目表：agy 1.5.20 之 `/usage` 已無獨立之「Gemini 4 Argon」群組，`quotaGate` 之群組候選改為〔Gemini 4 Argon, Gemini Models〕；內建 agy 條目 5 → 7，新增 `agy:gemini-4-neon-high`、`agy:gemini-4-carbon-high`；2026-11-30 以 agy 1.5.20 經套件派工函數實跑，見〈安裝檢查〉2026-11-30 對照〕，其中預設模型與〈skipPermissions: false 只擋工作區外之寫入〉另依 2026-11-13 之 1.0.92 內建條目與 agy 1.5.7 實測更新，見文末對照；固定旗標與自用鍵自 1.0.17 起未變動，**但 1.0.92 起 `timeoutMs` 無效值改用預設 300000、`printTimeout` 之推導不再另行封頂，1.0.109 起 `skipPermissions`／`addDirs`／`exe`／`cwd`／`env`／`maxRetries` 給了無效值之處置改為拒絕或視為未給；1.0.110 起再收嚴：影響計費之 `model`、`effort` 給了而非原始非空字串、`env` 各變數之值給了而非字串（`undefined` 與 `''` 合法）即回 `params`（`attempts: 0`、不起子程序），見〈逾時分層〉、〈轉接器契約〉與〈安裝檢查〉2026-11-23（1.0.110）對照；1.0.112 起新增選項 `readOnly`（agy 真防寫：加 `--settings` 內聯 `permissions.deny`，自用鍵由九個增為十個），且內建 agy 條目皆自帶 `readOnly: true`（1.0.112 起 5 個，1.0.127 起 7 個）——以內建條目派工者，工作區內寫入由放行改為被擋（行為變更；須寫入者見〈權限〉與〈`readOnly`：agy 真防寫〉），見〈轉接器契約〉與〈安裝檢查〉2026-11-24（1.0.112）對照；1.0.111 對本轉接器無使用端改變，`readOnly` 未開時固定旗標與 1.0.110 逐位相同**（1.0.73 另加自用鍵 `spawnGate`：每次 spawn 前有機器級守門，agy 預設不限，見〈逾時分層〉選項表；1.0.80 另加自用鍵 `promptVia`：提示詞不超過 30,000 字元仍走 `--print`、逐位元不變，超過才改走 stdin，見〈提示詞傳輸〉；1.0.79 起遞補層對 agy 條目於送出前先看額度，見〈逾時分層〉選項表之 `quotaGate`），**但 1.0.50 起 `printTimeout` 的推導反轉為晚於外層**，見〈逾時分層〉）。執行檔名稱是 `agy`，且 CLI 須為 **1.1.25 以上**（見下方「CLI 版本下限」；2026-11-13 以 1.5.7 實測通過，2026-11-30 套件以 1.5.20 實跑通過）。轉接器會設定 print 模式、權限、模型／effort、工作區目錄、互相配合的內外層逾時，並維持不 reject 的結果契約。

### 〈必要預設值〉為何是 Hydrogen 與 3.8 Flash 之沿革（自 SKILL.md〈模型與 effort 規則前之段落〉搬移，2026-11-30）

**為何是 Hydrogen（2026-11-13 由 3.8 Flash 換上）與 3.8 Flash 之沿革**：使用者於 2026-11-13 指定把派工遞補鏈之 agy 末段由 `gemini-3.8-flash-high` 改為 `gemini-4-hydrogen-high`，與 `w-dispatch-ai` 1.0.92 內建條目 `agy:gemini-4-hydrogen-high` 一致；3.8 Flash 仍在型錄、`agy:gemini-3.8-flash-high` 條目仍在（下游以 id 引用，未下架），2026-09-03 至 2026-11-13 為本技能預設。換上之查核（`agy models` 列 Hydrogen 四檔、實呼「讀中文檔第 1 行＋寫檔」13.5 秒成交、中文原樣讀回、檔案落地）與 3.8 Flash 之沿革（agy 1.1.25 進入型錄、當時之耗時數字）已移至 [references/agy-model-history.md](agy-model-history.md)。**agy 耗時起伏大，單次數字不可據以比較 Hydrogen 與 3.8 之快慢**。

### 〈安裝檢查〉2026-11-30、2026-11-24、2026-11-23 對照表（自 SKILL.md〈安裝檢查〉搬移，2026-11-30）

2026-11-30 對照（1.0.127）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 101～108 條、套件 `src/providers.mjs`／`src/subQuotaGate.mjs` 與 2026-11-30 之四家 CLI 更新調研結論核對（套件側以 agy **1.5.20** 經其派工函數最小實跑；**本技能本輪未自行呼叫 agy**）。`dispatchAntigravity()` 之固定旗標與自用鍵（十個）無改變；**變的是額度群組判定與內建條目表**：

| 項目 | 2026-11-30 之結果 |
|---|---|
| 已驗證 CLI 版本 | agy **1.5.20**（上次對照為 1.5.12／1.5.7）；`w-dispatch-ai` **1.0.127**；`--dangerously-skip-permissions`、`--settings`、`--print-timeout`、`--model`、`--effort`、`--add-dir`、`--print`、`--input-format`／`--output-format stream-json` 皆仍在 |
| 實跑 | `agy:gemini-4-hydrogen-high` 條目原樣：argv 路徑 6.0 秒回 `OK`、`promptVia: 'stdin'`（stream-json）6.0 秒回 `OK`（`raw` 事件 `init`／`step_update`／`result`）；`readOnly` 金絲雀（要求寫入工作區內之檔）10.8 秒、`ok: true`、stdout `WRITE=FAILED`、檔案未落地，與 1.5.12 同 |
| `/usage` 群組 | 無「Gemini 4 Argon」群組，只剩「Gemini Models」「Claude and GPT models」；`quotaGate` 之 Argon 群組候選改為〔Gemini 4 Argon, Gemini Models〕（1.0.127，README 第 101 條） |
| 型錄 | 27 項：新增 Neon（low／medium／high／xhigh）、Carbon（low／medium／high）、Orchestrator (Neon)／(Carbon)；`/effort`：Neon 含 xhigh、Carbon 到 high |
| 內建條目 | agy 條目 5 → **7**（新增 `agy:gemini-4-neon-high`、`agy:gemini-4-carbon-high`，欄位比照 Hydrogen；皆屬「Gemini Models」）；內建 providers 現為 **43 條**（byKind：opencode 21、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1，2026-11-30 以套件 `providers.mjs` 實計） |
| 指定條目 | 以 `pick` 依序指名內建條目即自訂遞補序；以內建條目派工要寫報告檔者，`patch` 覆寫 `{ readOnly: false, skipPermissions: true }`（見〈以 `pick`＋`patch` 指定特定條目〉） |
| changelog 載而未驗 | 1.5.13：stream-json 重試後成功仍報 `ERROR` 已修（影響〈提示詞傳輸〉stdin 路徑之 `result.status` 判讀，本技能未驗）；1.5.14：Auto 模式可不經詢問讀工作區外之檔（見〈權限〉）；1.5.15：不再刪除 500 筆以外之舊對話 |

2026-11-24 對照（1.0.112）：以 `w-dispatch-ai` **1.0.112** 之原始碼（`src/dispatchAntigravity.mjs`、`src/providers.mjs`、`src/readSafeOpt.mjs`）與 README 行為變更紀錄第 89、90 條核對（**未實際呼叫 agy**；agy 1.5.12 之實測為套件側所做，本技能未重驗；1.0.111 對本轉接器無使用端改變）。固定旗標順序（`readOnly` 未開時）與其餘自用鍵不變；**變的是新增 `readOnly`，且內建 5 個 agy 條目自帶 `readOnly: true`**——使用端若依賴內建 agy 條目能寫入工作區（審計寫報告檔、寫測試）須以 `patch` 覆寫 `{ readOnly: false, skipPermissions: true }`（只改 `skipPermissions` 不足）：

| 項目 | 1.0.112 之行為（修前） |
|---|---|
| `readOnly`（新選項） | Boolean，預設 `false`（不帶旗標，旗標與 1.0.110 逐位相同）；`true` 加 `--settings '{"permissions":{"deny":["write_file(*)","command(*)"]}}'`，擋工作區內之檔案工具與 shell 寫入、讀取照常；兩條缺一不可（只 deny `write_file` 會被 shell 繞過）；給了而非布林回 `params`；`extraArgs` 自帶 `--settings` 與 `readOnly: true` 並用回 `params`；與 `skipPermissions: true` 並用仍擋 |
| 內建 5 個 agy 條目 | 皆帶 `readOnly: true`（**行為變更**；修前只帶 `skipPermissions: false`，工作區內寫入照樣落地、只擋工作區外）；被擋時 `ok: true` 與非空說明文字（不同於工作區外被自動拒絕之空輸出），判被擋看檔案是否落地 |
| 遞補層之條目層 `params` 失敗 | 另涵蓋 `readOnly` 給了而非布林，於發 `try` 之前判，不發 `try`、`onUsage` 不入帳（`SAFE_SPEC` 新增之列） |
| 條目表 | 全表 **36 條**（新增 `oc:opencode/hy4-flash-free`；antigravity 仍 5 條） |
| 未實測 | Claude 兩個 agy 條目之 `readOnly`；`--settings` 之最低 agy 版本（舊版不認時 agy 自身回旗標錯誤而失敗，不會靜默放行寫入）；`extraArgs` 與 `readOnly` 各給 `--settings` 時之合併語意（故以 `params` 拒絕） |
| 原有「`skipPermissions: false` 只擋工作區外」之敘述 | 仍成立（直接呼叫 `readOnly` 預設 `false`）；改的是**真防寫用 `readOnly`**，審計寫報告檔者用 `skipPermissions: true` 且不給 `readOnly` |

2026-11-23 對照（1.0.110）：以 `w-dispatch-ai` **1.0.110** 之原始碼（`src/readSafeOpt.mjs`、`src/dispatchAntigravity.mjs`、`src/runExecCli.mjs`、`src/dispatchAiFallback.mjs`）與 README 行為變更紀錄第 87、88 條核對（**未實際呼叫 agy**）。固定旗標順序與自用鍵不變；**變的是給了無效值之處置再收嚴到影響計費之 `model`／`effort` 與 `env` 各變數之值**——使用端若依賴「無效即退回預設」或「`env` 值為 `null`／數字會被轉成字串」須改為不給該欄或給有效值（要移除 `env` 變數就給 `undefined`）：

| 項目 | 1.0.110 之行為（修前） |
|---|---|
| `model`、`effort` | 給了而非原始非空字串回 `params`、不起子程序（修前整段 `--model`／`--effort` 不出現、改用 agy 預設模型與檔位）；未給與 `''` 照舊不帶旗標 |
| `env` 各變數之值 | 須為字串：`null`、數字、布林、物件、陣列、包裝物件、函數、`Symbol`、`BigInt` 回 `params`、於 stdin 路徑之 `agy --version` 探測之前判（修前被 Node 轉成字面字串，`Symbol` 使 spawn 拋錯）；**`undefined`（移除該變數）與 `''` 合法** |
| 遞補層之條目層 `params` 失敗 | 另涵蓋 `model`／`effort` 給了而無效與 `env` 資料屬性之值非字串，於發 `try` 之前判，不發 `try`、`onUsage` 不入帳（`SAFE_SPEC` 新增之列） |
| 仍維持「給了無效視為未給」者 | `promptVia`、`printTimeout`、`maxRetries`、`timeoutMs`、`extraArgs`、`spawnGate` 等不改變計費之 opt |

2026-11-23 對照：以 `w-dispatch-ai` **1.0.109** 之原始碼（`src/dispatchAntigravity.mjs`、`src/readSafeOpt.mjs`、`src/castTimerMs.mjs`、`src/castCountOr.mjs`、`src/gateHints.mjs`、`src/runExecCli.mjs`、`src/cliSpawnGate.mjs`）與 README 行為變更紀錄第 73、79、82、83、86 條核對（**未實際呼叫 agy**；agy 版本、型錄與 `/effort` 仍依 2026-11-13 於 1.5.7 之實查，未重驗）。固定旗標順序與九個自用鍵（`exe`／`model`／`effort`／`skipPermissions`／`printTimeout`／`addDirs`／`extraArgs`／`input`／`promptVia`）不變；**更正 2026-11-13 查核表之「已知與 1.0.92 不符待另案更正」**（`timeoutMs` 無效值改用預設、`--print-timeout` 推導不再封頂，已於〈逾時分層〉與〈轉接器契約〉更正），並補 1.0.109 之變動——使用端若依賴「無效即退回預設」須改為不給該欄：

| 項目 | 現行行為（修前） |
|---|---|
| `timeoutMs` | 1.0.92 起：1～2147483647 之整數才採用，其餘（超過上限、`Infinity`、`'0x10'`、小數、包裝物件）用預設 300000，不夾上限（修前超過上限者 CLI 類被 `execCli` 改用其自有之 120000、REST 類被 Node 視為 1 毫秒） |
| `--print-timeout` 推導 | `floor(timeoutMs / 1000) + 30` 秒，不另行封頂；`timeoutMs` 無效而用預設時為 `330s`（修前超過上限者得 `2147513s`） |
| `skipPermissions` | 給了非布林回 `params`（修前退回 `true`，即關掉權限閘門） |
| `addDirs` | 給了非陣列、不可讀、元素數逾 10000、或非空而元素全無效者回 `params`（修前退回 `[cwd]`，放寬可視範圍）；`[]` 合法（不揭露任何目錄） |
| `exe`、`cwd` | 給了而非非空字串（含 `''`）回 `params`（修前退回 PATH 上之 `agy`／目前目錄） |
| `env` | 給了而非一般物件（含字串、數字、陣列、`Map`、函數、不可讀者）回 `params`，於 stdin 路徑之 `agy --version` 探測之前判（修前非物件視為未給、子程序繼承 `process.env`） |
| `maxRetries` | 0～4294967295 之整數或十進位數字字串才採用，`Infinity`、`'0x10'`、小數、超過上限視為未給＝0（修前 `Infinity` 令驗證不過者近乎無限重試） |
| 遞補層 `shouldStop`／`minAttemptMs`／守門期限 | 與呼叫端 `spawnGate` 物件之同名鍵以「或」／「取較大者」合併；有期限時探針與排鎖等候受期限約束（見〈逾時分層〉選項表） |
| 遞補層之條目層 `params` 失敗 | 於發 `try` 之前判，不發 `try`、`onUsage` 不入帳 |
| `providers.mjs` | agy 條目仍 5 條（`agy:gemini-3.8-flash-high`、`agy:gemini-4-hydrogen-high`、`agy:gemini-4-argon-high`、`agy:claude-sonnet-5-5-high`、`agy:claude-opus-5-5-high`）；內建 providers 當時為 35 條（現況見 2026-11-30 對照） |

2026-11-13 查核：本機 agy **1.5.7**；技能根實裝 `w-dispatch-ai` **1.0.90**（npm 最新 1.0.92，技能根尚未升到該版；呼叫以 1.0.90 之 `dispatchAntigravity()` 進行，其固定旗標自 1.0.17 起未變）；條目依 1.0.92 原始碼 `src/providers.mjs` 與 README〈agy「防寫」之邊界〉段核對：

| 項目 | 結果 |
|---|---|
| 預設模型 | `gemini-3.8-flash-high` → **`gemini-4-hydrogen-high`**（使用者 2026-11-13 指定；與 1.0.92 內建條目 `agy:gemini-4-hydrogen-high` 一致）。實呼 `skipPermissions: true` 讀中文檔第 1 行＋寫檔：13.5 秒、中文原樣讀回、檔案落地 |
| `agy models` | 18 項：Gemini 4 Argon 三檔、**Gemini 4 Hydrogen 四檔（high／xhigh／medium／low）**、`gemini-pro-orchestrator-g1-pro`（新見，未用）、3.8 Flash 三檔（仍在）、Claude Opus／Sonnet 5.5 各三檔、GPT-OSS 120B |
| `/effort` | Hydrogen：low, medium, high, **xhigh**（1.4.2 時尚無任何一支含 `xhigh`）；3.8、Argon、Claude 5.5 系：low, medium, high；`gpt-oss-120b`、`gemini-pro-orchestrator-g1-pro`：不可調。`xhigh` 檔本技能不採用、未實呼 |
| `agy --help` | `--effort` 值域與 1.4.2 同（`low\|medium\|high\|xhigh\|max`）；**新見** `--remote-agent`、`--settings`（session 專用之 settings.json 鍵）與子命令 `acp`，皆未實測、與本技能之派工無關 |
| `skipPermissions: false` | 實測只擋工作區外之寫入，工作區內寫入落地（見〈權限〉之同名小節），與套件 1.0.92 README 記載一致；舊文「唯讀檔位」「防寫鎖」之說法已改 |
| `providers.mjs`（1.0.92） | agy 條目 5 條（`agy:gemini-3.8-flash-high`、**`agy:gemini-4-hydrogen-high`**〔新〕、`agy:gemini-4-argon-high`、`agy:claude-sonnet-5-5-high`、`agy:claude-opus-5-5-high`），皆帶 `skipPermissions: false` 與 `addDirs: ['.']`；全表 38 條（2026-11-13 以 Grep 計 `src/providers.mjs` 之 `id:` 行） |
| 未重驗 | 本輪只就預設模型、型錄、`/effort`、`--help`、防寫邊界重驗；〈逾時分層〉等其餘各節仍依 1.0.80 之查核。**已知與 1.0.92 不符待另案更正**：1.0.92 起 `timeoutMs` 之無效值（超過 2147483647、`Infinity`、非十進位字串等）一律取各入口預設（300000），`--print-timeout` 之推導不再以計時器上限封頂（`src/dispatchAntigravity.mjs` 271～277 行與 README 第 73 條）；〈逾時分層〉第③層「以計時器上限封頂」一句為 1.0.80 時之說法 |

2026-11-07 對照：以 `w-dispatch-ai` **1.0.80** 之原始碼與 README 行為變更紀錄第 67、68 條核對（讀 `src/dispatchAntigravity.mjs`〔檔頭與程式本體〕、`src/subQuotaGate.mjs`、`src/quotaLedger.mjs`、`src/dispatchAiFallback.mjs` 檔頭；**未實際呼叫模型、未重跑 agy**，stdin 路徑之 agy 1.5.2 實測與 `/usage` 讀者耗時為套件同日之紀錄，本技能未重驗）：

| 項目 | 結果 |
|---|---|
| `dispatchAntigravity()` 固定旗標與自用鍵 | argv 路徑旗標順序不變（`--dangerously-skip-permissions`、`--print-timeout`、`--model`、`--effort`、`--add-dir`、`extraArgs`、`--print <prompt>`）；**新增自用鍵 `promptVia`**（自用鍵八個 → 九個），預設 `'auto'`：不超過 30,000 字元走 argv、逐位元不變，超過改走 stdin（旗標尾端改為 `--input-format stream-json --output-format stream-json`、不帶 `--print`）；結果新增 `raw` 欄（僅 stdin 路徑） |
| stdin 路徑 | 判成敗只看最後一個 `result` 事件，無 `result` 事件一律 `ok: false`（`errorType: 'exec'`，不受 `maxRetries` 重試）；`extraArgs` 衝突旗標回 `params`；agy 低於 1.1.15 回 `params` 並指引 `agy update`；輸入訊息形狀僅在 agy 1.5.2 實測；斜線指令在 stream-json 輸入下被 agy 拒絕 |
| `quotaGate`（1.0.79） | 擴及 antigravity 條目（無 `keys` 者），預設開：額度帳 → `getQuotaAntigravity` 查 `/usage` → 任一適用視窗 ≥95% 即略過；快取預設 300 秒、查詢逾時 60 秒；agy 額度字樣不內建；讀者失敗一律不擋 |
| 額度帳之帳號比對與重探（1.0.82） | 入帳時另記帳號識別（登入 email 之雜湊，帳內不存本文）；讀帳命中後依節流以讀者重探：有帳號識別之帳每 30 分鐘、無者之長視窗（距重置逾 6 小時）每 6 小時，節流起點記於帳、跨行程有效；帳號改變或重探之用量證據已低於門檻即作廢該帳並改依現況判定（換訂閱帳號後最長約 30 分鐘自動恢復）；讀者失敗、取不到帳號或無證據一律維持帳。要立即清帳：`forgetQuota(state 或 store, 'antigravity')`（`WDispatchAi.forgetQuota`；家族名、精確鍵或 `'*'`）。作廢時記 `quota-ledger-void` 事件（帳號只記雜湊前 8 碼） |
| `providers.mjs` | agy 條目仍 4 條（`agy:gemini-3.8-flash-high`、`agy:gemini-4-argon-high`、`agy:claude-sonnet-5-5-high`、`agy:claude-opus-5-5-high`）；全表 38 條（1.0.78 新增的 1 條為 `ocgo:`，與 agy 無關） |

2026-11-04 對照：以已發布的 `w-dispatch-ai` **1.0.73** 原始碼核對（取自 `npm pack` 之實際程式；**未實際呼叫模型、未重跑 agy**）：

| 項目 | 結果 |
|---|---|
| `dispatchAntigravity()` 固定旗標與自用鍵 | 旗標順序不變（`--dangerously-skip-permissions`、`--print-timeout`、`--model`、`--effort`、`--add-dir`、`extraArgs`、`--print <prompt>`）；**新增自用鍵 `spawnGate`**（與 `spawnGateKind` 同為 `runExecCli` 自用、不轉交 `execCli`），**呼叫方式不變** |
| `spawnGate` 預設 | `KIND_DEFAULT_LIMITED` 只有 `opencode`；antigravity 未給即守門為 no-op（不查 `tasklist`／`ps`、不取樣）。`agy.exe` 之 CPU 占用套件亦未量測，見〈逾時分層〉選項表 |

2026-10-18 查核：技能根實裝 `w-dispatch-ai` **1.0.53**，本機 agy 為 **1.4.2**。

| 項目 | 結果 |
|---|---|
| 必要預設值 | `gemini-3.8-flash-high` 維持不變；以 1.0.53 實跑「讀檔＋寫檔」通過（16.6 秒、中文原樣讀回、檔案落地） |
| **`printTimeout` 推導反轉（1.0.50）** | 由 `max(30, timeoutMs 秒數 − 30)` 改為 `timeoutMs 秒數 + 30`：外層先逾時，慢回合由 `ok: true` 的截斷輸出改為 `TIMEOUT` 失敗。本技能原有的「14370 秒」「30 秒下限」「內層先到」等說法已全數改寫 |
| `--print-timeout` 預設 | agy 1.4.2 `--help` 載明為 `0s`（等到完成；套件記錄 1.4.0 亦同），舊稱 `5m0s` 不符 |
| `--effort` 值域 | `--help` 擴為 `low\|medium\|high\|xhigh\|max`；以 `/effort` 實查 3.8 Flash、Gemini 4 Argon、Claude 5.5 系之 available 皆為 `low, medium, high`，`high` 仍為最深 |
| `agy models` 型錄 | 13 項：Gemini 4 Argon 三檔、3.8 Flash 三檔、Claude Opus／Sonnet 5.5 各三檔、GPT-OSS 120B；3.7／3.6 Flash、3.1 Pro、Claude 4.6 系已下架 |
| 未給 `model` 時 | agy 預設 Gemini 4 Argon (Medium)，耗用其獨立之 7 天額度（套件 2026-10-16 實測） |
| 權限被擋 | exit 0、stdout 空、jetski 訊息改在 stderr、權限名為 `write_file`；`nonempty` 擋得下（2026-10-18 實測） |
| `providers.mjs` | agy 條目由 1 條增為 4 條（新增 `agy:gemini-4-argon-high`、`agy:claude-sonnet-5-5-high`、`agy:claude-opus-5-5-high`），皆帶 `skipPermissions: false` 與 `addDirs: ['.']`、不帶 `effort`；全表由 17 條增為 21 條 |
| `validate` 與重試 | 1.0.49 起由套件自行判定（可回傳 Promise、與子進程共用 `timeoutMs`），規則名打錯仍被靜默忽略；子進程未能啟動一律 `spawn` 且不重試、遞補鏈整組跳過（1.0.48） |
| 控制回調 | `coolDetect`／`shouldStop` 為同步契約（回傳 Promise 視同 `false`）；`coolDetect` 宜先排除 `validation`；agy 額度用盡之字樣套件未驗證 |

2026-09-30 查核：npm 最新版 `w-dispatch-ai` 為 **1.0.40**（技能根實裝 1.0.39），本機 agy 為 **1.2.13**。

| 項目 | 結果 |
|---|---|
| 必要預設值 | `gemini-3.8-flash-high` 維持不變，當日於 1.2.13 實跑通過 |
| **`--effort` 值域擴充但不影響結論** | `--help` 由 `low|medium|high` 擴為 `low|medium|high|max`；但實測 3.8 Flash 之 available 仍只有 `low, medium, high`，**無任何 Gemini 接受 `max`**，故 `high` 仍為最深（三種傳法之錯誤訊息見「必要預設值」一節） |
| `agy models` 型錄 | 3.8 Flash 三檔 slug 仍在 |
| `providers.mjs` | `agy:gemini-3.8-flash-high` 條目不變（仍帶 `skipPermissions: false` 與 `addDirs: ['.']`），**且刻意不帶 `effort`**——套件同版把其他三家條目都補上 `high` 強度，agy 則因 slug 已內嵌檔位而不另帶（與本技能一致）；全表由 15 條增為 17 條 |

以下為 2026-09-23 於 agy 1.2.6 之查核（旗標表與型錄清單未於 1.2.13 逐項重驗，僅重查 `--effort` 與 3.8 slug）。

| 項目 | 結果 |
|---|---|
| `dispatchAntigravity()` 固定旗標與選項 | 與 1.0.17／1.0.22 相同（`--dangerously-skip-permissions`、`--print-timeout`、`--model`、`--effort`、`--add-dir`、`--print`），自用鍵仍為八個，**呼叫方式不變** |
| 必要預設值 | `gemini-3.8-flash-high` 維持不變，當日於 1.2.6 實跑通過；**當時 `--effort` 值域只有 `low|medium|high`**（1.2.13 已擴為含 `max`，但模型仍不支援，結論不變——見上表） |
| `agy models` 型錄 | 與 2026-09-03 查得之十四項**逐行相同**，3.8 Flash 三檔仍在 |
| `agy --help` | 與 references 之旗標表逐行相符，另多 `--remote-control`；子指令新增 `mic-serve`／`plugin`／`remote-control`，皆與非互動派工無關 |
| `providers.mjs` | `agy:gemini-3.8-flash-high` 條目不變（仍帶 `skipPermissions: false` 之防寫鎖與 `addDirs: ['.']`）；全表由 20 條縮為 15 條 |

### 轉接器契約內之改前行為括注（自 SKILL.md 移入，2026-11-30）

SKILL.md 之〈轉接器契約〉及其相關各處（〈必要預設值〉末段之 `addDirs` 說明、〈逾時分層〉第③層段、〈權限〉之 `skipPermissions` 段）原有 12 處「修前…」括注或子句，各列重複說明同一類危害（無效值被悄悄退回預設）；規則本身（含「1.0.109 起」「1.0.110 起」等版本錨點）仍留在 SKILL.md，括注移入下表，SKILL.md 契約開頭改以一句合併之危害例指向本節。「修前」指各該列版本錨點（1.0.92、1.0.109、1.0.110 起）之前。欄二自「修前」起至該括注或子句結束，逐字；連接之標點（「，」「——」「；」）隨之移出，不列入欄二。欄三之「1.0.109 表」指本檔〈安裝檢查〉段內以 1.0.109 原始碼核對之「2026-11-23 對照：」表，「1.0.110 表」指同段「2026-11-23 對照（1.0.110）：」表；「子字串」指欄二整句為該處原文之一部分。

| 原位置（SKILL.md 之節或列名） | 被移出之原文（自「修前」起至該括注或子句結束，逐字） | 本檔既有同文 |
|---|---|---|
| 〈必要預設值〉末段「**`addDirs` 給了而無效即拒絕**（1.0.109 起）」句，緊接「**不再退回 `[cwd]`**」之全形括注 | 修前無效值使可視範圍被悄悄放寬 | 無逐字同文；等義見 1.0.109 表 `addDirs` 列「（修前退回 `[cwd]`，放寬可視範圍）」 |
| 〈逾時與等待〉〈逾時分層：五層都要放行〉第③層段「**推導不再另行封頂（1.0.92 起）**」內，「（**不是夾至上限**：…）」括注之後半（SKILL.md 留「（**不是夾至上限**：超過上限者推導得 `330s`）」，其中「超過上限者推導得」取自本列原文、以保語法完整） | 修前超過上限者推導得 `2147513s`，現改為 `330s` | 無逐字同文；等義見 1.0.109 表 `--print-timeout` 推導列「（修前超過上限者得 `2147513s`）」 |
| 〈權限：先定能力下限，再往下收斂〉「轉接器的 `skipPermissions` 預設為 `true`…」段，「不再退回 `true`」之後括注 | 修前非布林一律退回 `true` 而悄悄關掉權限閘門 | 無逐字同文；等義見 1.0.109 表 `skipPermissions` 列「（修前退回 `true`，即關掉權限閘門）」 |
| 〈轉接器契約〉「**1.0.110 起再加兩類**」段①（`model`、`effort`），「（數字、物件、包裝物件等）」之後以「——」接之句（句末括注「（計費隨之改變）」含在內） | 修前整段 `--model`／`--effort` 旗標不出現而改用 agy 自行決定之模型與檔位（計費隨之改變） | 無逐字同文；等義見 1.0.110 表 `model`、`effort` 列「（修前整段 `--model`／`--effort` 不出現、改用 agy 預設模型與檔位）」 |
| 〈轉接器契約〉「**1.0.110 起再加兩類**」段②（`env` 各變數之值），「回 `params`」之後括注之前半（括注後半「訊息只寫不合規個數與首個之 `typeof`，不含值與變數名」為規則，留在 SKILL.md） | 修前被 Node 轉成字面字串 `'null'`／`'123'` 交給子程序，`Symbol` 則使 spawn 拋錯 | 無逐字同文；等義見 1.0.110 表 `env` 各變數之值列「（修前被 Node 轉成字面字串，`Symbol` 使 spawn 拋錯）」 |
| 〈轉接器契約〉選項表 `exe` 列「行為」欄「（1.0.109 起，…）」 | 修前退回 PATH 上之 `agy` | 已見（子字串）：1.0.109 表 `exe`、`cwd` 列「（修前退回 PATH 上之 `agy`／目前目錄）」之前半 |
| 〈轉接器契約〉選項表 `model` 列「行為」欄「（1.0.110 起，…）」 | 修前整段旗標不出現而改用 agy 預設模型 | 無逐字同文；等義見 1.0.110 表 `model`、`effort` 列 |
| 〈轉接器契約〉選項表 `effort` 列「行為」欄「（1.0.110 起，…）」 | 修前不帶 `--effort` 而用 agy 預設檔位 | 無逐字同文；等義見 1.0.110 表 `model`、`effort` 列 |
| 〈轉接器契約〉選項表 `skipPermissions` 列「行為」欄「（1.0.109 起，…）」 | 修前退回 `true` | 已見（子字串）：1.0.109 表 `skipPermissions` 列「（修前退回 `true`，即關掉權限閘門）」 |
| 〈轉接器契約〉選項表 `addDirs` 列「行為」欄「（1.0.109 起，…）」 | 修前退回 `[cwd]` | 已見（子字串）：1.0.109 表 `addDirs` 列「（修前退回 `[cwd]`，放寬可視範圍）」 |
| 〈轉接器契約〉選項表 `cwd` 列「行為」欄「（1.0.109 起，…）」 | 修前退回目前目錄 | 無逐字同文；等義見 1.0.109 表 `exe`、`cwd` 列「（修前退回 PATH 上之 `agy`／目前目錄）」之後半 |
| 〈轉接器契約〉選項表 `env` 列「行為」欄「（1.0.109 起，…）」之前半（括注後半「stdin 路徑之 `agy --version` 探測亦在判定之後」為規則，留在 SKILL.md） | 修前非物件視為未給而令子程序繼承 `process.env` | 無逐字同文；等義見 1.0.109 表 `env` 列「（修前非物件視為未給、子程序繼承 `process.env`）」 |

### 頂層 opt 之形狀（1.0.155）

2026-12-14 起（w-dispatch-ai 1.0.155；依套件 README 第 127 條與帳本 R-OWNOPT-1，本技能未自行實跑）：各派工入口之頂層 `opt` 只讀自有屬性、給了而非一般物件即回 `params`。修前：原始值（字串、數字、布林）與陣列視為 `{}` 而改用預設帳號／端點（不報錯）；以 lodash `get` 讀，會讀到原型鏈上之鍵（如 `Object.create({ key })` 之 `key`）；轉傳之鍵（`onStdout` 等）之 getter 拋錯使 async 函數 reject。
