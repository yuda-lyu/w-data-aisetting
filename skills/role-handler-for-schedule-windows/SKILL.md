---
name: role-handler-for-schedule-windows
description: "設定、修改或排查 Windows 工作排程（Task Scheduler、schtasks）時使用：腳本定時跑、登出後仍要跑、常駐行程之看門狗、執行時閃黑視窗、排程莫名不跑、密碼變更後停擺、專案資料夾搬移後改路徑、整輪逼近 ExecutionTimeLimit。"
---

# role-handler-for-schedule-windows — Windows 工作排程

## 必守

1. 先分型態（§1）：跑完就退的週期工作，與一直活著的常駐行程，設定相反。
2. 執行帳號的密碼有可能變更，就用 `S4U`；不要用 `Password`（§2）。
3. 整輪時間逼近 `ExecutionTimeLimit` 時，不調高上限，也不壓縮各步預算；改由程式自己管整輪時間（§3）。
4. 密碼不寫進命令列、腳本或 XML；註冊時用 `/rp *` 由使用者輸入（§4）。
5. 上次結果為 0 不代表成功，要看程式自己的日誌（§5）。
6. 手動觸發的執行不受 `ExecutionTimeLimit` 約束，卡住不會被中止，要自己盯（§5）。

## 1. 依型態設定

| | A. 週期工作（跑完就退） | B. 常駐行程（一直活著） |
|---|---|---|
| 觸發程序的意義 | 每 N 分鐘做一次事 | 每 N 分鐘看一次，死了才拉起（看門狗） |
| `ExecutionTimeLimit` | 有限值（如 `PT20M`），卡死才會被中止 | `PT0S`（不限時）；不設的話預設 72 小時會被中止 |
| `MultipleInstancesPolicy` | `IgnoreNew` 或 `StopExisting` | 必為 `IgnoreNew` |

- 觸發用 `TimeTrigger` 加 `Repetition`；`LogonTrigger` 在未登入時不會跑。
- 重開機或登出後仍要在的工作交給工作排程；只在這次開機期間要跑的，用背景行程即可（skill[role-handler-for-schedule-session]〈配方 E〉）。
- `RestartOnFailure` 只管「排程器啟動不了程式」，程式啟動後崩潰或回非 0 不會重試（據微軟論壇答覆，未實測）。崩潰重拉靠看門狗觸發加 `IgnoreNew`。
- 筆電要把 `DisallowStartIfOnBatteries` 與 `StopIfGoingOnBatteries` 設為 `false`，兩者預設為 `true`。

## 2. 登入類型：有沒有黑視窗、密碼變了會不會停

| `LogonType` | 黑視窗 | 登出後 | 註冊時 |
|---|---|---|---|
| `S4U` | 無 | 會跑 | 不需密碼，但腳本須在系統管理員終端機執行，否則 `Access is denied` |
| `Password` | 無 | 會跑 | 要有人輸入密碼 |
| `InteractiveToken` | **會閃** | 不跑 | 都不需要 |

- 黑視窗只由登入類型決定。不用 VBScript、`start /min`、`-WindowStyle Hidden` 去遮；`<Hidden>` 只影響清單顯示。
- 密碼有可能變更（公司政策輪換，或有人手動改）→ `S4U`。個人機器且密碼長期不動 → `Password` 亦可，請使用者用 GUI 建立最簡單。
- `S4U` 讀得到使用者設定檔、環境變數與 AI CLI 的登入狀態，對外 HTTP 正常（實測）；但不能存取網路磁碟、需整合驗證的服務、加密檔案（EFS）。需要這些時兩種都要先驗證。

### 危險之處：這是「靜默失敗」

`Password` 型的密碼一變更，排程器就無法登入，程式根本不會被啟動：專案日誌完全沒有新檔，也不會有任何通知，可以壞很久沒人發現。上次結果為 `0x8007052E`。凡是「程式沒被啟動」或「還沒建立日誌就崩潰」（例如相依套件不見），都無法從程式自己的日誌看出來，要由外部檢查「該有的日誌有沒有出現」。

## 3. 整輪時間預算由程式負責

撞到 `ExecutionTimeLimit` 時，行程直接被終止，連失敗通知都發不出去；日誌停在中途、沒有結束紀錄就是這種情形。

1. 截止時刻＝排程上限減安全邊際（例如 6 分鐘）。排程上限在設定檔登錄一份，作為唯一來源。
2. 每段開工前、每取一件前看剩餘時間，不夠就不開工：已完成的照送，沒做的留到下一輪。
3. 每次外部呼叫（AI、子行程、HTTP）的逾時不超過剩餘時間。
4. Node 專案用自有套件 `w-data-pipeline` 的 `budgetOf(ctx)`（給 `expired`、`remainingMs`、`shouldStop`、`capMs`），不另外自寫。

評估會不會撞上限時，用程式碼的上限推算（嘗試次數 ×（逾時＋重試間隔）× 每輪件數），不用觀測到的最大值；也不要拿單次呼叫的上限去比整輪。

## 4. 註冊與修改

用 XML，全部設定一次到位。先匯出既有任務當範本，改完再註冊：

```bat
schtasks /query /tn <任務名> /xml > task.xml
schtasks /create /tn <任務名> /xml <檔> /ru <電腦名>\<帳號> /rp * /f
```

- `/rp *` 必須和 `/ru` 一起給，否則回「沒有指定使用者名稱」。`S4U` 與 `InteractiveToken` 不需要 `/rp`。
- XML 檔存成 UTF-16LE 加 BOM。宣告 `encoding="UTF-8"` 的檔會被拒收。匯出檔宣告 UTF-16，實際是系統碼頁（cp950），先解碼再轉存。
- 改路徑、引數、起始位置也用上面的「匯出、修改、重新註冊」，不用 `schtasks /change`：它連不需密碼的任務都會要求密碼，且據使用端回報會清掉起始位置。
- `/f` 與 `Register-ScheduledTask -Force` 會刪掉重建任務，可能中斷正在跑的那一輪，等它結束再做。
- `<Command>` 寫執行檔的絕對路徑（例如 `C:\Program Files\nodejs\node.exe`），不包 `cmd /c` 或 `.bat`；一併填 `<WorkingDirectory>`。
- cmdlet 的 `-MultipleInstances` 沒有 `StopExisting`，要用它就走 XML。
- 在 PowerShell 內打 `schtasks /create /tr "\"…\" …"` 引號會被拆壞，改用 `schtasks --% …` 或 XML。
- `.ps1` 內含中文時存成帶 BOM 的 UTF-8，或整份只用 ASCII；否則 PowerShell 5.1 會報與編碼無關的語法錯誤。

## 5. 確認與排查

註冊後讀回（`schtasks /query /tn <任務名> /xml` 與 `/v /fo csv /nh`），核對：登入類型、`<Command>`、`<Arguments>`、`<WorkingDirectory>`、觸發程序、下次執行時間（空白表示沒排上）。

- 以程式讀 `schtasks` 輸出時用 cp950 解碼；用 `/fo csv /v /nh` 依欄位次序取值，不依標題（隨語系而異）。同一任務有多個觸發程序時會有多列。
- 上次結果以有號十進位顯示：`-2147024894` 即 `0x80070002`（找不到檔案）。
- `schtasks /run`、`Start-ScheduledTask` 手動觸發的執行不受 `ExecutionTimeLimit` 約束（微軟文件明載）。

### 判讀陷阱：`LastTaskResult=0` 不等於任務成功

程式自己捕捉錯誤後正常結束，上次結果仍是 0。是否成功要看程式的日誌有沒有成功標記。

### 莫名不跑時依序查

1. 下次執行時間是否空白；任務是否被停用。
2. 上次結果：`0x8007052E` 密碼不正確（多半是密碼變更過）；`0x80070532` 密碼已到期；`0x80070569` 沒有這種登入權利；`0x80070002` 找不到 `<Command>`。
3. 專案資料夾是否搬移、更名，或進入點改名而排程沒改。
4. 筆電是否用電池。
5. 是否用了 `LogonTrigger` 或 `InteractiveToken` 而當時沒人登入。
6. 都正常才手動執行一次程式，取得真正的錯誤訊息。
