---
name: role-handler-for-command-windows
description: "Windows 上殺行程、查行程命令列或父行程,刪除或複製大量檔案或含目錄連結之目錄,用 robocopy,以 node 起 Chromium 或子行程(spawn UNKNOWN、windowsHide),遇 EPERM／EBUSY,寫 .bat 或 PowerShell,在 Git Bash 傳路徑或 TZ,量目錄大小,查事件記錄,交檔案給使用者看時,先調用本技能."
---

# role-handler-for-command-windows — Windows 之指令、路徑、行程與大量檔案

## 情境與章節

| 情境 | 節 |
|---|---|
| 寫 `.bat`;用 PowerShell | §1 |
| 路徑、`/` 開頭之引數、`node -e`／`-p` 之行內程式碼、`TZ`、`cmd /c`、`tar` 在 Git Bash 與原生程式之間傳遞 | §2.3 |
| 判斷換行 CRLF／LF;`sed -i`、`git apply` 或整檔重寫之後 | §2.5 |
| 寫檔要防寫到一半;`rename` 得 `EPERM` | §2.6 |
| 建乾淨資料夾驗證安裝 | §2.7 |
| 取 PID、查命令列與父行程、結束行程樹 | §3 |
| 刪除、結束行程、重啟之後;刪除被開著之檔;檔名怪異而刪不掉之檔;鎖檔 | §4 |
| 以 node 起 Chromium;以它開外部網頁;清殘留瀏覽器;測試中要使系統 Chrome 找不到 | §5 |
| 刪大資料夾;目錄連結;robocopy 部署;離開碼 | §6 |
| 背景腳本再起子行程;`spawn UNKNOWN`;環境變數讀不到;背景計算變慢 | §7 |
| 量資料夾大小 | §8 |
| 查當機、異常關機、驅動錯誤 | §9 |
| 交 HTML 或圖給使用者看;回覆中之檔案連結 | §10 |

## 必守

1. 未經專案 `CLAUDE.md` 授權或使用者要求,不主動結束行程,先回報(§3).
2. 遞迴刪除前先列出並拆掉目錄連結,確認連結目標完好(§6(1)).
3. robocopy 之 `/MIR` 會刪掉目標多出之檔,且會穿過目錄連結.部署用 `/E`;離開碼 ≥8 才是失敗(§6).
4. 可能在背景執行之腳本,每一處起子行程都設 `windowsHide: true`(§7.1).
5. 起 Chromium 一律經 `w-playwright`(§5).
6. Git Bash 呼叫原生程式時,`/` 開頭之引數會被改寫:加 `MSYS_NO_PATHCONV=1` 或寫 `//`(§2.3).
7. 含中文之 `.bat` 存 Big5(§1).
8. 刪除、結束行程、重啟之後都回頭確認結果(§4).

共用函數取自自有套件 `wsemi`(專案未安裝時可自技能根載入:`createRequire(path.join(os.homedir(), '.claude/skills/noop.js'))('wsemi')`).

## 1. PowerShell 5.1 與 `.bat`

- 避免 PowerShell,不得已要用時先徵詢使用者;查行程命令列(§3)與有視窗之行程(§7)都有不需 PowerShell 之作法.內建者為 5.1:沒有 `&&`、`||`、三元與 `??`;讀寫中文檔一律明給 `-Encoding UTF8`(預設會讀錯或寫成 Big5、UTF-16);原生程式不加 `2>&1`(離開碼 0 也會被當成錯誤).
- 自 Bash 呼叫時整段用單引號包住,`$` 才不會先被 Bash 展開;要把輸出交給 node,開頭加 `[Console]::OutputEncoding=[Text.Encoding]::UTF8;`.
- 含中文之 `.bat` 存 Big5(cp950).不要用 UTF-8 加 BOM 或 `chcp 65001` 代替,也不要把既有之 Big5 檔重存成 UTF-8.

## 2. 路徑與檔案

### 2.3 Git Bash 與原生程式之間

- `/c/…` 只在 Git Bash 內有效.寫進 `.mjs` 或行內程式碼者用 `C:/…`,否則 node 會當成 `C:\c\…`.
- **`/` 開頭之引數與環境變數值會被改寫成 `C:/Program Files/Git/…`,常常沒有錯誤**:`mocha --grep "/login/"` 得 0 案而離開碼 0.對策:指令前加 `MSYS_NO_PATHCONV=1`,或改寫引數.
- **引數中間之路徑也會被改寫,同樣沒有錯誤**:`node -p 's.split("/")'` 收到 `s.split("C:/Program Files/Git/")`(雙引號字串以 `/` 開頭者多會被改寫,單引號 `'/'` 則不變);把數個引數合成一個字串傳入時,`test/a.mjs --cwd C:/work/x` 成為 `test\a.mjs --cwd C;C:\Program Files\Git\work\x`,測試沒跑到而看不出來.對策同上,或把行內程式碼寫成 `.mjs` 檔.
- `cmd /c "…"` 不會執行指令:輸入已關閉時只印橫幅並回 0,未關閉時停住等輸入.寫 `cmd //c "…"`.
- **`TZ=America/New_York node …` 傳不到 node**(值含 `/` 之 `TZ` 都會不見,`export` 與 `MSYS_NO_PATHCONV=1` 也無效),程式仍以本機時區執行.改由 node 起子行程並給 `env: { ...process.env, TZ: '…' }`,再於子行程內斷言 `getTimezoneOffset()`.
- Git Bash 之 `tar`:`-f C:/…` 會被當成遠端主機(`Cannot connect to C:`),加 `--force-local` 或用 `/c/…`;`-C` 之路徑不可含反斜線(`Cannot open`).node 之 `path.join` 產出反斜線,交給 `tar` 前先換成 `/`;同一支腳本從 PowerShell 起則因用到系統之 `tar` 而正常.
- 由 node 以 `bash -c <字串>` 執行時,連續兩個反斜線會變一個.含反斜線之腳本改用 `spawnSync('bash', ['-s'], { input })`.
- 程式以 git 指令取路徑再開檔者用 `-z` 或 `-c core.quotepath=off`:預設把中文檔名輸出成帶引號之八進位跳脫,開檔失敗後常被當成不存在而略過.
- Git Bash 未設 `LANG` 時,`grep -P` 一律以離開碼 2 失敗(`supports only unibyte and UTF-8 locales`),接 `wc -l` 等計數者得 0 而看似「沒有」.改用 Grep 工具、`grep -E`,或前置 `LC_ALL=C.UTF-8`.
- 路徑經組裝者,寫入前印出絕對路徑,寫入後確認落點;發現寫錯位置所生之資料夾,徵求使用者允許後才刪.
- `cmd` 之 `set X=值 && 指令` 會把 `&&` 前之空白納入變數值(作路徑時資料夾名以空白結尾),寫成 `set "X=值" && 指令`.
- **不執行 `npm help <指令>`、`git help <指令>`、`git <指令> --help`**:Windows 上會在使用者桌面開瀏覽器說明頁(導向 `/dev/null` 亦同),且不會自己關閉.查用法寫 `npm <指令> --help`、`git <指令> -h`.自己開出之視窗用完要關.

### 2.5 判斷換行

不用 `grep` 找 CR:Git Bash 之 `grep` 會先去掉行尾之 CR,CRLF 檔得 0(加 `-U` 才看得到).改用 `git ls-files --eol -- <檔>`(未追蹤者加 `--others`),或 `tr -cd '\r' < <檔> | wc -c`,或在 node 內 `includes('\r\n')`.

**Git Bash 之 `sed -i` 會把 CRLF 檔整檔改成 LF,沒有訊息,樣式一處都沒命中時亦然**;`awk` 重印同此.改 CRLF 檔用 Edit;要用 `sed` 時加 `-b`(保留 CR,但樣式之 `$` 前面多一個 CR,`c$` 不會命中).

`core.autocrlf=true` 下,`git apply` 會把 LF 檔寫成 CRLF,Write 重寫 CRLF 檔或在 CRLF 庫新增檔則得 LF,`eslint --fix` 於 CRLF 檔新增之行為 LF(成混合行尾),`git diff` 看不出整檔換行變動.做完這些動作後以 `git ls-files --eol`(未追蹤者加 `--others`)比對 `w/` 欄,不符者轉回;能用 Edit 就不整檔重寫.

### 2.6 原子寫入:同夾暫存檔再改名

- 用 `wsemi` 之 `fsWriteTextAtomic(檔, 文字)`、`fsWriteBufferAtomic(檔, u8)`:已含有上限之重試、暫存檔清除、目標種類與 view 之檢查;不拋錯,回 `{ success }` 或 `{ error }`,須檢查 `error`.
- 目標正被別的行程開著(只是讀取也算)時,改名得 `EPERM`,舊內容不變.重試後仍失敗就回報失敗,由下一輪接手;**不可改成直接覆寫**,否則讀取端可能讀到半截.目標為唯讀,或長時間被 node 開著而重試無效時,可先把目標改名移開再就位(就位失敗要移回);其間目標短暫不存在,讀取端須能容忍.
- `EPERM` 也可能是目標種類不合(既有之資料夾或連結),這種重試無用.反過來,把資料夾改名到既有之檔案會成功,該檔被取代.
- 讀取端會長時間開著之大檔(下載、備份中)不靠重試:寫新檔名,再切換指標檔.
- 測試要有「目標被另一行程開著」之案;造法見 skill[role-coder-for-test] §9.2.

### 2.7 乾淨資料夾之 `package.json` 用寫檔建立

`npm --prefix <夾> init -y` 改到的是目前資料夾之 `package.json`,不是 `<夾>`.先以 Write 寫 `<夾>/package.json`(`{ "name": "…", "version": "0.0.1", "private": true }`),再 `npm --prefix <夾> i <套件或 tgz 之絕對路徑>`;`--prefix` 只讀該夾之 `.npmrc`,專案以根目錄 `.npmrc` 指定倉庫者須另加 `--registry=<倉庫位址>`,裝後核對版本.`npm exec -- node …` 會去安裝名為 `node` 之套件,驗證時直接 `node <夾>/x.mjs`.

## 3. 查行程與結束行程

- **授權**:專案 `CLAUDE.md` 明確授權或使用者明確要求才主動 `taskkill`,否則先回報.自己起的背景指令用 `TaskStop` 停.
- **命令列與父行程**(判斷是誰起的):`wmic` 在 Windows 11 已移除,`tasklist` 不給這兩項,改用所附 `scripts/proc-cmdline.vbs`(WMI 查詢,不需 PowerShell).父行程可能已結束而 PID 被重用,建立時刻晚於子行程者不是其父.命令列可能含金鑰,不整段貼進文件或回報.

```bash
# 引數可為 PID 或映像名,可多個;不給則列全部.每列:PID | 父 PID | 映像名 | 建立時刻 | 命令列
cscript //nologo <技能目錄>/scripts/proc-cmdline.vbs node.exe 1234 | node -p 'new TextDecoder("big5").decode(require("fs").readFileSync(0))'
```

- 該腳本查無時不印任何列、離開碼仍為 0;出錯時訊息也在同一輸出.要下[已不存在]之結論前,連同一個確定存在之 PID 一起查作對照.輸出為系統字碼頁(繁體中文為 Big5),不要加 `//U`(接管線時會失敗).

- **由埠找 PID**:node 內用 `wsemi` 之 `execProcessPortPids(port)`.部分 Windows 11 版本之 `netstat` 會漏列監聽中之埠,`netstat` 查無不等於沒有.
- **是否還在跑**:用 `process.kill(pid, 0)`、`tasklist` 或工作自己寫之 PID 檔.Git Bash 之 `ps` 與 `$!` 是另一套 PID,且不顯示引數,`ps | grep <腳本名>` 一定查不到.輪詢只用 `process.kill(pid, 0)` 或 PID 檔:`tasklist` 每次另起行程(實測 0.2～1.3 秒),等候者與對象一多即占滿整機;須核對映像名者一次列出全部,由各等候者共用.`tasklist` 背後查 WMI,全機合計每秒約 9 次即用盡 WMI 配額(訊息含「配額違規」),此後 `tasklist` 與 `proc-cmdline.vbs` 一律查不到.故清單查不到時不可退回「每個 PID 各查一次」(愈查愈查不到,不會自己恢復):採保守答案[仍在執行],並於共用檔記下失敗時刻,全機一段時間內不再查;停止查詢約一分鐘後恢復(使用端回報).
- **結束整棵樹**:Git Bash 寫 `cmd //c "taskkill /F /T /PID <pid>"`,node 內用 `wsemi` 之 `execProcessKillPid(pid)`.要在父行程還在時做;父行程先死,`/T` 就找不到其後代(離開碼 128).
- **父行程死後,後代會不會留下**:node 父行程之一般後代隨之結束;`detached: true` 之後代,以及 `cmd.exe` 等非 node 父行程之後代會留下.故測試「樹狀收尾」時,孫行程須以 `detached: true` 起,否則只殺父也會通過,測不出差別.

## 4. 事後回驗、刪除失敗與鎖檔

- **結束行程**:確認 PID 消失、埠已釋放.以埠找 PID 只找得到正在監聽者,卡住之舊實例會漏掉.
- **停掉背景工作後要重起同一工作**:先依命令列(§3)確認上一次之子行程全部結束.日誌停了或鎖可回收都不算,留下之子行程會與新的寫同一檔、搶同一埠.
- **重啟服務**:確認監聽該埠之 PID 就是這次起的行程.健康檢查分不出新舊;新實例常因埠被占而已退出,回應的是舊的.同一埠可同時有兩個監聽者(綁 `0.0.0.0` 與綁 `127.0.0.1` 者並存,連 `127.0.0.1` 得後者),兩個 PID 都要查.
- **刪除**:確認路徑真的不存在.刪除目標由變數組成時寫 `"${VAR:?}"`.
- **檔名為空白、`NUL`、`con` 或以點、空白結尾之檔**:node 會照樣建立而不報錯,`cmd` 之 `del` 刪不掉(使用端回報檔案總管亦然).以 Git Bash 之 `rm -f -- "<檔名>"`,或 node 之 `fs.unlinkSync('\\\\?\\<絕對路徑>')` 刪除.拿這類檔名試寫檔之腳本,第一步先 `process.chdir()` 到專用之暫存夾,否則檔案落在專案根目錄.
- **曾作子行程工作目錄之夾**:子行程未完全結束前,`fs.rmSync` 立即得 `EPERM`,`fsDeleteFolderSafe` 之預設重試(共約 0.3 秒)也常不夠.測試收尾用 `fs.rmSync(夾, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })`,或給 `fsDeleteFolderSafe` 之 `retries`(8 次共約 1.8 秒).
- **檔名含 `:`**:node 寫檔不報錯,夾內只見冒號前之名稱而內容不在該檔(寫進替代資料流);`<>"|?*` 與控制字元才會得 `ENOENT`.以外部值(壓縮檔項目名,上傳檔名)作檔名者,寫出前以 `wsemi` 之 `isFileName` 逐段判定,不以[寫出沒有失敗]推論檔案存在.
- **刪除被別的程式開著之檔**:`unlinkSync` 得 `EBUSY`,`rmSync` 得 `EPERM`,兩者與 `EACCES` 都當成占用而有上限地重試.用 `wsemi` 之 `fsDeleteFileSafe`、`fsDeleteFolderSafe`(已含重試,不存在視為成功).自寫重試而用 `rmSync` 者明給 `maxRetries: 0, retryDelay: 0`,否則它自己還會等一次.**刪不掉時不可退而清空內容**:Chromium 使用中之設定檔夾有多個檔案刪除與改名得 `EBUSY`,開檔截斷卻會成功(實測),會弄壞使用中之資料.
- **記憶體對映之檔**(如 LMDB 之 `.mdb`):刪掉後,仍在跑之舊行程會繼續用舊資料而不報錯.先停行程再刪.
- **鎖檔**:別的行程正在刪同名檔時,`link`、`unlink` 可能得 `EPERM` 或 `EBUSY`,與 `EEXIST` 一樣當成他人占用而重試,要有次數與期限.其餘設計見 skill[role-coder-for-validate] Step 6〈標記與鎖〉.

## 5. 以 node 起 Chromium 與殘留回收

**啟動**

- 新寫或修改者一律經 `w-playwright`:`wpw.launchChromium(…)`,持久設定檔用 `wpw.launchChromiumPersistent(…)`.專案未安裝者 `npm i -D w-playwright`;一次性腳本可自技能根載入(寫法同〈必守〉之後之 `wsemi`).既有腳本未經它啟動者,只回報,不逕自改寫.
- 缺瀏覽器(`E_BROWSER_MISSING`):`await wpw.ensureChromium()`(完整版加 `{ kind: 'chromium' }`),或啟動時給 `autoInstall: true`.
- 由自有套件(如 `w-html2png`)代起瀏覽器者,照該套件之介面,不改寫.
- 不直接用 `playwright`、`playwright-core`,不用 `npx playwright install`(會裝到別的版本),不以 `executablePath` 指向他版瀏覽器.
- 原因:Chromium 153 起每次啟動會以錯誤密碼嘗試登入目前使用者,次數多了帳號會被鎖;`w-playwright` 會加防護參數(有頭模式未驗).
- **開外部網頁前先移除 WebRTC**:網頁一建立 `RTCPeerConnection`,Chromium 即在全部網路介面監聽 UDP 5353 與臨時埠(無頭亦然);執行檔沒有防火牆規則者(受管之 `chrome-headless-shell.exe` 通常沒有),使用者桌面會跳出防火牆授權視窗.
  - 開頁前執行 `await context.addInitScript(() => { delete window.RTCPeerConnection; delete window.webkitRTCPeerConnection })`,主頁與內嵌框架都不再監聽(實測 0 個).
  - `--webrtc-ip-handling-policy`、`--force-webrtc-ip-handling-policy`、`--disable-features=WebRtcHideLocalIpsWithMdns`、`--disable-blink-features=RTCPeerConnection` 都擋不住.
  - 已安裝之 Google Chrome(`channel: 'chrome'`)自帶 UDP 5353 之放行規則.只讀文字者用不開瀏覽器之抓取.
  - 使用者仍看到視窗時,請其按「取消」,不影響截圖.不為驗證而重現該視窗.

**回收**:node 被強制結束時,瀏覽器會整組留下.常駐服務要自建回收:

- 映像名有兩種:預設無頭為 `chrome-headless-shell.exe`,`channel: 'chromium'` 與 `'chrome'` 為 `chrome.exe`.兩種都要查.
- 時機:服務綁定埠成功後掃一次,其後定時掃.以 `w-process-status` 之 `WProcessStatus(映像名)` 取 `exe`、`ppid`、`parentAlive`、`status`.
- 可回收者:執行檔在自家瀏覽器資料夾,且 `parentAlive === false`(`null` 不算)或 `status === 'stopped'`.**不以執行多久判斷**,常駐瀏覽器活好幾天是正常的.
- `channel: 'chrome'` 與使用者平常用的是同一支執行檔,須另以命令列含本服務專屬之 `--user-data-dir` 認定;受管瀏覽器資料夾也是各專案共用,有別的專案同時在跑時一樣要看命令列.分不出歸屬就回報,不結束.
- 結束時對根行程用 `execProcessKillPid`(含 `/T`);只殺 renderer 會被補回,`child.kill()` 殺不到整棵.`HandleCount` 為 0 而 `taskkill` 回「沒有執行中的實例」者殺不掉,確認不再增生即可,重開機才消失.

**測試中要使系統安裝之 Chrome、Edge 找不到**:以 `NODE_OPTIONS=--import=<模組之 file URL>` 預載一個模組,依序:

1. 先定住要保留者:`PLAYWRIGHT_BROWSERS_PATH` 未設時設為原 `%LOCALAPPDATA%\ms-playwright`(已設者不動);測試會跑 `npm` 者同法定住 `npm_config_cache`.
2. 再把 `LOCALAPPDATA`、`PROGRAMFILES`、`PROGRAMFILES(X86)`、`ProgramW6432`、`HOMEDRIVE` 都指向不存在之處.漏了 `ProgramW6432`,子行程之 `PROGRAMFILES` 會被還原成真值;`HOMEDRIVE` 要給假值,刪除會被補回.
3. 開跑前確認 `findSystemChrome({ channel: 'chrome' })` 與 `{ channel: 'msedge' }` 都是空,受管瀏覽器仍找得到.明給 `executablePath` 者擋不到,另依 skill[role-coder-for-test] §5.4.

## 6. 刪大資料夾、目錄連結、robocopy 與離開碼

### (1) 遞迴刪除:先拆目錄連結

0. **先看目標路徑本身有沒有經過連結**:比對 `fs.realpathSync.native(目標)` 與 `path.resolve(目標)`(不分大小寫),不同就停下,改指定實際位置.例:複本之 `node_modules` 連回原專案時,刪 `複本/node_modules/foo` 刪到的是原專案之 `foo`,而 `fsDeleteFolderSafe` 與 `fs.rmSync` 都回報成功.
1. **列出連結**:node 遞迴 `readdirSync(d, { withFileTypes: true })`,以 `Dirent.isSymbolicLink()` 判定,遇連結不往下走.不用 `lstatSync` 判定(指向磁碟區 GUID 路徑之 junction 會被當成一般資料夾);不用 `dir /AL /S`(會穿過連結,列出目標內部之連結).
2. **拆連結**:`fs.rmdirSync(連結)` 只移除連結.拆完確認目標之內容還在.
3. **刪除**:在 node 內用 `wsemi` 之 `fsDeleteFolderSafe(夾)`(回 `{ success }` 或 `{ error }`)或 `fs.rmSync(夾, { recursive: true, force: true })`,預估逾 2 分鐘者背景執行.
   - 不用 Git Bash 之 `rm -rf` 刪可能含連結者:遇磁碟區 GUID 型 junction 會把連結目標之內容刪掉.
   - 不用 robocopy `/MIR` 鏡像空資料夾來清空:它會穿過任何目錄連結(加 `/XJ` 亦同),實測也比上列兩者慢.
   - 不用檔案總管或 `Remove-Item -Recurse` 刪數萬檔以上.

常見之連結:測試用專案複本之 `node_modules` 連回原專案.直接清 `./tmp` 會把原專案之 `node_modules` 清空.**不建立指向磁碟區根(如 `C:\`)之目錄連結**,測試夾具亦然:任何一次誤穿過它之刪除都以整個磁碟為對象;須測此情形者以只記錄之替身代替.

### (2) 部署用 `/E`

`robocopy <來源> <目標> /E` 只疊加.`/MIR` 會刪掉目標多出之檔,目標夾內另有資料或使用者上傳區時等於刪光資料,只用於確定要整個取代之子資料夾.

複製專案時,`/XD <名稱>` 會排除任一層之同名資料夾(連 `node_modules` 內之 `dist`),只排除根層者給完整路徑;`/E` 會連被忽略之 `.env` 一併複製,加 `/XF .env*`.

### (3) 離開碼

- robocopy:0～7 正常(1 有複製,2 目標有多餘檔),**≥8 才是失敗**.
- `findstr`、`grep` 查無符合回 1,不是錯誤.
- 由 node 起 robocopy 時 `stdio: 'ignore'` 或導向檔案:逐檔輸出超過 `maxBuffer` 會使它中途被結束,須一併檢查 `r.error`.

## 7. 以 node 起子行程

### 7.1 背景腳本再起之子行程一律 `windowsHide: true`

- 適用以 detached、`nohup`、排程、常駐服務執行之腳本.`spawn`、`spawnSync`、`exec`、`execSync`、`execFile`、`execFileSync`、`fork` 每一處都要設;只在最外層設沒有用,漏一處就每起一次跳一個終端機視窗.
- 從前景終端機執行時看不出來,要以背景方式起一次才驗得到:起跑前,以及它已起過子行程之後,各列一次有視窗之行程,確認沒有新增之 `WindowsTerminal`、`cmd`、`conhost`、`node`:`tasklist /v`(Git Bash 寫 `//v`,輸出為 Big5)末欄為視窗標題(`不適用`、`N/A` 為佔位字,不算有視窗),以 PID 比對前後兩份.逐一映像名加 `/fi "IMAGENAME eq node.exe"`(Git Bash 寫 `//fi`):全列實測 14 秒,加篩選 0.3 秒.
- 盤點程式碼時搜尋整個 `child_process` 家族,不只 `spawn`.

### 7.2 `spawn UNKNOWN`(`errno: -4094`)

`UNKNOWN` 只表示 Windows 回了 node 不認得之錯誤碼,常見者為缺並存組件(舊版 VC 執行階段).它由 `spawn` 同步拋出,`child.on('error')` 接不到,要用 `try/catch`.依序查:

1. 看 `code`:`ENOENT` 查路徑;`EACCES` 先看該 exe 是否要求系統管理員權限.
2. `UNKNOWN`:以 `cmd //c "C:\路徑\x.exe"` 起同一支,看系統訊息是否為「並列設定不正確」.
3. 查事件,內文直接寫出缺少之組件名、架構、版本:

```bash
MSYS_NO_PATHCONV=1 wevtutil qe Application /q:"*[System[Provider[@Name='SideBySide']]]" /c:3 /rd:true /f:text | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))"
```

4. 缺執行階段就回報使用者安裝對應之可轉散發套件,不自行下載安裝.

### 7.3 使用者剛設之環境變數讀不到

本 session 之行程不會讀到啟動後才設之變數,不是使用者沒設好.以 `MSYS_NO_PATHCONV=1 reg query "HKCU\Environment" /v NAME`(系統層在 `HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment`)確認後二擇一,並於回報寫明採何者:起子行程時於 `env` 補值,或請使用者重開宿主程式.

### 7.4 長時間背景計算比預期慢

依序查,不先加工作者數:

1. 該程式自己之節流或暫停紀錄.是資源閘門造成者,不調高上限,不動別人的行程.
2. 各邏輯處理器之負載:`MSYS_NO_PATHCONV=1 typeperf "\Processor(*)\% Processor Time" -sc 3`.一組滿載、另一組閒置,是無視窗之行程(背景 node、無頭瀏覽器)被排到節能核心,可能時有時無;此時整機讀數可能只有約 50%,不代表還能加並行數.先減少並行數:工作者或測試路數多於節能核心數時只會互相拖慢(實例:20 個邏輯處理器、4 個為節能核心之機器,e2e 由 4 路減為 2 路後不再逾時;把優先權由低於一般調回一般則沒有改善).仍不夠快才對該行程(每個子行程各自)以 `SetProcessInformation` 關閉 `ProcessPowerThrottling`(類別 4,`ControlMask` 1,`StateMask` 0),會影響前景操作,是否採用由專案決定.
3. 整機都滿載者,查是哪些行程(§3).

估時:試跑須與長跑同工作者數、同執行方式(背景、無視窗);不以暫停期間之速率外推完成時刻.

## 8. 量目錄大小:robocopy 列舉模式(`/L`)

萬檔以上不用 Git Bash 之 `du` 或 `find`(兩萬檔即逾 2 分鐘),用 robocopy `/L`(只列舉不複製,數秒):

```js
import { spawnSync } from 'child_process'

let dirSize = (src) => {
    let args = [src, './tmp/__null__', '/L', '/S', '/XJ', '/R:0', '/W:0', '/NFL', '/NDL', '/NJH', '/NC', '/NS', '/NP', '/BYTES']
    let r = spawnSync('robocopy', args, { windowsHide: true })
    //取摘要表之三列(目錄, 檔案, 位元組), 各六欄(總計, 複製, 略過, 不符, 失敗, 額外); 標籤隨語系而異故不看, 數字可能為負
    let rows = r.stdout.toString('latin1').split(/\r?\n/)
        .map((s) => /:((?:[ \t]+-?\d+){6})[ \t]*$/.exec(s)).filter(Boolean)
        .map((m) => m[1].trim().split(/[ \t]+/).map(Number))
    if (rows.length !== 3) {
        throw new Error(`量測失敗(離開碼 ${r.status})`)
    }
    return { bytes: rows[2][0], files: rows[1][0], failedDirs: rows[0][4] }
}
```

- `failedDirs` 大於 0 表示有資料夾無權限而未計入,回報時寫「至少」.
- 在 Git Bash 直接下指令者前置 `MSYS_NO_PATHCONV=1`,否則得離開碼 16 而無摘要表.
- 結果為檔案內容之大小,與 `du` 之數字不可混比.

## 9. 查 Windows 事件記錄

以 Git Bash 之 `wevtutil qe` 查(範本見 §7.2 第 3 步;旗標前須 `MSYS_NO_PATHCONV=1`).

- **`/f:text` 之 `Date:` 是本地時間卻標 `Z`;`/q:` 之 `@SystemTime` 以 UTC 篩選**.照抄 text 之時刻下時間窗會差一個時差,查到空集合而誤判「沒有事件」.時刻以 `/f:xml` 之 `SystemTime` 為準.
- 輸出為 cp950,以 node 之 `TextDecoder('big5')` 解碼(Git Bash 無 `iconv`);其後接 `grep` 要加 `-a`.
- `/f:xml` 只有欄位值,要說明文字用 `/f:text` 或 `/f:RenderedXml`.
- 時間窗與等級(1 重大,2 錯誤,3 警告):`/q:"*[System[(Level=1 or Level=2) and TimeCreated[@SystemTime>='2026-01-01T00:00:00.000Z' and @SystemTime<='…']]]"`.
- 異常關機(皆在 System):Kernel-Power 41(`BugcheckCode` 為十進位)、WER-SystemErrorReporting 1001(停止代碼與傾印路徑)、volmgr 161(傾印失敗)、EventLog 6008(最後存活時刻寫在內文,為本地時間;它的 `SystemTime` 是重開機後寫入之時刻,不可當成當機時間)、Kernel-General 12(開機,等級為 4 資訊,上列等級篩選查不到).傾印失敗時 41 是唯一有停止代碼者.
- 說「以前沒發生過」之前,先看最舊一筆(`/c:1` 不加 `/rd:true`):更早者已被覆寫.
- 需要系統管理員權限者回報使用者,不自行提權.

## 10. 給使用者看檔案

- **回覆中之連結**:VS Code 外掛寫 `[檔名](相對工作區根之路徑)`,點擊是在編輯器開啟,HTML 看到的是原始碼;反引號包住之路徑點不開.須給絕對路徑者(結果檔、PID 檔),連結文字寫絕對路徑,目標仍寫相對路徑;工作區外之檔與終端機寫絕對路徑.宿主之判別見 skill[role-handler-for-schedule-session] §2.0.
- **要使用者看畫面之 HTML 與圖**,另送一次開啟指令(路徑帶磁碟機代號,`""` 不可省):

```bash
cmd //c start "" "C:/…/設計稿.html"
```

- 離開碼 0 只表示指令已送出.回覆寫「已送出開啟指令,沒看到請於檔案總管雙擊」,不寫「已開啟」,也不說點連結會用瀏覽器開.
- 一次交付只開一次,只開要看畫面者;子代理與被派工者不開,只回報路徑.
- 不為此架本機伺服器.HTML 本身須以 `file://` 就能用,見 skill[role-designer-for-web-prototype]〈檔案管理〉.
