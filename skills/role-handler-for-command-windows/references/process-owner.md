# 取行程之父行程、CPU 與命令列(不用 PowerShell):指令、腳本與注意(`SKILL.md` §3 之細節)

實測日 2026-11-28.環境:Windows 11 Pro(10.0.26300,中文版)、Node v24.22.1、Git Bash、8 個邏輯處理器、未提權之 session.以自起之 node 父子行程(子行程佔滿一個邏輯處理器,命令列帶中文與日文假名)為目標,父 PID 與命令列逐一核對相符.`tasklist` 不給父 PID 與命令列,故以下列兩個指令取得.

## 1. PID、父 PID、CPU、已執行時間:`typeperf`

```bash
MSYS_NO_PATHCONV=1 typeperf "\Process(*)\% Processor Time" "\Process(*)\ID Process" "\Process(*)\Creating Process ID" "\Process(*)\Elapsed Time" -sc 4 -si 2
```

- 由 node 呼叫時以 `spawnSync` 傳參數陣列並設 `windowsHide: true`.中文版 Windows 以英文計數器名稱可用.輸出為 CSV:首列為計數器路徑(含主機名稱),其後每列一次取樣;實測 267 個實例即 1069 欄,用程式讀(§3).
- `% Processor Time` 除以 100 約等於佔用幾個邏輯處理器.
- **同名行程之實例序號(`node#1`、`node#2`)於取樣期間會改指他行程**(有行程結束或新起時):每列依同列之 `ID Process` 對應,不固定欄位.實測同一 PID 之資料在第 1 次取樣位於 `node#13` 欄,其後位於 `node#9` 欄.
- 首次取樣之 `% Processor Time` 恆為 0;實例改指之該次取樣速率失真(實測單執行緒行程讀出 403%、`_Total` 減 `Idle` 為負).丟棄首次取樣,以及該 PID 之實例名與前一次不同之取樣.
- 整機使用量看 `\Processor(_Total)\% Processor Time`(0～100);不以 `\Process(_Total)` 減 `Idle` 推算(原因同上一點).

## 2. 命令列與建立時刻:`cscript` 執行 VBScript 之 WMI 查詢

`proc-cmdline.vbs`:

```vb
Set svc = GetObject("winmgmts:\\.\root\cimv2")
For Each a In WScript.Arguments
    Set col = svc.ExecQuery("SELECT ProcessId, ParentProcessId, Name, CreationDate, CommandLine FROM Win32_Process WHERE ProcessId=" & CLng(a))
    For Each p In col
        If IsNull(p.CommandLine) Then cl = "" Else cl = Replace(Replace(p.CommandLine, vbCr, " "), vbLf, " ")
        WScript.Echo p.ProcessId & " | " & p.ParentProcessId & " | " & p.Name & " | " & Left(p.CreationDate, 14) & " | " & Left(cl, 200)
    Next
Next
```

```bash
cscript //nologo "<絕對路徑>/proc-cmdline.vbs" <pid> <pid> … | node -p "new TextDecoder('big5').decode(require('fs').readFileSync(0))"
```

- 查無該 PID 者不輸出任何列.引數不是數字者 `CLng` 報類型不符,其後之引數不再處理,**離開碼仍為 0**(錯誤只在 stderr)——查詢是否成功不以離開碼判斷;§3 之腳本另查自己之 PID 作對照.

## 3. 合用:列行程之父行程鏈與命令列

與上列 `proc-cmdline.vbs` 同目錄;未給 PID 時列 CPU 最高之 8 個.於暫存目錄實跑,父子行程之鏈、CPU(佔滿一個邏輯處理器者約 98%)與命令列皆相符;已結束之祖先列為「已不存在」.

```js
//用法: node proc-who.mjs [PID ...]
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

let run = (cmd, args) => {
    let r = spawnSync(cmd, args, { windowsHide: true, maxBuffer: 64 * 1024 * 1024 })
    if (r.status !== 0) {
        throw new Error(`${cmd} 失敗(status=${r.status} ${r.error?.code ?? ''})`)
    }
    return new TextDecoder('big5').decode(r.stdout) //輸出為 ANSI 碼頁(中文 Windows 為 cp950)
}
let args = process.argv.slice(2).map(Number)
if (args.some((p) => !Number.isInteger(p) || p <= 0)) {
    throw new Error('引數須為 PID(正整數)')
}
let ctrs = ['% Processor Time', 'ID Process', 'Creating Process ID', 'Elapsed Time']
let csv = run('typeperf', [...ctrs.map((c) => `\\Process(*)\\${c}`), '-sc', '4', '-si', '2'])
    .split(/\r?\n/).filter((s) => s.startsWith('"')).map((s) => s.slice(1, -1).split('","'))
let head = csv[0].map((h) => /\\Process\((.*)\)\\(.*)$/.exec(h))
//rows: 每次取樣一個 Map(PID -> 值); 依同列之 ID Process 對應, 不固定欄位
let rows = csv.slice(1).map((v) => {
    let o = {}
    head.forEach((m, i) => {
        if (m && m[1] !== '_Total' && m[1] !== 'Idle') {
            (o[m[1]] ??= { inst: m[1] })[m[2]] = Number(v[i])
        }
    })
    return new Map(Object.values(o).map((p) => [p['ID Process'], p]))
})
//cpuOf: 只平均「實例名與前一次相同」之取樣(首次恆為 0, 改指之取樣失真)
let cpuOf = (pid) => {
    let a = rows.slice(1).map((r, k) => (r.get(pid) && r.get(pid).inst === rows[k].get(pid)?.inst ? r.get(pid)['% Processor Time'] : null)).filter((x) => x !== null)
    return a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN
}
let last = rows.at(-1)
let targets = args.length ? args : [...last.keys()].sort((a, b) => (cpuOf(b) || 0) - (cpuOf(a) || 0)).slice(0, 8)
let chainOf = (pid) => {
    let c = [pid]
    while (last.has(c.at(-1))) {
        let p = last.get(c.at(-1))['Creating Process ID']
        if (!p || c.includes(p)) {
            break
        }
        c.push(p)
    }
    return c
}
let vbs = fileURLToPath(new URL('./proc-cmdline.vbs', import.meta.url))
let info = new Map(run('cscript', ['//nologo', vbs, process.pid, ...new Set(targets.flatMap(chainOf))]).split(/\r?\n/).filter(Boolean)
    .map((s) => s.split(' | ')).map((a) => [Number(a[0]), { name: a[2], born: a[3], line: a.slice(4).join(' | ') }]))
//cscript 腳本出錯時離開碼仍為 0, 故以查得到本行程自己為成功之判準; 否則一律會誤判為「已不存在」
if (!info.has(process.pid)) {
    throw new Error('命令列查詢失敗(cscript 查不到本行程)')
}
let tag = (p) => (info.has(p) ? `${info.get(p).name}:${p}` : `${p}(已不存在)`)
for (let pid of targets) {
    let c = chainOf(pid)
    //父之建立時刻晚於子者, 該 PID 已被他行程重用(不是真正之父): 鏈列到此為止
    let k = c.findIndex((p, i) => i > 0 && info.get(p)?.born > info.get(c[i - 1])?.born)
    let chain = k < 0 ? c.map(tag) : [...c.slice(0, k).map(tag), `${c[k]}(PID 已被重用, 非其父)`]
    console.log(`pid ${pid} cpu=${cpuOf(pid).toFixed(0)}% sec=${last.get(pid)?.['Elapsed Time'].toFixed(0) ?? 'NaN'} | ${chain.join(' <- ')}`) //NaN: 不在取樣內
    console.log(`  ${!info.has(pid) ? '(查詢時已結束)' : info.get(pid).line || '(命令列空: 受保護之行程或無權限)'}`)
}
```

## 4. 注意

1. `cscript` 之輸出為 ANSI 碼頁(中文 Windows 為 cp950),以 `new TextDecoder('big5')` 解碼;碼頁外之字元(實測日文假名)變 `?`.需保留時加 `//U` 且 stdout 導向**檔案**,以 `utf-16le` 解碼;實測接管線時 `//U` 沒有輸出或報錯.
2. 受保護或系統帳號之行程(實測未提權時 `csrss`、`System`、`svchost`)之 `CommandLine` 為空.
3. VBScript 是微軟已宣告棄用、分階段移除之元件(先改為隨選功能,其後預設停用、終至移除);本機(上列版本)仍可用,他版未測.不可用時改走 `SKILL.md` §3 之 PowerShell 法(須先徵詢).
4. 命令列可能含機密引數(權杖、密碼):只截前段(上例 200 字元,不保證不含機密),不整段貼入文件或回報.
5. 父 PID 只是建立當時之紀錄:父行程可能已結束,其 PID 亦可能已被他行程重用——建立時刻晚於子者不是其父,鏈列到此為止(§3 腳本如此處理;以替身資料驗過,實機之重用本次未遇到).
