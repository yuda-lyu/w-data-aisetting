# 實測數據附錄（role-handler-for-schedule-session）

本檔自 `SKILL.md` 原 §10 逐字移出；`SKILL.md` 正文以「`scheduler-measurements.md` 之 10.x」引用本檔各節。本檔內之「§1.3」「§4.2」等指 `SKILL.md` 之節；「10.x」指本檔之節。

以下皆為真實觀測，日期為觀測日；作為判斷依據，不要再憑推測改寫。

## 10.1 終端機 TUI（2026-08）

| 觀測 | 結果 |
|---|---|
| 每小時 recurring（`10 * * * *`）排定 `:10` | 實際抵達 `:26`／`:29`／`:26`／`:26`，晚 16～19 分 |
| 一次性 probe（`recurring: false`）排定 `15:57` | `15:57:06` 抵達，晚 6 秒 |
| 紀錄檔覆蓋率 | 連續 40 個整點零缺口，含整夜 00:00～07:00 |

兩種任務跑在同一 session、同一段時間，差別只有 `recurring`，故延遲主因是 recurring 的 jitter 而非對話忙碌；probe 於 REPL 才空出數十秒即抵達，證明 idle 阻擋成本很小。jitter 上限（每小時 6 分）不足以解釋全部的 16～19 分，殘差成因未查證，但已可確定「錯開對話忙碌區間」不是有效對策。巡檢工作是回頭讀已寫好的日誌，晚 16 分鐘讀到的內容完全相同，故 jitter 無害；只有「需在事件發生當下介入」才值得換機制。

## 10.2 VS Code 外掛（2026-08-10）

| 觀測 | 結果 |
|---|---|
| 同一 session 內四次建立 cron，橫跨忙碌與完全靜默 45 分鐘的時段 | 一整天未曾送達（其中一次在改碼中「確實送達」一次，與後來的假說不符，成因不明，如實保留） |
| `Monitor` 每 60 秒推送 | `#1 15:50:38`、`#2 15:51:38`，使用者完全未發訊息仍準時喚醒並對外回話 |
| 管線內建巡檢 | 管線結束訊息之後緊接「巡檢：已更新紀錄檔」，檔案 mtime 與管線結束同秒 |

當時的教訓：連續一整天以為「排程壞了要修管線」，實際壞的是通知管道本身。

## 10.3 VS Code 外掛（2026-09-05～06）

| 觀測 | 結果 |
|---|---|
| `CronCreate` 一次性任務，23:16 建立、排定次日 00:14 | 機器整夜未休眠、`claude.exe` 同一 PID 存活、每 45 秒 heartbeat、狀態 idle；次日 10:08 仍掛在 `CronList`，未觸發 |
| `ScheduleWakeup delaySeconds=60` | 內部轉成一次性 cron，未觸發 |
| 再建一次性 `CronCreate`（8 分鐘後） | 未觸發，仍在佇列 |
| 背景 `sleep 60; node …` | 準時執行，通知 7 秒內抵達，本 session 接續 |
| 背景計時器 60 秒 → 讀 md → 再掛 60 秒 → 執行 B | 兩次喚醒各延遲 5～6 秒，全程 2 分鐘 |
| 背景計時器 3,600 秒 | 到期後 15 秒通知抵達 |
| 外掛日誌 | 整段 session 無任何 `[ScheduledTasks] scheduled <id> for` 或 `firing` 行 |

## 10.4 VS Code 外掛（2026-10-03）：背景指令與 Monitor 開始受時限約束

| 觀測 | 結果 |
|---|---|
| 背景 `timeout: 60000` 執行 `echo start; sleep 100; echo end` | 60 秒被終止，通知 status 為 killed（stopped after reaching its background time limit），輸出只有 `start` |
| 背景未給 `timeout` 執行 `sleep 2000` | 18:30:45 開始、19:00:45 被終止，即預設 30 分鐘 |
| `Monitor` 工具說明 | `timeout_ms` 預設 300000，超過 1800000 一律夾回；說明與參數表已無 `persistent` |
| `Monitor` 帶 `persistent: false` 呼叫 | 未被拒，照常執行並照 `timeout_ms` 計時——參數被忽略 |
| 前景 Bash 以 `nohup node <150 秒工作> &` 啟動 | 該次工具呼叫結束後照常跑完、寫出完成檔 |
| 巢狀 `claude -p` 的 Bash 以 `nohup` 啟動 90 秒工作 | 該 `claude` 行程 8 秒後結束，工作仍於第 90 秒寫出完成檔 |
| 配方 E 之分段等待（結果檔／PID 存活／本段到期三判斷） | `DONE`、`STILL-RUNNING`（本段改 20 秒驗證）、`CRASHED`、重掛後 `DONE` 皆如預期；`process.kill(pid, 0)` 於 Windows 可判斷存活 |

10.3 的 3,600 秒計時器、以及早期背景工作連跑 89 分鐘未被砍的觀察，在此日的 harness 下不再成立（未給 `timeout` 即於 30 分鐘被終止）。harness 改版會改變這類行為，懷疑時照 §4.2 第 4 點重驗。

## 10.5 子代理與前景指令之時限（2026-11-19）

| 觀測 | 結果 |
|---|---|
| 主控：主代理於 VS Code 外掛內以前景 Bash 執行 200 秒之指令（`timeout: 300000`） | 正常完成，未被移到背景 |
| 子代理（Agent 工具，前景；`claude -p` 內，Windows）以前景 Bash 執行每 20 秒印一行、共 205 秒之 node 指令（`timeout: 300000`） | 完整輸出（10 行 tick 與結束行），未被移到背景；單次 |
| 子代理以 `run_in_background: true` 起 40 秒之 node 指令（約 15:24:06 起跑），12 秒後結束回合 | 3 分鐘後標記檔未寫出、該 PID 已不存在：背景指令隨子代理結束回合被終止；單次 |
| 子代理以 `nohup node … &` 起同一指令後結束回合 | 40 秒後標記檔寫出（detached 行程存活）；單次 |
| 子代理起上述背景指令後，以前景 `until [ -f <標記檔> ]; do sleep 5; done`（`timeout: 120000`）等待 | 迴圈放行；標記檔寫出後迴圈結束；完成通知於回合內（迴圈結束之後）抵達；子代理讀得到結果；單次 |
| 主代理前景 `sleep 25; echo …`；前景 `sleep 2; echo …` | 前者被擋（訊息指示改用等待條件之 until 迴圈，或 `run_in_background: true`；不得串較短之 sleep 繞過），後者放行 |
| （2026-11-20，提案端）主代理於 VS Code 外掛內前景執行 200 秒之 `until … sleep 5` 迴圈（`timeout: 300000`） | 正常完成（204 秒），未被移到背景 |
| （2026-11-20，提案端）**以 Agent 工具派出之背景子代理**（非同步啟動、完成時通知主代理；其系統提示含「running within the Claude Agent SDK」而無 VS Code 字樣）前景執行 150 秒之同式迴圈 | 正常完成（152 秒） |
| （2026-11-20，提案端）同一背景子代理前景執行 220 秒之同式迴圈（`timeout: 300000`） | 工具於第 182 秒返回「Command was moved to the background (ID: …) after running for 180s. … You will be notified when it completes. It is running now: do not start a second copy while it runs. …」；指令續跑至 223 秒完成（離開碼 0），未被終止；完成通知於子代理之回合內抵達 |
| （2026-11-19，提案端）另一背景子代理（另一模型）之前景等待迴圈，`timeout: 590000` | 滿 180 秒被轉為背景並續跑，其後以完成通知叫醒 |
| （2026-11-20，主控重現）VS Code 外掛之 session 內以 Agent 工具派背景子代理，前景執行 220 秒之同式迴圈（`timeout: 300000`） | 第 180 秒被轉為背景（回覆同上，另附「No output had been read from it when it was moved. A program that buffers its output … can keep the output file empty until the command finishes.」）；續跑至 224 秒完成（離開碼 0），未被終止 |

**背景子代理之前景指令滿 180 秒即被轉為背景**（2026-11-20 提案端兩例、主控重現一例；門檻與 `timeout` 參數無關——`300000` 與 `590000` 皆於 180 秒轉）：指令不被終止，續跑並以完成通知叫醒該子代理.**未重現者**:主代理（VS Code 外掛）與 `claude -p` 內之前景子代理（上表 2026-11-19 兩列）——兩者皆為會擋住上層之執行方式,差別可能在此(推測,未驗).`claude -p` 內之背景子代理、終端機 TUI 內之背景子代理未測;`claude -p` 另有約 590 秒被轉背景之提案端回報,未重現.單一宿主、單一版本區間(VS Code 外掛 2.1.32x),宿主或版本不同時照 §4.2 之作法重驗.
