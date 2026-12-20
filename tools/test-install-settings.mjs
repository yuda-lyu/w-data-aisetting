//install-settings.mjs 之離線測試: node tools/test-install-settings.mjs → 末行 RESULT cases=N fail=0
//以暫存之假 repo(tools/install-settings.mjs＋settings_global.json＋hooks/)與假使用者目錄(USERPROFILE／HOME 指向暫存夾)執行,不動本機真實設定
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let fdT = fs.mkdtempSync(path.join(os.tmpdir(), 'test-install-settings-'))
let n = 0
let bad = 0
let check = (name, ok, info = '') => {
    n++
    if (!ok) {
        bad++
    }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` → ${String(info).slice(-400)}`}`)
}

//mkRepo, 建假 repo;tpl 為 settings_global.json 之內容;renamed 給字串時寫為 tools/renamed-skills.json(未給則無此檔)
let mkRepo = (name, tpl, renamed) => {
    let r = path.join(fdT, name)
    fs.mkdirSync(path.join(r, 'tools'), { recursive: true })
    fs.mkdirSync(path.join(r, 'hooks'), { recursive: true })
    fs.copyFileSync(path.join(root, 'tools', 'install-settings.mjs'), path.join(r, 'tools', 'install-settings.mjs'))
    fs.writeFileSync(path.join(r, 'hooks', 'h1.mjs'), 'console.log(1)\n')
    fs.writeFileSync(path.join(r, 'settings_global.json'), tpl)
    if (typeof renamed === 'string') {
        fs.writeFileSync(path.join(r, 'tools', 'renamed-skills.json'), renamed)
    }
    return r
}
//mkSkill, 於 home 之 ~/.claude/skills 建技能資料夾(含 SKILL.md)
let mkSkill = (home, name) => {
    let fd = path.join(home, '.claude', 'skills', name)
    fs.mkdirSync(fd, { recursive: true })
    fs.writeFileSync(path.join(fd, 'SKILL.md'), `---\nname: ${name}\n---\n`)
    return fd
}
let run = (repo, home, args = []) => {
    let r = spawnSync(process.execPath, [path.join(repo, 'tools', 'install-settings.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, USERPROFILE: home, HOME: home } })
    return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }
}
let tplOk = JSON.stringify({ a: 1, hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node "{{HOME}}/.claude/hooks/h1.mjs"' }] }] } }, null, 2)

//1. 使用者名稱含空白與非 ASCII:{{HOME}} 換為該使用者目錄(正斜線),hook 複製,寫出合法 JSON
let home1 = path.join(fdT, 'Users', 'test 使用者')
fs.mkdirSync(home1, { recursive: true })
let repo1 = mkRepo('repo1', tplOk)
let r = run(repo1, home1)
let fpS1 = path.join(home1, '.claude', 'settings.json')
let s1 = fs.existsSync(fpS1) ? JSON.parse(fs.readFileSync(fpS1, 'utf8')) : {}
let cmd1 = s1.hooks && s1.hooks.SessionStart[0].hooks[0].command
check('{{HOME}} 換為本機使用者目錄', r.code === 0 && cmd1 === `node "${home1.replace(/\\/g, '/')}/.claude/hooks/h1.mjs"`, r.out + ' ' + cmd1)
check('hook 腳本複製至 ~/.claude/hooks', fs.existsSync(path.join(home1, '.claude', 'hooks', 'h1.mjs')), r.out)

//2. 再跑一次:無變更、不產生備份
r = run(repo1, home1)
check('內容相同時無變更且不備份', r.code === 0 && /無變更/.test(r.out) && !fs.existsSync(`${fpS1}.bak`), r.out)

//3. 本機已有不同之 settings.json:整份取代並備份原檔
fs.writeFileSync(fpS1, JSON.stringify({ old: true }))
r = run(repo1, home1)
check('不同時整份取代並備份為 settings.json.bak', r.code === 0 && JSON.parse(fs.readFileSync(`${fpS1}.bak`, 'utf8')).old === true && JSON.parse(fs.readFileSync(fpS1, 'utf8')).a === 1, r.out)

//4. 未知之佔位字:失敗且不寫入
let home4 = path.join(fdT, 'home4')
fs.mkdirSync(home4, { recursive: true })
let repo4 = mkRepo('repo4', tplOk.replace('{{HOME}}', '{{USERNAME}}'))
r = run(repo4, home4)
check('未知佔位字即失敗且不寫入', r.code === 1 && /未知之佔位字/.test(r.out) && !fs.existsSync(path.join(home4, '.claude', 'settings.json')), r.out)

//5. 範本非合法 JSON:失敗且不寫入
let repo5 = mkRepo('repo5', '{ "a": 1, }')
r = run(repo5, home4)
check('範本非合法 JSON 即失敗且不寫入', r.code === 1 && /不是合法 JSON/.test(r.out) && !fs.existsSync(path.join(home4, '.claude', 'settings.json')), r.out)

//6. 使用者目錄含引號(JSON 須跳脫):產出仍為合法 JSON 且值正確
let home6 = path.join(fdT, 'Users', 'a"b')
let ok6 = true
try {
    fs.mkdirSync(home6, { recursive: true })
}
catch (err) {
    ok6 = false //Windows 不允許檔名含引號,略過
}
if (ok6) {
    r = run(repo1, home6)
    let s6 = JSON.parse(fs.readFileSync(path.join(home6, '.claude', 'settings.json'), 'utf8'))
    check('使用者目錄含引號時仍為合法 JSON', s6.hooks.SessionStart[0].hooks[0].command.includes('a"b'), r.out)
}
else {
    console.log('skip 使用者目錄含引號(本平台不允許此檔名)')
}

//7. --dry 不寫入
let home7 = path.join(fdT, 'home7')
fs.mkdirSync(home7, { recursive: true })
r = run(repo1, home7, ['--dry'])
check('--dry 只印不寫', r.code === 0 && /settings\.json →/.test(r.out) && !fs.existsSync(path.join(home7, '.claude')), r.out)
//7b. 不認得之參數(--help、打錯之 --dryrun、與 --dry 並給亦然):只印用法、離開碼 2、不寫入
for (let args of [['--help'], ['--dryrun'], ['--dry', '-h']]) {
    r = run(repo1, home7, args)
    check(`不認得之參數 ${args.join(' ')} 只印用法不寫`, r.code === 2 && /用法/.test(r.out) && !fs.existsSync(path.join(home7, '.claude')), r.out)
}

//8. 已改名技能之舊名資料夾(tools/renamed-skills.json)
//   old-a:新名已裝 → 刪;old-b:新名未裝 → 不刪並提示;old-c:目錄連結 → 只拆連結、目標完好;
//   old-d:內含目錄連結 → 不刪並提示、連結目標完好;「../outside」不是合法名 → 略過、外部資料夾完好
let renamed8 = JSON.stringify({ renamed: { 'old-a': 'new-a', 'old-b': 'new-b', 'old-c': 'new-c', 'old-d': 'new-d', '../outside': 'new-x' } })
let repo8 = mkRepo('repo8', tplOk, renamed8)
let mkHome8 = (name) => {
    let h = path.join(fdT, name)
    let fdA = mkSkill(h, 'old-a')
    fs.mkdirSync(path.join(fdA, 'references'), { recursive: true })
    fs.writeFileSync(path.join(fdA, 'references', 'x.md'), 'x')
    mkSkill(h, 'new-a')
    mkSkill(h, 'old-b')
    let target = path.join(fdT, `${name}-linktarget`)
    fs.mkdirSync(target, { recursive: true })
    fs.writeFileSync(path.join(target, 'keep.txt'), 'keep')
    fs.symlinkSync(target, path.join(h, '.claude', 'skills', 'old-c'), 'junction')
    mkSkill(h, 'new-c')
    let fdD = mkSkill(h, 'old-d')
    fs.symlinkSync(target, path.join(fdD, 'node_modules'), 'junction')
    mkSkill(h, 'new-d')
    let outside = path.join(h, '.claude', 'outside')
    fs.mkdirSync(outside, { recursive: true })
    mkSkill(h, 'new-x')
    return { h, target, outside }
}
let sk8 = (h, n) => path.join(h, '.claude', 'skills', n)
let { h: home8, target: target8, outside: outside8 } = mkHome8('home8')
r = run(repo8, home8)
check('舊名資料夾於新名已裝時刪除(含子目錄)', r.code === 0 && !fs.existsSync(sk8(home8, 'old-a')) && fs.existsSync(path.join(sk8(home8, 'new-a'), 'SKILL.md')) && /已刪除舊名技能 .*old-a/.test(r.out), r.out)
check('新名未裝時不刪舊名並提示', fs.existsSync(path.join(sk8(home8, 'old-b'), 'SKILL.md')) && /old-b 未刪:新名 new-b 尚未安裝/.test(r.out), r.out)
let lc = (() => {
    try {
        fs.lstatSync(sk8(home8, 'old-c'))
        return true
    }
    catch (err) {
        return false
    }
})()
check('舊名為目錄連結時只拆連結、目標完好', !lc && fs.readFileSync(path.join(target8, 'keep.txt'), 'utf8') === 'keep', r.out)
check('舊名資料夾內含連結時不刪並提示、連結目標完好', fs.existsSync(path.join(sk8(home8, 'old-d'), 'SKILL.md')) && /old-d 內含連結/.test(r.out) && fs.existsSync(path.join(target8, 'keep.txt')), r.out)
check('不合法之技能名略過、外部資料夾完好', fs.existsSync(outside8) && /「\.\.\/outside → new-x」不是合法技能名/.test(r.out), r.out)
check('清理舊名後 settings.json 照常寫入', JSON.parse(fs.readFileSync(path.join(home8, '.claude', 'settings.json'), 'utf8')).a === 1, r.out)
//拆除測試內建立之目錄連結(old-d/node_modules),再由末尾 rmSync 清理
fs.unlinkSync(path.join(sk8(home8, 'old-d'), 'node_modules'))

//9. --dry:列出將刪除之舊名資料夾、不刪
let { h: home9 } = mkHome8('home9')
r = run(repo8, home9, ['--dry'])
check('--dry 列出將刪除之舊名技能且不刪', r.code === 0 && /將刪除舊名技能 .*old-a/.test(r.out) && /將刪除舊名技能 .*old-c\(目錄連結,只拆連結\)/.test(r.out) && fs.existsSync(path.join(sk8(home9, 'old-a'), 'SKILL.md')), r.out)
fs.unlinkSync(sk8(home9, 'old-c'))
fs.unlinkSync(path.join(sk8(home9, 'old-d'), 'node_modules'))

//10. renamed-skills.json 壞掉:提示並略過清理,settings.json 照常寫入
let home10 = path.join(fdT, 'home10')
mkSkill(home10, 'old-a')
mkSkill(home10, 'new-a')
let repo10 = mkRepo('repo10', tplOk, '{ bad json')
r = run(repo10, home10)
check('renamed-skills.json 解析失敗時略過清理而不中止', r.code === 0 && /解析失敗/.test(r.out) && fs.existsSync(path.join(sk8(home10, 'old-a'), 'SKILL.md')) && fs.existsSync(path.join(home10, '.claude', 'settings.json')), r.out)

//11. 本庫實際之範本與 hooks/: PreToolUse 鉤子(bash-inline-backtick-guard)之安裝與登錄, 既有登錄不變; 以登錄之指令字串實跑
{
    let home11 = path.join(fdT, 'Users', 'hook 使用者')
    fs.mkdirSync(home11, { recursive: true })
    let repo11 = mkRepo('repo11', fs.readFileSync(path.join(root, 'settings_global.json'), 'utf8'))
    for (let f of fs.readdirSync(path.join(root, 'hooks'))) {
        fs.copyFileSync(path.join(root, 'hooks', f), path.join(repo11, 'hooks', f))
    }
    r = run(repo11, home11)
    let guard = 'bash-inline-backtick-guard.mjs'
    let fpGuard = path.join(home11, '.claude', 'hooks', guard)
    let fpGuardSrc = path.join(root, 'hooks', guard)
    check('新鉤子複製至 ~/.claude/hooks 且內容相同', r.code === 0 && fs.existsSync(fpGuard) && fs.existsSync(fpGuardSrc) && fs.readFileSync(fpGuard).equals(fs.readFileSync(fpGuardSrc)), r.out)
    let s11 = JSON.parse(fs.readFileSync(path.join(home11, '.claude', 'settings.json'), 'utf8'))
    let cmdOf = (f) => `node "${home11.replace(/\\/g, '/')}/.claude/hooks/${f}"`
    let want = [{ matcher: 'Bash', hooks: [{ type: 'command', command: cmdOf(guard), timeout: 10 }] }]
    check('PreToolUse 登錄:matcher Bash、指令展開 {{HOME}}、timeout 10', JSON.stringify(s11.hooks.PreToolUse) === JSON.stringify(want), JSON.stringify(s11.hooks.PreToolUse))
    let keep = [{ hooks: [{ type: 'command', command: cmdOf('transcript-size-warn.mjs'), timeout: 10 }] }]
    check('既有之 UserPromptSubmit、SessionStart 登錄不變', JSON.stringify(s11.hooks.UserPromptSubmit) === JSON.stringify(keep) && JSON.stringify(s11.hooks.SessionStart) === JSON.stringify(keep) && Object.keys(s11.hooks).length === 3, JSON.stringify(s11.hooks))
    let registered = s11.hooks.PreToolUse?.[0]?.hooks?.[0]?.command || 'node -e "process.exit(9)"'
    let fire = (command) => spawnSync(registered, { shell: true, input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8', timeout: 10000, windowsHide: true })
    let hit = fire('node -e "`x`"')
    let decision = ''
    try {
        decision = JSON.parse(hit.stdout).hookSpecificOutput.permissionDecision
    }
    catch (err) {}
    check('依登錄之指令實跑:行內程式碼反引號回 deny', hit.status === 0 && decision === 'deny', `status=${hit.status} out=${hit.stdout} err=${hit.stderr}`)
    let pass = fire('node -e "1"')
    check('依登錄之指令實跑:一般指令無輸出放行', pass.status === 0 && pass.stdout === '' && pass.stderr === '', `status=${pass.status} out=${pass.stdout} err=${pass.stderr}`)
}

fs.rmSync(fdT, { recursive: true, force: true })
console.log(`RESULT cases=${n} fail=${bad}`)
