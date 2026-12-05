//安裝全域設定與 hook(由 sync.bat 呼叫, 亦可手動執行): node <本 repo>/tools/install-settings.mjs [--dry]
//做三件事:
//  1. 把本 repo hooks/ 之 *.mjs 複製到 ~/.claude/hooks/(hook 腳本)
//  2. 刪除 ~/.claude/skills 內已改名技能之舊名資料夾(對照 tools/renamed-skills.json; sync.bat 之 robocopy 不刪,
//     不刪則舊名與新名兩份並存於技能清單). 只在新名資料夾已有 SKILL.md 時刪; 舊名為目錄連結者只拆連結;
//     舊名資料夾內含目錄連結者不刪(提示手動處理); 刪除失敗只提示, 不中止同步
//  3. 以本 repo 之 settings_global.json 為範本產生 ~/.claude/settings.json(整份取代, 即同步):
//     範本內之 {{HOME}} 換為本機使用者目錄(os.homedir(), 正斜線, 如 C:/Users/<使用者>), 使範本不寫死使用者
//安全: 範本須為合法 JSON、不得殘留未知之 {{...}}、產出須為合法 JSON; 有變更才寫, 寫前備份為 settings.json.bak, 以暫存檔改名寫入
//--dry: 只印出將寫入之 settings.json、將複製之 hook 與將刪除之舊名技能資料夾, 不寫入不刪除
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

//只認 --dry; 其他參數(如 --help、打錯之 --dryrun)一律只印用法、離開碼 2、不寫入不刪除(2026-12-05: 曾以 --help 查用法而實際寫入 settings.json)
let unknownArgs = process.argv.slice(2).filter((a) => a !== '--dry')
if (unknownArgs.length > 0) {
    console.log(`[install-settings] 用法: node tools/install-settings.mjs [--dry](不認得之參數: ${unknownArgs.join(' ')};未執行任何寫入)`)
    process.exit(2)
}
let dry = process.argv.includes('--dry')
let root =path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let fpTpl = path.join(root, 'settings_global.json')
let fdHooksSrc = path.join(root, 'hooks')
let fdClaude = path.join(os.homedir(), '.claude')
let fdHooks = path.join(fdClaude, 'hooks')
let fpSettings = path.join(fdClaude, 'settings.json')

let fail = (msg) => {
    console.log(`[install-settings] FAIL ${msg}`)
    process.exit(1)
}

//render, 範本之佔位字代換; 佔位字之值以 JSON 字串跳脫(路徑含引號或反斜線亦不破壞 JSON)
let home = os.homedir().replace(/\\/g, '/')
let vars = { HOME: home }
let tpl = fs.readFileSync(fpTpl, 'utf8')
try {
    JSON.parse(tpl)
}
catch (err) {
    fail(`${fpTpl} 不是合法 JSON: ${err.message}`)
}
let out = tpl.replace(/\{\{(\w+)\}\}/g, (s, k) => {
    if (!(k in vars)) {
        fail(`${fpTpl} 含未知之佔位字 ${s}(只支援 ${Object.keys(vars).map((v) => `{{${v}}}`).join('、')})`)
    }
    return JSON.stringify(vars[k]).slice(1, -1)
})
let settings = null
try {
    settings = JSON.parse(out)
}
catch (err) {
    fail(`代換後不是合法 JSON: ${err.message}`)
}
let text = JSON.stringify(settings, null, 2) + '\n'

let hookFiles = fs.existsSync(fdHooksSrc) ? fs.readdirSync(fdHooksSrc).filter((f) => f.endsWith('.mjs')) : []

//已改名技能之舊名資料夾: 列出待刪者(舊名存在、新名已有 SKILL.md); 名稱須為小寫英數連字號(不接受路徑)
let fdSkillsDst = path.join(fdClaude, 'skills')
let fpRenamed = path.join(root, 'tools', 'renamed-skills.json')
let reSkillName = /^[a-z0-9]+(-[a-z0-9]+)*$/
let lstatOrNull = (fp) => {
    try {
        return fs.lstatSync(fp)
    }
    catch (err) {
        return null
    }
}
//hasLink, 資料夾內(遞迴)是否含目錄連結或符號連結(遞迴刪除前須先確認, 以免連結目標被波及)
let hasLink = (fd) => {
    for (let d of fs.readdirSync(fd, { withFileTypes: true })) {
        let fp = path.join(fd, d.name)
        let st = lstatOrNull(fp)
        if (d.isSymbolicLink() || (st && st.isSymbolicLink())) {
            return fp
        }
        if (st && st.isDirectory()) {
            let r = hasLink(fp)
            if (r) {
                return r
            }
        }
    }
    return null
}
let obsolete = []
if (fs.existsSync(fpRenamed)) {
    let renamed = {}
    try {
        renamed = JSON.parse(fs.readFileSync(fpRenamed, 'utf8')).renamed || {}
    }
    catch (err) {
        console.log(`[install-settings] WARN ${fpRenamed} 解析失敗,略過舊名技能資料夾之清理: ${err.message}`)
    }
    for (let [o, nn] of Object.entries(renamed)) {
        if (!reSkillName.test(o) || !reSkillName.test(nn) || o === nn) {
            console.log(`[install-settings] WARN renamed-skills.json 之「${o} → ${nn}」不是合法技能名,略過`)
            continue
        }
        let fpOld = path.join(fdSkillsDst, o)
        let st = lstatOrNull(fpOld)
        if (!st) {
            continue
        }
        if (!fs.existsSync(path.join(fdSkillsDst, nn, 'SKILL.md'))) {
            console.log(`[install-settings] WARN 舊名技能資料夾 ${fpOld} 未刪:新名 ${nn} 尚未安裝`)
            continue
        }
        obsolete.push({ o, nn, fpOld, isLink: st.isSymbolicLink() })
    }
}

if (dry) {
    console.log(`[install-settings] hooks → ${fdHooks}: ${hookFiles.join(', ') || '(無)'}`)
    for (let x of obsolete) {
        console.log(`[install-settings] 將刪除舊名技能 ${x.fpOld}${x.isLink ? '(目錄連結,只拆連結)' : ''}(已改名為 ${x.nn})`)
    }
    console.log(`[install-settings] settings.json → ${fpSettings}:`)
    process.stdout.write(text)
    process.exit(0)
}

fs.mkdirSync(fdHooks, { recursive: true })
for (let f of hookFiles) {
    fs.copyFileSync(path.join(fdHooksSrc, f), path.join(fdHooks, f))
    console.log(`[install-settings] copy hook ${path.join(fdHooks, f)}`)
}

for (let x of obsolete) {
    try {
        if (x.isLink) {
            fs.unlinkSync(x.fpOld) //只拆連結, 不動其目標
        }
        else {
            let link = hasLink(x.fpOld)
            if (link) {
                console.log(`[install-settings] WARN 舊名技能資料夾 ${x.fpOld} 內含連結 ${link},未刪(請先拆連結再手動刪除)`)
                continue
            }
            fs.rmSync(x.fpOld, { recursive: true, force: true })
        }
        if (lstatOrNull(x.fpOld)) {
            console.log(`[install-settings] WARN 舊名技能資料夾 ${x.fpOld} 刪除後仍存在(可能被占用),請手動刪除`)
            continue
        }
        console.log(`[install-settings] 已刪除舊名技能 ${x.fpOld}(已改名為 ${x.nn})`)
    }
    catch (err) {
        console.log(`[install-settings] WARN 舊名技能資料夾 ${x.fpOld} 刪除失敗,請手動刪除: ${err.message}`)
    }
}

let old = fs.existsSync(fpSettings) ? fs.readFileSync(fpSettings, 'utf8') : null
if (old !== null && old.replace(/\r\n/g, '\n') === text) {
    console.log(`[install-settings] ${fpSettings} 無變更`)
    process.exit(0)
}
if (old !== null) {
    fs.copyFileSync(fpSettings, `${fpSettings}.bak`)
}
let fpTmp = `${fpSettings}.${process.pid}.tmp`
fs.writeFileSync(fpTmp, text)
JSON.parse(fs.readFileSync(fpTmp, 'utf8'))
fs.renameSync(fpTmp, fpSettings)
console.log(`[install-settings] 已寫入 ${fpSettings}(以 settings_global.json 產生,{{HOME}}=${home}${old !== null ? ';原檔備份為 settings.json.bak' : ''})`)
