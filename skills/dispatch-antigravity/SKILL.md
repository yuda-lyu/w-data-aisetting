---
name: dispatch-antigravity
description: 委派任務給 Google Antigravity CLI(agy;Gemini 系模型):經 w-dispatch-ai 之 dispatchAntigravity 執行.凡要把審計、複審、調查、寫測試、實作派給 agy 或 Gemini、查 agy 型錄或額度、排查它離開碼 0 卻沒寫檔或輸出截斷,先調用本技能.內容:模型、權限與防寫、4 小時 detached 派工、驗收.
---

# dispatch-antigravity

以 `w-dispatch-ai` 的 `dispatchAntigravity()` 非互動執行 Google Antigravity CLI（執行檔名 `agy`）。CLI 失敗不會 reject，一律回結果物件。

## 必守

1. 正式派工一律給 4 小時並以 detached 行程執行，不掛在工具呼叫上。例外只有能力探測與單問一句（1～3 分鐘、前景）。
2. `ok: true`、離開碼 0、有回覆，都不代表做了事：agy 權限被擋、內層逾時截斷、被防寫規則擋下，離開碼都是 0。一律驗產物。
3. 每次明給 `model`；不給時由 agy 決定。
4. 要落檔就不能有 `readOnly: true`；內建 `agy:*` 條目全都帶著它。要保證不改檔就用 `readOnly: true`，`skipPermissions: false` 不是唯讀。
5. 不另給 `printTimeout`：小於 `timeoutMs` 時，做不完會變成 `ok: true` 的截斷輸出。
6. `w-dispatch-ai` 只從技能根載入（下方範本）；不在專案裡安裝，找不到就請使用者到技能根 `npm i`。

## 必要預設值

使用者、全域設定或專案設定已指定模型者照辦；沒有指定時用 `gemini-4-hydrogen-high`。檔位已在 slug 內，不再給 `effort`（檔位不一致時 agy 會拒絕執行）。指定的模型不在型錄時回報並請使用者重選，不自行換。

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
    result = await wda.dispatchAntigravity(fs.readFileSync(out('prompt.md'), 'utf8'), {
        model: 'gemini-4-hydrogen-high',
        cwd: '<被派對象工作目錄之絕對路徑>',
        addDirs: ['<工作目錄>', '<產出目錄>'],   //它要讀寫的目錄全列；不給時只有 cwd
        // readOnly: true,                      //只讀的任務才開；開了連 shell 指令也不能跑
        timeoutMs: 14_400_000,
        validate: 'nonempty',                   //規則名打錯會被忽略而不報錯；需讀檔之任務改傳函數，要求回覆引用指定內容
        onStdout: (chunk) => fs.appendFileSync(out('stdout.log'), chunk),   //失敗結果的 stdout 只留 500 字元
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

遞補鏈、工作流之總時長與其他處置見 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈逾時與等待〉。agy 自己的逾時旗標由轉接器設成比 `timeoutMs` 晚 30 秒，只作後備。

## 權限：先定能力下限，再往下收斂

先問這個任務少了哪項能力就做不出來，那是下限；收斂只收範圍，不低於下限。不想放權就把目標複製或 `git worktree` 到獨立目錄，只把該目錄列入 `addDirs`，事後審 diff。在副本內修改時給 `skipPermissions: false`：副本內照寫，寫到副本外（例如原件）會被拒；要執行指令時先以能力探測確認跑得動。

| 任務 | 給法 |
|---|---|
| 純生成、翻譯（素材全在提示詞） | `addDirs: []` |
| 讀碼回答、唯讀審查（結果走 stdout） | `addDirs` 含待查目錄、`readOnly: true` |
| 審計、複審而要落檔報告；寫測試、跑測試；修改、實作 | 預設的 `skipPermissions: true`、不給 `readOnly`；`addDirs` 含產出目錄 |

- **只給 `cwd` 而沒有列入工作區，agy 找不到檔**，弱的模型直接回「找不到檔案」，`ok` 仍為 `true`。轉接器在沒給 `addDirs` 時會自動加入 `cwd`；自己給了 `addDirs` 就要把 `cwd` 也列進去。
- `addDirs` 不是讀取的邊界：agy 1.5.14 起 Auto 模式可不經詢問讀工作區外的檔（依其 changelog，未實測），不靠它擋機密檔。
- **`skipPermissions: false` 只擋工作區外的寫入**，工作區內照寫；工作區外被擋時離開碼 0、`stdout` 空、`stderr` 有 `jetski: no output produced`。
- **`readOnly: true` 才擋工作區內的寫入**，同時擋掉所有 shell 指令，讀檔不受影響；與 `skipPermissions: true` 並用仍然會擋。被擋時離開碼 0、`ok: true`、`stdout` 是一段說明文字（不是空的），`validate: 'nonempty'` 擋不住，看檔案有沒有出現。
- 內建 `agy:*` 條目要落檔時，以 `patch` 覆寫 `{ readOnly: false, skipPermissions: true }`；只改 `skipPermissions` 沒有用。
- 走工作流函數（`dispatchAiWkf`）要落檔時加 `promptPrefix: ''`：預設會在提示詞前加禁止寫檔的句子，症狀與權限不足相同。

**能力探測**：長任務或新的權限組合，先以相同權限選項跑一次最小任務（前景、`timeoutMs: 100_000`、`gemini-4-hydrogen-low`）：讀某檔第 1 行原文輸出，在產出目錄建 `probe-out.txt`，最後回一行 `READ=<第1行> WRITE=<DONE 或 FAILED>`；再確認檔案真的在。靠 `readOnly` 防寫者，反過來確認檔案沒有出現。失敗時修權限與 `addDirs`，不改提示詞重試。

## 派什麼、怎麼驗收

派審計、複審、規劃審核前，讀 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈派什麼、怎麼驗收〉：先建輸入空間表再派、提示詞依「找表的缺格 → 對標 → 審方案」的順序要求、任務書列出不得讀取的檔、收回後逐條對照原始碼才採納。

收回後查有沒有讀過憑證檔時，一併查 `~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/` 的 transcript 檔：agy 可能自行再起子代理，其工具呼叫不在父代理的事件流內。

## 模型與強度

型錄由伺服器供給，隨時會變，與 agy 版本無關。指定模型前先查（不呼叫模型）：

```bash
agy models                                                                          # 用第一欄 slug，不用顯示名稱
MSYS_NO_PATHCONV=1 agy -p /effort --model gemini-4-hydrogen --output-format json   # available 即可用檔位；前綴只在 Git Bash 需要，否則 /effort 會被改寫成路徑
```

- `agy --help` 列的 `--effort` 值域不是每個模型都支援，以 `/effort` 為準。
- 不帶檔位的 slug（如 `gemini-4-hydrogen`）也能用，預設檔位由伺服器決定；要用它就明給 `effort`。
- 現有 Gemini 4 之 Neon、Carbon、Hydrogen，以及 Helium（slug 為 `gemini-helium-*`，沒有 4）與 Claude 5.5 系。換用預設以外的模型須使用者或派工規範指定。
- 內建條目 `agy:gemini-3.8-flash-high`、`agy:gemini-4-argon-high` 之模型已不在型錄（2026-12-22 查），不要 `pick`。
- 額度分兩池：`gemini-*` 共用一池，`claude-*` 另一池，與 Claude Code 訂閱無關。同池條目連排時，前一條因額度略過，後一條多半也略過。

## 提示詞傳輸

`promptVia` 預設 `'auto'`：不超過 30,000 字元走命令列 `--print`，超過改走 stdin 的 stream-json。

- 走 stdin 時，`extraArgs` 不能有 `--output-format`、`--input-format`、`--print` 等旗標，否則回 `params`。要固定輸出格式就把提示詞縮短，或把長內容寫成檔案讓它去讀。
- 含大量引號的長提示詞，跳脫後仍可能超過 Windows 命令列上限；給 `promptVia: 'stdin'` 可避開。

## 查詢額度

直接呼叫 `dispatchAntigravity()` 前可先 `wda.getQuotaAntigravity()`，所用模型那一池任一視窗 `usedPercent` 達 95 就不派。`dispatchAiFallback` 預設會代查而略過該條目。

回傳含帳號資訊，只取 `ok`、`source`、`windows`、`errorType` 來印或記錄。

## 轉接器契約

- 旗標順序：`--dangerously-skip-permissions`、`--settings <deny 規則>`（`readOnly: true` 時）、`--print-timeout`、`--model`、`--effort`、各 `--add-dir`、`extraArgs`、`--print <提示詞>`。
- 自用選項有 `exe`、`model`、`effort`、`skipPermissions`（預設 `true`）、`readOnly`（預設 `false`）、`printTimeout`、`addDirs`、`extraArgs`、`promptVia`；`timeoutMs`、`cwd`、`env`、`validate`、`maxRetries`、`onStdout` 等四家相同。
- 影響安全或計費的選項（`exe`、`cwd`、`env`、`model`、`effort`、`skipPermissions`、`readOnly`、`addDirs`）給了無效值，回 `errorType: 'params'`、不啟動；要用預設就不給該欄。`env` 的值只收字串（要移除某變數給 `undefined`）。
- `timeoutMs`、`maxRetries`、`promptVia` 等給了無效值不報錯，直接用預設（5 分鐘、0 次、`'auto'`）。
- `readOnly: true` 與 `extraArgs` 內的 `--settings` 不能並用。
- 結果為 `{ ok, stdout, stderr, code, error, errorType, durationMs, pid, attempts }`；走 stdin 時另有 `raw`。失敗時 `error` 帶輸出尾段，不以全等比對，看 `errorType` 與 `errorDetail.exitCode`。逾時為 `errorType: 'timeout'`；權限被擋不會有 `errorType`。
- 指定不存在的模型時離開碼 1，不會默默換模型。
- 單一 JSON 輸出：`extraArgs: ['--output-format', 'json']` 配 `validate: 'json'`；限制結構用 `--json-schema`。

以內建條目遞補時（例：要落檔）：

```javascript
const { providers, missing, skipped } = wda.resolveProviders(wda.providers, {
    env: process.env,
    pick: ['agy:gemini-4-hydrogen-high', 'agy:claude-opus-5-5-high'],   //順序即遞補順序，可混排他家條目；不給就是全取，含付費條目
    patch: {
        'agy:gemini-4-hydrogen-high': { readOnly: false, skipPermissions: true },
        'agy:claude-opus-5-5-high': { readOnly: false, skipPermissions: true },
    },
});
if (missing.length || skipped.length) throw new Error(JSON.stringify({ missing, skipped }));   //missing 為 id 打錯，skipped 為缺金鑰
const r = await wda.dispatchAiFallback(prompt, { providers, timeoutMs: 14_400_000, validate: 'nonempty' });
```

`dispatchAiFallback(prompt, opt)` 只收兩個引數，選項誤放第三引數會被靜默忽略，派工以 5 分鐘逾時執行。其他選項與細節依 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈表以外的細節一律查原始碼〉。

## 安裝檢查

```bash
agy --version     # 須 1.1.25 以上：較舊者在輸出接到管線時會卡在離開階段，只能等逾時；先 agy update
agy models
```

首次使用前，使用者須先以互動模式執行一次 `agy` 完成 Google 登入。agy 的對話紀錄不會自動清理，空間問題見 skill[role-handler-for-ai-cli-logs]。
