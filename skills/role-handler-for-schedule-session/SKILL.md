---
name: role-handler-for-schedule-session
description: "要「現在停下、稍後被叫醒再繼續」時使用：指令預估逾 2 分鐘，等背景工作、排程輪次、檔案或日誌變化，定時巡檢，N 分鐘後提醒，用到 Monitor、sleep、CronCreate、ScheduleWakeup，長批次以 detached 執行並分段等待，子代理要等長指令。等 issue 或他 session 之通知改用 role-handler-for-ai-event。"
---

# role-handler-for-schedule-session — 讓 session 稍後醒來繼續做事

## 必守

1. **VS Code 外掛內不用 `CronCreate`、`ScheduleWakeup`**：建立會成功、清單也列得出，但永遠不會觸發。先依 §2.0 確認環境。
2. **預估逾 2 分鐘的指令，一開始就用 `run_in_background: true`**，不先試前景。被轉到背景的前景指令仍在跑，不要重起第二份。
3. **背景指令一律明給 `timeout: 7200000`，每段自己在 6900 秒內結束**；要等更久就分段重掛。
4. **逾 115 分鐘，或不能因 session 中斷而重跑的工作，用 detached 執行**（§6.2 配方 E）。
5. **子代理不可以背景任務收尾**：結束回合後不會再被叫醒（§1.3）。
6. **完成條件只能由這一次執行滿足**：起跑前先刪掉舊的結果檔與 PID 檔。
7. 每次等待都要有「失敗」與「太久」的出口；一直沒動靜和還在跑看起來一樣。
8. session 結束後，計時器、Monitor、背景指令全部消失。要長期無人看顧，用作業系統排程（skill[role-handler-for-schedule-windows]）或由被監看的程式自己寫紀錄。

## 1. 選機制

### 1.1 決策表

| 需求 | VS Code 外掛 | 終端機 |
|---|---|---|
| 等一件事完成再繼續 | 背景 `until` 迴圈（配方 D） | 同左 |
| N 分鐘後、某時刻才開始 | 背景 `sleep`（配方 A） | 一次性 `CronCreate` |
| 每隔一段時間巡檢 | 背景 `sleep`，做完重掛（配方 C） | `CronCreate` |
| 每次出現某種變化都要知道 | `Monitor`（§6.3） | 同左 |
| 工作逾 115 分鐘，或要撐過 session 重開 | detached 加分段等待（配方 E） | 同左 |
| 等 issue、他 session 或外部程式的通知 | skill[role-handler-for-ai-event]，不自己輪詢 | 同左 |

### 1.2 時限

| 機制 | 時限 |
|---|---|
| 前景 Bash | 預設 2 分鐘、最長 10 分鐘。到期後可能被轉到背景繼續跑，也可能被終止，看工具回覆的文字判斷。背景子代理的前景指令滿 180 秒就會被轉到背景，與 `timeout` 無關 |
| 背景 Bash | 因版本與 session 而異：有的沒給 `timeout` 就在 30 分鐘終止、最長 2 小時，有的不限。一律當作有時限來安排 |
| `Monitor` | 預設 5 分鐘、最長 30 分鐘，到期會通知一次，要繼續就重掛；沒有 `persistent` 參數 |
| detached 行程 | 不受工具時限影響，session 結束後仍會跑完 |

以上會隨 Claude Code 改版而變，與工具目前的說明不同時以工具說明為準。

### 1.3 子代理：結束回合即不再被叫醒

- 子代理一結束回合就算完成，最後的訊息就是交回的報告；之後的完成通知叫不醒它，它起的背景指令也可能被終止。只回一句「等待中」就結束，等於沒有交付。
- 起了背景指令後留在回合內，用前景迴圈等它完成、讀完結果，再寫報告。每輪不超過 2 分鐘，沒等到就再等一輪：

```bash
end=$(( $(date +%s) + 110 )); until [ -f <結果檔> ] || [ "$(date +%s)" -ge "$end" ]; do sleep 5; done; ls <結果檔>
```

- 長到無法留在回合內者，用配方 E 起跑，報告寫明「尚未完成」與結果檔、PID 檔的絕對路徑，由主代理接手等待。
- 主代理派工時，把前兩點寫進任務書。

## 2. 辨識執行環境

### 2.0 自檢與判定

同一個 session 做一次即可：

```bash
echo "$CLAUDE_CODE_ENTRYPOINT"
```

`claude-vscode` 即 VS Code 外掛。沒有值或不確定時看系統提示：含「VSCode Extension Context」或「running within the Claude Agent SDK」也是外掛。都不是才當作終端機。

- **外掛**：只用背景指令與 `Monitor`；已建的 cron 用 `CronDelete` 清掉。
- **終端機**：cron 可用，但首次使用先以一次性任務驗證（排幾分鐘後，要它把一段隨機字串寫進 `./tmp/` 的檔案），看到檔案才依靠它。

## 3. 任務書與巡檢

（節號 4、5 已併入本節，作法在 §6。）

醒來時只收到一則通知，之前的對話可能已被壓縮。要做的事先寫成檔案（`./tmp/<案名>/task.md`），醒來第一步就是讀它。內容：

1. 檢查對象的絕對路徑與名稱，並註明來源：使用者指定，或從該程式的設定、程式碼讀到。不自行假設專案內的路徑。
2. 可以機械判定的正常條件，例如「該時段有日誌檔、末段有完成標記、沒有 ERROR」。**該跑的時段沒有日誌檔也是異常**，處置是手動執行一次取得錯誤訊息。離開碼 0 不等於成功。
3. 異常時可以做什麼、絕不可改什麼（例如去重鍵、資料庫名稱）。修改選最小且可還原者，改完實際跑一次。單次變慢不處置，耗時達逾時上限 80% 才調設定；逾時且重複多個時段才停用來源（要可還原）；連續 2～3 個時段正常即結案。
4. 已知且有兜底機制的警告清單。同一種失敗的各種變體要一起列，漏列的會一直被當成新問題。
5. 紀錄檔位置：使用者指定，沒指定就放 `./tmp/<案名>/` 並告知。以追加方式寫，寫絕對時間；異常寫現象、根因與證據、處置、驗證結果；決定不處理的也要寫理由。
6. 週期巡檢的最後一步是「重掛下一段，並把下次到期時刻寫進紀錄檔」；忘了重掛就斷了。巡檢時刻排在被巡檢管線最壞耗時之後，否則會把還沒跑完當成異常。先看該時段是否已有紀錄，有就不重複寫。

回報：正常一行帶過，異常才展開。告訴使用者這個機制會隨 session 消失。

## 6. 做法

### 6.1 cron（限終端機）

- 週期任務會晚觸發：最多晚半個週期，上限 30 分鐘；要準時就用一次性任務。一次性任務排在 `:00` 或 `:30` 可能提早最多 90 秒，避開這兩點。
- 週期任務 30 天後到期（v2.1.330 之前為 7 天），到期前重建。
- 只在 session 閒置時觸發。以 `--resume`、`--continue` 重開會還原未到期的任務，其他情形要重建。能否存檔跨 session 看工具當時的說明。
- 送進來的內容與使用者貼的文字外觀相同；prompt 要自足（§3）。

### 6.2 背景計時器與等待

共通寫法：

- 指令內不要再以 `&` 結尾：工具會立即回報完成，而工作還在跑。
- 不以 `timeout` 指令包長工作，到期會留下半成品。
- 前景單獨的 `sleep` 可能被工具擋下，前景等待寫成 `until <條件>; do sleep 5; done`。
- 中途可用 Read 看通知所附的輸出檔；要提前停止用 `TaskStop`。停掉後要重起同一工作，先確認它的子行程都已結束（skill[role-handler-for-command-windows] §4）。

**配方 A：到某時刻叫醒**（自動分段）

```
Bash({ run_in_background: true, timeout: 7200000, description: '計時到 <HH:MM>（本段至多 115 分鐘）',
  command: 't=$(( $(date -d "<YYYY-MM-DD HH:MM:SS>" +%s) - $(date +%s) )); s=$(( t > 6900 ? 6900 : t )); [ "$s" -gt 0 ] && sleep "$s"; echo "remaining $(( t > 6900 ? t - 6900 : 0 ))s"' })
```

醒來看 `remaining`：大於 0 就原指令重掛，等於 0 才讀任務書開工。

**配方 B：做完 A 隔一段時間再做 B**：每段的任務各寫一個檔；A 做完立即掛下一個計時器。

**配方 C：週期巡檢**：`sleep <週期秒數>`，醒來照任務書做，最後重掛。週期逾 6900 秒者用配方 A 分段。

**配方 D：等條件成立**

```
Bash({ run_in_background: true, timeout: 7200000, description: '等 <對象> 完成（本段至多 115 分鐘）',
  command: 'L="<日誌絕對路徑>"; end=$(( $(date +%s) + 6900 )); until grep -qE "<完成標記>|<失敗標記>" "$L" 2>/dev/null || [ "$(date +%s)" -ge "$end" ]; do sleep 20; done; [ "$(date +%s)" -ge "$end" ] && echo STILL-WAITING; tail -5 "$L"' })
```

- 日誌每次以 `>` 重寫或換新檔名。若工作以 `>>` 累加到同一個日誌，起跑前由你寫入一行帶時刻的識別行，等待時只比對該行之後的內容，否則上一輪的完成標記會讓等待立即成立。
- 比對整個日誌，不以「最後一行符合某樣式」為條件：宿主會在背景工作之輸出檔末尾附加離開碼一行，條件永不成立而看似仍在排隊（使用端回報：空等 16 分鐘）。
- 得到 `STILL-WAITING` 時，先確認對象還活著才重掛；任務書寫明最多等幾段。

**配方 E：detached 執行長工作，分段等待**

工作腳本要做兩件事：開頭把 `process.pid` 寫到 `node.pid`；結束時不論成敗都寫 `result.json`。

1. 起跑（前景執行，會立即返回）。印得出 PID 才算起跑成功，否則讀 `run.log`：

```bash
d=./tmp/<案名>; rm -f "$d/result.json" "$d/node.pid"; [ ! -e "$d/result.json" ] && [ ! -e "$d/node.pid" ] && nohup node <工作腳本> > "$d/run.log" 2>&1 &
for i in $(seq 1 30); do [ -s ./tmp/<案名>/node.pid ] && break; sleep 1; done; cat ./tmp/<案名>/node.pid
```

   舊的結果檔與 PID 檔一定要在起跑前刪掉（要比對就先改名），否則等待會立即回 `DONE` 而讀到上一次的結果。

2. 分段等待：

```
Bash({ run_in_background: true, timeout: 7200000, description: '等待 <案名>（本段至多 115 分鐘）',
  command: 'd=./tmp/<案名>; end=$(( $(date +%s) + 6900 )); while [ ! -f "$d/result.json" ] && node -e "process.kill(+process.argv[1],0)" "$(cat "$d/node.pid")" 2>/dev/null && [ "$(date +%s)" -lt "$end" ]; do sleep 30; done; if [ -f "$d/result.json" ]; then echo DONE; elif [ "$(date +%s)" -ge "$end" ]; then echo STILL-RUNNING; else echo CRASHED; tail -20 "$d/run.log"; fi' })
```

| 輸出 | 處置 |
|---|---|
| `DONE` | 讀 `result.json`，再核對產物與數量 |
| `STILL-RUNNING` | 原指令重掛下一段 |
| `CRASHED` | 行程不在而沒有結果檔：讀 `run.log`，找到原因前不重跑 |

- **換了 session**：先看結果檔，再看 PID 是否還活著；兩者皆無才重跑。
- PID 用工作自己寫的那個；Bash 的 `$!` 是另一套編號，`taskkill` 不認。
- 要中止先徵詢使用者，再以 `cmd //c "taskkill /F /T /PID <node.pid 之值>"` 連子行程一起結束。
- 派工外部 AI 者，腳本範本在各 dispatch-* 技能。

### 6.3 Monitor

工具說明已寫明逐行輸出與篩選的要求，照做即可。另外注意：

- 長期監看以 `timeout_ms: 1800000` 掛，到期通知一到就重掛；重掛之間的變化會漏掉，以紀錄檔為準。
- 看日誌一律寫成會自己結束的形式：`timeout <秒> tail -F <日誌> | grep --line-buffered …`，秒數不長於 `timeout_ms`。Windows 上 Monitor 到期只結束外層 Bash，`tail` 與 `grep` 會留下來，每重掛一次就多一組。
- 監看「有沒有更新」時，加一個「太久沒更新」的告警分支，否則程式掛掉時不會有任何通知。
