---
name: role-handler-for-command-windows
description: |
  Windows 上執行指令、組路徑、管理程序與大量檔案之規範:PowerShell 5.1 雷區與 .bat 之 Big5;路徑與檔案 I/O;取 PID、殺程序與事後回驗;起 Chromium 與 Chrome 孤兒回收;robocopy 刪除與部署、目錄連結先拆再刪、離開碼判讀;以 node 起子行程(windowsHide、啟動失敗、環境變數不繼承);鎖檔之 EPERM／EBUSY;量目錄大小;不用 PowerShell 查事件記錄(wevtutil 之時區與編碼陷阱);給使用者看檔案(回覆中之連結、以預設程式開啟).
  觸發條件:查 Windows 事件記錄(當機、藍屏、異常關機、服務或驅動錯誤之原因);Windows 上殺程序、取 PID 或查行程之命令列與父行程;量目錄之總大小或檔案數(數萬檔以上,或 du 逾時);刪除或複製數萬以上檔案、刪除可能含目錄連結之目錄(含清 ./tmp)、以 robocopy 部署或覆蓋目錄、判讀離開碼;以 node 起 Chromium(含一次性之截圖、繪圖、自檢)或清 chrome 殘留;撰寫或修改會以背景方式(detached、nohup、排程、常駐服務)執行且會再起子行程之腳本;node 之 spawn/exec 起外部程式失敗(spawn UNKNOWN、errno -4094);使用者說剛改過環境變數、或外部程式像沒讀到設定;長時間背景計算比預期慢;實作鎖檔或原子寫入而遇 EPERM／EBUSY;Git Bash 之 tar 報 Cannot connect to C:;寫 .bat;須用 PowerShell(Windows 內建為 5.1);組裝路徑而工作目錄含空格、中文或須在 git-bash 與原生程式之間傳遞;想以行內腳本(node -e、python -c)或批次程式改檔;在 Git Bash 以 TZ 指定時區;建乾淨目錄安裝驗證(npm --prefix 之 init);測試中要使系統安裝之 Chrome／Edge 找不到;要交 HTML、圖給使用者看畫面,或使用者反映回覆中之連結點不開——必先調用本技能,整篇入 context 逐項比對後才動工.
---

# role-handler-for-command-windows — Windows 之指令、路徑、程序與大量檔案操作

全域設定只留觸發與必記原則,細節與殷鑑在此;§7 與 §3(node 起之子行程於父行程被結束後之存活)之實測紀錄在 `references/node-child-process.md`;§2.6、§4、§7.4、§8 之實測細節(環境、次數、耗時)在 `references/measurements.md`.

## 依任務找章節

| 任務 | 章節 |
|---|---|
| 須用 PowerShell(Windows 內建為 5.1);寫 `.bat` | §1 |
| 組裝路徑、寫檔、在 git-bash 與原生程式／node 之間傳路徑;Git Bash 之 `tar` 報 `Cannot connect to C:`,或 `-C` 報 `Cannot open`(含 node 起 tar) | §2(§2.3) |
| 判斷檔案之換行是 CRLF 或 LF | §2.5 |
| 在 Git Bash 以 `TZ` 指定時區跑程式或測試(多時區驗證);以 `cmd /c "set X=…&& …"` 帶環境變數(指令沒執行) | §2.3 |
| 建乾淨目錄安裝驗證;想用 `npm --prefix <他夾> init` | §2.7 |
| 測試比對 `readdirSync` 之列舉結果與排序後之期望(次序不同而假紅) | §2.8 |
| 以 `node -e`、`python -c` 等行內腳本改檔;一次改多處,或依規則批次改檔 | §2(§2.9) |
| Bash 工具內用 `cd`、以 `cat`／heredoc 寫檔、用 `grep -r` 搜內容之後果(跳確認、逾時) | §2.10 |
| 測試或探測中要使系統安裝之 Chrome／Edge 找不到 | §5 |
| 實作原子寫入(暫存檔＋改名取代);原子寫入偶發 `EPERM`(`syscall: rename`) | §2.6 |
| 殺程序、取 PID;查行程之命令列與父行程(判斷是誰起的);以 `nohup … &` 起工作後判斷是否存活;結束 node 起之子行程樹(樹狀收尾及其測試) | §3 |
| 刪除、殺程序、重啟服務之後;實作鎖檔而遇 `EPERM`／`EBUSY`(刪除進行中對同名路徑之操作) | §4 |
| 以 node 起 Chromium(含一次性之截圖);常駐服務之背景繪圖或截圖、清 chrome 殘留(映像名 `chrome.exe` 與 `chrome-headless-shell.exe`) | §5 |
| 大量刪除或複製、含目錄連結之目錄(含清 `./tmp`)、robocopy 部署、離開碼 | §6 |
| 以 node 起子行程:背景執行之腳本再起子行程(隱藏視窗);`spawn UNKNOWN` 等起不來之判讀;使用者剛改過環境變數、外部程式像沒讀到設定;長時間背景計算比預期慢(節能排程、程式自帶之節流) | §7(§7.1、§7.2、§7.3、§7.4) |
| 量目錄之總大小或檔案數(數萬檔以上;Git Bash `du` 逾時) | §8 |
| 查 Windows 事件記錄(當機、藍屏、異常關機、服務或驅動錯誤之原因;時間窗、等級、來源篩選) | §9 |
| 交 HTML、圖等給使用者看畫面(以預設程式開啟);回覆中引用檔案之寫法;使用者反映連結點不開、或點了只看到原始碼 | §10 |

## 1. 殼層:Windows PowerShell 5.1 與 `.bat`

- **Windows 內建之 PowerShell 為 5.1**(`powershell.exe`;Win10、Win11 與 Windows Server 皆然,不只伺服器;PowerShell 7〔`pwsh`〕須另裝.2026-11-22 於 Win11 實測:未內建 `pwsh`,下列雷區皆仍在).已知雷區:①`ConvertFrom-Json` 解析含中文之內容(如 pino JSONL log)會失敗(`Unterminated string passed in`,主控台編碼所致),改以正則抓欄位:`if ($line -match '"msg":"([^"]*)"') { $msg = $Matches[1] }`;②`Select-String` 之結果不能直接 `-split`,須先 `.ToString()`:`($line.ToString() -split '│')[6]`;③無 `&&`,`||`,三元運算子,`??`;④對原生執行檔避免 `2>&1`(會產生 NativeCommandError 並使 `$?` 為 false,離開碼為 0 亦然);⑤**讀寫中文之預設編碼**:`Set-Content`／`Add-Content` 預設寫系統 ANSI 碼頁(中文 Windows 為 Big5),`Out-File` 與 `>` 預設寫 UTF-16LE(帶 BOM),`Get-Content` 讀無 BOM 之 UTF-8 檔把中文解錯(其後 `ConvertFrom-Json` 之值靜默錯誤)——寫入一律 `-Encoding utf8`、讀取一律 `Get-Content -Encoding UTF8`,交給 node 等其他程式讀之檔尤然.離開碼之判讀見 §6(4).
- **bat**:寫`.bat`注意含中文一律 Big5(cp950)編碼:cmd.exe 用系統 codepage 解析,UTF-8 各種 workaround(BOM,`chcp 65001`)實測都壞.不要默默把現有 Big5 .bat 重存成 UTF-8.

## 2. 路徑與檔案 I/O

### 2.1 兩種出檔場景

- **場景 A:輸出落在使用者工作路徑**(測試暫存,報告,腳本產物)→ 用 cwd-relative(`./tmp/foo.json`).絕不用 `fileURLToPath(import.meta.url)`——套件被 install 後輸出會落到 `node_modules/<pkg>/`,搬動腳本時輸出位置悄悄改變.
- **場景 B:輸出落在腳本/模組所在資料夾**(套件自帶 user_data)→ 用 `fileURLToPath(import.meta.url)` + `dirname` + `join`.

### 2.2 永遠不要用 `new URL(import.meta.url).pathname` 取路徑

`pathname` 回 URL-encoded 字串:空格變 `%20`,中文變 `%E9%96%8B...`,Windows 多 leading `/D:/`,fs 會把這些字面字元當實體資料夾名建立(踩過:D 槽根目錄建出多層 `%20%E9...` 垃圾資料夾).URL → 實體路徑只有 `fileURLToPath()` 一條路,且僅場景 B 用.

### 2.3 git-bash 的 POSIX 路徑(`/d/...`,`/c/...`)絕不可跨界傳給 Windows 原生程式或 node

[`/d/` = D 槽]映射只存在 git-bash shell 內部.把這種字串交給 Windows 原生 exe 或 node 的 path/fs,開頭 `/` 被當[當前磁碟根]:`/d/tmp/x` → `D:\d\tmp\x`(多一層 d),`/c/Users/x` → `D:\c\Users\x`(磁碟機都錯).邊界判別:路徑字串最後是誰解析——Bash 工具內 `mkdir /d/tmp/...` 對;寫進 `.mjs` 再交給 spawn / `launchPersistentContext` / node fs 就錯.改用帶磁碟機代號路徑(`D:/tmp/x`)或從 `fileURLToPath` 衍生.

反方向亦然:git-bash 呼叫 Windows 原生程式(含 `node`、`reg`、`tasklist`)時,會把**任何以 `/` 起首之參數**當 POSIX 路徑改寫,不只真正的路徑——`mocha --grep "/pattern/"` 變成 `--grep "C:/Program Files/Git/pattern/"` 而選不到任何案(0 passing 且離開碼 0,看似通過);`reg add … /v X /d Y`、`tasklist /FI …` 之 `/` 旗標同樣被改寫.對策:該次指令前加 `MSYS_NO_PATHCONV=1`,或改寫參數使其不以 `/` 起首(如以關鍵字 `--grep 關鍵字` 代替正規式).**判讀**:測試指令跑出 0 案時,先看執行紀錄中實際收到之參數.`cmd /c "…"` 之 `/c` 同被改寫成 `C:/`:cmd 不執行該指令、只印橫幅,離開碼 0、靜默無錯(`cmd /c "exit 7"` 得 0,`cmd //c "exit 7"` 得 7),故 `cmd /c "set X=v&& 指令"` 帶環境變數之寫法在 Git Bash 內不成立;改 `cmd //c`(雙斜線)或加 `MSYS_NO_PATHCONV=1`.以 `/` 起首之**環境變數值**亦被改寫(`X=/usr/bin node …` 收到 `C:/Program Files/Git/usr/bin`,加 `MSYS_NO_PATHCONV=1` 即原樣;時區 `TZ` 之特例見下).要帶環境變數起子行程:Bash 內直接 `NAME=值 指令`,或由 node 之 `spawn` 以 `env` 傳,不經 `cmd /c "set …"`(本機實測).

另有一種同樣出在 Git Bash 之路徑坑:**帶磁碟機代號之路徑交給 Git Bash 內之 GNU `tar`**.這與上兩段(路徑被誤讀、被改寫)不是同一機制——實測加 `MSYS_NO_PATHCONV=1` 仍報同錯——而是 tar 自己依 `主機:路徑` 之規則把 `C:` 當遠端主機:`-f` 之檔名帶磁碟機代號(`C:/x.tgz`、`C:\x.tgz` 皆然;解壓 `-x`、建立 `-c`、有無 `-z` 皆然)即報 `tar (child): Cannot connect to C: resolve failed`(不帶 `-z` 時前綴為 `tar:`;離開碼非 0;帶 `-z` 時其後之 `gzip: stdin: unexpected end of file` 只是連帶).對策三擇一(實測皆正常):①加 `--force-local`:`tar --force-local -xzf "C:/…/x.tgz" -C "C:/…"`;②`-f` 改 POSIX 形式 `/c/…/x.tgz`(tar 是 MSYS 程式,不經原生程式,不需旗標);③`-f` 改相對路徑 `./tmp/x.tgz`.`-C` 之引數帶磁碟機代號不受影響.**典型錯誤形狀**:Git Bash 內以 `tar -xzf "C:/…/x.tgz" -C "C:/…"` 解壓 `.tgz`(如 `npm pack` 之產物),得上述錯誤——訊息指向連線而非檔案.

**GNU tar 之 `-C` 不收反斜線分隔之路徑**(2026-11-23 本庫實測,Git for Windows 所附 GNU tar 1.35):GNU tar 預設對 `-C` 之引數做跳脫還原(`--unquote`),`\t` 變成 tab、`\5` 之類被當八進位跳脫,報 `Cannot open: No such file or directory`,訊息中之路徑已變形(如 `tmp\00596`);**絕對或相對、ASCII 或中文皆然**.以 `/` 分隔者(`C:/…/中文夾`、`/c/…/中文夾`、相對路徑)皆正常解壓——含中文不是原因;`-f` 之相對路徑帶 `\` 亦正常.node 之 `path.join`／`path.resolve` 在 Windows 產出 `\` 分隔,而 `spawnSync('tar', …)` 取 PATH 上第一個 tar:**自 Git Bash 起之 node 取到 Git 之 GNU tar 而失敗,自 PowerShell 起之 node 取到 `C:\Windows\System32\tar.exe`(bsdtar 3.8.9)則同一組引數全數正常**——同一支腳本隨啟動之殼層而異.對策三擇一(實測皆正常):①交給 tar 之路徑轉為 `/` 分隔(`p.split(path.sep).join('/')`);②以 `cwd` 設基準、`-C` 給 `/` 分隔之相對路徑;③加 `--no-unquote`.**典型錯誤形狀**:以 node 起 tar 解壓 `git archive` 之輸出至 `path.join` 組出之絕對路徑(路徑含中文),報 `Cannot open`,被歸因為「`-C` 之路徑含中文即失敗」——實為反斜線被當跳脫,同路徑改 `/` 分隔即正常.

**以 Bash 引數傳 `\\?\` 起首之路徑會少一個反斜線**(2026-11-29 實測):Git Bash 把開頭之 `\\` 處理為一個字元,node 收到 `\?\…` 而解析錯誤.要傳延伸長度路徑或磁碟區 GUID 路徑時,寫在 `.mjs` 內(或以 `String.raw`／檔案傳入),不經 Bash 引數.**node 以 `spawn` 引數把指令交給 Git Bash 之 `bash -c` 時,連續兩個反斜線同樣只到一個**(2026-12-21 本機實測,bash 5.2.37 msys:單引號內之 `'a\\b'` 經引數得 `a\b`,經 stdin〔`spawnSync('bash', ['-s'], { input })`〕得 `a\\b`;單一反斜線不受影響).要逐字交付含反斜線之指令(正規式、Windows 路徑)時走 stdin,不走 `-c` 之引數.

**環境變數之值也可能傳不到原生程式:Git Bash 之 `TZ=<區>/<城>`**(2026-12-04 本庫實測,Git for Windows 2.53 之 Git Bash、Node v24.22.1):`TZ=America/New_York node …` 之子行程 `process.env.TZ` 為 `undefined`,時區仍是本機;含斜線之 `TZ` 值皆然,改用 `export`、`env TZ=…`、加 `MSYS_NO_PATHCONV=1` 或 `MSYS2_ENV_CONV_EXCL=TZ` 皆無效;不含斜線之 `UTC`、`EST5EDT` 照傳,其他變數含斜線之值亦照傳.要指定時區改由 node 起子行程,以 `env: { ...process.env, TZ: '…' }` 傳入,並在子行程斷言 `getTimezoneOffset()`(時區名無效時靜默當 UTC);多時區測試之寫法見 skill[role-coder-for-test] §12.**典型錯誤形狀**:在 Git Bash 以迴圈換多個 `TZ` 跑測試,全部通過而每次其實都是本機時區.

### 2.4 寫入前驗收

路徑經組裝(join,replace,URL 轉換)後,fs 操作前先 `console.log(path.resolve(...))` 印 absolute 路徑驗收;寫入後 `ls` 確認落點;發現孤兒資料夾立刻徵求允許後刪除.警覺訊號:工作目錄含空格,中文/非 ASCII,Windows `D:\...`——任一符合就雙倍仔細.

### 2.5 判斷檔案之換行(CRLF／LF):不用 grep

Git Bash 下以 `grep` 判 CR 不可靠(2026-11-23 本庫實測,GNU grep 3.0;提案端亦據此誤判兩次):①未加 `-U` 時 grep 以文字模式讀檔,行尾之 CR 先被去掉,**CRLF 檔回 0**;②`$'\r'` 寫在 `$( … )` 之內時樣式之 CR 消失、樣式變空,**LF 檔也回全數行**(同一寫法放進腳本檔、以 `bash <檔>` 執行,實測亦回全數行〔4 列之純 LF 夾具回 4〕,未見語法錯誤).只有直接下指令並加 `-U` 時才正確,寫法稍變即錯,故不用.改用:

1. `git ls-files --eol -- <檔>`:`i/` 為索引、`w/` 為工作樹之換行(`lf`、`crlf`、`mixed`);未追蹤之檔預設不列,加 `--others` 才列(只有 `w/` 欄).
2. node:`fs.readFileSync(f, 'utf8').includes('\r\n')`——依換行調整之程式(變異腳本之錨點、逐字比對)以此於程式內自適應.
3. `file <檔>`:CRLF 者印 `with CRLF line terminators`.
4. **以位元組計 CR、LF**(不經 grep 之模式與文字模式):`tr -cd '\r' < <檔> | wc -c`、`tr -cd '\n' < <檔> | wc -c`(或 node 讀 Buffer 計 13、10).驗改動前後之換行未被改時,與 `git show HEAD:<檔> | tr -cd '\r' | wc -c` 同法比對(實測:98 列之 CRLF 檔,`tr` 得 98,`grep -c $'\r$'` 得 0,`grep -U -c $'\r$'` 得 98;4 列中 2 列為 CRLF 之混合檔,`tr` 與 `grep -U` 皆得 2).`core.autocrlf=true` 時工作樹之 CRLF 與索引之 LF 本就不同,先以第 1 點認出兩者各為何.

### 2.6 原子寫入(暫存檔＋改名取代):目標被他行程開著即 EPERM

為防寫到一半中斷而留半截檔,常以「寫同夾暫存檔 → 改名取代正式檔」寫入.Windows 上**目標檔只要被任何其他行程開著(即使只是讀取)**,改名取代即失敗(`EPERM`,`syscall: rename`;同步與非同步皆然),目標維持舊內容;同樣情形下**就地覆寫(`writeFileSync(目標)`)與 `copyFileSync` 會成功**(但不具原子性).實測:另一行程持檔期間,`writeFileSync(暫存)`＋`renameSync` 得 `EPERM (rename)`、目標維持舊內容、暫存檔留下;`writeFileSync(目標)`、`copyFileSync` 成功、目標為新內容(環境與測法見 [references/measurements.md](references/measurements.md) §1).持有者為其他程式(防毒、備份、下載串流之伺服器)之方式未逐一實測.

- 失敗是安全的(舊內容完整),故原子寫入之呼叫端:①遇 `EPERM`／`EBUSY`／`EACCES` **有上限地重試**(間隔遞增),重試總時長依讀取端之持有時間決定,不只數百毫秒;graceful-fs 之 Windows 改名重試依其原始碼只在目標不存在時進行,取代既存目標時不重試,不能代替此處之重試(讀原始碼所得,本機未實測);②重試用盡即拋錯(或回報失敗),由上層之「下一輪重試」接手,**不得靜默改回就地覆寫**(會失去原子性,讀取端可能讀到半截檔);若另有呼叫端明示開啟之「退回就地覆寫」選項,**退回當下須再判一次目標種類**——寫入前判得之結果於重試期間(數百毫秒)可能失效,目標可被換成連結或資料夾,不再判即寫入跟進連結或得 `EISDIR`;③暫存檔於任何失敗路徑都要清除(上述實測之暫存檔即留下).
- **寫入二進位內容(TypedArray)前先判 view 可讀**:已分離(底層 ArrayBuffer 被 transfer)、可變長 ArrayBuffer 縮小後越界、長度追蹤而越界之 view,讀其 `byteLength` 為 0 而不拋錯,寫入即把目標靜默清為 0 位元組(原子寫入亦然).判法:以內建之 `%TypedArray%.prototype.keys` 呼叫之(`Reflect.apply(Object.getPrototypeOf(Uint8Array.prototype).keys, view, [])`),上述三者皆拋 `TypeError`,有效之零長度 view 與 SharedArrayBuffer 底層者不拋(2026-11-30 Node v24.22.1 實測);判定後以內建存取器(`byteOffset`、`byteLength`、`buffer` 之 `%TypedArray%.prototype` getter)重建一份 `new Uint8Array(…)` 再寫,子類覆寫之 `byteLength` 與判定後之變動皆不影響寫入之長度.
- 讀取端長時間持有之目標(下載 API 以串流送出之大檔、備份壓縮之來源、被持續 tail 之日誌):另評估寫入時機或改寫至新檔名(以指標檔或版本號切換),不靠重試.
- **移開再就位**(目標先改名移開,暫存檔再改名就位,最後刪移開者;就位失敗即移回):目標被以共用刪除之方式開著(Node 之 `openSync`)或具唯讀屬性時,覆蓋改名回 `EPERM` 而本法成功;被獨占開啟時移開即回 `EBUSY`,仍須重試.代價:兩次改名之間目標短暫不存在,讀取端須能容忍;且唯讀屬性不再擋下覆寫,只在確定要取代時用(實測見 [references/measurements.md](references/measurements.md) §1).
- 測試:原子寫入之測試須含「目標被另一行程開著時」之案(以子行程 `openSync` 持檔;確認重試、最終拋錯、目標維持舊內容、無暫存殘留);只在無人讀取時測,全綠也看不到此行為.
- **改名之目標為資料夾、連結或硬連結時**(實測結論:`EPERM` 不只代表占用——rename 至既存之資料夾、至 junction 皆回 `EPERM`,而 rename 資料夾至既存之檔案反而成功〔該檔被取代〕,rename 檔案至自身之硬連結成功且原名消失;逐項結果與測法見 [references/measurements.md](references/measurements.md) §1).故:①`EPERM` 同時代表「占用」與「目標種類不合」,**重試前先判目標種類**(不存在／一般檔／實體資料夾／連結;不跟進連結),種類不合即失敗,不重試至用盡;②以資料夾取代資料夾須先把舊者改名移開再改名就位,失敗時移回;舊者內有開著之檔時移開即 `EPERM`(屬占用,可重試);③同一檔(同一目錄項之他寫法、硬連結)須事先以 `lstat` 之 `dev`／`ino`(bigint)判出;④暫存檔以 `COPYFILE_EXCL` 或 `wx` 排他建立,清除時只刪本次建立者.
- 與 §4 之區別:§4 為「刪除進行中對同名路徑之操作」(鎖檔之 `unlink`／`link`)與「刪除被外部程式開著之檔」;本節為「改名取代至被開著之檔」.皆回 `EPERM`(或 `EBUSY`),成因不同,處置皆為有上限之重試.
- **典型錯誤形狀**:把寫檔改為原子寫入以防中斷留半截檔,測試全綠;上線後目標檔被讀取端開著之瞬間寫入,改名失敗拋錯——「就地覆寫時從不失敗」之處開始偶發錯誤,被誤當成權限或鎖檔問題排查;讀取端長時間持有之大檔則連續數輪失敗.

### 2.7 `npm --prefix <夾> init` 改寫的是當前目錄之 `package.json`

`--prefix` 對 `init` 無效(2026-12-04 本庫實測,npm 12.1.0:`npm --prefix <他夾> init -y` 改寫了當前目錄之 `package.json`,`<他夾>` 之檔未變;當前目錄沒有 `package.json` 時即在當前目錄新建,`<他夾>` 同樣不受影響).要建乾淨目錄(驗發布包、隔離安裝),**以寫檔建立** `<他夾>/package.json`(Write 工具或腳本寫 `{ "name": "…", "version": "0.0.1", "private": true }`),再 `npm --prefix <他夾> i <套件或 tarball 絕對路徑>`(同日實測:寫入 `<他夾>`,當前目錄不變);不以 `cd` 代替(全域設定 §8.1).**典型錯誤形狀**:為建乾淨目錄跑 `npm --prefix ./tmp/clean init -y`,專案自己之 `package.json` 被補上一批欄位,事後 `git status` 才發現.

### 2.8 `fs.readdirSync` 之次序:NTFS 依不分大小寫之碼位序,不等於 `sort()`

Windows(NTFS)上 `readdirSync`／`readdir` 回傳檔名之次序,等於各檔名 `toUpperCase()` 後之碼位序,不等於建立序,也不等於 `sort()`(本機實測,Node v24.22.1:建 `zeta`、`ADX_`、`ADXslope`、`b10`、`b2`、`Alpha`、`alpha2`、`甲`、`_x`、`a` 各一檔(副檔名皆 `.json`,下列省略),列舉得 `a`、`ADXslope`、`ADX_`、`Alpha`、`alpha2`、`b10`、`b2`、`zeta`、`_x`、`甲`,`sort()` 得 `ADX_`、`ADXslope`、`Alpha`、`_x`、`a`、…);他平台之次序未測、不保證.測試把列舉結果與 `sort()` 排好之期望做 `deepStrictEqual`,於檔名含大寫或底線時假紅.對策:兩側以同一比較函式排序後再比,或以集合比;產品行為若須有固定次序,在程式內明確排序,不靠列舉次序.**典型錯誤形狀**:夾具檔名全為小寫字母時全綠,換入含大寫與底線之檔名即紅,被誤判為產品缺陷.

### 2.9 改檔:不在指令列上以行內腳本寫檔

- **不以 `node -e`、`python -c` 寫檔或改檔**(全域設定 §8.1):要改多處者逐處以 Edit 改(或 `replace_all`);大量或依規則、確實要以程式改者,把腳本以 Write 寫成 `./tmp/` 下之 `.mjs` 再執行(使用者看得到腳本內容),用完刪除.讀取與統計之流式處理(`node x.mjs | grep -c`)照舊可用.
- **why**:行內腳本之字串須過 shell 與腳本語言兩層引號;bash 雙引號內之 `$` 與反引號先被 shell 展開(本庫實測:`$$` 成行程號、`$1` 與未設之變數成空字串、反引號內容當指令執行),離開碼仍為 0;替換之樣式沒配中也不報錯;改動亦不經 Edit 之差異呈現與檔案狀態追蹤.
- **典型錯誤形狀**:為一次改多處而以 `node -e "fs.writeFileSync(f, fs.readFileSync(f,'utf8').replace(/…/g,'…'))"` 改專案文件,使用者只看到一行 Bash、看不到差異.

### 2.10 `cd`、`cat` 系寫檔與 `grep -r` 之殷鑑(全域設定 §8.1、§8.2)

規則正文在全域設定,本節收其殷鑑.

- **典型錯誤形狀**:為了解壓一個套件 `cd ./tmp/xxx`,其後數條指令全部跳出確認;以 `cat > ./tmp/xxx.mjs << 'EOF'` 寫暫存腳本又跳確認,使用者反問[為何又要我確認].
- **`grep -r` 逾時**:資料型專案之 `_plot`,`_report`,`_selfStorage`,`_logs`,`_holes` 等目錄動輒數萬至數十萬檔,Bash `grep -r` 不知 `.gitignore` 而硬掃全樹,實測吃滿 120s timeout.
- **最易踩之誤區**:以為加了 `--include="*.mjs"` 就安全——**不是**.`--include` 只決定讀不讀內容,仍須走遍每個目錄並 stat 每個檔,瓶頸是檔案數量而非內容大小.**典型錯誤形狀**:同一輪連續吃滿 timeout 兩次,兩次都以為加了 `--include` 就沒事.

## 3. Windows / Git Bash 下 `taskkill` 與取 PID

- `taskkill /F /PID <pid>` 在 Git Bash 會失敗(bash 把 `/F` 當路徑).正確:`cmd //c "taskkill /F /PID <pid> /T"`(雙斜線避免 bash path 翻譯).取 PID:`netstat -ano | grep ":<port> " | grep LISTENING | awk '{print $5}' | head -1`.
- **取 PID 勿依賴 wmic**:Windows 11 已移除 wmic,靠 wmic 撈 PID 會回空輸出且不報錯(看似成功實未殺,程序續佔資源).改用 tasklist 取 PID 逐一 `taskkill /F /T`,殺後必回驗(見 §4).
- **Git Bash 之 `ps` 不可用來判 Windows 行程存亡**(以 `nohup node … &` 起 node 後本機實測):`ps aux` 有列該行程,但 `PID` 欄是 MSYS 之 PID(等於 `$!`)、`WINPID` 欄才是 Windows PID,`COMMAND` 欄只有 node 之路徑而無引數,故 `ps aux | grep <腳本名>` 零命中、`ps -p <Windows PID>` 只印表頭,易誤判「沒在跑」而重複起第二個.存亡改以 `tasklist /FI "PID eq <Windows PID>"`(Git Bash 內加 `MSYS_NO_PATHCONV=1`)、node 之 `process.kill(pid, 0)`,或工作自己寫下之 PID 檔／鎖檔判定,起第二個實例前先以此確認第一個之狀態.`nohup … &` 使工具呼叫立即回成功,不代表工作在跑或已結束;長工作之起法見 skill[role-handler-for-schedule-session].
- **要比對命令列或父行程**(`tasklist` 不給這兩項;判斷某個行程是誰起的、是不是自己起的)時,兩法擇一,先用不需 PowerShell 者:①以 `typeperf` 之 `\Process(*)` 計數器取 PID、父 PID、CPU 與已執行時間(同名行程之實例序號會改指他行程,依同列之 `ID Process` 對應),以 `cscript` 執行 VBScript 之 WMI 查詢取命令列(指令、腳本與注意見 `references/process-owner.md`);②PowerShell `Get-CimInstance Win32_Process`(避免 PowerShell:須先徵詢使用者,全域設定 §2.2).命令列可能含機密引數,只截前段,不整段貼入文件或回報.
- **node 起之子行程於父行程被結束後之存活**(Node v24.22.1、Windows 11 10.0.26300 實測,九種情形與條件見 [references/node-child-process.md](references/node-child-process.md) §6):父行程為 node 時,其**非 detached 之後代**於父行程被 `child.kill()` 或自行 `process.exit` 後隨即結束(後代為 `cmd.exe` 亦然);**detached 之後代**,與**非 node 寫成之父行程**(實測以 `cmd.exe` 為例)之後代,不隨之結束;Go 等其他語言寫成之父行程未測.機制為推論:node 行程持有一個 job object,其非 detached 後代被放入該 job,行程結束即全體終止(未讀 libuv 原始碼、未以 API 查 job 成員).
- **結束整棵樹**須在**父行程仍在時**執行 `taskkill /F /T /PID <父>`(自 node 以 `spawn('taskkill.exe', […])` 呼叫;在 Git Bash 內須寫 `cmd //c "taskkill /F /T /PID <父>"`;實測 detached 孫行程一併結束,離開碼 0).先 `child.kill()` 殺父、其後才 `taskkill /T` 無效:父已不在,`taskkill` 離開碼 128,孫行程於 1.5 秒觀察窗內仍存活.**以 node 假程序測「樹狀收尾」時,假程序再起之孫行程須 `detached: true`**:非 detached 之孫行程隨父行程之被殺而結束(實測表第 1 列對第 2 列),修前碼(只 `child.kill()`)亦綠,測試無鑑別力.殺後依 §4 回驗.
- 何時可主動 taskkill:專案`CLAUDE.md`明確授權或使用者明確要求,否則先回報.

## 4. 刪除 / 殺程序 / 重啟後必「回驗」成功(勿假設)

kill 與 rm 皆**不保證成功**,執行後必回頭驗證,不可假設已成功:

- **殺程序**:taskkill 後再 `netstat`/`tasklist` 確認該 PID **已消失,埠已釋放**.用埠號抓 PID 只殺得到「當下在監聽」者——卡住/未監聽之舊實例會漏殺.
- **停掉背景工作後,重起同一工作或同一測試前,以命令列確認前一次之子行程全部結束**(查法見 §3),不以日誌停止、進度檔或鎖之狀態判.**為何**:停法不同,波及範圍不同——只殺父行程時,detached 之後代與非 node 寫成之父行程之後代不隨之結束(§3);以 `nohup … &` 起而工具呼叫已返回者不屬任何背景任務,停任務不及於它.**典型錯誤形狀**:鎖已可回收、日誌已停,前一輪之子行程仍在跑,重起之同一測試與它寫同一檔、占同一埠而互相干擾.
- **刪檔/資料夾**:`rm -rf` 後以 `[ -d 夾 ]`/`ls` 確認**真的沒了**(rm 可能因鎖定/權限靜默失敗;Windows 下數萬檔以上之刪法見 §6).
- **Bash 內以變數組成刪除目標時一律寫 `"${VAR:?}"`**(含 `rm -f` 單檔):變數未設或為空時 Bash 報錯停止、不執行刪除;或改用字面之絕對路徑.不寫 `rm -rf "$T/$d"`——變數為空即展開成 `/` 或磁碟根,Claude Code 之內建安全檢查會攔下這類目標(須人工核准,非互動 session 等同失敗).例:`rm -rf "${T:?}/${d:?}"`.node 之 `fs.rmSync` 同理,刪除前先確認路徑非空且非磁碟根(§6(1) 之腳本已有此檢查).
- **刪除被外部程式開著之檔**(防毒、索引、檢視器):Windows 上刪除失敗,**錯誤碼隨 API 而異**——實測(環境與耗時見 [references/measurements.md](references/measurements.md) §2):`fs.unlinkSync` 與 `fs.promises.unlink` 得 `EBUSY`,`fs.rmSync(fp, { force: true })` 得 `EPERM`(檔仍在).**`rmSync` 失敗時有內層等待(`retryDelay` 預設 100 ms,`maxRetries: 0` 亦然)**——自行重試者須明傳 `maxRetries: 0, retryDelay: 0`,否則等待有兩個擁有者.故 `EPERM`、`EBUSY`(另 `EACCES`)**皆視為占用而有界重試**,只認 `EBUSY` 者在 Windows 上常從不重試.`force` 只吞「不存在」,照樣拋出.Node 文件稱 `rmSync` 之 `maxRetries`(預設 0)於非 recursive 時忽略,實作對單一檔案亦重試(實測成立,見 [references/measurements.md](references/measurements.md) §2)——**文件與實作不一致,不依賴**;刪除之重試改經專案或 wsemi 之統一包裝(占用類有界退避重試,總預算依外部程式之持有時間定;不存在視為成功;其餘碼立即失敗).以前綴(如 `_dl_`)清暫存檔者另防同名資料夾(`rmSync` 非 recursive 對資料夾得 `ERR_FS_EISDIR`).**模擬**:Node 一般 `openSync` 帶 `FILE_SHARE_DELETE`,持檔模擬不出占用(實測 `unlinkSync` 照樣成功),須以不共用旗標持檔,寫法見 skill[role-coder-for-test] §9.2〈被外部程式占用時之刪除、改名之測試〉.Windows 下對 memory-mapped 檔(如 LMDB `.mdb`)之 rm 會移除目錄名,但**行程仍持有舊檔映射**,存活之舊程序會無聲**續用舊資料**(假象「刪了,重建了」).
- **檔案刪除進行中,對同名路徑之操作**:Windows 上一個行程正在刪除某檔時,另一行程對同名路徑做 `unlink`、`link`、`stat` 等,可能回 `EPERM`(亦有 `EBUSY`)而非 `ENOENT`／`EEXIST`.實作鎖檔(建立與接手殘留鎖)者須把 `EPERM`、`EBUSY` 與 `EEXIST` **同視為占用而重試**(重試有上限與期限),不得直接拋出原生訊息(訊息含絕對路徑).實測:兩行程同步競爭同一殘留鎖檔時,`unlink` 會回 `EPERM`,對其重試後皆於上限內成功(`link` 之 `EPERM` 與全部之 `EBUSY` 本機未重現;`stat` 未測;回合數與次數見 [references/measurements.md](references/measurements.md) §2).鎖與標記之其餘設計規則見 skill[role-coder-for-validate] Step 6〈標記與鎖〉;鎖之測試須含此類並行接手之案,見 skill[role-coder-for-test] §9.2.
- **重啟服務**:健康檢查(如 `curl → 200`/ping)**無法分辨新舊實例**——存活之舊實例照樣回應,據此判定「重啟成功」是假陽性.通用判準是**確認新行程確實是當前提供服務者**:`netstat -ano`/`lsof -i` 查監聽該埠之 PID,須等於**你本次啟動的行程 PID**(或至少舊 PID 已消失,且出現一個新監聽 PID);並檢查新行程之輸出/log **無綁定失敗**(埠被占用類錯誤,各語言字樣不一,如 `EADDRINUSE`/`address already in use`/`bind: 已使用`).否則新實例常因埠被舊實例占用而**啟動即失敗退出**,舊實例續服務舊狀態(現象:「重啟了但狀態沒變/吃到舊快取」).服務專屬的「已啟動」log 字樣屬各專案細節,記於該專案設定而非此處.

## 5. 以 node 起 Chromium:啟動經 w-playwright;背景 Chrome 程序回收

**觸發**:以 node 起 Chromium 系瀏覽器(含一次性之截圖、繪圖、自檢腳本)→〈啟動〉;任何專案以 node 調用 chrome/chromium 背景繪圖或截圖(playwright、puppeteer、w-html2png 系),涉及常駐服務、排程重啟、或需清理 chrome 殘留時,另加〈成因〉以下之回收.

**啟動**:新寫或修改啟動 Chromium 系瀏覽器之程式,一律經自有套件 `w-playwright`(只是執行既有腳本者不逕自改寫,見其啟動未經 `w-playwright` 即回報).

- `import wpw from 'w-playwright'`,以 `wpw.launchChromium(…)`(持久設定檔用 `wpw.launchChromiumPersistent`)啟動;由自有套件代起者(如最新版 `w-html2png`,其內部即經 `w-playwright`)照該套件之介面.
- 取得套件:專案內 `npm i -D w-playwright`(安裝來源依全域設定 §5.1);技能根亦明列此套件,不屬專案之一次性腳本可自技能根載入(`createRequire(path.join(os.homedir(), '.claude/skills/noop.js'))('w-playwright')`),不必為它改專案之 `package.json`.
- 受管瀏覽器缺檔(`E_BROWSER_MISSING`)時,以 `await wpw.ensureChromium()`(headless shell;完整 Chromium 加 `{ kind: 'chromium' }`)或啟動選項 `autoInstall: true` 取得.
- 不直接用 `playwright`／`playwright-core`;不用 `npx playwright install`(依賴樹中他版被提升時,下載到不同版本之瀏覽器);不以 `executablePath` 指向他版之受管瀏覽器.離線機器與其他啟動選項依該套件 README.
- 理由(依該套件 README,本技能未重現):Windows 上 Chromium 153 起,每啟動一個瀏覽器根行程即以無效密碼替目前使用者呼叫一次 `LogonUser`,次數達本機鎖定原則即鎖帳號;`w-playwright` 於每次啟動加守門參數(有頭模式該 README 列為未驗).不帶守門參數時,預設無頭之 headless shell 本即不觸發,改為有頭、完整 Chromium 或真 Chrome 即會.
- **典型錯誤形狀**:寫一次性之截圖腳本時直接載入某處既有之 `playwright-core`,其版次所配之瀏覽器本機未安裝,改以 `executablePath` 指向他版瀏覽器而通過——能跑,但未經守門,且以非該版所配之瀏覽器執行.

**成因**:Windows 上 playwright 以 non-detached spawn 瀏覽器且不用 Job Object,清理只掛在 node 的 exit/signal handler——node 被 **TerminateProcess**(`taskkill /F`、崩潰、OOM)時 handler 全不執行,chrome 整樹孤兒化,服務自動重啟則逐次疊加.`--remote-debugging-pipe` 斷線自關是**盡力而為非保證**(重載/卡頓機器實測不會自關),不能當防線;上游無解也不會修,須自建回收.

**映像名隨啟動通道而異**(2026-11-28 本庫實測,經 `w-playwright` 1.0.7 無頭啟動,以 WMI 查啟動行程之子孫;根行程與其子行程同一映像):

| 啟動選項 | 映像名 | 執行檔位置 |
|---|---|---|
| 未給 `channel`(預設無頭) | `chrome-headless-shell.exe` | Playwright 瀏覽器資料夾(Windows 預設 `%LOCALAPPDATA%\ms-playwright\`)內之 `chromium_headless_shell-<版次>` |
| `channel: 'chromium'` | `chrome.exe` | 同資料夾內之 `chromium-<版次>` |
| `channel: 'chrome'`(含持久設定檔) | `chrome.exe` | 系統安裝之 Google Chrome,與使用者日常瀏覽器同一執行檔 |

故回收之查詢**兩種映像名都要查**:只查 `chrome.exe` 時,預設無頭啟動者一筆也查不到(實測).Edge 通道(`msedge`)之映像名本次未實測,用之者另行查明.

**回收三層**:①**啟動自掃**——常駐服務埠綁定成功後(證明無其他實例服役),查 `chrome.exe` 與 `chrome-headless-shell.exe` 之 ExecutablePath(**限定自家瀏覽器路徑**,避免誤殺使用者瀏覽器)且**父行程已死**者,樹狀殺(`w-process-status`(已對 1.0.73 核對,2026-11-30)之 `WProcessStatus(映像名)` 各項含 `exe`、`ppid`、`parentAlive`;依其 README,只有 `parentAlive === false` 可視為父死,`null` 不算);系統 Chrome(`channel: 'chrome'`)即使用者日常瀏覽器之執行檔,只憑路徑與父死會殺到使用者的瀏覽器,另須核對命令列(取法見 §3)含本服務專屬之 `--user-data-dir`(以 `launchChromiumPersistent` 指定專屬目錄者可得),分不出歸屬者回報不殺;受管瀏覽器資料夾亦為同一使用者之各專案共用,同機另有經 Playwright 啟動者時同樣以命令列區分(`--remote-debugging-pipe` 為經 Playwright 啟動者共有,不能區分彼此);②**看門狗掃已停止(stopped)之瀏覽器**——卡死者用一般枚舉或年齡判準看不出來,須以 `WProcessStatus('chrome.exe')` 與 `WProcessStatus('chrome-headless-shell.exe')` 查 `status==='stopped'` 才找得到,交叉自家路徑(系統 Chrome 同①另核對命令列)後樹狀殺;③**關閉走 tree-kill**——用 `wsemi` 之 `execProcessKillPid`(Windows 內部即 `taskkill /pid X /T /F`),**不可用 `child.kill()`**(Windows 下等同 TerminateProcess 且只殺 node 本身).

**鐵則**:①殺 chrome 必殺 root 帶 `/T`,逐個殺 renderer 無效(孤兒主程序會立即補生);②判準用[歸屬(父死)+健康(stopped)],**絕不用年齡**——常駐瀏覽器持續有請求時合法活數天,年齡判準會週期性處決健康現任;③`HandleCount=0` 之終止中卡死殭屍任何工具都殺不掉(回報[查無執行中實例]),屬 OS 層狀態,殺掉 root 後不增生即可接受,重開機歸零.

**測試或探測中使系統安裝之 Chrome／Edge 找不到**(套件之測試會以 `channel: 'chrome'`／`'msedge'` 啟動,而該次不得起安裝版):以 `NODE_OPTIONS=--import=<預載模組之 file URL>` 預載,於模組內①**先**定住受管瀏覽器夾:`process.env.PLAYWRIGHT_BROWSERS_PATH` 未設者設為原 `%LOCALAPPDATA%\ms-playwright`(已設者不覆寫——子行程再載入本模組時 `LOCALAPPDATA` 已是假值),否則受管之 headless shell 也跟著找不到、甚至改往假路徑下載;②再把 `LOCALAPPDATA`、`PROGRAMFILES`、`PROGRAMFILES(X86)`、`ProgramW6432`、`HOMEDRIVE` 指向不存在之處(`playwright-core` 與 `w-playwright` 找系統瀏覽器之路徑取自 `LOCALAPPDATA`、`PROGRAMFILES`、`PROGRAMFILES(X86)`、`HOMEDRIVE`).陷阱(2026-12-04 本庫實測):**`ProgramW6432` 必須一併指定**——64 位元 Windows 起子行程時以它覆寫 `PROGRAMFILES`:只改其餘四者時,子行程之 `findSystemChrome` 仍找到系統 Chrome,一併指假才回空;`HOMEDRIVE` 要給假值,不給(刪除)則子行程會被補回真值.npm 之預設快取亦在 `%LOCALAPPDATA%` 下,測試內會起 `npm` 者同法於①定住 `npm_config_cache`.開跑前確認:`w-playwright` 之 `findSystemChrome({ channel: 'chrome' })` 與 `{ channel: 'msedge' }` 皆回空,而受管瀏覽器仍找得到.此法只擋「依路徑找執行檔」,明給 `executablePath` 者不受影響,守門另以執行期攔截(skill[role-coder-for-test] §5.4).派工要求跑這類套件之 `npm test` 時,任務書寫明擋法.**典型錯誤形狀**:改前全套未加防護即開跑,啟動了安裝版 Chrome;或只把 `PROGRAMFILES` 指到假目錄,子行程仍看到真路徑.

## 6. Windows 大量檔案操作(robocopy)、目錄連結與離開碼判讀

**觸發**:Windows 下刪除或複製大量檔案(數萬以上),刪除可能含目錄連結(junction/symlink)之目錄(含清 `./tmp/`),以 robocopy 部署/覆蓋目錄,或判讀 Windows 指令之離開碼時.

### (1) 大量刪檔:robocopy 鏡像空目錄清空,再刪空目錄

**不用檔案總管或 `Remove-Item -Recurse` 刪大量檔案**.檔案總管會先在記憶體建完整項目清單(數百萬筆約佔 3 GB),按[取消]後卡在[正在取消]且速度歸零、無法中止,只能結束 explorer.exe.**典型錯誤形狀**:以檔案總管刪一個數百萬小檔之資料目錄,取消不了也刪不完.

兩法擇一,先用不需 PowerShell 者:①以 node 起 robocopy(下列腳本,在專案根執行;目標內有目錄連結時只列出不刪,依下段拆除後再跑;2026-11-28 本庫以夾具實跑);②PowerShell(避免 PowerShell:須先徵詢使用者,全域設定 §2.2).

```js
//用法: node rm-large.mjs <目標目錄>
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'

let target = path.resolve(process.argv[2] ?? '')
if (!process.argv[2] || target === path.parse(target).root || !fs.lstatSync(target).isDirectory()) {
    throw new Error('引數須為既有目錄(不可為磁碟根或目錄連結)')
}
if (fs.realpathSync.native(target).toLowerCase() !== target.toLowerCase()) { //路徑中段之目錄連結(lstat 只看最後一層)
    throw new Error('目標路徑經過目錄連結(或別名路徑), 實際位置與指定者不同; 確認後改指定實際路徑')
}
let tmpDir = path.resolve('./tmp')
let rel = path.relative(target, tmpDir)
if (rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel)) { //rel 為 '' 或不以 .. 起首, 即 ./tmp 在目標之內或就是目標
    throw new Error('目標不可為工作目錄之 ./tmp 或其上層(空目錄建在其中); 清 ./tmp 時逐一以其子目錄為目標')
}
//不跟進連結地列出目標內之目錄連結(robocopy /MIR 會穿過連結, 刪到目標外之內容)
let links = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    let p = path.join(d, e.name)
    return e.isSymbolicLink() ? [p] : (e.isDirectory() ? links(p) : [])
})
let found = links(target)
if (found.length > 0) {
    throw new Error(`目標內有連結, 先逐一拆除:\n${found.join('\n')}`)
}
fs.mkdirSync(tmpDir, { recursive: true })
let empty = fs.mkdtempSync(path.join(tmpDir, '__empty__'))
let r = spawnSync('robocopy', [empty, target, '/MIR', '/MT:32', '/NFL', '/NDL', '/NJH', '/NJS', '/NC', '/NS', '/NP', '/R:0', '/W:0'], { windowsHide: true, stdio: 'ignore' })
fs.rmdirSync(empty)
if (r.error || r.status >= 8) {
    throw new Error(`robocopy 失敗(status=${r.status} ${r.error?.code ?? ''})`)
}
fs.rmSync(target, { recursive: true, force: true })
if (fs.existsSync(target)) {
    throw new Error(`仍存在: ${target}`)
}
console.log(`已刪除: ${target}`)
```

```powershell
# PowerShell 法(須先徵詢);不檢查目錄連結,執行前先依下段列出並拆除
$empty = '<專案根>\tmp\__empty__'
New-Item -ItemType Directory -Force $empty | Out-Null
$rcArgs = @('/MIR','/MT:32','/NFL','/NDL','/NJH','/NJS','/NC','/NS','/NP','/R:0','/W:0')
& robocopy $empty $target @rcArgs | Out-Null
# 另一道指令(見(2)): 刪除已清空之目錄
Remove-Item -LiteralPath $target -Recurse -Force -Confirm:$false
```

`/MT:32` 多執行緒;`/NJH /NJS /NC /NS /NP` 減少表頭、摘要、類別、大小與進度之輸出,但 **`/MIR` 清除目標端多出之檔與資料夾時,`/NFL /NDL` 仍逐筆印出被刪之路徑(每檔、每夾一列,數百萬檔約數百 MB;3 檔 2 夾之夾具實測 5 列)**——由程式呼叫一律不收進記憶體:node 用 `stdio: 'ignore'`(要留錯誤時把 stdout 導向檔案,如 `stdio: ['ignore', fd, fd]`,事後掃檔內之 `ERROR` 列),PowerShell 用 `| Out-Null`;不以 `maxBuffer` 收(超過即 `ENOBUFS` 並中止 robocopy,只刪一部分;呼叫端只看離開碼 0～7 而不處理 `r.error` 者還會誤判成功).`/R:0 /W:0` 失敗不重試.**耗時取決於檔案數而非容量**(實測數百萬小檔約1小時,單檔大之 85 GB 約2分鐘).刪後依 §4 回驗.

**目標內有目錄連結時,先拆連結再刪,不可直接用此法**:robocopy 鏡像會穿過 junction,把連結目標(他處之真實目錄)之內容一併刪光,加 `/XJ`、`/XJD` 亦同(實測 4 次皆然).動手前先以**不跟進連結**之方式列出連結——node 遞迴 `readdirSync(d, { withFileTypes: true })`,以 Dirent 之 `isSymbolicLink()` 判定,遇連結不往下走(上列腳本即此法);**不用 `lstatSync().isSymbolicLink()`**:指向磁碟區 GUID 路徑(`\\?\Volume{…}\…`)之掛載點型 junction 不需系統管理員即可建立,Node 24 之 `lstat` 把它判為一般資料夾,照 lstat 列會漏掉它(2026-11-29 實測);要再確認時以 `fs.realpathSync.native(p)` 與 `path.resolve(p)` 比對,不同即為連結或經連結;拆除用 `fs.rmdirSync(p)`(只拆連結);**不可用 `dir /AL /S`**,它同樣穿過連結,會列出連結目標內部之連結,照該清單拆會拆到原專案——逐一以 `rmdir <連結>`(目錄連結;Git Bash 內寫 `cmd //c rmdir <連結>`,只拆連結、不動目標)或刪除連結檔本身拆除,回驗連結目標完好,再刪.Git Bash `rm -rf` 與 node `fs.rmSync(..., { recursive: true })` 實測不穿過 junction,但不以此為由略過先拆.清 `./tmp/`(或遞迴刪除任何目錄)前一律先做此檢查(如臨時副本之 `node_modules` 連回原專案).**典型錯誤形狀**:臨時副本之 `node_modules` 以 junction 連回原專案,結案時以鏡像空目錄法清 `./tmp`,原專案之 `node_modules` 被清空.

### (2) robocopy 與 Remove-Item 不可寫在同一道指令

Claude Code 之安全掃描會把同一指令內 robocopy 之參數(`/MIR`,`/E`)誤判為 `Remove-Item` 之目標路徑而攔截(`Remove-Item on system path '/MIR' is blocked.`;偶發,同一寫法有時可過).兩者一律分成兩道指令執行,且 robocopy 參數以陣列(`@rcArgs`)傳遞.

### (3) 覆蓋部署用 `/E`,`/MIR` 只用於[目標須與來源完全一致]

`/E` 為疊加複製;`/MIR` 會**刪除目標端多出之檔案**.目標目錄同時放有資料(程式碼與資料目錄並存之專案根、使用者上傳區)時以 `/MIR` 部署,等同刪光資料.`/MIR` 只用於鏡像空目錄清空((1))或確定要整個取代之子目錄.

### (4) 離開碼非 0 不代表失敗,須依各指令之語意判讀

| 指令 | 回傳 | 判讀 |
|---|---|---|
| `robocopy` | **0~7 皆為正常** | 1=有複製,2=目標有多餘檔案(`/MIR` 清空時之常見值),3=1+2;**≥8 才是錯誤**,寫 `if ($LASTEXITCODE -ge 8) { 失敗 }`,不可用 `-ne 0` |
| `findstr` | 無符合時回 1 | 例:查埠占用查無結果 |
| PowerShell cmdlet 搭 `-ErrorAction SilentlyContinue` | 仍可能使工具回報 exit 1 | 須真正忽略時用 `try { … -ErrorAction Stop } catch {}` |

判定成敗看實際輸出與產物,不只看離開碼.

## 7. 以 node 起子行程:隱藏視窗、啟動失敗之判讀、環境變數之繼承、背景計算變慢

四件事:背景行程再起之子行程會跳視窗(§7.1);子行程起不來而只得到 `spawn UNKNOWN`(§7.2);使用者於 session 啟動後才改之環境變數子行程讀不到(§7.3,機制對本 session 之一切行程皆然,實測含 Git Bash 與 `cmd`,列於此是因 node 起子行程時可於 `env` 補值);長時間背景計算比預期慢——無視窗之行程在混合架構 CPU 上被排到節能核心,或程式自帶之節流因整機負載偏高而暫停(§7.4).§7.2、§7.3 之細節與實測紀錄見 `references/node-child-process.md`,§7.4 成因一見 `references/power-throttling.md`.

### 7.1 背景行程再起之子行程一律隱藏視窗

**觸發**:撰寫或修改會以背景方式執行(detached、`nohup`、排程、常駐服務)之腳本,且該腳本會再起子行程(`child_process` 全家:`spawn`、`spawnSync`、`exec`、`execSync`、`execFile`、`execFileSync`、`fork`)時.

- **盤點以 `child_process` 全家為準**:以只含 `spawn`／`spawnSync` 之式盤點會漏掉 `execSync`、`execFileSync` 等而低估站點數;盤點式須排除 `RegExp.prototype.exec`(`re.exec(...)`)與註解,並附防空集合之斷言(盤到 0 處即視為盤點式壞掉).

- **鐵則**:Windows 上,以 detached 起之 node 行程沒有主控台;它再起之每個子行程若未設 `windowsHide: true`,系統即為該子行程開一個新的終端機視窗(Windows 11 預設為 Windows Terminal,標題為該執行檔之路徑),每起一次跳一次,干擾正在使用機器之人.故凡可能在背景執行之腳本,其**每一處**起子行程之呼叫皆設 `windowsHide: true`,不論子行程是否會再起孫行程;起背景行程本身亦同.
- 只把最外層行程設 `windowsHide` 不夠:隱藏的是它自己的視窗,不會傳給它再起之子行程.有主控台之子行程(如經 `powershell`、`cmd` 起者)之孫行程沿用其(隱藏之)主控台,不另開視窗;沒有主控台者才會跳.
- **驗收**:背景行程跑起來後查無新出現之 `WindowsTerminal`／`cmd`／`conhost`／`node` 視窗,且在其起子行程之時點過後再查一次.兩法擇一,先用不需 PowerShell 者:①`tasklist /v`:起背景行程前先取一份基準,其後以 PID 對基準,找上列映像名中新出現且末欄(視窗標題)不是佔位字之列(基準已有者不算;部分常駐行程本就列有標題);②PowerShell `Get-Process | Where-Object { $_.MainWindowHandle -ne 0 }`(避免 PowerShell:須先徵詢使用者,全域設定 §2.2).①之指令(Git Bash;輸出為 cp950,只印上列映像名;含帳號名與視窗標題,不整段貼入文件或回報):

```bash
MSYS_NO_PATHCONV=1 tasklist /v /fo csv /nh | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0)).split(/\r?\n/).filter((s) => /^\"(WindowsTerminal|cmd|conhost|node)\.exe\"/i.test(s)).join('\n')"
```

  2026-11-28 本庫實測(中文版 Windows):無視窗者之標題欄為「不適用」(他語系未測);隱藏起之背景 node 與其子行程(`cmd`、`conhost`、`ping`)皆為「不適用」,使用中之應用程式列有標題;一次約 11 秒(254 個行程).**真的跳出視窗時①能否查出,未以實際跳窗驗**;每個行程只列一個標題,終端機程式原已在執行時,新開之視窗可能併入其既有行程而不產生新列(推論,未實測),故①查無新列只能排除「新行程帶出視窗」,另以上列盤點確認每一處呼叫皆設 `windowsHide`.
- **典型錯誤形狀**:跟跑測試之背景行程以 `spawnSync` 起測試執行器而未設 `windowsHide`,每輪測試即跳出標題為 `node.exe` 之終端機視窗;由前景 shell 起時有主控台而看不出來,改為 detached 起之後才發作.

### 7.2 起不來:`spawn UNKNOWN` 等啟動失敗之判讀

**觸發**:node 起外部程式(`spawn`、`execFile` 等)失敗,尤其 `Error: spawn UNKNOWN`(`code: 'UNKNOWN'`、`errno: -4094`).

- **表現**(Node v24.22.1 實測):`UNKNOWN` 由 `spawn`、`execFile` **同步拋出**,`child.on('error')` 接不到,須 `try/catch`;`spawnSync`、`execFileSync` 之 `error.code` 同為 `UNKNOWN`;`exec`、`execSync` 經 `cmd` 起,不出現 `UNKNOWN`,得離開碼 1 與 cmd 之 stderr 訊息.`UNKNOWN` 不帶原因,易被誤判為權限、路徑或防毒而往錯方向排查.它表示起動時 Windows 回了 libuv 無對應名稱之錯誤碼(推論);實測缺並存組件時該碼為 14001.
- **判讀順序**(1、2 最便宜,先做;以下為中文版 Windows 實測,第 2、3 步之輸出為 cp950,在 Bash 工具內直接看會亂碼,故指令尾端接 `node -p` 解碼):
  1. **先看 `code`**:`ENOENT` 查路徑;`EACCES` 先查 manifest 是否要求提權(實測:manifest 為 `requireAdministrator` 而本 session 未提權時,以 `'error'` 事件回 `EACCES`、Win32 碼 740,**不是** `UNKNOWN`;其他成因之 `EACCES` 未測);`UNKNOWN` 往下.
  2. **以 `cmd` 起同一支 exe 取系統訊息**:`cmd //c "C:\路徑\x.exe" 2>&1 | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))"`(Git Bash,exe 路徑用反斜線;訊息在 stderr,故加 `2>&1`).並存組態錯誤時為「因為應用程式的並列設定不正確…請…使用命令列工具 sxstrace.exe」.
  3. **查 SideBySide 事件**:`MSYS_NO_PATHCONV=1 wevtutil qe Application /q:"*[System[Provider[@Name='SideBySide']]]" /c:3 /rd:true /f:text | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))"`.缺並存組件時有事件 ID 33,內文直接列出缺少之組件名、架構、版本(例:`找不到依存組合 Microsoft.VC80.MFC,processorArchitecture="amd64",…,version="8.0.50727.4053"`).事件記錄之通用查法(時間窗以 UTC 計、編碼、欄位抽取)見 §9.
  4. **核對 exe 與系統**(第 3 步無事件、或要交叉核對時):`file <exe>` 看 PE 架構(`x86-64` 或 `Intel i386`);內嵌 manifest 之相依組件以 `references/node-child-process.md` §3 之腳本列出;`ls -d /c/Windows/WinSxS/amd64_microsoft.vc80.mfc*`(換成缺少之組件名;32 位元 exe 用 `x86_` 前綴)無輸出,即本機沒有該並存組件.
  5. **缺執行階段**(例:舊版 MFC 程式缺 VC80 之 MFC):**回報使用者安裝對應之可轉散發套件**;屬系統層安裝,agent 不自行下載安裝.
- **典型錯誤形狀**(使用端提案所述):見 `spawn UNKNOWN` 即逐項排除相容性設定、提權、檔案來源標記,最後才讀 exe 之內嵌 manifest 而發現缺並存組件;同一支 exe 在使用者安裝該執行階段後,同一指令即正常.

### 7.3 子行程之環境變數:session 啟動後才設者不繼承

**觸發**:使用者表示剛新增或修改過系統或使用者環境變數;或外部程式之行為像沒讀到設定(找不到安裝目錄、字型、授權檔)而使用者說已設好.

- **機制**(實測):子行程之環境於建立時自父行程複製,不會重讀登錄檔.於 session 啟動後才以 `setx` 或寫入 `HKCU\Environment` 之變數,本 session 之 Git Bash、node(`process.env.NAME` 為 `undefined`)、`cmd` 子行程、node 所起之子行程都讀不到,而 `reg query` 有值.系統層(`HKLM`)同一機制,但未獨立重現(寫入須系統管理員權限).
- **判讀**:比對 `process.env` 與登錄檔——`node -p "process.env.NAME"`;`MSYS_NO_PATHCONV=1 reg query "HKCU\Environment" /v NAME`;`MSYS_NO_PATHCONV=1 reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v NAME`(Git Bash 不加前綴時 `/v` 被改寫,實測回「語法不正確」,見 §2.3).登錄檔有而 `process.env` 無,即本 session 未繼承,不是使用者沒設;不能據此判為安裝不完整(變數補上後仍失敗,才往別處查).
- **處置**(二擇一,回報中寫明採何者):①於起子行程之 `env` 補同值(`{ ...process.env, NAME: 值 }`,值自登錄檔讀;實測 node 與 `cmd` 子行程皆讀得到;讀登錄檔之寫法見 `references/node-child-process.md` §4),並在程式內註明理由(該變數於 session 啟動後才設);②請使用者重開 agent 之宿主程式,新 session 才會繼承(依繼承機制之推論,未實測).
- **典型錯誤形狀**(使用端提案所述):使用者表示已在系統設好、agent 實跑仍失敗,雙方各以為對方有誤,往「安裝不完整」方向查.

### 7.4 長時間背景計算比預期慢:節能排程、程式自帶之節流

**觸發**:長時間背景計算(多工作者)速率低於預期或低於試跑之外推.

**判讀順序**(依序做;第 1 步見因整機負載逾上限而持續暫停者屬成因二,仍做第 3 步查負載來源;因他故暫停者〔如外部服務限流、配額〕依其紀錄另查):

1. **先讀該程式自己之節流或暫停紀錄**(狀態檔、日誌;有資源閘門、併發上限或退避者,看暫停次數是否持續增加、暫停占多少時間).
2. **看各邏輯處理器之負載**而非整機讀數,兩法擇一,先用不需 PowerShell 者:①`typeperf "\Processor(*)\% Processor Time" -sc 3`(Git Bash 內前置 `MSYS_NO_PATHCONV=1`);②Windows PowerShell 5.1 之 `(Get-Counter '\Processor(*)\% Processor Time').CounterSamples`(避免 PowerShell:須先徵詢使用者,全域設定 §2.2).兩者於本機實測可列出各邏輯處理器.一組邏輯處理器(混合架構上為節能核心)滿載、另一組(效能核心)閒置,即成因一;整機讀數低不代表有餘裕,因此再加工作者只會更擠.
3. **整機負載偏高者查來源與歸屬**:哪些行程在佔用、是誰起的(父行程與命令列之取法見 §3).

**成因一:無視窗之行程被排到節能核心**.條件:Windows 11、混合架構 CPU(效能核心與節能核心並存)上,以脫離式(detached)起之無視窗 node 行程做長時間計算(多工作者),而全機 CPU 讀數不高.判讀指令、API 實測與結構見 `references/power-throttling.md`.

- **現象**(使用端提案之觀察,來歷見 [references/measurements.md](references/measurements.md) §4;本機**未實測**——本機無節能核心之區分,見 [references/power-throttling.md](references/power-throttling.md) §1):無視窗之背景行程被系統判為背景工作(節能排程,power throttling),其執行緒全數排到節能核心——各邏輯處理器之負載為節能核心滿載、效能核心幾乎閒置;工作者數多於節能核心數時擠在一起,速率降為少量工作者試跑時之約三分之一;全機 CPU 讀數只約 30%,看似有餘裕.
- **解除之原理**:對該行程呼叫 `SetProcessInformation` 之 `ProcessPowerThrottling`(資訊類別 4),`ControlMask = PROCESS_POWER_THROTTLING_EXECUTION_SPEED(0x1)`、`StateMask = 0`,由行程自管並關閉其節能排程.**只影響該行程之排程**,不改系統設定、不改計算結果,行程結束即失效.工作者為行程內之執行緒者設定該行程即可;工作者為子行程者須涵蓋整個行程樹(子行程之建立時間須晚於父行程,以防 PID 重用).實測:設定回成功、回讀值相符(細節見 [references/power-throttling.md](references/power-throttling.md) §3);對排程之實際效果(由節能核心移到效能核心、速率回升)**未驗**.
- **是否採用由專案決定**:解除會提高對前景操作之負載;採用者於專案文件記明「起跑後須掛此設定」.本技能不附範例程式,依上列原理與 `references/power-throttling.md` 自寫.

**成因二:程式自帶之節流因整機負載逾上限而暫停**(資源閘門、併發上限、退避).表現:整機 CPU 讀數高,該程式之行程於暫停期間 CPU 近 0,其紀錄之暫停次數持續增加.處置原則:

- 非自己起之行程不動(不終止、不暫停、不改其優先權).
- 資源上限屬使用者或專案之設定,不自行調高.
- 估時以「負載回落後尚需之可用時間」表達(即不含暫停之有效執行時間;何時回落未知者不給完成時刻),不以被暫停期間之速率外推成確定之完成時刻.
- **典型錯誤形狀**(使用端提案之實遇):看各邏輯處理器負載平均即記為「非節能排程」而停止查因,並以當時速率外推完成時刻回報;實為程式自帶之資源閘門因他項工作使整機超過上限而反覆暫停,暫停次數早已記在其狀態檔.

**估時(兩成因皆適用)**:以試跑外推長跑時間者,試跑之工作者數與行程形態(脫離式、無視窗、同樣之行程樹)須與長跑相同;不同形態之外推可低估數倍.

## 8. 量目錄大小:robocopy 列舉模式(`/L`),不用 Git Bash 之 `du`

**觸發**:Windows 上量目錄之總位元組數或檔案數,目標可能含數萬檔(各類紀錄與快取目錄、`npm-cache`、`node_modules`、使用者目錄、`C:\ProgramData` 等).

**why**:Git Bash 之 `du` 逐檔處理,兩萬檔級之目錄即逾 115 秒;robocopy `/L`(只列舉、不複製)量同一目錄只要數秒(對照表見 [references/measurements.md](references/measurements.md) §3).原因**推測**為 `du` 對每個檔案各做一次 stat、robocopy 直接取列舉結果之大小,**未實測驗證**.

實測對照(一台 Windows 11 機器):兩萬檔級目錄 `du -sh` 逾 115 秒對 robocopy `/L` 約 4 秒,小目錄兩者皆數秒內;逐項數字見 [references/measurements.md](references/measurements.md) §3.

**指令**(Git Bash 內一行,須前置 `MSYS_NO_PATHCONV=1`):

```bash
MSYS_NO_PATHCONV=1 robocopy "<目錄>" "<不存在之目的路徑>" /L /S /XJ /R:0 /W:0 /NFL /NDL /NJH /NC /NS /NP /BYTES
```

- `/L` 只列舉不複製;目的路徑用不存在者(如 `./tmp/__null__`),實測不會被建立(量後以 `ls` 確認),目的路徑之磁碟機不存在亦照常列舉.`/S` 含子目錄.
- `/NFL /NDL /NJH` 不輸出檔名、目錄名與標頭,只留摘要表(不印檔名,盤查紀錄目錄時不碰內容);`/NC /NS /NP` 不輸出類別、大小與進度;`/R:0 /W:0` 失敗不重試不等待;`/BYTES` 以完整整數輸出位元組(實測無千分位).
- `/XJ` 跳過 junction.實測(夾具:目錄內放指向他處之 junction):不加時連結目標之內容被重複計入(30 對 10 位元組),加了跳過,目錄列之「略過」為 1.**目錄符號連結(`mklink /D`)未測**(本機無權限建立),不保證被 `/XJ` 跳過.
- `MSYS_NO_PATHCONV=1`:實測 Git Bash 不加時 `/L`、`/S` 等旗標被當路徑改寫,robocopy 印出橫幅並以離開碼 16 結束、無摘要表(機制見 §2.3).由 node `spawn` 以參數陣列呼叫則無此問題,並依 §7.1 設 `windowsHide: true`.路徑用 `C:/x` 或 `C:\x` 皆可.

**解析摘要表:依列序與欄序,不依標籤**.中文 Windows 實測摘要表為(標籤隨語系而異,其他語系未逐一實測):

```
                  總計       已複製        略過        不符        失敗        額外
      目錄 :         2         1         1         0         0         0
      檔案 :         1         1         0         0         0         0
     位元組 :        10        10         0         0         0         0
      時間 :   0:00:00   0:00:00                       0:00:00   0:00:00
   已結束 : 2026年11月13日 11:40:26
```

- 列序為目錄,檔案,位元組(之後為時間與結束時刻);欄序為總計,複製,跳過,不符,失敗,額外.**總位元組＝位元組列第 1 欄,檔案數＝檔案列第 1 欄,無權限而未列舉之目錄數＝目錄列第 5 欄(失敗)**.
- 數字可為負:實測 `C:\ProgramData` 之位元組列「略過」欄為 -5(原因未查),解析須容許 `-`,否則該列被丟棄而只剩兩列.
- 輸出為 ANSI 碼頁(中文 Windows 為 cp950),只取數字時以 `latin1` 解碼即可,不依賴碼頁.
- 範例(已於夾具、套件快取目錄與 `C:\ProgramData` 實跑):

```js
import { spawn } from 'child_process'

let dirSize = (src, dst = './tmp/__null__') => new Promise((resolve, reject) => {
    let args = [src, dst, '/L', '/S', '/XJ', '/R:0', '/W:0', '/NFL', '/NDL', '/NJH', '/NC', '/NS', '/NP', '/BYTES']
    let p = spawn('robocopy', args, { windowsHide: true })
    let bufs = []
    p.stdout.on('data', (b) => bufs.push(b))
    p.on('error', reject)
    p.on('close', (code) => {
        //取「冒號後接六個整數」之三列(目錄,檔案,位元組);標籤不看
        let rows = Buffer.concat(bufs).toString('latin1').split(/\r?\n/)
            .map((s) => /:((?:[ \t]+-?\d+){6})[ \t]*$/.exec(s))
            .filter(Boolean)
            .map((m) => m[1].trim().split(/[ \t]+/).map(Number))
        if (rows.length !== 3) {
            reject(new Error(`摘要表解析失敗(離開碼 ${code})`))
            return
        }
        let [d, f, b] = rows
        resolve({ bytes: b[0], files: f[0], failedDirs: d[4], failedFiles: f[4], exitCode: code })
    })
})
```

**失敗欄與離開碼**:
- 失敗 >0 表示該數目之目錄無權限列舉,其內容未計入,**總位元組偏低**,回報時須一併列出並註明[至少].實測:失敗欄與以 node 遞迴 `readdirSync` 列舉同一目錄得之 `EPERM` 目錄數相同(數字見 [references/measurements.md](references/measurements.md) §3).離開碼 ≥8 時摘要表仍照常輸出,與 §6(4) 之判讀一致.
- `/L` 模式下 stdout **不含逐筆錯誤行**(實測 0 行含 `0x000000nn`,目錄列之類別亦無失敗標記),只能得知數量;要定位哪些目錄失敗時改以 node 遞迴 `readdirSync` 並攔例外.
- 來源不存在時離開碼 16、無摘要表,解析須對[找不到三列]報錯,不可回 0.

**與 `du` 數字之差異**:robocopy 之位元組為檔案內容之實際大小;`du` 本機實測皆較大,**推測**為磁碟配置大小,未另行驗證.兩者不可混比,量測結果註明用哪一種.

**何時仍可用 `du`**:跨平台之腳本(Linux/macOS 一律 `du`);Windows 上約千檔以內之小目錄(實測 466 檔 3.8 秒),仍加 `timeout`.萬檔以上一律 robocopy;預估逾 2 分鐘者(如整顆磁碟)依全域設定 §8.5 背景執行.量一批子目錄時逐一量即可(單一目錄實測 1~65 秒);並行 robocopy 未實測,勿同時起多支掃整顆磁碟.

**典型錯誤形狀**:①以 `du` 量套件快取或使用者目錄,等到逾時(實測兩萬檔級即逾 115 秒)才改法;②只取位元組列而不看失敗欄,把無權限而偏低之數字當總量;③依中文標籤比對摘要表,換語系即失效;④解析正則不容許負號,位元組列被丟棄而只剩兩列;⑤從 Git Bash 呼叫未加 `MSYS_NO_PATHCONV=1`,得到橫幅與離開碼 16 而無摘要表.

## 9. 查 Windows 事件記錄:wevtutil,不用 PowerShell

**觸發**:查當機、藍屏、異常關機、服務或驅動錯誤之原因;要依時間窗、等級、來源篩選事件或抽欄位.

**原則**:以 Git Bash ＋ `wevtutil qe`(旗標前加 `MSYS_NO_PATHCONV=1`)查,不改用 `Get-WinEvent`(全域設定 §2.2).**必記三點**(實測,中文版 Windows、UTC+8):①`/f:text` 之 `Date:` 是**本地時間卻標 `Z`**,而 `/q:` 之 `@SystemTime` 以 **UTC** 篩選——時間窗與比對一律以 `/f:xml` 之 `SystemTime` 為準;②經管線之輸出為系統碼頁(cp950),接 node 之 `TextDecoder('big5')` 轉碼(寫法同 §7.1;本機 Git Bash 無 `iconv`);③`/f:xml` 無說明文字、只有 EventData 欄位(要說明文字用 `/f:text` 或 `/f:RenderedXml`).另:Kernel-Power 41 之 `BugcheckCode` 為**十進位**,傾印失敗時是唯一留下停止代碼之處;NTSTATUS 以 `certutil -error 0x<碼>` 解碼;查「之前是否發生過」前先確認記錄最舊一筆之時刻.寫法、藍屏與異常關機之事件對照表見 [references/event-log.md](references/event-log.md).

**典型錯誤形狀**:以 `/f:text` 之 `Date: …T22:52…Z` 下 `@SystemTime>='…T22:00:00Z'` 查當機前之事件,實際查到一個時差之後(或空集合),誤判「當機前沒有任何事件」.

## 10. 給使用者看檔案:回覆中之連結與以預設程式開啟

**觸發**:交付要使用者看畫面之檔案(HTML 設計稿、報告預覽、產出之圖);回覆中引用檔案而不確定寫法;使用者反映連結點不開,或點了只看到原始碼.

**原則**:回覆中之檔案,一律以使用者打得開之形式給出;開不開得了、開出什麼,只寫驗證過者(全域設定 §12.1).why:寫錯時使用者白點一次,還得自己找檔案.宿主之判別見 skill[role-handler-for-schedule-session] §2.0.

### 10.1 回覆中之寫法

| 宿主與形式 | 寫法 | 點擊之作用 |
|---|---|---|
| VS Code 外掛,markdown 連結 | `[檔名](相對於工作區根之路徑)`;須附絕對路徑者(結果檔、PID 檔)以絕對路徑為連結文字、相對路徑為目標 | 在編輯器開啟,HTML 顯示原始碼而非畫面(使用端回報) |
| VS Code 外掛,反引號包住之路徑 | 不以此代替連結 | 點不開(使用端回報) |
| VS Code 外掛,`file:///` 連結 | 不靠它開瀏覽器 | **未驗證** |
| 終端機 TUI | 絕對路徑 | 連結不可點(使用端回報) |

工作區外之檔,相對路徑之連結可否點開**未驗證**,寫絕對路徑並照實說明.

### 10.2 要使用者看畫面時:以預設程式開啟(Windows,Git Bash)

```bash
cmd //c start "" "<帶磁碟機代號之絕對路徑>"
```

- `""` 是 `start` 之視窗標題引數,省略時帶引號之路徑被當成標題而不開檔(`start` 之語法,本庫未實跑).路徑含中文可用、離開碼 0(使用端實測,本庫未實跑).
- 離開碼 0 只表示指令已送出,瀏覽器或檢視器是否跳出 agent 端無法確認:回覆寫「已送出開啟指令」,不寫「已開啟」.
- 只開使用者要看畫面之交付物(設計稿、報告預覽、產出之圖),不開一般原始碼檔;一次交付只開一次,不重複跳窗;派工與子代理不開,只回報路徑,由面對使用者之 agent 開.
- 這是使用者要看之前景視窗,與 §7.1 之 `windowsHide: true` 不衝突:§7.1 管的是背景行程再起之子行程所跳、沒人要看的主控台視窗.
- 不架本機靜態伺服器以產生 http 連結(使用者裁示).
- 交付之 HTML 本身須能以 `file://` 開啟即用,拆檔與載入方式依 skill[role-designer-for-web-prototype]〈檔案管理〉.

**回覆寫法**(VS Code 外掛;下列為回覆之原始文字,連結外不加反引號):

```text
設計稿:[design.html](tmp/design/design.html)——點連結在 VS Code 開的是原始碼;畫面另已送出以預設程式開啟之指令(能否跳出我這端無法確認,沒看到請於檔案總管雙擊該檔).
```

**典型錯誤形狀**:交付 HTML 只給反引號包住之路徑,使用者點不開;改給 markdown 連結而宣稱「點了用瀏覽器開」,實際在 VS Code 開原始碼,使用者白點一次.

## 完成前勾選

- [ ] 查行程之命令列或父行程、大量刪檔、查有無跳出視窗、看各邏輯處理器負載時先用不需 PowerShell 之法(改用 PowerShell 前已徵詢),命令列只截前段(§3、§6(1)、§7.1、§7.4)
- [ ] 清瀏覽器殘留之查詢涵蓋 `chrome.exe` 與 `chrome-headless-shell.exe`;系統 Chrome(`channel: 'chrome'`)另核對命令列,未只憑執行檔路徑與父死就殺(§5)
- [ ] 殺程序、刪除、重啟之後已回驗(§4),未以健康檢查代替「新行程即服務者」之確認;停背景工作後重起同一工作前已以命令列確認子行程結束(§4)
- [ ] 新寫或修改之 Chromium 啟動(含一次性之截圖)經 `w-playwright`;缺瀏覽器以 `ensureChromium()` 或 `autoInstall` 取得,未用 `npx playwright install`、未以 `executablePath` 指向他版(§5)
- [ ] 刪除含目錄連結之目錄前已以不跟進連結之方式列出並拆除,回驗連結目標完好(§6(1))
- [ ] robocopy 與 Remove-Item 分兩道指令;離開碼依 §6(4) 判讀
- [ ] 背景腳本之每一處起子行程皆設 `windowsHide: true`,並已以視窗清單驗收(§7.1)
- [ ] node 起子行程失敗時,已依 §7.2 先看 `code`(`ENOENT`、`EACCES` 依該節步驟 1 處理);`UNKNOWN` 者再以 `cmd` 起同一支 exe、查 SideBySide 事件取得原因;缺執行階段者回報使用者安裝,未自行下載安裝
- [ ] 實作或審查鎖檔(建立與接手殘留鎖)者:`EPERM`、`EBUSY` 與 `EEXIST` 同視為占用而重試(有上限與期限),未直接拋出原生訊息(§4)
- [ ] 長時間背景計算比預期慢者:已依序查該程式之節流紀錄、各邏輯處理器之負載(非整機讀數)、整機負載之來源(§7.4);節流暫停者未動非自己起之行程、未調高資源上限、未以暫停期間之速率外推完成時刻;估時之試跑與長跑同工作者數、同行程形態;是否解除節能排程由專案決定,採用者已記於專案文件
- [ ] 使用者剛改過環境變數、或外部程式像沒讀到設定時,已比對 `process.env` 與登錄檔(§7.3),並於 `env` 補值且註明理由、或請使用者重開宿主程式,回報中寫明採何者
- [ ] 交給原生程式或 node 之路徑皆為帶磁碟機代號之形式,寫入前已印絕對路徑(§2)
- [ ] 改檔未以 `node -e`／`python -c` 等行內腳本寫檔;多處以 Edit 改;須以程式改者,腳本以 Write 落於 `./tmp/` 再執行、用完刪除(§2.9)
- [ ] Git Bash 之 `tar`:`-f` 之檔名帶磁碟機代號者已加 `--force-local`,或改 POSIX(`/c/…`)／相對路徑;`-C` 之路徑(含 node 以 `path.join` 組出者)為 `/` 分隔或已加 `--no-unquote`(§2.3)
- [ ] 判斷檔案換行用 `git ls-files --eol`、node 或 `file`,未用 grep 判 CR(§2.5)
- [ ] 指定時區者:經 node 子行程之 `env.TZ` 傳入並斷言偏移,未靠 Git Bash 之 `TZ=<區>/<城>`(§2.3)
- [ ] Git Bash 內帶環境變數起子行程者:未寫 `cmd /c "set …&& …"`(`/c` 被改寫而不執行),改 `NAME=值 指令`、`cmd //c` 或 `MSYS_NO_PATHCONV=1`;以 `/` 起首之環境變數值已加 `MSYS_NO_PATHCONV=1`(§2.3)
- [ ] 測試比對 `readdirSync` 之列舉結果者:兩側以同一比較函式排序、或以集合比,未拿列舉次序比 `sort()` 之期望(§2.8)
- [ ] 以 `nohup … &` 起之工作,存亡以 `tasklist`、`process.kill(pid, 0)` 或 PID 檔判定,未以 Git Bash 之 `ps | grep <腳本名>` 判定(§3)
- [ ] 建乾淨目錄之 `package.json` 以寫檔建立,未用 `npm --prefix … init`(§2.7)
- [ ] 要擋系統瀏覽器者:先定住 `PLAYWRIGHT_BROWSERS_PATH`,`ProgramW6432` 與 `PROGRAMFILES` 等一併指定,並確認系統瀏覽器查無、受管瀏覽器仍在(§5)
- [ ] 量大目錄用 robocopy `/L`(§8):摘要表依列序解析、失敗欄 >0 已註明數字偏低、目的路徑未被建立;未以 `du` 之數字與 robocopy 混比
- [ ] 查事件記錄者:以 `wevtutil` 查(未改用 PowerShell),時間窗以 UTC 下、比對以 `/f:xml` 之 `SystemTime` 為準,未把 `/f:text` 之 `Date` 當 UTC;已轉碼;已確認記錄之保留範圍(§9)
- [ ] 回覆中提到之檔案為宿主可開之形式(VS Code 外掛:相對工作區根之 markdown 連結);要使用者看畫面之交付物已送出一次開啟指令並寫「已送出開啟指令」(派工與子代理除外),未宣稱未驗證之點擊或開啟效果,未架本機伺服器(§10)
