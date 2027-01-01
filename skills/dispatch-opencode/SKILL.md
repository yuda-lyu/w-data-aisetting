---
name: dispatch-opencode
description: 委派任務給 OpenCode CLI(opencode run):經 w-dispatch-ai 執行.凡要把審計、複審、調查、寫測試、實作派給 OpenCode 之免費模型、OpenCode Go 或第三方供應商之模型,接其遞補鏈,或排查離開碼 0 卻沒做事、額度用盡、Model is disabled,先調用本技能.內容:預設模型、權限下限、4 小時 detached 派工、驗收.
---

# dispatch-opencode

以 `w-dispatch-ai` 非互動執行 `opencode run`。提示詞走 stdin，長度與跳脫不必處理；失敗不會 reject，一律回結果物件。

## 必守

1. 正式派工一律給 4 小時並以 detached 行程執行，不掛在工具呼叫上。例外只有能力探測與單問一句（1～3 分鐘、前景）。
2. 離開碼 0、`ok: true`、轉錄打勾都不代表做了事，一律到磁碟驗產物。`ok: false` 先看 `errorType`：`denied` 是權限被擋、`quota` 是額度用盡、`incomplete` 是輸出被截斷（處置見〈判讀結果〉）。
3. 非互動時沒有人能回答權限詢問：規則為 `ask` 的動作會被自動拒絕，且**整個工作階段就此結束、離開碼仍是 0**。需要的能力明給 `allow`。
4. 免費模型的 `bash` 要鎖就用 `ask`，不用 `deny`（`tools.bash: false` 亦同）：伺服器見不到 bash 工具就回 403 `FreeTierError`。
5. 不加 `--auto`：它把 `ask` 全部放行，唯讀鎖就失效。
6. 除非刻意要它照專案 `CLAUDE.md` 做，一律帶 `env: { OPENCODE_DISABLE_CLAUDE_CODE: '1' }`，否則使用者的全域設定、專案 `CLAUDE.md` 與全部技能描述會隨提示詞送給供應商。
7. 指定的模型不能用時回報，不自行換模型；遞補只換到使用者或專案已指定的條目。

## 必要預設值

使用者、全域設定或專案設定已有派工規範者照規範。沒有規範時（使用者指示）：

| 情況 | 條目 | 檔位 |
|---|---|---|
| 預設 | `oc:opencode/deepseek-v4.1-flash-free`（匿名、免費） | `--variant max` |
| 免費額度用盡、或會讀進逾 150K token，而使用者有 Go 訂閱並同意 | `ocgo:opencode-go/deepseek-v4.1-flash`（型錄脈絡 1M） | 同上 |

- 預設模型的脈絡是 200K，累積到約 168K 時 CLI 會自動把前文壓成摘要，仍回 `ok: true`。提示詞加讀檔控制在 160K token 以下；審查材料逾約 10 萬字元就分批，每輪 2 檔以內。
- 免費額度可能一開始就是用盡的：唯讀的重要派工預先把第二個條目排進遞補鏈。會改檔的任務只排一個條目，因為遞補是從頭重跑，而工作樹可能已改到一半。
- 其他模型、檔位、脈絡、資料政策見 [opencode-models.md](references/opencode-models.md)。檔位名稱各模型不同，有些沒有檔位（拿掉 `--variant`）。

## 權限：先定能力下限，再往下收斂

先問這個任務少了哪項能力就做不出來，那是下限。內建條目全部自帶唯讀鎖 `{ edit: 'deny', bash: 'ask' }`，直接拿去派要落檔的任務會空手而回，用 `config` 覆寫：

| 任務 | `config.permission` | `continueLoopOnDeny` |
|---|---|---|
| 唯讀審查、讀碼回答（結果走 stdout） | `{ edit: 'deny', bash: 'ask' }`；提示詞寫明「不用 shell：列目錄用 Glob、讀檔用 Read、搜尋用 Grep」 | 不加 |
| 審計、調查（要落檔報告） | `{ edit: 'allow', bash: 'ask' }`；提示詞同上 | `true` |
| 寫測試、重現問題、實作 | `{ edit: 'allow', bash: 'allow', doom_loop: 'allow' }` | `true` |

- `cwd` 須涵蓋任務要讀寫的全部路徑，含報告落點；「專案外」以 git 倉庫根為界，不是 `cwd`。
- 不想放權、或唯讀審查需要跑查證指令，就把目標複製或 `git worktree` 到獨立目錄，在裡面給完整權限，事後審 diff。複製到某個 git 倉庫之內（如 `./tmp/`）者先在副本根 `git init`，見〈專案外路徑〉。
- 不准上網者加 `webfetch: 'deny', websearch: 'deny'`。

## 逾時與等待：正式派工一律 4 小時，以 detached 行程執行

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
    const ids = ['oc:opencode/deepseek-v4.1-flash-free'];       //依序遞補；要接 Go 就再加一個 id
    const own = {
        extraArgs: ['--variant', 'max'],                        //條目自帶 high
        config: { permission: { edit: 'allow', bash: 'ask' } }, //依權限表；會整個取代條目的 config
        continueLoopOnDeny: true,                               //依權限表
    };
    const r = wda.resolveProviders(wda.providers, {
        env: wda.readEnvFile('<.env 之絕對路徑>'),               //Go 等要金鑰的條目才用到；沒有檔案時回空物件
        pick: ids,
        patch: Object.fromEntries(ids.map((id) => [id, own])),
    });
    if (r.missing.length + r.skipped.length > 0) throw new Error(`條目不存在或缺金鑰：${JSON.stringify([r.missing, r.skipped])}`);
    result = await wda.dispatchAiFallback(fs.readFileSync(out('prompt.md'), 'utf8'), {
        providers: r.providers,
        cwd: '<被派對象工作目錄之絕對路徑>',
        env: { OPENCODE_DISABLE_CLAUDE_CODE: '1' },
        timeoutMs: 14_400_000,
        detectTruncation: true,       //才判得出輸出被截斷與大部分的權限被拒
        validate: 'nonempty',         //規則名打錯會被忽略而不報錯
        onEvent: (ev) => fs.appendFileSync(out('events.log'), JSON.stringify(ev) + '\n'),   //看得出卡在哪一家、是否已換條目
        onStdout: (chunk) => fs.appendFileSync(out('stdout.log'), chunk),   //原始事件流（JSONL）；result.stdout 才是還原後的文字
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

- `DONE`：依〈判讀結果〉讀 `result.json`，再到磁碟驗產物。`STILL-RUNNING`：原指令重掛下一段。`CRASHED`：從 `run.log`、`stdout.log` 找到原因前不重派。
- 換了 session：先看該資料夾有無 `result.json`、`node.pid` 的行程還在不在；兩者皆無才考慮重派。
- 自己是子代理時不能以背景任務收尾，要留在回合內等到結果。
- stdout 久無輸出不等於卡住：深檔位單步推理曾達 13 分鐘沒有輸出。看 `opencode session list` 的更新時間再判斷。

### 逾時分層

`opencode run` 沒有自己的逾時旗標。遞補鏈的 `budgetMs` 不給就是不限；要限總時長、或走工作流時，見 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈逾時分層〉。

## 判讀結果

| `result` | 意義 | 處置 |
|---|---|---|
| `ok: true` | 只代表跑完且有文字 | 驗產物。帶 `compacted: true`（`w-dispatch-ai` 1.0.180 起，須開 `detectTruncation`），或 stdout 混入「## Objective」之類的摘要，代表脈絡中途被壓縮過，結論可能不完整：重驗內容，或拆小重派。沒有這個欄位不保證沒壓縮過 |
| `errorType: 'denied'` | `ask` 被拒而整段結束；`deniedTool`、`deniedRule` 指出是哪個 | 見下節。規則不變就不要原樣重派。**被拒那一步已有文字時會漏判成 `ok: true`**：看 `result.finish`，`stop` 才是正常收尾，`tool_calls` 代表最後停在工具呼叫，多半是被拒而中止 |
| `'quota'`、`failureKind: 'rate-limit'` | 額度用盡或限流；CLI 本身會一直等，套件已代為終止 | 免費額度逐模型計，換另一個免費條目仍可能可用；Go 是整把金鑰共用一組額度 |
| `'exec'` 帶 `failureKind: 'context-too-long'`（`w-dispatch-ai` 1.0.181 起） | 提示詞超過該模型的脈絡上限，被伺服器拒收 | 換金鑰與重跑都沒用：縮短提示詞，或換脈絡較大的條目。遞補鏈會自行跳過該條目續試下一條，被跳過者列於 `contextTooLong` |
| `'incomplete'` | 推理加正文用完輸出上限 | 把任務拆窄，不重試同一請求；細節見〈診斷〉 |
| `'validation'` | 回覆是空的 | 先看 `stdout.log` 最後幾個事件 |
| `'params'` | 選項給了無效值，沒有啟動 | 照 `error` 改 |
| `'timeout'`、`'spawn'`、`'exec'` | 逾時、起不來、CLI 報錯 | 錯誤字樣對照見 [opencode-models.md](references/opencode-models.md)〈錯誤字樣〉 |

- 走遞補鏈時 `providerId` 是實際做完的條目，`tried` 是每次嘗試；全數失敗時頂層 `error` 只是最後一次的原因，回報時列出 `tried`。
- 內容驗收與防錯見〈派什麼、怎麼驗收〉。

## 權限被擋時的細節

### `ask` 被自動拒絕＝整個工作階段結束，離開碼仍是 0（`continue_loop_on_deny`）

- 規則為 `deny` 時只有那次呼叫失敗，模型收到錯誤後續跑；`ask` 被拒則是該步之後不再有下一步，模型沒有機會收尾。
- 預設為 `ask` 的有：專案外路徑（`external_directory`）、`doom_loop`、讀 `*.env` 與 `*.env.*`。其餘在 `build` 代理下都是 `allow`，所以直接呼叫 `dispatchOpencode()` 而不給 `config` 就是可寫檔、可執行。
- `continueLoopOnDeny: true` 讓 `ask` 被拒後續跑，會寫檔的長任務都加（模型打錯一個路徑就可能整段結束）。唯讀條目加了，被擋的回覆會看似成功而不換下一條；讀檔很多的長審查可以加，但收回後要自己檢查有沒有讀到檔。
- `doom_loop`：同一工具以相同輸入連續呼叫 3 次即詢問，被拒以離開碼 1 結束，`continueLoopOnDeny` 管不到。要重複跑測試的任務給 `doom_loop: 'allow'`，或在提示詞要求用一個指令跑完三次。
- 套件判不出、會回 `ok: true` 的情形：自己加了 `--format json` 而沒開 `detectTruncation`；沒開 `detectTruncation` 而被拒前已有文字。所以一律開 `detectTruncation: true`。
- 收到 `denied` 後：路徑打錯就加 `continueLoopOnDeny` 重派；任務確實需要專案外路徑就改 `cwd` 或照下節放行。

### 專案外路徑（`external_directory`）

- 能不放行就不放行：改 `cwd`，或把資料複製進來。
- 審查副本放在某個 git 倉庫之內（如 `./tmp/`）時，先在副本根執行 `git init` 再以它為 `cwd`：否則 opencode 以外層倉庫為專案根，審查者讀得到整個工作樹（未追蹤的待辦檔、審查期間的改動）。收回後以拒絕紀錄或工具呼叫紀錄確認沒有讀到副本之外。
- 要放行就用物件形，只列要放行的夾：`external_directory: { '<夾之絕對路徑>/*': 'allow' }`。放行讀即同時放行寫。
- 不寫字串 `'allow'`：專案外任何位置都能寫，模型打錯路徑時檔案靜默落在別處。
- 不寫字串 `'deny'`，物件形也不加 `'*': 'deny'`：規則取最後一筆符合者，會蓋掉 opencode 預設放行的暫存夾。

### 其他

- 要唯讀不能靠 `plan` 代理：它只禁 edit，`bash` 仍是 `allow`。
- 規則會因機器而異，不確定時在派工的 `cwd` 下跑 `opencode agent list` 看實際生效的規則。
- 走工作流函數（`dispatchAiWkf`）要落檔時加 `promptPrefix: ''`：預設會在提示詞前加禁止寫檔的句子，症狀與權限不足相同，改權限修不好。
- glob 會跳過 `.gitignore` 忽略的路徑並回 `No files found`：待審檔在 `node_modules` 等處時，提示詞直接給檔案路徑。

### 能力探測

長任務、新模型或新的權限組合，先以相同的條目、權限、`cwd`、`env` 跑一次最小任務（前景、`timeoutMs: 100_000`）：讀某檔第 1 行原文輸出，在產出目錄建 `probe-out.txt`，最後回一行 `READ=<第1行> WRITE=<DONE 或 FAILED>`；再確認檔案真的在。失敗時修目錄範圍與權限，不改提示詞重試。

## 指示檔與技能之自動載入

opencode 除提示詞外還會送出：使用者層的 `AGENTS.md`（沒有則 `~/.claude/CLAUDE.md`）；`cwd` 到倉庫根的 `AGENTS.md`、`CLAUDE.md`、`CONTEXT.md`（先找到的檔名勝出）；讀檔時沿途資料夾的同組檔；`.claude/skills` 下所有技能的名稱與描述（數十 KB）。

- `OPENCODE_DISABLE_CLAUDE_CODE: '1'` 停掉其中的 `CLAUDE.md` 與技能，`AGENTS.md` 仍會送。用選項 `env` 逐次帶，不改 `process.env`（之後起的子程序都會繼承）。
- 停用後，被派對象要遵守的專案規則須寫進提示詞，或列出要讀的檔。
- 要給被派對象 `AGENTS.md` 時只放在臨時副本：放進倉庫會被提交、隨包發布，Codex 也會讀。
- 不帶的症狀：任務書只准讀某些檔，操作紀錄卻出現讀取專案狀態檔。這是環境另給了指示，不是模型不守規矩。
- 驗證：`OPENCODE_DISABLE_CLAUDE_CODE=1 opencode debug skill` 應只剩內建的 1 個。

## 診斷

- **輸出上限**：回空字串或半截而日誌沒有錯誤，多半是推理與正文共用的輸出上限用完（`finish` 為 `length`）。套件預設要求 128000，但實際取「型錄上限」與它的較小者：預設模型的型錄上限是 32,000，調高 `outputTokenMax` 沒有用，只能拆窄任務；型錄上限較高的模型才調得動，且會等量減少可用輸入。
- **實際用了哪個模型與檔位**：在派工的 `cwd` 下以 `opencode session list -n 2 --format json` 取 id，再 `opencode export <id>` 找 `modelID` 與 `variant`。不問模型自己。
- **查它呼叫過哪些工具**：以 `node:sqlite` 唯讀開啟 `opencode db path` 指出的資料庫，不必多起一個 opencode。
- **換新模型前**：`opencode models opencode --refresh` 重抓型錄，再以 `--verbose` 看 `status`、`toolcall`（`false` 就不能讀寫檔）、`variants`、`limit`；型錄有列不代表服務還在，仍要做一次能力探測。
- **同時起多個**：套件已自動排隊（依 opencode 行程數、記憶體、CPU，最多等 10 分鐘，不計入 `timeoutMs`）、錯開啟動，並在資料庫鎖住時重試；呼叫端不必另做。

## 認證、供應商與 Go

- `oc:opencode/*` 條目一律匿名（`useStoredAuth: false`）。直接呼叫 `dispatchOpencode()` 用免費模型時也要自己加，否則會沿用本機登入，該帳號的工作區沒開這個模型就回 `Model is disabled`。
- 免費的對話模型只能經 CLI 用；以 REST 直接呼叫一律 403 `FreeTierError` 或 429，有金鑰也一樣。
- 第三方供應商：`provider`、`key` 加上 `config.provider.<id>`（`npm: '@ai-sdk/openai-compatible'`、`options.baseURL`、`models`），只對當次程序生效，不必在 CLI 註冊。`opencode models <名稱>` 回 `Provider not found` 只代表沒註冊。現成寫法見條目 `oc:agnes-ai/agnes-3.0-flash`；以 `patch` 覆寫它的 `config` 時要連 `provider` 定義一起寫回。
- 金鑰只由 `.env` 讀入 `env` 或 `key`，不放提示詞、不印出。

### OpenCode Go（月費訂閱）

- 條目前綴 `ocgo:`，模型前綴 `opencode-go/`，金鑰變數 `OPENCODE_GO_KEYS`（逗號分隔多把）。寫成 `opencode/` 前綴會走另一種計費而失敗。
- 只放已訂閱 Go 的金鑰：沒訂閱的要等一分多鐘才失敗。
- 會改檔的任務只帶一把金鑰、一個條目（傳給 `resolveProviders` 的 `env` 只放選定的那把）：額度中途用完時，套件會換下一把從頭重跑，而工作樹已改到一半。
- 多把金鑰由套件排序，先用月額度較早重置的；任一視窗用量達 95% 的金鑰會先被略過（`quotaGate: false` 可關）。查用量用 `wda.opencodeGoUsage({ key })`，看 `available`，不看 `!limited`。
- 模型、月額度、尖峰計價、資料政策見 [opencode-models.md](references/opencode-models.md)。

## 離線測試

以本機假服務當供應商，`opencode run` 仍會向外取型錄。要求不外連的測試帶 `env: { OPENCODE_DISABLE_CLAUDE_CODE: '1', OPENCODE_DISABLE_MODELS_FETCH: '1', OPENCODE_DISABLE_AUTOUPDATE: '1' }`。驗證時把 `HTTP_PROXY`、`HTTPS_PROXY` 指向一律回 403 的本機記錄代理；先不帶這些旗標跑一次，確認代理收得到請求，否則 0 筆也會通過。

## 派什麼、怎麼驗收

派審計、複審、規劃審核前，讀 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈派什麼、怎麼驗收〉：先建輸入空間表再派、被派對象自己讀檔、逐字引規格、任務書列出不得讀取的檔、收回後逐條對照原始碼。

## 轉接器契約

- 固定旗標為 `run --agent build -m <模型>`，之後接 `extraArgs`；檔位只能經 `extraArgs` 傳。附檔用 `--file`。`-p` 在 `opencode run` 是密碼，不是提示詞。
- `dispatchAiFallback(prompt, opt)` 的條目放在 `opt.providers`；把條目陣列直接當第二引數會回 `params`。
- `resolveProviders` 一律給 `pick` 並檢查 `missing`（id 打錯或已下架）與 `skipped`（缺金鑰）：不檢查就是默默少一條。要覆寫條目用 `patch`，不改回傳的陣列。
- 作業系統排程下找不到 `opencode` 時，以 `exes: { opencode: '<絕對路徑>' }` 傳給 `resolveProviders`。
- 列出現行條目：在技能根執行 `node -e "for (const p of require('w-dispatch-ai').providers) if (p.kind === 'opencode') console.log(p.id)"`。
- 其他選項見套件 README〈Options only for dispatchOpencode〉〈Options for dispatchAiFallback〉，再依 [dispatch-common.md](../dispatch-claude/references/dispatch-common.md)〈表以外的細節一律查原始碼〉。

## 安裝檢查

`opencode --version`、`opencode run --help`；安裝或升級用 `npm install -g opencode-ai@latest`。`w-dispatch-ai` 只從技能根載入，不在專案裡安裝，找不到就請使用者到技能根 `npm i`。

本技能以 OpenCode 1.19.6 查證。2.x 的執行檔、旗標、權限與供應商設定格式都不同，套件尚未支援：不要升到 2.x；升了就要整批重驗，尤其是唯讀鎖是否仍擋得住。
