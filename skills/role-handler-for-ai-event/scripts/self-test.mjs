//watch-gitea-issue.mjs 之自驗: 本機假 Gitea(listen(0))＋隔離之測試中樞(另一埠、./tmp/ 下之假事件根與假家目錄), 不連外、不碰真實中樞
//用法: node self-test.mjs (不接受任何參數); 於要放 ./tmp/ 之資料夾執行, 暫存於 ./tmp/ai-event-selftest, 結束即刪
//末行 RESULT cases=N fail=M; 離開碼 0 全過、1 有失敗、2 參數錯
//需要自本檔位置解析得到 w-manage-ai(裝於技能根)
import fs from 'node:fs'
import os from 'node:os'
import net from 'node:net'
import http from 'node:http'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

if (process.argv.length > 2) {
    console.error('用法: node self-test.mjs (不接受任何參數)')
    process.exit(2)
}

let REAL_PORT = 8717
let dirScripts = path.dirname(fileURLToPath(import.meta.url))
let fpWatch = path.join(dirScripts, 'watch-gitea-issue.mjs')
let dirPkg = path.dirname(createRequire(import.meta.url).resolve('w-manage-ai/package.json'))
let dirReal = path.join(os.homedir(), '.w-manage-ai')

let dirBase = path.resolve('tmp', 'ai-event-selftest')
let dirHome = path.join(dirBase, 'home')
let dirEvent = path.join(dirBase, 'event')
let dirState = path.join(dirBase, 'state')
let fpToken = path.join(dirBase, 'token.txt')
let TOKEN = 'selftest-token-7f3a'

let cases = 0
let fails = 0
let ok = (name, cond, detail = '') => {
    cases++
    if (cond) {
        console.log(`PASS ${name}`)
    }
    else {
        fails++
        console.log(`FAIL ${name}: ${String(detail).replace(/\s+/g, ' ').slice(0, 600)}`)
    }
}
let sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let until = async (cond, ms = 20000) => {
    let end = Date.now() + ms
    while (!cond()) {
        if (Date.now() > end) {
            return false
        }
        await sleep(50)
    }
    return true
}
let read = (fp) => {
    try {
        return fs.readFileSync(fp, 'utf8')
    }
    catch (e) {
        return ''
    }
}

//子行程一律以假家目錄執行: 即使某處漏給事件根, 也落不到真實之 ~/.w-manage-ai
let env = { ...process.env, HOME: dirHome, USERPROFILE: dirHome }
let children = new Set()
let start = (file, args, log) => {
    let fd = fs.openSync(log, 'w') //stdout、stderr 併入同一檔, 同 SKILL.md §8 之起動寫法
    let child = spawn(process.execPath, [file, ...args], { cwd: dirBase, env, windowsHide: true, stdio: ['ignore', fd, fd] })
    fs.closeSync(fd)
    children.add(child)
    let done = new Promise((resolve) => child.on('exit', (code) => {
        children.delete(child)
        resolve(code)
    }))
    return { child, done, log }
}
let finish = async (p, ms = 20000) => {
    let t = setTimeout(() => p.child.kill(), ms)
    let code = await p.done
    clearTimeout(t)
    return code
}
let freePort = () => new Promise((resolve, reject) => {
    let s = net.createServer()
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
        let { port } = s.address()
        s.close(() => resolve(port))
    })
})

fs.rmSync(dirBase, { recursive: true, force: true })
fs.mkdirSync(dirHome, { recursive: true })
fs.writeFileSync(fpToken, TOKEN + '\n', 'utf8')

let port = await freePort()
let under = (p, root) => !path.relative(root, p).startsWith('..') && !path.isAbsolute(path.relative(root, p))
if (port === REAL_PORT || under(dirEvent, dirReal)) {
    console.error(`FAILED 測試中樞未隔離(port=${port}), 中止`)
    fs.rmSync(dirBase, { recursive: true, force: true })
    process.exit(1)
}
let hubOpt = ['--port', String(port), '--event-root', dirEvent]

//假 Gitea: 一個 issue, 狀態與留言由測試改
let issue = { state: 'open' }
let comments = []
let badAuth = 0
let nComments = 0
let gitea = http.createServer((req, res) => {
    if (req.headers.authorization !== `token ${TOKEN}`) {
        badAuth++
    }
    let body = null
    if (req.url === '/api/v1/repos/o/r/issues/1') {
        body = issue
    }
    else if (req.url === '/api/v1/repos/o/r/issues/1/comments') {
        nComments++
        body = comments
    }
    res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body || {}))
})
await new Promise((resolve) => gitea.listen(0, '127.0.0.1', resolve))
let giteaPort = gitea.address().port
let base = `http://127.0.0.1:${giteaPort}/api/v1/repos/o/r`

let TARGET = 'selftest_watch'
let seq = 0
let watch = (extra = [], tokenFile = fpToken) => start(fpWatch, ['--base', base, '--issue', '1', '--target', TARGET, '--token-file', tokenFile, '--every-min', '1', '--state-dir', dirState, ...hubOpt, ...extra], path.join(dirBase, `watch-${++seq}.log`))
let linesOf = (p) => read(p.log).split(/\r?\n/).filter((s) => s !== '')
let ISO = '\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z'
let startRe = new RegExp(`^${ISO} START issue=#1 target=${TARGET} pid=(\\d+) every-min=1 until=(${ISO}) seen=(\\d+)$`)
let noSecret = (text) => !text.includes(TOKEN) && !text.includes('http') && !text.includes('127.0.0.1') && !text.includes(String(giteaPort)) && !text.includes('/repos/')

//接收端: 收完目前待通知之事件
let drain = async () => {
    let events = []
    for (let i = 0; i < 10; i++) {
        let p = start(path.join(dirPkg, 'eventWait.mjs'), ['--target', TARGET, '--timeout-min', '0.05', ...hubOpt], path.join(dirBase, `wait-${++seq}.log`))
        let code = await finish(p)
        for (let l of linesOf(p)) {
            try {
                events.push(JSON.parse(l))
            }
            catch (e) {}
        }
        if (code !== 0) {
            break
        }
    }
    return events
}

try {
    let hub = start(path.join(dirPkg, 'eventHub.mjs'), hubOpt, path.join(dirBase, 'hub.out'))
    let up = await until(() => read(path.join(dirEvent, 'hub.pid')).trim() === String(hub.child.pid))
    ok('H0 隔離之測試中樞起動(另一埠、假事件根)', up, read(hub.log))
    if (!up) {
        throw new Error('測試中樞未起動')
    }
    await drain() //先連一次: 登記對象(同 SKILL.md §8)

    //1. issue 開啟中、有一則留言: 起動列與存活
    comments = [{ id: 11, user: { login: 'someone' }, created_at: '', body: 'received' }]
    let t0 = Date.now()
    let w1 = watch()
    let ticked = await until(() => nComments > 0 && /"seen":\[11\]/.test(read(path.join(dirState, `${crypto.createHash('sha256').update(base).digest('hex').slice(0, 16)}-1.json`))))
    let l1 = linesOf(w1)
    let m1 = startRe.exec(l1[0] || '')
    ok('W1 日誌首行為 START(issue、對象、pid、間隔、到期時刻、已通知之留言數 0)', ticked && !!m1 && m1[3] === '0', read(w1.log) || '(日誌為空)')
    let alive = false
    try {
        alive = !!m1 && process.kill(Number(m1[1]), 0)
    }
    catch (e) {}
    ok('W2 START 之 pid 即監看行程且存活', !!m1 && Number(m1[1]) === w1.child.pid && alive, `${m1 && m1[1]} vs ${w1.child.pid}`)
    let until1 = m1 ? Date.parse(m1[2]) - t0 : 0
    ok('W3 到期時刻為起動後約 72 小時', Math.abs(until1 - 72 * 3600 * 1000) < 60000, until1)
    w1.child.kill()
    await w1.done

    //2. 重起: 已通知之留言數; issue 關閉 -> EXIT closed、離開碼 0
    issue = { state: 'closed' }
    let w2 = watch()
    let c2 = await finish(w2)
    let l2 = linesOf(w2)
    let m2 = startRe.exec(l2[0] || '')
    ok('W4 重起之 START 列出已通知之留言數 1', !!m2 && m2[3] === '1', read(w2.log) || '(日誌為空)')
    ok('W5 issue 已關閉: 離開碼 0', c2 === 0, `${c2} ${read(w2.log)}`)
    ok('W6 末行為 EXIT issue=#1 closed', new RegExp(`^${ISO} EXIT issue=#1 closed$`).test(l2[l2.length - 1] || ''), read(w2.log) || '(日誌為空)')

    //3. 到期: EXIT expired、離開碼 0
    issue = { state: 'open' }
    let w3 = watch(['--max-hours', '0.0001'])
    let c3 = await finish(w3)
    let l3 = linesOf(w3)
    ok('W7 監看到期: 離開碼 0, 末行為 EXIT issue=#1 expired', c3 === 0 && new RegExp(`^${ISO} EXIT issue=#1 expired$`).test(l3[l3.length - 1] || ''), `${c3} ${read(w3.log) || '(日誌為空)'}`)

    //4. 權杖檔讀不到: 日誌看得到原因(2>&1)
    let w4 = watch([], path.join(dirBase, 'nope.txt'))
    let c4 = await finish(w4)
    ok('W8 對照: 起動即失敗者離開碼非 0 且日誌有 FAILED', c4 !== 0 && /FAILED /.test(read(w4.log)), `${c4} ${read(w4.log)}`)

    let logs = [w1, w2, w3].map((p) => read(p.log)).join('')
    ok('W9 輸出不含網址與權杖; 權杖確有用於查詢', noSecret(logs) && badAuth === 0 && nComments >= 3, `badAuth=${badAuth} ${logs}`)

    let events = await drain()
    let types = events.map((e) => e.type)
    ok('W10 事件照舊送達: gitea-received、gitea-comment、gitea-closed、gitea-watch-expired', ['gitea-received', 'gitea-comment', 'gitea-closed', 'gitea-watch-expired'].every((t) => types.includes(t)), JSON.stringify(types))
}
catch (err) {
    ok('X 自驗執行中未拋錯', false, err.stack || err.message)
}
finally {
    for (let child of [...children]) {
        let done = new Promise((resolve) => child.on('exit', resolve))
        child.kill()
        await done
    }
    gitea.closeAllConnections()
    await new Promise((resolve) => gitea.close(resolve))
    fs.rmSync(dirBase, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
    ok('Z 夾具已刪除', !fs.existsSync(dirBase), dirBase)
}

console.log(`RESULT cases=${cases} fail=${fails}`)
process.exit(fails > 0 ? 1 : 0)
