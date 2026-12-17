# 不用 PowerShell 查 Windows 事件記錄(wevtutil)

本檔為 SKILL.md §9 之細節.實測環境:中文版 Windows 10 Enterprise 19045、Git for Windows 之 Git Bash、系統碼頁 cp950、本機時區 UTC+8(2026-12).其他版本、語系與時區未逐一實測.

補充實測(中文版 Windows 11 Pro 10.0.26300、同為 Git Bash 與 cp950):以 node 之 `TextDecoder('big5')` 取代 `iconv` 轉碼、`grep -a` 之處置,於此環境量得;其餘條目之環境仍如上段.

## 1. 陷阱(皆為實測)

1. **`/f:text` 之 `Date:` 為本地時間,卻帶 `Z` 後綴**.同一筆事件,`/f:text` 印 `Date: <本地時刻>Z`,`/f:xml` 印 `SystemTime='<真 UTC>Z'`,兩者差本機時差(UTC+8 即 8 小時).**`/q:` 之 `TimeCreated[@SystemTime…]` 以 UTC 篩選**——依 text 之 `Date` 下時間窗會偏移一個時差.要時間窗、或要和他處之 UTC 時刻比對時,以 `/f:xml` 之 `SystemTime` 為準.
2. **經管線時 `/f:text` 與 `/f:xml` 皆為系統碼頁(中文版為 cp950)**,xml 之 `<Data>` 內中文亦然.轉碼用 `node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))"`(寫法同 SKILL.md §7.1;Git Bash 不一定附 `iconv`,本機 `command -v iconv` 離開碼 1,故不寫 `iconv`).`wevtutil` 之輸出內含 NUL 位元組(本機 3 筆事件有 10 個),Git Bash 之 `grep` 視為二進位而只印 `Binary file (standard input) matches`,其後接 `grep` 須加 `-a`(只含中文而無 NUL 之文字不受影響).6008 之日期字串含 U+200E(方向記號),轉碼後可能成 `?`.
3. **`/f:xml` 不含轉譯後之說明文字**(無 `RenderingInfo`),只有 EventData 欄位,適合抽數值;要說明文字用 `/f:text` 或 `/f:RenderedXml`(含 `RenderingInfo`).
4. Git Bash 下 `/q:`、`/c:`、`/rd:`、`/f:` 等旗標須加 `MSYS_NO_PATHCONV=1`,否則被改寫而回「指定太多引數。參數錯誤。」(機制見 SKILL.md §2.3).
5. **Kernel-Power 41 之 `BugcheckCode` 為十進位**(如 340=0x154、299=0x12B、26=0x1A;以同次 WER-SystemErrorReporting 1001 之十六進位停止代碼對照確認).傾印完全失敗時(有 `volmgr` 161、無 1001),41 之 `BugcheckCode` 是唯一留下停止代碼之處.
6. **6008(上次意外關機)之時間為系統最後存活時刻**;與下次開機(Kernel-General 12,其說明內含 UTC 開機時間)相減,可推知藍畫面或當住停留多久.
7. 非管理員讀 `C:\Windows\Minidump` 回 Permission denied;`net session >/dev/null 2>&1` 之離開碼(0 為已提權)可判斷目前是否已提權.agent 不自行提權,需要時回報使用者.
8. 停止代碼參數中之 NTSTATUS 可用 `certutil -error 0x<碼>` 解碼(如 `0xc00002c4` → `STATUS_CORRUPT_SYSTEM_FILE`),不需 PowerShell、不連網.
9. **記錄保留範圍**:`wevtutil qe System /c:1 /f:text`(不加 `/rd:true`)取最舊一筆;`wevtutil gl System` 看 `maxSize`、`retention`.判斷「之前是否發生過」前先確認最舊一筆之時刻——早於它之事件已被覆寫,查無不等於沒發生.

## 2. 寫法(Git Bash)

```bash
# 新到舊取 N 筆(文字格式,轉碼);/c:N 筆數,/rd:true 新到舊
MSYS_NO_PATHCONV=1 wevtutil qe System /q:"*[System[(EventID=41 or EventID=1001 or EventID=6008)]]" /c:10 /rd:true /f:text | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))"

# 時間窗(以 UTC 計!)＋等級(1 重大、2 錯誤、3 警告)
MSYS_NO_PATHCONV=1 wevtutil qe System /q:"*[System[(Level=1 or Level=2 or Level=3) and TimeCreated[@SystemTime>='<UTC 起>' and @SystemTime<='<UTC 迄>']]]" /f:text | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))"

# 依來源,只抽來源/事件 ID/UTC 時刻(一筆一列)
MSYS_NO_PATHCONV=1 wevtutil qe System /q:"*[System[Provider[@Name='disk' or @Name='stornvme' or @Name='Ntfs' or @Name='volmgr' or @Name='Microsoft-Windows-WHEA-Logger']]]" /f:xml | grep -oE "Provider Name='[^']+'|<EventID[^>]*>[0-9]+|SystemTime='[^']+'" | paste - - -

# 抽 EventData 欄位:Kernel-Power 41 之停止代碼(十進位)
MSYS_NO_PATHCONV=1 wevtutil qe System /q:"*[System[Provider[@Name='Microsoft-Windows-Kernel-Power'] and (EventID=41)]]" /c:20 /rd:true /f:xml | grep -oE "SystemTime='[^']+'|<Data Name='BugcheckCode'>[^<]*" | paste - -

# 記錄保留範圍
MSYS_NO_PATHCONV=1 wevtutil qe System /c:1 /f:text | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))" | grep -a "Date:"
MSYS_NO_PATHCONV=1 wevtutil gl System
```

`<UTC 起>`、`<UTC 迄>` 寫成 `2026-01-01T00:00:00.000Z` 之形式(UTC).`grep -o | paste` 之對齊假設每筆事件各欄恰出現一次;欄位缺漏時會錯位,須嚴謹時改以 node 解析 xml.

## 3. 藍屏／異常關機之事件對照

| 要看 | 記錄/來源/事件 ID | 備註 |
|---|---|---|
| 異常重開機與停止代碼 | System/Microsoft-Windows-Kernel-Power/41 | `BugcheckCode` 十進位;另有 `SleepInProgress`、`PowerButtonTimestamp`(實測) |
| 停止代碼十六進位與傾印路徑 | System/Microsoft-Windows-WER-SystemErrorReporting/1001 | 傾印失敗時不出現(實測) |
| 傾印建立失敗 | System/volmgr/161 | 實測 |
| 最後存活時刻 | System/EventLog/6008 | 本地時間字串(實測) |
| 開機時刻 | System/Microsoft-Windows-Kernel-General/12 | 說明內含 UTC(實測) |
| 分頁 I/O 錯誤 | System/disk/51 | `\Device\HarddiskN\…` 之 N 為磁碟編號(實測出現;N 對應實體磁碟之法未實測) |
| 其他磁碟與硬體錯誤 | disk/7、153;stornvme 或 iaStorAC/129;Ntfs;Microsoft-Windows-WHEA-Logger | **未實測**,ID 依一般知識,使用前先以實際記錄確認 |
| 記憶體診斷結果 | System/Microsoft-Windows-MemoryDiagnostics-Results | **未實測** |

## 4. 典型錯誤形狀

以 `/f:text` 看到 `Date: …T22:52…Z`,據以下 `@SystemTime>='…T22:00:00Z'` 查當機前之事件,實際查到一個時差之後之區間(或空集合),誤判「當機前沒有任何事件」.
