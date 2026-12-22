//set-officecli.mjs 之離線測試: node tools/test-set-officecli.mjs → 末行 RESULT cases=N fail=0
//以暫存之假技能根(內含假 officecli.js, 其行為由 mode.json 決定, 並把每次呼叫之參數與兩個旗標記入 calls.jsonl)執行, 不動本機真實設定、不連網
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let fdT = fs.mkdtempSync(path.join(os.tmpdir(), 'test-set-officecli-'))
let n = 0
let bad = 0
let check = (name, ok, info = '') => {
    n++
    if (!ok) {
        bad++
    }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` → ${String(info).slice(-400)}`}`)
}

//STUB, 假 officecli: config autoUpdate <v> 寫入 state.json; config autoUpdate 讀回; --version 印 mode.version
let STUB = `
const fs = require('fs'), path = require('path')
const f = (s) => path.join(__dirname, s)
const mode = JSON.parse(fs.readFileSync(f('mode.json'), 'utf8'))
const a = process.argv.slice(2)
fs.appendFileSync(f('calls.jsonl'), JSON.stringify({ a, skip: process.env.OFFICECLI_SKIP_UPDATE, noinst: process.env.OFFICECLI_NO_AUTO_INSTALL }) + '\\n')
if (a[0] === '--version') { if (mode.versionFail) { process.exit(3) } console.log(mode.version); process.exit(0) }
if (a[0] === 'config' && a.length === 3) { if (mode.setFail) { console.error('boom'); process.exit(4) } if (!mode.setIgnored) { fs.writeFileSync(f('state.json'), JSON.stringify(a[2])) } console.log('autoUpdate = ' + a[2]); process.exit(0) }
if (a[0] === 'config' && a.length === 2) { console.log(fs.existsSync(f('state.json')) ? JSON.parse(fs.readFileSync(f('state.json'), 'utf8')) : 'true'); process.exit(0) }
process.exit(9)
`
let mkRoot = (name, mode) => {
    let r = path.join(fdT, name)
    let fd = path.join(r, 'node_modules', '@officecli', 'officecli')
    fs.mkdirSync(fd, { recursive: true })
    fs.writeFileSync(path.join(fd, 'officecli.js'), STUB)
    fs.writeFileSync(path.join(fd, 'package.json'), JSON.stringify({ name: '@officecli/officecli', version: '1.0.164' }))
    fs.writeFileSync(path.join(fd, 'mode.json'), JSON.stringify({ version: '1.0.164', ...mode }))
    return { r, fd }
}
let run = (args) => {
    let env = { ...process.env }
    delete env.OFFICECLI_SKIP_UPDATE
    delete env.OFFICECLI_NO_AUTO_INSTALL
    let r = spawnSync(process.execPath, [path.join(root, 'tools', 'set-officecli.mjs'), ...args], { encoding: 'utf8', windowsHide: true, env })
    return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }
}
let calls = (fd) => {
    let fp = path.join(fd, 'calls.jsonl')
    return fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8').trim().split('\n').map((s) => JSON.parse(s)) : []
}

//1. 正常: 寫入 false、讀回確認、版本一致; 每次呼叫皆帶兩個旗標
let a = mkRoot('含 空白', {})
let r = run([a.r])
check('關閉自動升版並讀回確認', r.code === 0 && /已關閉/.test(r.out) && JSON.parse(fs.readFileSync(path.join(a.fd, 'state.json'), 'utf8')) === 'false', r.out)
check('版本一致時無 WARN', /執行檔與套件一致/.test(r.out) && !/WARN/.test(r.out), r.out)
let cs = calls(a.fd)
check('每次呼叫皆帶兩個旗標', cs.length === 3 && cs.every((c) => c.skip === '1' && c.noinst === '1'), JSON.stringify(cs))

//2. 執行檔已自行換版: 仍關閉, 並提示還原之法
let b = mkRoot('b', { version: '1.0.165' })
r = run([b.r])
check('執行檔版本不同時提示且離開碼 0', r.code === 0 && /已關閉/.test(r.out) && /WARN 執行檔版本 1\.0\.165 與套件版本 1\.0\.164 不同/.test(r.out), r.out)

//3. 各種失敗: 只印 WARN、離開碼 0, 且不宣稱已關閉
let c = mkRoot('c', { setFail: true })
r = run([c.r])
check('設定失敗', r.code === 0 && /WARN 關閉自動升版失敗: exit 4 boom/.test(r.out) && !/已關閉/.test(r.out), r.out)
let d = mkRoot('d', { setIgnored: true })
r = run([d.r])
check('設定回報成功而讀回仍為 true', r.code === 0 && /WARN .*讀回不為 false: true/.test(r.out) && !/已關閉/.test(r.out), r.out)
let e = mkRoot('e', { versionFail: true })
r = run([e.r])
check('取不到執行檔版本', r.code === 0 && /已關閉/.test(r.out) && /WARN 取不到執行檔版本: exit 3/.test(r.out), r.out)
let fdNone = path.join(fdT, 'none')
fs.mkdirSync(fdNone)
r = run([fdNone])
check('技能根未裝 officecli', r.code === 0 && /WARN 找不到/.test(r.out), r.out)

//4. 參數不合: 只印用法、離開碼 2、不呼叫 officecli
let f = mkRoot('f', {})
for (let args of [[], ['--help'], [f.r, 'x']]) {
    r = run(args)
    check(`參數不合 ${JSON.stringify(args.map((s) => path.basename(s)))}`, r.code === 2 && /用法/.test(r.out) && calls(f.fd).length === 0, r.out)
}

fs.rmSync(fdT, { recursive: true, force: true })
console.log(`RESULT cases=${n} fail=${bad}`)
process.exit(bad ? 1 : 0)
