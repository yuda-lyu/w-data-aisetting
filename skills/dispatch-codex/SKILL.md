---
name: dispatch-codex
description: 委派任務給 OpenAI Codex CLI(codex exec):經 w-dispatch-ai 之 dispatchCodex 執行.凡要把審計、複審、調查、寫測試、實作派給 Codex,或把 Codex 納入多代理工作流程、查 Codex 額度、排查它回「請貼上檔案內容」或中文亂碼,先調用本技能.內容:模型與強度、沙箱下限、提示詞限制句、中文讀檔、4 小時 detached 派工、驗收.
---

# dispatch-codex

以 `w-dispatch-ai` 的 `dispatchCodex()` 非互動執行 OpenAI Codex CLI（`codex exec`）。提示詞走 stdin，長度與跳脫不必處理；CLI 失敗不會 reject，一律回結果物件。

## 必守

1. 正式派工一律給 4 小時並以 detached 行程執行，不掛在工具呼叫上。例外只有能力探測與單問一句（1～3 分鐘、前景）。
2. `ok: true`、離開碼 0、有回覆，都不代表做了事：讀不到檔、寫不了檔時 Codex 照常回覆。一律驗產物。
3. **Codex 讀檔就是執行 shell**。唯讀靠沙箱，提示詞只寫「可用唯讀查檔與搜尋指令（如 `rg`），不得修改、建立或刪除任何檔案」（要落檔報告者改寫「除 <報告路徑> 外不得…」，否則報告檔也寫不出來）；寫成「不能執行指令」它會連檔都不讀，回「請貼上檔案內容」。
4. Windows 上派工前確認 `~/.codex/.sandbox/setup_marker.json` 存在；不存在就停下，見〈Windows 前置〉。
5. 要它讀中文檔時，提示詞寫明「讀檔用 `rg -n '^' -- <檔>`，不用 `Get-Content`，不接 PowerShell 管線」，見〈Windows 讀非 ASCII 檔案〉。
6. 模型與強度每次明給。
7. `w-dispatch-ai` 只從技能根載入（下方範本）；不在專案裡安裝，找不到就請使用者到技能根 `npm i`。

## 必要預設值

使用者、全域設定或專案設定已指定模型或強度者照辦；沒有指定時用 `gpt-6.1-terra` 加 `--config model_reasoning_effort="max"`（使用者之成本取捨；它不是型錄首選）。任務明顯超出其能力時可改 `gpt-6.2-sol`，並在回報說明換了模型。

- **強度一定要傳**：`gpt-6.1-terra`、`gpt-6.2-sol` 等多數模型的預設是最淺的 `low`。
- 指定的模型不能用時，查 `codex --version`、`codex login status`、`codex debug models` 後回報，不自行換模型。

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
    result = await wda.dispatchCodex(fs.readFileSync(out('prompt.md'), 'utf8'), {
        model: 'gpt-6.1-terra',
        sandbox: 'workspace-write',                //依〈沙箱與網路〉之表；只讀者給 'read-only'
        extraArgs: ['--config', 'model_reasoning_effort="max"'],
        cwd: '<被派對象工作目錄之絕對路徑>',
        timeoutMs: 14_400_000,
        validate: (s) => s.includes('<要求它原文引用的字串>'),   //不需讀檔的任務才用 'nonempty'
        onStdout: (chunk) => fs.appendFileSync(out('stdout.log'), chunk),   //只有最後回覆，結束時才出現；失敗結果的 stdout 只留 500 字元
        onStderr: (chunk) => fs.appendFileSync(out('stderr.log'), chunk),   //過程在這裡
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
- `CRASHED`：從 `run.log`、`stderr.log` 找到原因前不重派。
- 自己是子代理時不能以背景任務收尾，要留在回合內等到結果。

遞補鏈、工作流之總時長與其他處置見 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈逾時與等待〉。Codex CLI 沒有逾時旗標。

## 沙箱與網路：先定能力下限，再往下收斂

先問這個任務少了哪項能力就做不出來，那是下限；收斂只收範圍，不低於下限。

| 任務 | 給法 |
|---|---|
| 純生成、讀碼回答、結果只走 stdout 的審查 | `sandbox: 'read-only'` |
| 審計、複審而要落檔報告；寫測試、跑測試；修改、實作 | `sandbox: 'workspace-write'` |
| 要寫工作區以外的目錄；要連網（如裝套件） | 另加 `--add-dir <目錄>`；另加 `--config sandbox_workspace_write.network_access=true` |

- `codex exec` 不會回頭要求核准，被沙箱擋住就照常結束該回合。不想放權就把目標複製或 `git worktree` 到獨立目錄，在裡面給 `workspace-write`，事後審 diff。
- `danger-full-access` 只在任務確實需要且環境已隔離時用；`--dangerously-bypass-approvals-and-sandbox` 不用。
- 檔案沒出現時看 stderr：有 `blocked by read-only sandbox` 是沙箱擋的；沒有這類字樣，就查提示詞有沒有禁止寫檔的句子。
- 內建 `codex:*` 條目都帶 `sandbox: 'read-only'` 與強度 `high`，要落檔或要 `max` 時以 `patch` 覆寫（見〈轉接器契約〉）。
- 走工作流函數（`dispatchAiWkf`）要落檔時加 `promptPrefix: ''`：預設會在提示詞前加禁止寫檔的句子。

**能力探測**：長任務或新的沙箱組合，先以相同沙箱與目錄選項跑一次最小任務（前景、`timeoutMs: 100_000`、`gpt-6-luna`、強度 `low`）：讀某檔第 1 行原文輸出，在產出目錄建 `probe-out.txt`，最後回一行 `READ=<第1行> WRITE=<DONE 或 FAILED>`；再確認檔案真的在。探測提示詞要帶與正式派工逐字相同的限制句，否則驗不到限制句造成的問題。失敗時修沙箱，不改提示詞重試。

## Windows 讀非 ASCII 檔案

Codex 在 Windows 以 PowerShell 5.1 執行每個指令，並以 UTF-8 解讀輸出；PowerShell 自己輸出的中文是系統代碼頁，讀回來就成亂碼（U+FFFD），而回覆外表正常，審查結論與修改跟著錯。

- 可用：`rg -n '^' -- <檔>`（限範圍用 rg 的 `-m`、`-A`、`-B`、`-C`）、`cmd /c type "<檔>"`。
- 不可用：`Get-Content`（加 `-Encoding utf8` 也一樣）、任何接上 `| Select-Object` 等管線的寫法、`chcp 65001`；`[Console]::OutputEncoding=…` 與 `[System.IO.File]::ReadAllText` 在沙箱的受限語言模式會被拒絕。
- 模型會自己挑讀法，所以提示詞一定要寫明。
- 驗收：要求它原文引用一個你已知的中文字串，逐字比對。不符時加 `--json` 再派一次小任務，查 `result.commands[].output` 有沒有 U+FFFD，分辨是讀檔失真還是模型引用錯。
- 要它寫中文檔：優先用 `apply_patch`；經 shell 寫時明給 `-Encoding utf8`，收回後驗檔案內容。

## Windows 前置

Codex 在 Windows 使用 elevated 沙箱，需要一次性的管理員設定。沒完成時連唯讀指令都被拒（stderr 或 `--json` 事件有 `blocked by policy`），它就回「請貼上檔案內容」，離開碼 0。

- 判別：`~/.codex/.sandbox/setup_marker.json` 不存在。
- 處理：請使用者在桌面以互動模式執行一次 `codex` 並同意 UAC；代理做不了，不要換參數盲試。
- 臨時改用 `--config windows.sandbox="unelevated"` 隔離較弱，只在使用者同意後用。

它說讀不到檔時，依序查：這個設定檔、提示詞的限制句、路徑。

## 派什麼、怎麼驗收

派審計、複審、規劃審核前，讀 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈派什麼、怎麼驗收〉：先建輸入空間表再派、提示詞依「找表的缺格 → 對標 → 審方案」的順序要求、任務書列出不得讀取的檔、收回後逐條對照原始碼才採納。

## 輸出

- 不帶 `--json`：`stdout` 只有最後回覆，過程在 `stderr`。
- 帶 `--json`（`extraArgs` 加 `'--json'`）：`stdout` 變成 JSONL 事件流，`validate` 比對的是整個事件流，也不可配 `validate: 'json'`。結果另帶 `raw`（完整事件流）與 `commands`（最後一次嘗試的各指令：`command`、`exitCode`、`status`、`output`，`output` 就是 Codex 實際收到的內容）。

## 查詢額度

直接呼叫 `dispatchCodex()` 前先 `wda.getQuotaCodex()`，任一視窗 `usedPercent` 達 95 就不派，換家或延後；不用失敗的派工去試。`dispatchAiFallback` 預設會代查而略過該條目。額度用盡的樣子是離開碼 1、數秒結束、輸出「已達使用上限」；w-dispatch-ai 1.0.169 起回 `errorType: 'quota'`（舊版為 `'exec'`），官方字樣帶時刻者另附重置時刻 `limitUntil`，等到該時刻再派。

回傳含帳號資訊，只取 `ok`、`plan`、`source`、`windows`、`errorType` 來印或記錄。

## 轉接器契約

- 固定參數順序：`exec`、`--sandbox <值>`、`--skip-git-repo-check`、`-m <模型>`、`extraArgs`。`--skip-git-repo-check` 已固定加入，不重複給。
- 自用選項有 `exe`、`model`、`sandbox`（預設 `workspace-write`）、`extraArgs`、`cleanCodexRefs`；`timeoutMs`、`cwd`、`env`、`validate`、`maxRetries`、`onStdout` 等四家相同。
- 影響安全或計費的選項（`exe`、`cwd`、`env`、`model`、`sandbox`、`cleanCodexRefs`）給了無效值，回 `errorType: 'params'`、不啟動；要用預設就不給該欄。`env` 的值只收字串（要移除某變數給 `undefined`）。
- `timeoutMs`、`maxRetries` 等給了無效值不報錯，直接用預設（5 分鐘、0 次）。`validate` 的規則名打錯會被忽略，等於沒驗。
- `cleanCodexRefs` 預設開：派工後刪除這次新留下的 `refs/codex/*`（曾使 `git gc` 報 bad object）。同一 repo 並行多個 Codex 時給 `false`，免得刪到別人的。
- 結果為 `{ ok, stdout, stderr, code, error, errorType, durationMs, pid, attempts }`。失敗時 `error` 帶輸出尾段，不以全等比對，看 `errorType` 與 `errorDetail.exitCode`。逾時為 `errorType: 'timeout'`；沙箱擋住不會有 `errorType`。

以內建條目遞補時（例：指定 `gpt-6.2-sol`、強度 `max`、要落檔）：

```javascript
const { providers, missing, skipped } = wda.resolveProviders(wda.providers, {
    env: process.env,
    pick: ['codex:gpt-6.2-sol'],            //順序即遞補順序，可混排他家條目；不給就是全取，含付費條目
    patch: { 'codex:gpt-6.2-sol': { sandbox: 'workspace-write', extraArgs: ['--config', 'model_reasoning_effort="max"'] } },
});
if (missing.length || skipped.length) throw new Error(JSON.stringify({ missing, skipped }));   //missing 為 id 打錯，skipped 為缺金鑰
const r = await wda.dispatchAiFallback(prompt, { providers, timeoutMs: 14_400_000, validate: 'nonempty' });
```

`dispatchAiFallback(prompt, opt)` 只收兩個引數，選項誤放第三引數會被靜默忽略，派工以 5 分鐘逾時執行。其他選項與細節依 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈表以外的細節一律查原始碼〉。

## 模型驗證

型錄幾週就會變，指定模型前查一次（不呼叫模型；輸出數百 KB，只取欄位）：

```bash
codex debug models | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>JSON.parse(s).models.forEach(m=>console.log(m.priority,m.slug,m.visibility,m.default_reasoning_level)))"
```

- `visibility` 為 `hide` 者不派工。型錄沒有預設模型時先請使用者執行 `codex update`。
- `max` 是最深的一檔；`ultra` 是 `max` 加自動分派子代理，不作為預設。
- 強度值打錯時 CLI 照印不報錯，到 API 才回 400。
- `codex exec --help` 把 `--config` 標為 Deprecated，但強度沒有專屬旗標，仍用 `--config`。

## 安裝檢查

```bash
codex --version
codex login status
codex doctor
ls ~/.codex/.sandbox/setup_marker.json
```
