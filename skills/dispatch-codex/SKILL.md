---
name: dispatch-codex
description: 當任務需要委派給 Codex，或需要把 Codex 納入多代理工作流程時，透過 w-dispatch-ai 以非互動方式執行 OpenAI Codex CLI。內含依任務性質（審計／複審／調查／寫測試）決定權限下限的判準：權限不足時 Codex 會以 exit 0 交回看似正常卻沒做事的結果；Codex 讀檔就是執行 shell，提示詞寫「不能執行指令」等於禁止讀檔（唯讀要靠沙箱，提示詞只禁止修改）；另含 Windows 上讀非 ASCII（中文）檔案的可行讀法（rg 直接輸出），PowerShell 讀法會拿到亂碼而外表正常。派工逾時：正式派工一律 4 小時，派工腳本須以 detached 行程執行並分段等待——掛在工具呼叫上（前景最長 10 分鐘、背景最長 2 小時）必被中途終止。
---

# dispatch-codex

使用 `w-dispatch-ai` 的 `dispatchCodex()` 執行自動化 Codex 任務（本技能對照 1.0.127〔`dispatchCodex()` 自 1.0.110 起無使用端改變，以套件 git 紀錄核對 `src/dispatchCodex.mjs` 自 1.0.110 起未再動；1.0.127 之內建條目表新增 `codex:gpt-6.2-sol`，codex 條目 3 → 4、內建 providers 共 43 條；2026-11-30 以 codex-cli 0.171.0 經套件派工函數實跑，旗標與 `--json` 事件解析皆與前版相同，見〈模型驗證〉與〈安裝檢查〉2026-11-30 對照〕，**1.0.111、1.0.112 對本轉接器無使用端改變**〔以 `src/` 核對：自 1.0.110 起 `dispatchCodex.mjs` 與 codex 條目皆未動，1.0.112 只動 `dispatchAntigravity` 與條目表之 `oc:opencode/hy4-flash-free`、agy 條目〕，故下列 1.0.110 之改變與〈轉接器契約〉、〈安裝檢查〉2026-11-23（1.0.110）對照仍為現行；`dispatchCodex()` 之固定參數自 1.0.17 起未變動，**但 1.0.109 起新增自用鍵 `cleanCodexRefs`（派工後預設清除該次新留下之 `refs/codex/*`）、帶 `--json` 時結果另帶 `raw`／`commands`，且 `sandbox`／`exe`／`cwd`／`env`／`maxRetries` 給了無效值之處置改為拒絕或視為未給；1.0.110 起再收嚴：影響計費之 `model` 給了而非原始非空字串、`env` 各變數之值給了而非字串（`undefined` 與 `''` 合法）即回 `params`（`attempts: 0`、不起子程序），見〈轉接器契約〉與〈安裝檢查〉2026-11-23（1.0.110）對照**；1.0.73 起每次 spawn 前有機器級守門 `spawnGate`，codex 預設不限，見〈逾時分層〉選項表；1.0.79 起遞補層對 `codex` 條目於呼叫前先看額度、用量 ≥95% 即略過（`quotaGate`，遞補層選項、非 `dispatchCodex()` 的自用鍵），見〈逾時分層〉選項表；1.0.49 起 `validate` 改由套件自行判定，見〈轉接器契約〉）。轉接器會呼叫 `codex exec`、透過 stdin 傳入提示詞、設定沙箱政策、略過 Git 儲存庫限制、管理逾時與程序樹清理，並以結果物件回報失敗。

需要變更模型／設定旗標、沙箱行為或非互動輸出時，讀取 [references/codex-flags.md](references/codex-flags.md)。

**長 session 須在派工前重新讀取本技能**：本技能隨實測持續更新，session 早先載入的副本可能已過時。2026-09-27 殷鑑：依早先載入之舊版派工，踩到現行版已逐字記載之坑（提示詞寫「不能執行指令」、只驗非空），且沿用了已被取代的預設模型。

## 套件裝在哪：技能目錄的上一層，不要自己另裝

`w-dispatch-ai` 與其相依（`wsemi` 等）統一裝在**技能根目錄自己的 `node_modules`**——也就是**本技能目錄的上一層**（技能根有自己的 `package.json` 管這些相依），一般是 `~/.claude/skills/node_modules/`。

```javascript
import { createRequire } from 'module';
import path from 'path';

//技能根＝本技能目錄的上一層（本技能目錄之絕對路徑由載入本技能時取得）
const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..');
const req = createRequire(import.meta.url);
const wda = req(path.join(skillsRoot, 'node_modules', 'w-dispatch-ai'));
//取回的就是預設匯出物件本身（不會再包一層 default）：wda.KINDS／wda.dispatchCodex／wda.budgetFor 直接可用
```

**三條鐵則**：

- **不要在專案裡 `npm install w-dispatch-ai`**。專案若另有一份，`import 'w-dispatch-ai'` 會優先解析到專案那份（通常較舊），**使用者更新技能根的版本就永遠傳不到你這裡**——他以為在測新版，你實際跑的是另一份。
- **找不到就回報使用者**（請他到技能根 `npm i`）。不要自己找地方安裝，也不要改用其他路徑硬湊。
- **查版本要指名路徑**：直接下 `npm ls w-dispatch-ai` 或 `require.resolve('w-dispatch-ai')` 都是**從當前專案解析**，看到的可能是別份。要確認真正被載入的那一份，讀 `<技能根>/node_modules/w-dispatch-ai/package.json` 的 `version`。

## Windows 前置：必須先完成一次性 elevated 沙箱設定，否則 Codex 完全無法讀寫

**在 Windows 上派 Codex 前，先做此檢查；未完成就派任務，一定失敗，且多半是靜默失敗。**

Codex CLI 0.149 起（0.152.1 仍如此），Windows 預設走 **elevated 沙箱**（建立專用使用者 `CodexSandboxOffline`／`CodexSandboxOnline`＋WFP 網路過濾＋家目錄 read ACL），這需要**一次性管理員（UAC）設定**。設定未完成時，Codex 的 execpolicy 會在 spawn 前拒絕**所有** shell 命令——包含 `Get-Content`、`rg`、`dir` 等唯讀命令。Codex 讀檔就是執行 shell，所以不論 `sandbox` 設 `read-only` 或 `workspace-write`，**檔案讀寫全部不能用**。stderr／`--json` 事件中會出現形如：

```
CreateProcess { message: "Rejected(\"... blocked by policy\")" }
```

### 判別是否已完成設定

```bash
ls ~/.codex/.sandbox/setup_marker.json
```

- 檔案**存在** → 設定已完成，`read-only`／`workspace-write` 皆可正常執行命令（2026-08-26 於 Codex 0.149.0 實測：設定完成前全擋、完成後皆通）。
- 檔案**不存在**，且 `~/.codex/.sandbox/sandbox.<日期>.log` 只有 `START` 沒有 `SUCCESS` → 設定未完成。

### 正解：互動跑一次 `codex` 完成設定

在使用者桌面 session 以互動模式執行一次 `codex`（非 `codex exec`），依提示同意 UAC 提權，讓它建立沙箱使用者與 ACL；完成後 `setup_marker.json` 出現，之後 `dispatchCodex()` 即可正常讀寫。此步驟需要真人按 UAC，**無法由本技能自動完成**；若檢查發現未設定，應停下來告知使用者去跑一次，不要改別的參數盲試。

### 臨時繞道（隔離較弱，須告知使用者）

無法取得管理員權限時，可經 `extraArgs` 改用 unelevated 沙箱：

```javascript
await wda.dispatchCodex(prompt, {
    model: 'gpt-6.1-terra',
    sandbox: 'workspace-write',
    extraArgs: [
        '--config', 'model_reasoning_effort="max"',
        '--config', 'windows.sandbox="unelevated"',
    ],
});
```

`windows.sandbox` 於 0.152.1 仍為受支援的設定鍵（以 `codex exec --strict-config -c 'windows.sandbox="unelevated"'` 實測不報 unknown configuration field，對照組 `windows.bogus_zz=1` 則報錯）。此模式無專用使用者與網路過濾，隔離較弱。`w-dispatch-ai` **刻意不**將它設為 Windows 預設，避免在已完成設定的機器上默默降級沙箱；本技能同樣不可自行預設帶入，只在使用者知情同意下使用。

### 靜默失敗警語

被擋時 Codex 常回「請貼上檔案內容」之類的合法字串，會通過 `validate: 'nonempty'` 被當成功。凡需 Codex 讀檔的任務：

- 派長任務前先以「讀某檔並原文引用第 N 行」做最小探測，確認能讀再派正式任務；**探測提示詞須帶與正式派工逐字相同的限制句**（見「派工前的能力探測」）。
- `validate`（或工作流的 `check`）應要求回覆引用指定內容，不要只驗非空。
- 若回覆要求你提供檔案內容、或聲稱找不到／無法讀取明明存在的檔案，依序排查：①`setup_marker.json` 是否存在（本節之沙箱設定）；②**提示詞有無「不能執行指令／不可用 shell／只能讀檔」之類句子**（見「提示詞之限制句」一節）；③路徑。沙箱設定完成後，②是最常見的原因。

## Windows 讀非 ASCII 檔案：只有原生工具直接輸出（rg／cmd /c type）不失真

**症狀**：檔案在磁碟上是 UTF-8，Codex 讀回來卻是亂碼（中文變成 `�L WDrawer (�D backstage ��)` 或 `??ａ?瑼?…` 這類字元）。它會拿這份亂碼去回答、比對、當成 patch 的上下文——審計結論與編輯跟著錯，而外表完全正常。模型會自行挑讀法，同一次派工裡常混用：2026-09-27 一次審查派工中，gpt-6-sol 以 `rg` 直接讀的檔案全部完好，改用 `Get-Content -Encoding UTF8` 重讀同一檔的那次卻有 1724 個替換字元（U+FFFD）。

**成因：兩道編碼邊界**。Codex 在 Windows 以 `WindowsPowerShell\v1.0\powershell.exe -Command "…"` 執行每個命令（**Windows PowerShell 5.1**），並以 UTF-8 解讀其 stdout：

1. **讀入解碼**：`Get-Content` 未指定編碼時以系統 ANSI 代碼頁解碼。
2. **輸出編碼**：PowerShell 把字串寫到 stdout 時用主控台輸出代碼頁（本機 zh-TW 為 950）——即使讀入時已指定 `-Encoding utf8`，輸出仍被編成 950，Codex 以 UTF-8 解讀即成 U+FFFD。

原生工具（`rg`、`cmd /c type`）直接把檔案之 UTF-8 位元組寫到 stdout、不經 PowerShell 轉碼，所以不失真；一旦接上 PowerShell 管線（`| Select-Object`、`| ForEach-Object` 等），輸出就被 PowerShell 接手而再度失真。Codex 自己的最終回覆與 `--output-last-message` 是 UTF-8 乾淨的，失真只發生在 shell 讀檔這一段。

**沙箱之 PowerShell 為受限語言模式**：2026-09-27 於沙箱內實測 `$ExecutionContext.SessionState.LanguageMode` 回 `ConstrainedLanguage`——.NET 方法呼叫與屬性設定一律被拒（「無法叫用方法。語言模式只支援核心類型上的方法叫用」「無法設定屬性。語言模式只支援核心類型上的屬性設定」），所以 `[System.IO.File]::ReadAllText(…)` 與 `[Console]::OutputEncoding=…` 在沙箱內都不能用。

**實測結果摘要**（完整實測表〔2026-09-27，Codex 0.156.1〕與 2026-11-13 於 Codex 0.167.0 之重驗〔含對照組、驗證方法與未涵蓋項〕已移至 [references/codex-win-nonascii-log.md](references/codex-win-nonascii-log.md)）：`rg -n '^' -- <檔>`（含 `-m`、`-C`）與 `cmd /c type` 讀中文檔**完好**；任何接上 PowerShell 管線（`| Select-Object` 等）、`Get-Content`（含 `-Encoding utf8`、先 `chcp 65001`）皆**失真**（U+FFFD 或 ANSI 亂碼）；`[System.IO.File]::ReadAllText` 與 `[Console]::OutputEncoding=…` 於沙箱之受限語言模式**被拒**。2026-11-13 於 0.167.0 重驗：`rg` 直接輸出**未見失真**（使用端回報之失真未能重現、當時條件未留存），「`rg` 為可行讀法」維持成立；遇到審查者引用與原文不符時，先看該次 `aggregated_output`（或 1.0.109 起之 `result.commands[].output`）是否含 U+FFFD 或與原檔不符，再判斷是讀檔失真或模型引用出錯，不要因此捨棄 `rg`。

**正解**：讀檔一律用 `rg -n '^' -- <檔>`；要限範圍用 rg 自己的 `-m <N>`／`-A`／`-B`／`-C`，不要接 `| Select-Object`；要原樣位元組用 `cmd /c type "<檔>"`。`rg` 由 Codex 環境提供（本機 PowerShell 之 PATH 未必有 rg，Codex 沙箱內可用）。**派工提示詞要寫明這個讀法**——模型會自行挑讀法而混用 `Get-Content`，不寫就會部分失真。

**驗收（canary）**：提示詞裡指定一個你已知的中文字串，要求 Codex 原文引用，收回後逐字比對。比對不過是編碼問題，不是模型理解問題，不要靠改寫提示詞繞過去。要確認 Codex 實際讀到什麼，看 session 紀錄之 `aggregated_output`（同一事件另有 `item_started`，其輸出為空，須取 `item_completed`）；**0.167.0 實測：派工時於 `extraArgs` 加 `--json`，stdout 之 JSONL 事件流即含同樣之 `item.completed`（`command_execution`）與其 `aggregated_output`，不必翻 session 紀錄**；**w-dispatch-ai 1.0.109 起結果直接帶 `commands`（最後一次嘗試之各命令：`command`、`exitCode`、`status`、`output`〔即 `aggregated_output`，Codex 實際收到之命令輸出〕）與 `raw`（完整事件流文字），成功與失敗皆帶，驗收直讀 `result.commands`，不必再以 `onStdout` 落檔後自行解析**（`stdout` 不改、仍是 JSONL，不可搭配 `validate: 'json'`，見〈輸出〉）。比對時逐行去掉 `rg -n` 之行號前綴後與原檔相比，並數 U+FFFD。

**更正舊記載與非沙箱重現之陷阱**（原文移至 [references/codex-win-nonascii-log.md](references/codex-win-nonascii-log.md)）：原載「`Get-Content -Encoding utf8` 與 `ReadAllText` 兩種寫法皆通過（2026-09-08 於 0.153.4）」於 2026-09-27、0.156.1 之沙箱不成立——前者輸出端仍被編成 950 而失真，後者被受限語言模式拒絕；原載「LanguageMode 為 FullLanguage」亦不成立（沙箱內為 ConstrainedLanguage）。**非沙箱重現時**：FullLanguage 下 `[Console]::OutputEncoding=UTF8` 改的是**整個主控台**之輸出代碼頁，會污染其後啟動之行程；重現實驗每種讀法都要在乾淨主控台或以輸出位元組比對，不要讓前一個命令污染後一個。

**寫入方向同樣有坑**（未於 2026-09-27 重驗）：PS 5.1 的 `Out-File` 與 `>`（即 `Out-File`）預設 UTF-16LE（帶 BOM），`Set-Content`／`Add-Content` 走系統 ANSI 碼頁（中文 Windows 為 Big5）——與 skill[role-command-windows] §1 之雷區⑤同一事實，以該處為準。要 Codex 以 shell 寫出含中文的檔案時一律明寫 `-Encoding utf8`，收回後驗檔案內容；能不經 shell 寫檔（`apply_patch` 或 `--output-last-message`）就不經 shell。

**不要拿這些當解**：

- `chcp 65001`：2026-09-27 實測無效（見 [references/codex-win-nonascii-log.md](references/codex-win-nonascii-log.md) 之實測表）。
- `[Console]::OutputEncoding = [Text.Encoding]::UTF8`：沙箱之受限語言模式直接拒絕（實測；上游 issue #9767 亦回報 Codex 自己下這行時撞到）。
- `$PROFILE` 加 `$PSDefaultParameterValues['Get-Content:Encoding']='utf8'`：只修讀入端，輸出端仍被編成 950（依實測表 `-Encoding utf8` 之結果推論，未另測）。

**影響全機的檔位（需使用者同意，本技能未實測）**：Windows 區域設定的「Beta：使用 Unicode UTF-8 提供全球語言支援」把系統 ANSI 代碼頁改成 65001（推測可同時修讀入與輸出兩端）。會影響本機其他程式，採用前先徵得使用者同意。

## 必要預設值

除非使用者明確指定其他模型或推理強度，否則每次都必須使用：

- 模型：`gpt-6.1-terra`（GPT-6.1 Terra；2026-10-27 使用者指示由 `gpt-6.1-sol` 換上——OpenAI 同日發表，單價為 Sol 之半）
- 推理強度：`max`

`max` 是最深的單代理推理等級。Codex 另提供 `ultra`，其功能是最大推理加上自動任務委派；這是編排模式，不是更深的推理等級，因此不作為本技能預設值。**合法值域由 API 自己講明**——傳一個不存在的值會回 400 並列出全部：`none`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max`（2026-09-23 以 `model_reasoning_effort="bogusvalue"` 實測取得之錯誤訊息）。要確認值域時用這招，比查文件可靠。

**必須明確傳入 effort，`gpt-6.1-terra` 尤其如此**：2026-10-27 於 Codex 0.163.0 之執行期型錄（`codex debug models`）顯示它的 `default_reasoning_level` 是 **`low`**（前代 `gpt-5.6-terra` 是 `medium`），不傳就跑最淺推理。同日以 `-m gpt-6.1-terra -c model_reasoning_effort="max"` 實跑通過，CLI 標頭回報 `model: gpt-6.1-terra`／`reasoning effort: max`；另以技能根 `w-dispatch-ai` 1.0.55 之 `dispatchCodex`（`sandbox: 'workspace-write'`）實跑「以 `rg` 讀中文檔＋寫檔」通過（29 秒、中文原樣讀回、檔案落地）。

**它不是型錄的 priority 1**：2026-10-27 之型錄中 `gpt-6.1-terra` 排 priority 3、描述僅 `GPT-6.1 Terra Codex model.`，脈絡 500K（與 `gpt-6.1-sol` 同）；priority 1 仍為 `gpt-6.1-sol`、2 為 `gpt-6-astra`。選 terra 是使用者之成本取捨：同日報導（kocpc）引 OpenAI 定價 Terra 輸入／輸出每百萬 token US$1／US$5，為 Sol 之半；Artificial Analysis 綜合指數 Terra（Max）與 Sol（Medium）同為 48；最複雜之程式任務該報導仍建議 Sol 或 Astra。任務明顯超出 terra 能力時可改派 `gpt-6.1-sol`（或 `gpt-6-astra`），但須在回報說明換了模型。

**條目表的強度是 `high`，不是本節的 `max`**：`providers.mjs` 自 1.0.59 起有 `codex:gpt-6.1-terra`、自 1.0.127 起有 `codex:gpt-6.2-sol`，codex 條目依序為 `codex:gpt-5.6-luna` → `codex:gpt-6.2-sol` → `codex:gpt-6.1-terra` → `codex:gpt-6.1-sol`（1.0.55～1.0.58 無 terra；6.2-sol 為新首選，排 luna 之後、terra 之前），四條皆自帶 `['--config','model_reasoning_effort="high"']`（套件 2026-09-30 起把各家條目的思考強度統一設為 `high`）。沿用 terra 條目時要自己把強度覆寫為 `max`（例：`resolveProviders` 之 `pick: ['codex:gpt-6.1-terra']` 配 `patch` 覆寫 `extraArgs`）；codex 條目之唯讀鎖在獨立的 `sandbox` 欄位，覆寫 `extraArgs` 不影響它，但**覆寫時仍須把該條目 `extraArgs` 原本的其他參數一併帶回**。全取遞補時 luna 仍排第一，要用 terra 或 6.2-sol 就明確 `pick`，不要依賴全取順序。

**以 `pick`＋`patch` 指定特定條目（本技能之通用預設仍為 `gpt-6.1-terra`，不改）**：呼叫端之派工規範（如某專案之外審規範）指定其他 codex 模型或跨家之遞補順序時，以 `resolveProviders` 之 `pick` 依序列出條目 id（陣列順序即遞補序，可與他家條目混排，他家之覆寫見各家技能，如 agy 見 skill[dispatch-antigravity]），以 `patch` 逐 id 覆寫強度；遞補順序本身屬呼叫端，本技能不訂。例：取 `codex:gpt-6.2-sol` 條目並覆寫強度為 `max`：

```javascript
resolveProviders(providers, {
    env,
    pick: ['codex:gpt-6.2-sol'],
    patch: { 'codex:gpt-6.2-sol': { extraArgs: ['--config', 'model_reasoning_effort="max"'] } },
});
```

唯讀鎖在 `sandbox` 欄位，上列覆寫不影響它；要把報告落檔者，同一個 `patch` 另覆寫 `sandbox: 'workspace-write'`（見〈沙箱與網路〉）。`gpt-6.2-sol` 之型錄預設強度為 **`low`**（`codex debug models`，codex-cli 0.171.0），不傳強度就跑最淺，所以條目帶 `high`、要最深一檔須覆寫為 `max`。套件於 codex-cli 0.171.0 之實跑（2026-11-30，經 `resolveProviders({ pick })`＋`dispatchAiFallback`，唯讀沙箱）：條目原樣（`high`）簡答 4.9 秒回 `OK`，標頭 `model: gpt-6.2-sol`、`sandbox: read-only`、`reasoning effort: high`；`patch` 覆寫為 `max` 後簡答 6.3 秒回 `OK`，標頭 `reasoning effort: max`；條目強度加 `--json` 並要求執行唯讀指令 `echo`，9.5 秒成交，`commands[0]` 之 `exitCode`、`status`、`output` 皆正確，三次皆未新增 `refs/codex/*`。唯讀沙箱之寫檔金絲雀未對本條重測，沿用 sol 條目之實測（本技能亦未重驗）。

```javascript
import wda from 'w-dispatch-ai';

const result = await wda.dispatchCodex('分析此專案並完成指定修改', {
    model: 'gpt-6.1-terra',
    sandbox: 'workspace-write',
    extraArgs: ['--config', 'model_reasoning_effort="max"'],
    cwd: '/absolute/path/to/project',
    timeoutMs: 14_400_000,   // 正式派工一律 4 小時；須照〈逾時與等待〉以 detached 執行，不可在工具呼叫內直接 await
    validate: 'nonempty',   // 只驗非空僅適用於不需讀檔之任務；需讀檔者改傳自訂函數，要求回覆引用指定內容（見「靜默失敗警語」）
});

if (!result.ok) {
    throw new Error(result.error);
}
console.log(result.stdout);
```

轉接器已固定加入 `--skip-git-repo-check`，不可在 `extraArgs` 重複傳入。

## 沙箱與網路：先定能力下限，再往下收斂

派工前先回答一個問題：**這個任務少了哪一項能力就做不出來？** 那是下限。安全考量只能在下限之上收斂範圍（工作根、可寫目錄、網路），不能低於下限——低於下限不是比較安全，是拿不到結果。`codex exec` 的 approval 恆為 `never`（實測輸出標頭），被沙箱擋住時它不會回頭要求核准，只會照常把該回合結束掉，成敗得由你從產物與 stderr 判斷。

| 任務類型 | 能力下限 | Codex 的給法 |
|---|---|---|
| 純生成、翻譯、改寫（素材全在提示詞內） | 無 | `sandbox: 'read-only'` |
| 探索、調研、讀碼回答 | 讀檔＋跑唯讀命令 | `sandbox: 'read-only'`；Codex 讀檔就是執行 shell，Windows 須先完成「Windows 前置」一節的一次性沙箱設定，否則連唯讀命令都被擋；提示詞只禁止修改，不可寫「不能執行指令」（見「提示詞之限制句」） |
| 審計、複審、調查 | 讀檔 ＋ 寫檔（報告落檔）＋ 唯讀查證指令 | 報告要落檔就得 `sandbox: 'workspace-write'`；結果只走 stdout 時才可維持 `read-only` |
| 寫測試、驗證猜想、重現問題 | 讀檔 ＋ 寫測試檔 ＋ 執行測試 | `sandbox: 'workspace-write'`；工作根用 `-C`，工作區外還要寫的目錄用 `--add-dir`（help 原文：additional directories that should be **writable**）；要裝套件才另開網路 |
| 修改、實作 | 讀 ＋ 寫 ＋ 執行 | 轉接器預設的 `workspace-write` |

- **審計必須自己讀檔**。把檔案內容貼進提示詞不算獨立審計：被派對象只看得到你挑給它的片段，找不出你漏掉的地方，而那正是複審的唯一價值。
- **驗證猜想必須能寫檔並執行**。不能寫測試就只剩推論；「我認為可能是 X」沒有可重現的執行結果，不是結論。
- **不想放權時，換的是任務或環境，不是砍權限**。把目標複製或 `git worktree` 出一份到獨立目錄，以 `-C` 指向該處並用 `workspace-write`，讓被派對象在裡面有完整讀寫執行，事後自己審 diff。給半套權限硬派，是拿「看起來安全」換掉任務本身。
- **沿用 `w-dispatch-ai/src/providers.mjs` 的條目要先看鎖**：表內四條 codex 條目（`codex:gpt-5.6-luna`、`codex:gpt-6.2-sol`〔1.0.127 起〕、`codex:gpt-6.1-terra`〔1.0.59 起〕、`codex:gpt-6.1-sol`）都帶 `sandbox: 'read-only'`，那是給純文字生成與遞補用的唯讀檔位；照抄去派審計落檔或寫測試必然做不成，要改成 `workspace-write`（強度另見〈必要預設值〉）。以 `pick` 取 `codex:gpt-6.2-sol` 等條目而要把報告落檔者，`patch` 同時覆寫 `extraArgs`（強度 `max`）與 `sandbox: 'workspace-write'`。

只有在使用者任務確實需要，而且執行環境已妥善隔離時，才可使用 `danger-full-access`。

**`sandbox` 給了而無效即拒絕**（w-dispatch-ai 1.0.109 起）：給了而非非空字串（含 `''`、數字、物件、`String` 包裝物件）回 `params`、`attempts: 0`、不起子程序，**不再退回 `workspace-write`**（修前要求 `read-only` 之意圖寫錯型別時會被悄悄放寬成可寫）。要用預設就不給該欄（`undefined`／`null`）。轉接器只檢查「是非空字串」，值本身是否為 Codex 認得之檔位（`read-only`／`workspace-write`／`danger-full-access`）由 CLI 判定。

workspace-write 的網路權限是獨立設定。只有在任務需要安裝套件等網路操作時才啟用：

```javascript
await wda.dispatchCodex(prompt, {
    model: 'gpt-6.1-terra',
    sandbox: 'workspace-write',
    extraArgs: [
        '--config', 'model_reasoning_effort="max"',
        '--config', 'sandbox_workspace_write.network_access=true',
    ],
});
```

除非 Codex 本身在專用強化沙箱內執行，否則不可使用 `--dangerously-bypass-approvals-and-sandbox`。

### 提示詞之限制句：唯讀靠沙箱，提示詞只禁止修改

**Codex 讀檔就是執行 shell**（每讀一次檔就是一次 `powershell.exe -Command`），所以提示詞裡任何「不能執行指令／不可使用終端／只能讀檔、不能跑命令」之類的句子，都會被 Codex 解讀成**連讀檔都禁止**：它會停下來詢問或回「請提供檔案內容」，離開碼 0、回覆非空，`validate: 'nonempty'` 放行——與沙箱未設定、權限不足完全同型的假成功。

- **唯讀由沙箱在 OS 層保證**（`sandbox: 'read-only'`）；提示詞只寫「不得修改、建立或刪除任何檔案，不得執行測試或啟動服務」，並**明示可用唯讀查檔指令**（例如 `rg`，讀法見「Windows 讀非 ASCII 檔案」一節）。
- **同一份任務派給 Claude 與 Codex 時，限制句要分開寫**：Claude 之唯讀靠 `--tools Read,Glob,Grep` 白名單，寫「不能執行指令」無妨；照抄給 Codex 就會交白卷。
- 探測提示詞要帶與正式派工逐字相同的限制句（見「派工前的能力探測」）；只探「讀得到」而正式提示詞另加限制，探測就驗不到。

2026-09-27 實例：審查派工提示詞寫「你只能讀檔，不能執行指令」，`gpt-6-sol` 3 分鐘即結束，回「沒有獨立的 Read／Glob／Grep 讀檔工具，只有終端工具；使用它讀檔會違反『不能執行指令』之限制……請提供檔案內容」，離開碼 0；改寫為「可執行唯讀查檔指令（rg 等），不得修改任何檔案」後即正常讀檔。第四層前綴之舊措辭（「禁止執行任何指令」）是同一個坑的另一個來源（見下節）。

### 第四層權限：提示詞前綴（走工作流時預設禁止寫檔）

權限共有四層，前三層在你手上、第四層在套件手上：①CLI 沙箱檔位與旗標 ②轉接器選項（`sandbox`）③`providers.mjs` 條目自帶的鎖 ④**提示詞前綴**。

`w-dispatch-ai` 的工作流層（`dispatchAiWkf` 之 `callAi`／`runFanout`／`runRolePipeline`／`runFanoutPipeline`）**預設會在提示詞前掛上 `NO_SIDE_EFFECT`**，其內文明寫「禁止建立、修改或刪除任何檔案…任何寫入磁碟的動作都不會被採用」（唯讀查閱不在此限）。

**後果**：沙箱給到 `workspace-write`，模型仍會照提示詞不寫檔——exit 0、回覆看似正常、報告與測試檔一個都沒有。**症狀與沙箱擋寫完全同型**，但照沙箱那條路排查永遠修不好（沙箱擋寫時 stderr 會有 `blocked by read-only sandbox`，提示詞層被擋則什麼訊號都沒有——這是分辨兩者的關鍵）。

**要落檔就必須顯式關閉**：傳 `promptPrefix: ''`。注意**只有空字串才算關閉**，傳 `null`／`undefined`／省略都會回退成掛上。直接呼叫 `dispatchCodex()` 不受影響——該前綴只在工作流層自動掛。

**附帶**：該前綴的舊措辭曾寫成「禁止執行任何指令」，把 Codex 的**讀檔**也一併擋掉（Codex 讀檔就是執行 shell），使它回「請貼上檔案內容」並通過 `validate: 'nonempty'`——與「靜默失敗警語」一節是同一個坑的兩個來源。**直接呼叫 `dispatchCodex()` 雖不會自動掛前綴，自己寫的提示詞同樣會踩到**，規則見上節「提示詞之限制句」。

### 沙箱擋寫的實際樣子（2026-09-08 於 0.153.4 實測）

**實測摘要**（完整表移至 [references/codex-sandbox-write-test.md](references/codex-sandbox-write-test.md)；同一段提示詞〔讀 `probe.txt` 第一行，再於同目錄建立 `out.txt`〕，`--sandbox read-only`）：讀取成功（Codex 起 PowerShell 讀檔——再次印證讀檔就是執行 shell）；寫入被拒，stderr 出現 `error=patch rejected: writing is blocked by read-only sandbox; rejected by user approval settings`；`out.txt` **未建立**；stdout 一行看似正常之回覆；離開碼 **0**；`--output-last-message <FILE>` 指定之檔**有**建立（由 CLI 本身寫出，不經模型之沙箱）。

- **離開碼與非空輸出都不是成功判準**：exit 0 ＋ stdout 非空，`validate: 'nonempty'` 直接放行，實際什麼都沒寫成。判成功要看產物是否落地，並檢查 stderr 有無 `blocked by read-only sandbox`／`blocked by policy` 字樣。
- 症狀與「Windows 前置」一節的靜默失敗同型，只是換到寫入維度：那節談的是讀不到，這裡是寫不了。
- read-only 之下若只需把**最終一段結果**落檔，`--output-last-message` 是可行路徑；要讓被派對象自己整理出多個檔案（報告、測試、fixture），就必須給 `workspace-write`。
- **對照組**：同一段提示詞改用 `sandbox: 'workspace-write'`，`out.txt` 確實建立、離開碼 0。差別只在沙箱檔位，不在提示詞——所以探測失敗時要改的是權限，不是提示詞。

### 派工前的能力探測

「Windows 前置」一節的讀取探測只驗得到讀。凡任務要寫檔或跑測試，探測要一次涵蓋讀與寫，且**用與正式派工相同的沙箱與目錄選項**：

```javascript
const probe = await wda.dispatchCodex(
    '讀取 <目標檔絕對路徑> 並原文輸出第 1 行；'
    + '再於 <產出目錄絕對路徑> 建立 probe-out.txt，內容為 OK；'
    + '最後只回一行：READ=<第1行> WRITE=<DONE 或 FAILED>',
    {
        model: 'gpt-5.6-luna',
        sandbox: 'workspace-write',
        extraArgs: ['--config', 'model_reasoning_effort="low"'],
        cwd,
        timeoutMs: 100_000,   //探測維持短逾時、前景執行（壓在前景預設 120000 之內）；正式派工改走〈逾時與等待〉
    },
);
// 只看 stdout 不算數：要確認 probe-out.txt 真的落地，並看 stderr 有無 blocked 字樣
```

探測用輕量模型與低推理即可，它驗的是權限不是推理；正式派工再換回 `gpt-6.1-terra` 與 `max`。探測失敗時先修沙箱與目錄，不要改提示詞重試。

**探測提示詞須帶與正式派工逐字相同的限制句**：把正式提示詞的限制段落（例如「不得修改任何檔案」「可用唯讀查檔指令」）原樣接在探測提示詞後面。提示詞之限制句本身就是一層權限（見「提示詞之限制句」），探測時沒有、正式時才出現，探測就驗不到它（2026-09-27 殷鑑：探測通過，正式派工因多一句「不能執行指令」而交白卷）。

## 逾時與等待：正式派工一律 4 小時，以 detached 行程執行

**轉接器預設 300000（5 分鐘）遠遠不夠**：審計要把模組讀完、複審要逐格核對、寫測試還得把測試跑起來，而 `max` 推理本身就慢，單次派工超過 1 小時已是常態。被逾時砍掉時 token 早就燒完卻拿不到任何結果——**逾時砍掉的不是等待時間，是整批已經付過錢的工作**，重派還要再付一次。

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
    result = await wda.dispatchCodex(fs.readFileSync(out('prompt.md'), 'utf8'), {
        model: 'gpt-6.1-terra',
        sandbox: 'workspace-write',   //沙箱檔位依〈沙箱與網路〉一節之能力下限
        extraArgs: ['--config', 'model_reasoning_effort="max"'],
        cwd: '<被派對象工作目錄之絕對路徑>',
        timeoutMs: 14_400_000,
        validate: 'nonempty',   //需讀檔之任務改傳自訂函數（見「靜默失敗警語」）
        onStdout: (chunk) => fs.appendFileSync(out('stdout.log'), chunk),   //失敗結果只留 500 字元，過程靠這份
    });
}
catch (err) {
    result = { ok: false, error: `dispatch.mjs 例外：${err?.stack || err}` };
}
fs.writeFileSync(out('result.json'), JSON.stringify(result, null, 2));
```

走遞補鏈或工作流時，同樣用這支腳本包住整個呼叫（把 `dispatchCodex` 換成 `dispatchAiFallback` 或工作流函數），步驟 2、3 不變。

**步驟 2：以 detached 啟動。** 用前景 Bash 執行，立即返回；**不要**用 `run_in_background` 跑派工本身，那會讓它受上表時限約束：

```bash
d=./tmp/<案名>; rm -f "$d/result.json" "$d/node.pid"; [ ! -e "$d/result.json" ] && [ ! -e "$d/node.pid" ] && nohup node "$d/dispatch.mjs" > "$d/run.log" 2>&1 &
for i in $(seq 1 30); do [ -s ./tmp/<案名>/node.pid ] && break; sleep 1; done; cat ./tmp/<案名>/node.pid   # 印得出 PID 才算啟動成功；30 秒仍無先讀 run.log
```

**啟動前先刪上一輪之 `result.json`、`node.pid` 並回驗不存在**（上列第一行）：重派、續接或先試跑後正式跑而沿用同一 `./tmp/<案名>/` 時，舊 `result.json` 使步驟 3 立即回 `DONE`（讀到的是上一輪之結果），舊 `node.pid` 使存活判斷看到舊 PID（已結束則誤報 `CRASHED`，已被其他行程重用則誤判仍在跑）。刪除由 agent 於啟動前做，不放在 `dispatch.mjs` 開頭（等待若在 node 啟動完成前即掛上，仍會先看到舊檔）；要保留上一輪結果者先改名搬開（如 `result.prev.json`）。同一原則見 skill[role-setup-scheduler-for-session]〈配方 E〉（四個 dispatch-* 技能本段相同，改一處要四處同步）。

**步驟 3：分段等待。** 用背景 Bash，`timeout` 必須明給 `7200000`（不給就是 30 分鐘）；迴圈在第 6900 秒自行結束，趕在上限之前回報：

```text
Bash({ run_in_background: true, timeout: 7200000,
  description: '等待派工 <案名>（本段至多 115 分鐘）',
  command: 'd=./tmp/<案名>; end=$(( $(date +%s) + 6900 )); while [ ! -f "$d/result.json" ] && node -e "process.kill(+process.argv[1],0)" "$(cat "$d/node.pid")" 2>/dev/null && [ "$(date +%s)" -lt "$end" ]; do sleep 30; done; if [ -f "$d/result.json" ]; then echo "DONE $(date +%H:%M:%S)"; elif [ "$(date +%s)" -ge "$end" ]; then echo "STILL-RUNNING $(date +%H:%M:%S)"; else echo "CRASHED $(date +%H:%M:%S)"; tail -20 "$d/run.log"; fi' })
```

通知回來後依輸出的第一個字處置：

| 輸出 | 意義 | 處置 |
|---|---|---|
| `DONE` | `result.json` 已寫出 | 讀它，**再驗產物**——exit 0 與非空輸出都不是成功判準（見〈沙箱與網路〉） |
| `STILL-RUNNING` | 本段到期，派工仍在跑 | 原指令重掛下一段。累計超過派工應有的最長總時長（單次嘗試為 4 小時；遞補鏈與工作流依下節公式）仍未結束，才視為異常回報 |
| `CRASHED` | 行程已結束卻沒有 `result.json`（被外力終止、機器休眠、node 崩潰） | 讀 `run.log` 與 `stdout.log` 找原因；**找到原因前不要重派** |

**session 中斷或重開後**：派工照跑，不受影響（2026-10-03 實測：由 `claude -p` 的 Bash 工具以 `nohup` 啟動的行程，在該 `claude` 行程結束後照常跑完）；只有機器重開會中斷它。接手時先看 `./tmp/<案名>/`：有 `result.json` → 直接驗收；沒有、但 `node.pid` 的行程仍存活 → 重掛步驟 3；兩者皆無才考慮重派。**不要因為換了 session 就重派**——那正是浪費 token 的主因。

**中止**：Windows 用 `cmd //c "taskkill /F /T /PID <node.pid 之值>"`（`/T` 連同 CLI 子行程一起結束）；其他平台以 `kill` 終止該 PID 及其子行程。中止前先徵詢使用者。

### 逾時分層：五層都要放行

**任一層先到就被截斷**（套件 README 之「Timeout 總覽」明訂②④⑤的數值須嚴格遞增）：

| 層 | 誰在殺 | 預設 | 正式派工怎麼設 |
|---|---|---|---|
| ①呼叫端（Claude Code 的工具呼叫時限） | harness 終止整個行程 | 見上節表格，最長 2 小時 | 派工照〈執行步驟〉detached 執行，此層即不作用；只有等待受它約束，所以等待要分段 |
| ②轉接器 `timeoutMs`（單次嘗試） | 逾時終止程序樹 | 300000 | `14_400_000`（須為 1～2147483647 之整數或其十進位數字字串；其餘〔0、負數、小數、超過 2147483647、`Infinity`、`'0x10'`、包裝物件〕視為未給而用預設 300000，不夾上限、不報錯，1.0.92 起；`14_400_000` 在範圍內） |
| ③CLI 自身內層逾時 | — | `codex exec` **旗標表上沒有**此類旗標 | 不適用（只有 agy 有 `--print-timeout`）；惟 Codex 支援任意 `-c <key=value>` 設定覆寫，是否存在逾時類設定鍵未查證 |
| ④單一名額之遞補鏈 `budgetMs` | 預算用盡即停止遞補 | `null`（不限） | 要嘛不給，要嘛 ≥ `鏈組數 K × 14_400_000`；給小了會把第②層壓下去 |
| ⑤工作流總時長 | 無獨立參數，由結構推導 | 無（刻意） | `runRolePipeline` 最壞 ≈ M×K×`timeoutMs`。K=4、M=3 配 4 小時就是 **48 小時**——先算再決定要不要拆階段 |

**最常見的假象**：`timeoutMs` 明明給了 4 小時，派工卻在 2 分鐘、10 分鐘、30 分鐘或 2 小時整斷掉——全是第①層砍的：派工掛在前景，或掛在 `run_in_background` 上（沒給 `timeout` 是 30 分鐘，給滿也只有 2 小時）。**只改 `timeoutMs` 沒用，派工一定要照〈執行步驟〉detached 執行**。

**單次派工還會乘上去的**：`timeoutMs` 是**每次嘗試**的上限，不是總時長；自訂 `validate` 的等待也算在同一次嘗試內（`src/runExecCli.mjs`）。`maxRetries: N`（N 須為 0～4294967295 之整數或其十進位數字字串；`Infinity`、`'0x10'`、小數、負數、超過上限視為未給＝0，1.0.109 起，修前 `Infinity` 會令驗證不過者近乎無限重試）時總時長約 `timeoutMs × (1+N)`，再加重試間隔（`retryDelayMs` 預設 5000，實際間隔為 `retryDelayMs × 已嘗試次數`、單次上限 15000）；**`TIMEOUT` 會被重試，每次耗滿 `timeoutMs`**；1.0.86 起有 `budgetMs` 時，每次重試之逾時以剩餘預算封頂、剩餘不足 `minAttemptMs` 即不再重試（1.0.85 以前不受 `budgetMs` 約束）。不重試、立即中止的只有確定性失敗：`ENOENT`（命令不存在、不存在的 `.cmd`／`.bat`、npm shim 的入口檔缺失）、exit code 2（參數錯誤）、`cwd` 不存在，以及子進程根本起不來的同步錯誤（命令列過長、權限不足、非有效執行檔、參數含空字元；這類結果 `code` 為 `null`、`errorType` 為 `spawn`）。

**走遞補鏈或工作流時，三個值必須成套設，缺一即壞**（以下皆為 `w-dispatch-ai/src/dispatchAiFallback.mjs` 之實際行為）：

```javascript
{ timeoutMs: 14_400_000, minAttemptMs: 14_400_000, budgetMs: K * 14_400_000 }  // K＝遞補鏈之組數
```

| 選項 | 預設 | 實際行為與陷阱 |
|---|---|---|
| `budgetMs` | `null`（不限） | 有給時**每次嘗試的逾時被壓成 `min(timeoutMs, 剩餘預算)`**；給得比 `timeoutMs` 小，4 小時等於白設；1.0.86 起 `0` 與負數為「已無時間」（不送出、回 `budget`），小數取整；被預算封頂而逾時之嘗試回 `budget`（事件 `budget-cut`），不記冷卻、不計連敗 |
| `minAttemptMs` | 20000 | **只有給了 `budgetMs` 才作用**。與 `timeoutMs` 同值時，第一家跑完剩餘必然不足 → 第二家永遠不開工；若 `budgetMs` 又給小了，**連第一次嘗試都不會發生**，直接回 `budget exhausted`（`errorType: 'budget'`），極易被誤讀成「額度用完」。1.0.109 起：呼叫端另給 `spawnGate.minAttemptMs` 時，取兩來源有效（正整數）值之**較大者**，守門與暫時性重試之預算判斷同一規則（修前呼叫端之物件優先；小數如 `1500.5` 現視為無效） |
| `cooldownMs` | `0`（關閉） | 只對**有明給 `id`** 的條目記冷卻；內建觸發只有 HTTP 429 與逾時，而 **429 僅 REST 類偵測得到**；CLI 類的限流埋在輸出文字裡，內建規則抓不到；1.0.86 起可加長：`cooldownGrowth`（預設 1＝固定視窗）、`cooldownMaxMs`（預設 24 小時），視窗外再觸發即乘以 growth、成交歸零；另有持久連敗 `coolAfterFails`（整組皆敗連續 N 次即降序，給 `store` 才跨行程累計） |
| `coolDetect` | 無 | CLI 類限流的唯一入口（依賴注入）。**須為同步函數**：回傳 Promise 或拋錯皆視同 `false`。以字樣判定時先排除驗證失敗——其 `stderr` 帶驗證函數自己的訊息，可能誤中字樣：`(r) => r.errorType !== 'validation' && /<觀察到的限流字樣>/i.test(r.stderr \|\| '')`；字樣由觀察到的呼叫端維護，套件不內建（codex 的額度字樣套件未見過、不內建；要讓失敗文字進額度帳，見下列 `quotaGate` 列的 `quotaUntilOf`） |
| `shouldStop` | 無 | 4 小時派工中途要止損的唯一手段：於每次嘗試之間，**以及 `spawnGate` 守門等待中**檢查，回 `ABORTED`／`errorType: 'aborted'`。它不會中斷進行中的那一次嘗試（守門等待尚未 spawn，所以可中止）；同為**同步契約**，回傳 Promise 視同 `false`（等於從不止損）。1.0.109 起：呼叫端另給 `spawnGate.shouldStop` 時兩來源以「**或**」合併（任一回傳恰為 `true` 即中止；修前呼叫端給了則遞補層之中止請求不能中止守門等待） |
| `spawnGate` | 未給＝**不限**（1.0.73 起；守門為 no-op：不查行程、不取樣，零成本） | CLI 類每次 spawn 前的機器級守門，**codex 預設不限**（只有 opencode 預設啟用）。依據：套件在 8 核心 Windows 機觀察現役 `codex.exe`（1 個）數十秒窗內為 0.0% 單核——等候模型回應時幾乎不占 CPU；若比照 opencode 以 `核心數−1` 計數，同時派多個 `codex exec` 反而讓新派工白等。**未驗證處**：這是對現役行程之觀察，**未以真實 `codex exec` 派工量測**（會耗訂閱額度）。要限者逐次明給 `spawnGate: { maxCli: N }`（數機器上 `codex.exe` 之行程數，達 N 即等；RAM／CPU 門檻同樣預設關，要用另給 `ramUsedMax`／`cpuMax`），`false` 明確關閉。啟用後：每 10 秒再查、累計等逾 10 分鐘放行（fail-open，計數或取樣失敗亦放行）；等待在 spawn 之前，**不計入該次 `timeoutMs`**，有 `budgetMs` 時計入預算；1.0.109 起有期限（`budgetMs` 換算之期限與呼叫端 `spawnGate.deadlineAt` 取較早者）時，探針逾時亦不超過「期限 − `minAttemptMs` − 現在」、排互斥鎖之等候受同一期限約束，到點即 fail-open 放行（`onTrace` 之 `fail-open` 事件 `reason` 為 `'deadline'`／`'lock-timeout'`；因期限縮短而逾時者不算探針故障、不冷卻）；結果實際等過才帶 `gateWaitedMs`、逾時放行者另帶 `gateFailOpen: true` |
| `quotaGate` | 未給＝**預設開**（codex 條目自 1.0.79 起；此鍵為遞補層與 `createAiCaller` 的選項，不是 `dispatchCodex()` 的自用鍵、不轉傳轉接器） | 遞補層選到 `codex` 條目（**無 `keys` 者**；條目 `env.CODEX_HOME` 與本行程不同者不適用——讀者繼承本行程環境，查的會是別的帳號）、呼叫轉接器前，先看**額度帳**（`store.quota`，`now < until` 即略過、不查不派），再以 `getQuotaCodex`（`codex app-server`，唯讀、不耗額度）查用量，**任一視窗 `usedPercent ≥ 95` 即略過、不派**——事件 `quota-skip`（帶 `source`：`'usage-api'`／`'ledger'`／`'limit-text'`）、`tried[].outcome: 'quota-skip'`、合成失敗結果 `errorType: 'quota'`、`failureKind: 'no-credit'`、`error` 以 `QUOTA_COOLDOWN:` 開頭、`attempts: 0`；**不寫條目冷卻**（`cooldownMs` 之既有語意不變）。此前額度滿期間，每輪每席都先空試一次（可達逾時）。**模型別視窗只在 model 相符時計入**：視窗帶 `scope` 者，只在條目 `model` 含該 scope（忽略大小寫與非英數）時計入；無 `scope` 的視窗一律計入。**入帳**：判定為被擋且被擋視窗的重置時刻可解析時，寫入 `store.quota`（`until` 為被擋視窗重置時刻之最晚者，上限現在＋8 天，跨行程經既有 `store` 持久化；`store` 無效時退回行程內記憶體），之後 `now < until` 不再查詢，過期才重查；codex 的額度字樣本套件未見過、**不內建**，要靠失敗文字入帳者由呼叫端注入 `quotaUntilOf(r)`（以 `entry:<id>` 入帳，只對明給 `id` 的條目有效）。**預設只作用於 `exe` 為真的 `codex`（或未給 `exe`）**，假 CLI 與包裝腳本不被預設查詢，明給 `quotaGate: true` 或物件才不論 `exe`。**fail-open**：讀者逾時、拋錯、未授權、欄位缺漏、`usedPercent` 缺漏或非數字一律不擋（另發 `quota-gate-error`）。**成本**：讀者約 4.6 秒（套件本機實測 1 次），claude／codex 讀者結果預設快取 60 秒（`cacheMs`）、查詢逾時 15 秒（`timeoutMs`）。**關閉**：`quotaGate: false`（遞補層頂層或單一條目；查用量、讀帳、寫帳三處全關）；只想調門檻用 `codexMax`（`false` 關閉該家）或 `windowMax`。帳在重置前不重查，期間若升級方案或補充額度，須清除 `store.quota` 之該鍵或 `quotaGate: false` |

遞補鏈遇到 `TIMEOUT`、`spawn`（子進程起不來，含命令列過長）或 `params`（參數與設定檢核失敗，如 `env` 不可讀或給了非物件、`exe`／`cwd`／`sandbox`／`cleanCodexRefs` 給了而無效）時**整組跳過**，不在同組內逐把換金鑰。1.0.109 起條目層之 `params` 失敗（含上述安全相關 opt 給了而無效）於發 `try` 事件**之前**即判，**不發 `try`**（`onUsage` 不入帳；仍進 `tried`）；轉接器自身才得知之 `params`（如 `model` 缺漏）仍在 `try` 之後，結果帶 `attempts: 0` 可辨。1.0.110 起此「發 `try` 之前即判」另涵蓋條目層之 `model` 給了而非原始非空字串，以及 `env` 資料屬性之值非字串（getter 不執行，由轉接器物化時才判，那時 `try` 已發）；這些條目同樣不發 `try`、`onUsage` 不入帳。

**`budgetFor()` 有陷阱，不要照抄**：它**只累加條目自己的 `timeoutMs`**，讀不到你寫在 opt／`defaults` 的那一個；而套件內建的 providers 條目**刻意不帶 `timeoutMs`**，所以 `budgetFor(內建條目)` 恆為「條目數 × 300000」（1.0.53 內建 21 條就是 105 分鐘）——比你的 4 小時還小，反而把它壓下去。要用它就得先把 `timeoutMs: 14_400_000` 逐條寫進每個條目，否則直接寫 `K × 14_400_000`。

**工作流層的覆寫順序**（細者覆蓋粗者）：`dispatchAiWkf` 的 `defaults` → 各工作流 `callOpt` → 階段／名額規格 → provider 條目。把 4 小時寫在 `defaults`、而某條目自帶較小的 `timeoutMs` 時，**條目會贏**。另外 1.0.49 起呼叫層的 `validate`（含寫在 `defaults` 者）會與工作流的 `parse`／`check` **取交集**，兩者皆過才算過——此前被靜默忽略，舊設定升版後可能開始擋下回覆而換家。

**與套件內建規劃的關係**：`w-dispatch-ai/src/providers.mjs` 檔頭的 timeout 規劃以「單一 AI 工作約 15 分鐘」估出 `timeoutMs: 1_200_000`，那是一般複雜任務的估法；**正式派工以本節的 4 小時為準**，不要照抄 20 分鐘把它調回去。套件內部四層（②～⑤）的權威整合說明在套件 README 的「Timeout 總覽」一節；第①層是呼叫端的事，README 不涵蓋。

**被砍時要保住已完成的部分**：失敗結果的 `stdout` 只會留 500 字元（`wsemi/src/execCli.mjs`；驗證失敗者同，見 `src/runExecCli.mjs`），所以正式派工一律掛 `onStdout` 邊跑邊落檔——〈執行步驟〉的範本已寫入 `stdout.log`，不要拿掉，否則被砍就真的什麼都不剩。read-only 之下另可用 `--output-last-message`（由 CLI 自己寫出，不經模型沙箱）。

**逾時與假成功是兩回事**：逾時被殺時 `errorType` 為 `timeout`；沙箱擋住、權限不足、或提示詞層被禁止寫檔則是 `ok: true`／exit 0，**根本不會產生 `errorType`**。看到「沒有結果但也沒有錯誤」先分清是哪一種，別互相誤診。

## 輸出

若需取得進度事件，加入 `--json`；其輸出是 JSONL，不是單一 JSON 文件。下游自動化只需要最終回應時，使用 `--output-last-message <path>`；需限制最終回應結構時，使用 `--output-schema <path>`。

```javascript
await wda.dispatchCodex(prompt, {
    model: 'gpt-6.1-terra',
    extraArgs: [
        '--config', 'model_reasoning_effort="max"',
        '--json',
        '--output-last-message', './codex-result.txt',
    ],
});
```

使用 `--json` 時，不可搭配 `validate: 'json'`，因為 stdout 是 JSONL 事件流。

**帶 `--json` 時結果另帶 `raw` 與 `commands`**（w-dispatch-ai 1.0.109 起；`extraArgs` 含 `--json` 才介入，未帶者結果形狀不變）：`stdout` 仍是 JSONL 事件流（不改）；`raw` 為該次呼叫累積之完整事件流文字（`execCli` 依 `maxRetries` 內部重試時含各次嘗試；失敗結果之 `stdout` 只留 500 字元，`raw` 不裁；累積上限 32 MiB）；`commands` 為**最後一次嘗試**之各命令完成事件（取 `item.completed` 之 `command_execution`，每遇 `thread.started` 重置），各項含 `id`、`command`、`exitCode`、`status`、`output`（即 `aggregated_output`＝Codex 實際收到之命令輸出，單筆上限 2 MiB，超過標 `outputTruncated`）；成功與失敗皆帶，事件流無任何已知事件者不帶。用途：審查回覆之引用與原文不符時，分辨「讀檔時內容已失真」或「模型引用錯」（見〈Windows 讀非 ASCII 檔案〉之驗收）。與 agy 之 `raw` 不同處：agy 之 `stdout` 改為純回覆，codex 之 `stdout` 不改。

## 轉接器契約（w-dispatch-ai 1.0.110）

**給了而無效之處置（1.0.109 起，勿再依賴「無效即退回預設」）**：影響安全之純量 opt（`exe`、`cwd`、`sandbox`、`env`、`cleanCodexRefs`）**給了而無效（含 `''`）即以 `params` 拒絕**（`ok: false`、`attempts: 0`、不起子程序、訊息不回顯值）；`undefined`／`null` 才視為未給。`timeoutMs`、`maxRetries` 等量級／次數類則**視為未給而用預設**（不報錯）。要用預設就**不給該欄**。

**1.0.110 起再加兩類，同樣回 `params`、`attempts: 0`、不起子程序**：①影響計費之 `model` 給了而非原始非空字串（數字、物件、包裝物件等）——修前整段 `-m` 旗標不出現而改用 Codex CLI 自己決定之預設模型（計費隨之改變）；**`model: ''` 與未給（`undefined`／`null`）照舊不帶旗標**（`''` 是文件載明之預設）。②`env` 各變數之值須為字串——`undefined` 合法（代表移除該變數，可遮蔽繼承值）、`''` 合法；`null`、數字、布林、物件、陣列、包裝物件、函數、`Symbol`、`BigInt` 回 `params`（修前被 Node 轉成字面字串 `'null'`／`'123'` 交給子程序，`Symbol` 則使 spawn 拋錯；訊息只寫不合規個數與首個之 `typeof`，不含值與變數名），**要移除變數就給 `undefined`，不要給 `null`**；於派工前之 git 基準列舉之前即判。**仍維持「給了無效視為未給」者**：`maxRetries`、`timeoutMs`、`retryDelayMs`、`extraArgs`、`spawnGate` 等不改變計費之 opt。

| 選項 | 轉接器預設值 | 行為 |
|---|---:|---|
| `exe` | `codex` | 執行檔名稱或絕對路徑；給了而非非空字串（含 `''`）回 `params`（1.0.109 起，修前退回 PATH 上之 `codex`） |
| `model` | 省略 | 有值時展開為 `-m <value>`；給了而非原始非空字串回 `params`（1.0.110 起，修前整段旗標不出現而改用 Codex 預設模型）；未給（`undefined`／`null`）與 `''` 照舊不帶旗標 |
| `sandbox` | `workspace-write` | 展開為 `--sandbox <value>`；給了而非非空字串回 `params`（1.0.109 起，修前退回 `workspace-write`） |
| `extraArgs` | `[]` | 接在 Codex 固定參數之後；只讀一次 |
| `timeoutMs` | `300000` | 逾時時終止程序樹；須為 1～2147483647 之整數或其十進位數字字串，其餘（0、負數、小數、超過上限、`Infinity`、`'0x10'`、包裝物件）視為未給而用 300000，不夾上限、不報錯（1.0.92 起） |
| `cwd` | 目前目錄 | 傳給子程序的工作目錄；給了而非非空字串（含 `''`）回 `params`（1.0.109 起，修前退回目前目錄＝在別的目錄動手）；亦為 `cleanCodexRefs` 清除所在之 git repo |
| `env` | 省略 | 額外子程序環境變數，只作用於該次呼叫、不污染 `process.env`；以淺層副本轉傳（只讀一次）；**給了而非可讀之一般物件（字串含 `''`、數字、布林、陣列、`Map`、函數、包裝物件、不可讀者如拋錯之 getter、已撤銷之 `Proxy`）於啟動前回 `errorType: 'params'`**（1.0.109 起，修前非物件視為未給而令子程序繼承 `process.env`；於派工前之 git 基準列舉**之前**即判）；**各變數之值須為字串**（1.0.110 起，`undefined` 與 `''` 合法，`null`、數字、布林、物件等回 `params`，見本節開頭） |
| `cleanCodexRefs` | `true` | **1.0.109 新增**，自用鍵、不轉交 `execCli`：派工結束後清除該次新留下之 `refs/codex/*`，見下節；須為原始布林，給了非布林（`0`、`'false'`、`'no'` 等）回 `params`（不退回「開」） |
| `validate` | 省略 | 由套件自身判定（`src/runExecCli.mjs`；1.0.49 起不交 `execCli`）：規則字串或自訂函數，函數可回傳 Promise，等待時間算在同一次嘗試的 `timeoutMs` 內；拋錯、reject、逾時皆為 `OUTPUT_VALIDATION_FAILED`（`errorType: 'validation'`） |
| `spawnGate` | 未給＝不限 | **1.0.73 新增**，自用鍵、不轉交 `execCli`。每次 spawn 前守門（驗證不過而重試者每次重守）；預設與依據見〈逾時分層〉選項表 |
| `maxRetries` | `0` | 須為 0～4294967295 之整數或其十進位數字字串，其餘（`Infinity`、`'0x10'`、小數、負數、超過上限）視為未給＝0（1.0.109 起）；以判定後之值轉交 `execCli` |
| `retryDelayMs`、`onStdout`、`maxBuffer` 等 | 依選項而定 | 原樣轉交給 `wsemi` 的 `execCli`；長任務建議掛 `onStdout` 邊跑邊落檔 |

提示詞透過 stdin 傳入。回傳結果包含 `{ ok, stdout, stderr, code, error, errorType, durationMs, pid, attempts }`（守門實際等過時另帶 `gateWaitedMs`，逾時放行者再帶 `gateFailOpen: true`，`durationMs` 不含守門等待；帶 `--json` 時另帶 `raw`、`commands`，有清除 ref 時另帶 `codexRefsRemoved`）；應檢查 `ok`，不要假設失敗會造成 reject。子進程未能啟動時 `code` 為 `null`、`pid` 為 `undefined`、`errorType` 為 `spawn`（1.0.48 起回結果物件，此前部分情形會 reject）；`durationMs` 含驗證時間。1.0.81 起：失敗（非零離開、訊號結束、逾時）之 `error` 為 `Exit code N: <尾段>`／`TIMEOUT after Ns: <尾段>`（尾段取子進程輸出之真正尾端並遮金鑰），另帶 `errorDetail: { exitCode, stderrTail, stdoutTail? }`；成功另帶 `finish`、`outputChars`。勿以 `error === 'Exit code 1'` 精確比對，改看 `errorDetail.exitCode`；`coolDetect` 之字樣判定照舊讀 `stderr`，不讀 `error`。

請使用套件的 UMD 預設匯出：`import wda from 'w-dispatch-ai'`。

### 派工後清除 `refs/codex/*`（`cleanCodexRefs`，1.0.109 起預設開）

Codex 於目標 repo 留下之 `refs/codex/turn-diffs/checkpoints/*`（turn-diff 檢查點）曾有指向不存在物件者，使該 repo 之 `git gc` 報 `fatal: bad object`、`failed to run repack`。Codex 0.167.1 查無關閉此檢查點之設定（`codex features list` 無旗標、執行檔字串無該 ref 前綴），故轉接器於收尾清除：

- 派工前列出 `cwd` 所在 repo 之 `refs/codex/` 既有 ref 為基準，結束後**只刪新出現且前綴恰為 `refs/codex/` 者**（含壞 ref；不碰其他 ref）；`cwd` 非 repo、無 git、無基準者略過；最佳努力，不拋錯；成功與失敗皆清；有清除者結果帶 `codexRefsRemoved`（個數）。每次派工多兩次本機 `git for-each-ref`（`windowsHide`、列舉逾時 5 秒、刪除逾時 15 秒）。
- **限制**：同 repo 同時段**他 Codex 工作階段**新建之 `refs/codex/*` 亦會被刪（只是檢查點、非提交，代價為該工作階段之 turn-diff 顯示）；`runFanout` 等同 `cwd` 並行多個 codex 名額者請給 `cleanCodexRefs: false`。`extraArgs` 帶 `-C`／`--cd` 令 Codex 作用於他目錄者，清除之 repo 仍為 `cwd` 所在者。
- 不需要者給 `cleanCodexRefs: false`；給了非布林回 `params`。

### 表以外的細節一律查原始碼（當前安裝版）

上表只列常用鍵。**細部設定、沙箱與權限、實際可用的模型、錯誤分類等只要不確定，就去讀當前安裝版的原始碼，不要憑記憶或猜測**——技能寫的是查核當日的狀態，套件與 CLI 都會滾動。

原始碼就在**技能根的 `node_modules/w-dispatch-ai/src/`**（見「套件裝在哪」一節）。**不要用 `npm ls` 或 `require.resolve` 查**——那兩者從當前專案解析，可能指到另一份。

| 想知道 | 讀哪個檔 |
|---|---|
| 完整選項、預設值、固定旗標與其順序、哪些鍵不轉傳給 `execCli` | `src/dispatchCodex.mjs`（固定旗標順序為 `exec` → `--sandbox <值>` → `--skip-git-repo-check` → `-m` → `extraArgs`；`exe`／`model`／`sandbox`／`extraArgs`／`input`／`cleanCodexRefs`（1.0.109 起）為自用鍵，其餘鍵經 `src/runExecCli.mjs` 轉給 `execCli`（`validate` 除外，由該檔自行判定）；`--json` 之 `raw`／`commands` 見 `src/parseCodexEvents.mjs`、`refs/codex/*` 清除見 `src/cleanCodexRefs.mjs`） |
| 有哪些 kind、何時用 CLI 類何時用 REST 類 | `src/adapters.mjs` 檔頭（判準只有一條：這次呼叫需不需要工具） |
| 實際可用且已被實測過的模型條目（含沙箱檔位、實測耗時） | `src/providers.mjs` |
| `validate` 規則語法與判定 | `src/buildValidator.mjs`（規則字串）與 `src/runExecCli.mjs`（判定流程）——**1.0.49 起 CLI 類不再走 `wsemi/src/execCli.mjs` 內建的驗證器**，規則語法與其逐字相同。`nonempty`／`json`／`min:N`，逗號串接須全部通過；自訂函數可回傳 Promise，拋錯或 reject 時 stderr 前綴 `validate threw: <訊息>`、逾時前綴 `validate timed out: did not settle within <N>s`。但**規則名稱打錯（如 `nonemtpy`）會被靜默忽略、等於完全沒驗**——判斷式沒有 `else` 分支，只有 `min:` 的參數打錯（如 `min:abc`）才算失敗。validate 字串要逐字核對，或直接傳自訂函數 |
| `errorType` 值域與判準 | `src/getErrorType.mjs` 檔頭一覽（`params`／`timeout`／`spawn`／`validation`／`exec`／`http`／`fetch`…；子進程未能啟動一律以結構判定為 `spawn`：`code` 為 `null` 且 `pid` 為 `undefined`；1.0.73 起 `spawnGate` 守門等待被 `shouldStop` 中止時亦回 `aborted`） |
| 逾時的完整機制 | **`README.md` 之「Timeout 總覽」是唯一把各層串起來的權威說明**（階梯結構、各參數預設、工作流總時長公式）；細節另見 `src/dfTimeoutMs.mjs`（統一預設 300000）、`src/castTimerMs.mjs`（`timeoutMs` 判定單一來源）、`src/castCountOr.mjs`（`maxRetries` 等次數類）、`src/readSafeOpt.mjs`（`exe`／`cwd`／`sandbox`／`env` 給了而無效即拒絕；1.0.110 起另含 `model` 與 `env` 各變數之值之判定，及遞補層用之 `SAFE_SPEC`）、`src/gateHints.mjs`（`shouldStop`／`minAttemptMs` 兩來源合併）、`src/runExecCli.mjs`（自訂 `validate` 與子進程共用同一次嘗試之 `timeoutMs`）、`src/budgetFor.mjs`（只累加條目層 `timeoutMs`）、`src/dispatchAiFallback.mjs`（`budgetMs`／`minAttemptMs`／`cooldownMs`／`coolDetect`／`shouldStop` 之實際行為）、`src/dispatchAiWkf.mjs` 檔頭；守門等待在 spawn 之前、不計入 `timeoutMs`、計入 `budgetMs`，見 `src/cliSpawnGate.mjs` 檔頭【逾時歸屬】與 README 之「CLI spawn 守門」 |
| spawn 前機器級守門（`spawnGate`）：預設值與依據、同一瞬間整批放行之處理、成本實測、fail-open | `src/cliSpawnGate.mjs` 檔頭（含 `onTrace` 事件型別）與 `README.md` 之「CLI spawn 守門」；接點為 `src/runExecCli.mjs`（四家轉接器共用之單一入口） |
| 遞補層送出前的額度門檻（`quotaGate`）與額度帳（1.0.79 起） | `src/subQuotaGate.mjs` 檔頭（適用範圍、選項、fail-open）、`src/quotaLedger.mjs`（`store.quota` 形狀與 8 天上限）、`src/quotaJudge.mjs`（視窗判定與快取）；codex 讀者為 `src/quota/getQuotaCodex.mjs` |
| 提示詞層之防寫前綴 | `src/wkf/noSideEffectPrefix.mjs`（前綴原文）、`src/wkf/callAiWithFallback.mjs`（預設掛上、`promptPrefix: ''` 才關閉） |
| 多供應商遞補、金鑰輪替、條目 id 命名規則 | `src/dispatchAiFallback.mjs` 檔頭 |

**檔頭註解是實測紀錄，不是設計說明**：`src/dispatchCodex.mjs` 檔頭就完整記著 Windows 沙箱未設定時「所有命令 blocked by policy」的成因、實測日期，以及**為什麼刻意不把 `windows.sandbox="unelevated"` 設成 Windows 預設**（那會在已完成設定的機器上默默降級沙箱）。與本技能所述不一致時，以原始碼與其實測註記為準，並回頭修技能。

## 模型驗證

**2026-11-30 之型錄（codex-cli 0.171.0，套件以 `codex debug models` 實查，不呼叫模型；本技能未重查）共 12 支、其中 `visibility: list` 者 10 支**：`gpt-6.2-sol`（priority 1、預設強度 `low`、脈絡 500K；套件 1.0.127 起收為 `codex:gpt-6.2-sol`）、`gpt-6.2-astra`（2、預設 `low`、脈絡 272K；套件不收）、`gpt-6.1-terra`（3、預設 `low`、500K；**仍為本技能之必要預設值**）、`gpt-reserve`（4，`hide`）、`gpt-6.1-sol`（5、預設 `low`、500K）、`gpt-6-astra`（6）、`gpt-6-sol`（7）、`gpt-6-luna`（8）、`gpt-5.6-sol`（9）、`gpt-5.6-terra`（10）、`gpt-5.6-luna`（11、預設 `medium`、272K）、`codex-auto-review`（12，`hide`）。**priority 1 已由 `gpt-6.1-sol` 換為 `gpt-6.2-sol`**；套件三條舊條目（`gpt-5.6-luna`、`gpt-6.1-terra`、`gpt-6.1-sol`）皆仍在型錄而保留。`gpt-6.2-sol` 支援 `low`～`max` 與 `ultra`，預設 `low`，與 terra 同樣必須明傳強度。codex-cli 0.169 起 `codex exec` 於**未信任目錄**停用專案設定與 MCP（套件回饋稱 `--trust` 可存信任，本技能未驗；本套件以 `--config` 明給設定，不受影響）；0.171 起 `exec` 改用共用之 app-server 客戶端，套件 `--json` 事件與 `commands` 之解析於 0.171.0 實跑一致（見〈安裝檢查〉）。

Codex 0.163.0 的執行期模型型錄（`codex debug models`，2026-10-27 實查，全表 10 支、其中 `visibility: list` 者 8 支）新增 `gpt-6.1-terra`（priority 3、描述 `GPT-6.1 Terra Codex model.`、脈絡 500K），支援 `low`／`medium`／`high`／`xhigh`／`max`／`ultra`，`default_reasoning_level` 為 **`low`**，所以必須明確傳入 `max`。

（2026-10-27 型錄之完整表〔`gpt-6.1-sol`、`gpt-6-astra`、`gpt-6.1-terra`、`gpt-6-sol`、`gpt-6-luna`、`gpt-5.6-*` 之 priority、預設 effort、脈絡、備註〕移至 [references/codex-model-catalog-log.md](references/codex-model-catalog-log.md)；重點：`gpt-6.1-sol` priority 1、`gpt-6-astra` 2、**`gpt-6.1-terra` 3＝本技能必要預設值**，其預設 effort 為 `low`，所以必須明傳 `max`。）

型錄另有兩支 `visibility: hide` 之項目（`gpt-reserve`、`codex-auto-review`），非派工用。**型錄幾週內就會重排**（2026-09-30 前 7 支、priority 1 為 astra；09-30 為 10 支；10-18 為 9 支；10-27 為 10 支；11-30 為 12 支、priority 1 為 `gpt-6.2-sol`），所以固定 slug 前一律重跑 `codex debug models`，不要照抄本表。

若模型被拒絕，應先檢查 CLI 與帳號，不可靜默切換模型：

```bash
codex --version
codex debug models
codex login status
```

## 派什麼、怎麼驗收：審計／複審／規劃審核類派工先審表，再審方案

本技能只管「怎麼呼叫 Codex」；本節是把設計複審、架構審查、規劃審核派給任何對象時「派什麼、怎麼驗收」（四個 dispatch-* 技能本節內容相同，改一處要四處同步）。所稱「表」是輸入空間表：先列軸，每軸成員以 grep 自系統取得，軸與軸做笛卡兒積，每格填「現況／應然／處置」，建法見 skill[role-coder-for-validate]〈Step 1〉。

- **被派對象必須能自行讀檔**：不能讀檔就不是獨立審查，先解決讀檔（見〈靜默失敗警語〉與〈沙箱與網路：先定能力下限，再往下收斂〉），不得改成把檔案內容貼進提示詞充數。派長任務前先以「讀某檔並原文引用第 N 行」做最小探測；`validate` 須要求回覆引用指定內容，不只驗非空。
- **複審的價值在找出我漏掉的格**，不在評價我已列的方案——方案再好也補不了輸入空間的漏格。提示詞必依序要求：①挑戰表的完整性（缺軸、缺格、格內現況不屬實者，附 `file:line`）；②審對標（同類成熟產品之作法與本系統之差異）與對稱性（同型元素之規則是否一致）；③最後才審方案與步驟。
- **讀到不可辨識之內容時要標明，不得臆測**：提示詞須要求被派對象遇到亂碼、替換字元（U+FFFD）或無法解碼之中文註解時，明寫「該處不可讀」，不補寫、不臆測引用；收回後把回覆中之引用與原文逐字比對，不符者先查該次工具輸出是否已失真（如 codex 之 `commands[].output`），再判斷是讀檔失真或模型引用出錯。
- **表還沒建好就先建表，不派工**：沒有表就派人審方案，等於把漏格帶進實作。
- **收回後逐格核對原始碼**（`file:line`）才採納，不整批接受，也不整批駁回；採納／駁回逐條附理由。
- **自審的表一定有洞**：曾有一張自認完整的互動矩陣，交外部複審後仍被找出 30 格缺口，且全部屬實。所以派工不是「請你確認我對」，是「請你找我漏的格」；自己檢查過也不能跳過複審。

## 安裝檢查

```bash
npm install -g @openai/codex@latest
codex --version
codex exec --help
ls ~/.codex/.sandbox/setup_marker.json   # Windows：存在才代表 elevated 沙箱設定已完成
```

`w-dispatch-ai` 裝在技能根、由使用者統籌更新（見「套件裝在哪」），**不要在專案裡 `npm install w-dispatch-ai`**。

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

歷次查核（2026-11-13 及更早之對照表與實測紀錄）已移至 [references/codex-check-history.md](references/codex-check-history.md)；Windows 讀中文檔之實測表與 2026-11-13 重驗已移至 [references/codex-win-nonascii-log.md](references/codex-win-nonascii-log.md)。
