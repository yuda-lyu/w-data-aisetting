//關閉 officecli 之自動升版並核對其版本(由 sync.bat 於 npm i／update 後呼叫, 亦可手動執行): node <本 repo>/tools/set-officecli.mjs <技能根>
//為何需要: npm 套件 @officecli/officecli 只是啟動殼, 真正執行的是它下載之原生執行檔; 該執行檔預設會自行查新版並把自己換掉,
//  不經 npm, 故 package.json 釘住之版本與冷卻期對它無效, npm i 亦不會換回(使用者 2026-12-22 裁示各台關閉)
//做兩件事:
//  1. 執行 officecli config autoUpdate false(寫入 ~/.officecli/config.json, 本機所有 officecli 共用)並讀回確認
//  2. 執行檔版本與 npm 套件版本不同者提示(關閉之前已自行換版)
//執行時一律帶 OFFICECLI_SKIP_UPDATE、OFFICECLI_NO_AUTO_INSTALL(官方技能同步與自我安裝不受 autoUpdate 管, 技能內之呼叫仍須帶這兩個旗標)
//任何失敗只印 WARN、離開碼 0, 不中止同步; 參數不合時只印用法、離開碼 2、不執行
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'

let args = process.argv.slice(2)
if (args.length !== 1 || args[0].startsWith('-')) {
    console.log('[set-officecli] 用法: node tools/set-officecli.mjs <技能根>(未執行任何動作)')
    process.exit(2)
}

let fdPkg = path.join(path.resolve(args[0]), 'node_modules', '@officecli', 'officecli')
let fpCli = path.join(fdPkg, 'officecli.js')
let warn = (msg) => {
    console.log(`[set-officecli] WARN ${msg}`)
    process.exit(0)
}

//run, 執行 officecli; 首次執行可能先下載執行檔, 故時限給 3 分鐘
let run = (...a) => {
    let r = spawnSync(process.execPath, [fpCli, ...a], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 180000,
        env: { ...process.env, OFFICECLI_SKIP_UPDATE: '1', OFFICECLI_NO_AUTO_INSTALL: '1' },
    })
    return { ok: !r.error && r.status === 0, out: (r.stdout || '').trim(), msg: r.error ? r.error.message : `exit ${r.status} ${(r.stderr || '').trim().slice(-300)}` }
}

if (!fs.existsSync(fpCli)) {
    warn(`找不到 ${fpCli}, 未設定`)
}

let s = run('config', 'autoUpdate', 'false')
if (!s.ok) {
    warn(`關閉自動升版失敗: ${s.msg}`)
}
let g = run('config', 'autoUpdate')
if (!g.ok || g.out.toLowerCase() !== 'false') {
    warn(`關閉自動升版後讀回不為 false: ${g.ok ? g.out : g.msg}`)
}
console.log('[set-officecli] officecli 之自動升版已關閉(autoUpdate = false)')

let want = ''
try {
    want = JSON.parse(fs.readFileSync(path.join(fdPkg, 'package.json'), 'utf8')).version
}
catch (err) {
    warn(`讀不到套件版本: ${err.message}`)
}
let v = run('--version')
if (!v.ok) {
    warn(`取不到執行檔版本: ${v.msg}`)
}
if (v.out !== want) {
    warn(`執行檔版本 ${v.out} 與套件版本 ${want} 不同(先前已自行換版); 刪除資料夾 ${fdPkg} 後於技能根執行 npm i 即還原`)
}
console.log(`[set-officecli] 版本 ${want}, 執行檔與套件一致`)
