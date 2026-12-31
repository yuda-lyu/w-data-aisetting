---
name: role-coder-for-office-com
description: "撰寫、修改、審查以 COM 驅動本機 Word／Excel／PowerPoint 之程式或測試時使用（pywin32、PowerShell、VBScript、.NET）；轉檔器出現 Word 被關掉、文件遺失、對話框卡住、失敗卻回成功、殘留 WINWORD，或要強制結束 Office 時亦用。不驅動 Office 而只讀寫檔案內容者用 role-operator-for-*。"
---

# 以 COM 驅動 Microsoft Office

Office 是全機共用之資源。寫錯時多半不是自己失敗，而是關掉使用者或他程式之文件，或跳出沒人按之對話框讓整條流程停住；單獨測試時看不出來。以下皆於 Word（Office 16）實測，標〔未實測〕者動手前先試。

## 1. 取得實例

- 用 `win32com.client.DispatchEx('Word.Application')`，**不用 `Dispatch` 與 `GetActiveObject`**：後兩者會接上執行中之實例，之後 `Quit(0)` 即不存檔關掉對方之文件。PowerShell 之 `New-Object -ComObject` 與 cscript 之 `new ActiveXObject` 也是新建。
- `DispatchEx` 建之實例仍可被他程式之 `Dispatch` 連上並在其中開文件，所以收尾必須照 §2。
- COM 不提供行程代號。需要時（時限、回收）：把 `app.Caption` 設為唯一字串，以 `EnumWindows` 找標題含該字串之 `OpusApp` 視窗（隱藏者亦列得到）取得行程代號，隨即 `OpenProcess` 並一直持有，再把 `Caption` 設回空字串。以起動前後之行程清單相減者，他行程同時起 Word 時會認錯。
- PowerPoint 為單一實例，`DispatchEx` 也會接到使用者正在用的那個：只關自己開之簡報，不 Quit〔未實測〕。Excel 比照 Word〔未實測〕。

## 2. 收尾

1. 整段包在 `try`／`finally`，開檔失敗、另存失敗都走同一套收尾。
2. 只關自己開之文件：保留開檔時取得之物件並以物件比對，不以路徑比對（他人可能重開同一路徑）。
3. 關完後查 `Documents.Count` 與 `ProtectedViewWindows.Count`（受保護檢視不在 `Documents` 內），讀取失敗時重試約 10 次、每次隔 0.5 秒。錯誤碼為 `0x800706BA`、`0x800706BE`、`0x80010108` 者代表實例已不在，直接結束收尾，不重試。自己關閉失敗之文件不算他人文件。
4. **有他人文件，或仍查不出來，就不 Quit**：實例保持隱藏，於 stderr 印一行說明，該行不可以 `error:` 開頭（§6）。確定為 0 才 `Quit(0)`。
5. Word 停住而 COM 無回應時，他人文件改由視窗判斷：每份文件有一個標題含檔名之 `OpusApp` 視窗，扣掉自己者即他人之文件（標題為空或只有程式名稱者不是文件）。有他人文件就不強制結束。

## 3. 開檔

- 輸入檔與模板一律唯讀開啟：`Documents.Open(fp, False, True, False)`。兩個實例都以可寫方式開同一檔時，後開者跳「檔案使用中」對話框而停住。
- 開檔前設 `app.AutomationSecurity = 3`，一律不執行巨集。路徑給絕對路徑：相對路徑由 Word 以它自己之工作目錄解析。
- 輸出路徑就是輸入檔時例外，須可寫開啟，否則 Word 拒絕存回原路徑。是否同一檔用正規化後之路徑判斷。
- `Documents.Open`（第 4 個引數）與 `SaveAs2` 一律給 `AddToRecentFiles=False`：預設每次把檔案列入 Word 之最近使用清單（共 100 筆），自動化轉檔與測試會擠掉使用者自己之項目（使用端回報）。
- 完整路徑之上限不是 260：輸出至多 255 字元，逾此即「字串超過 255 個字元」，同夾之暫存檔名取短；輸入至多 259 字元，260 字元拋「找不到您的檔案」，**261 字元以上 `Documents.Open` 不拋錯而回傳 `None`**，故開檔後先判回傳值（使用端回報）。

## 4. 擋不住之對話框

一律 `Visible = False`、`DisplayAlerts = 0`，但下列對話框仍會以可見視窗跳出並停住，只能避開其成因：

| 對話框 | 成因 |
|---|---|
| 檔案使用中 | 可寫開啟已被他實例開著之檔（§3） |
| 上次開啟時發生嚴重錯誤 | 該檔已列入停用清單（§5） |
| 安全性注意事項 | 輸入 docx 含外部網址之圖片連結（`r:link`、`TargetMode="External"`）；開檔前先在副本上處理掉 |

有密碼、損毀須修復、編碼不明之檔也可能跳出對話框，所以每次呼叫外層都要有逾時。

## 5. 強制結束之後

- 能不強制結束就不強制。`taskkill` 開著文件之 Word 後，該文件被列入 `HKCU\Software\Microsoft\Office\16.0\Word\Resiliency\DisabledItems`，此後任何實例開它都會停在對話框，重開機也一樣；轉檔器自己之模板被列入時，每次轉檔都會卡住。
- 處置：刪除指向該檔之值，並回讀確認。值為 REG_BINARY，前 12 位元組是標頭，其後為 UTF-16LE 路徑。**只清自己造成者**（路徑在本專案或本任務暫存夾內），其他值與 `PotentialDataLossInfo2` 等標記不動。
- **開檔中被強制結束者先留在同層之 `StartupItems`**，下一個 Word 啟動時才轉為 `DisabledItems`：兩處都要清並回讀，只查後者會漏。其值之第 5～8 位元組為該 Word 之行程代號，第 29 位元組起為上述停用項目形式之內容，兩者都符合才是自己造成者。
- 另存或匯出途中被結束者，於**輸出檔**之資料夾留下 `~WR*.tmp`（docx）或 `mso<16 進位>.tmp`（pdf）：強制結束前先記下使用中者之檔名，結束後只刪這些。
- 檔案旁之 `~$<檔名>` 擁有者檔，也只刪自己造成者。結束程序之寫法與回驗見 skill[role-handler-for-command-windows]。

## 6. 判定轉檔成敗

- **不看離開碼**：轉檔器常吞掉例外、印一行錯誤後仍以 0 結束，輸出路徑若有舊檔，呼叫端會把舊內容當成結果。另存先寫同夾之暫存名，關閉文件並確認成功後才改名取代，舊檔就不會被當成本次之結果。
- 自有轉檔執行檔之輸出約定：有任一行以 `error:` 開頭即失敗，即使同時有 `success`；沒有 `error:` 時，須有**整行**為 `success` 才成功；空輸出、未知輸出一律失敗。
- 曾有轉檔器先印錯誤字典（`{'type': …, 'message': …}`）再印 `success`，此形態也判失敗。判定規則要以真執行檔餵壞檔實測，不只讀原始碼。
- 判成功後再驗輸出檔存在且大小大於 0。給 Word 沒有副檔名之 HTML 輸出路徑，它會另存成 `<路徑>.htm`。
- **兩個 Word 實例同時另存至同一資料夾時，其一偶爾失敗**（錯誤碼 `-2146823132`，少數為 `-2146822828`），與磁碟、權限、防毒無關，同一份文件稍後重存即成功（使用端回報）。只對這兩碼有上限地重試，間隔乘隨機倍率；其他碼照拋。測試以 `icacls <夾> /deny *S-1-1-0:(WD,AD)` 造出前一碼；占住輸出檔得到的是別的碼。
- 中文系統上，輸出以系統字碼頁解碼（wsemi `execProcess` 之 `codeCmd: 'auto'`）。

## 7. 測試

- **Office 測試閘**：同一台機器一次只讓一組測試驅動 Office，以全機互斥鎖實作（設計見 skill[role-coder-for-validate] 之 `references/標記與鎖.md`），取鎖後才起 Office，結束並回驗後才放鎖。同套件之 Office 測試集中在同一測試檔。沒有此設施時，先確認沒有他人之自動化實例在跑，並在回報寫「未經測試閘」。
- **可見視窗看門狗**：跑修前版本或任何可能跳視窗之版本前先啟動。每 200～300 ms 以 `EnumWindows` 加 `IsWindowVisible` 列出 WINWORD 之頂層視窗；不用 `tasklist /v`，它會列出隱藏實例之輔助視窗。
  - 同一視窗**連續可見約 5 秒**才結束該自動化實例。看見就結束，會誤殺只是閃過訊息框之實例，使轉檔隨機以 RPC 錯誤失敗。
  - 斷言用「主視窗（類別 `OpusApp`）未出現、沒有卡住之視窗」；閃現只記錄，不當失敗。
- **清理**：只在測試閘內結束「本次測試期間新出現，且命令列含 `/Automation`」之 WINWORD；只有 `-Embedding` 者可能是使用者在 Excel、PowerPoint 內雙擊開啟之內嵌 Word 物件，不結束。先等它自行結束（匯出後需數秒），逾時才結束，之後依 §5 清停用清單並回驗。不以映像名稱結束全部 WINWORD。
- **必備案例**：①他人之 Word（隱藏、含未存文字）在轉檔後仍在、內容不變；②兩行程同時與錯開轉檔都成功且不殘留；③開檔失敗、輸出路徑無效時也只收自己之實例；④自己之實例被他行程連上並開文件時，轉檔成功而不結束該實例；⑤輸出即輸入。
- **要停在「轉檔進行中」**：輸入為 html 時，以本機 http 伺服器扣住圖片回應，Word 停在匯入中而仍受理他行程之 COM 呼叫。輸入為 docx 時不可用外部連結（§4），改用多段落文件並取樣 WINWORD 判定已起新實例。以附加範本扣住者須於 5 秒內放行，更久 Word 會顯示可見之訊息框。
- 比對新舊版輸出之 docx 時，先以同一版連轉兩次找出天然差異（`rsid`、`paraId`、`nsid`、編號次序等），只排除這些。比對 pdf 之像素時新舊版交錯執行：同一轉檔器相隔數十分鐘之輸出可有次像素位移而文字、頁數不變，看到差異先以舊版再跑一次，不直接歸因於改動（使用端回報）。

## 8. 以 PowerShell 操作 COM 物件

- 以 `[Runtime.InteropServices.Marshal]::GetActiveObject` 取得之 Word：`foreach` 列不出文件，**`Documents.Item(i).FullName` 也讀回空字串**；只有 `Documents.Count` 與 `Documents.Add()` 可靠。列不出文件時不可當成「沒有文件」而 Quit。`New-Object` 取得者正常。
- Word 忙碌時設定屬性會報「找不到屬性」，改以 `$o.GetType().InvokeMember(名, [Reflection.BindingFlags]::SetProperty, $null, $o, @(值))` 並重試。
- 給 PowerShell 5.1 執行之 `.ps1` 只用 ASCII，或存成帶 BOM 之 UTF-8。
