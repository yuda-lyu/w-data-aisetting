//等候一個 Gitea issue 之變化, 以本機事件中樞(w-manage-ai 之 eventSend)通知等候中之 session; session 不必自己輪詢(全域技能 role-handler-for-ai-event 附帶; 2026-12-18 自 manage-claude 移來)
//本程式定時查詢 Gitea API(不耗 AI token), 有新留言、已關閉、監看到期、連續查詢失敗時各發一則事件; 以 detached 執行
//用法: node watch-gitea-issue.mjs --base <repo 之 API 網址> --issue <編號> --target <對象名>
//          [--token-env <環境變數名>] [--token-file <檔>] [--every-min 10] [--max-hours 72] [--state-dir <夾>] [--port N] [--event-root <夾>]
//  --base: 如 https://<主機>/api/v1/repos/<擁有者>/<倉庫>(本程式不內建任何主機位址)
//  權杖: 先讀 --token-env 所指之環境變數, 否則讀 --token-file; 皆無則匿名查詢(公開庫); 權杖只放在請求標頭, 不印出、不寫入事件
//  --state-dir: 已通知之留言記錄(預設 ~/.w-manage-ai/event/watch-gitea); 重起時不重複通知
//事件(type; content 為一行摘要, meta 為 { issue, commentId?, state? }):
//  gitea-received 第一則留言(對方已收件); gitea-comment 新留言; gitea-closed 已關閉(本程式結束);
//  gitea-watch-expired 達 --max-hours 仍未關閉(本程式結束); gitea-watch-error 連續 3 次查詢失敗(之後照常續查)
//離開碼: 0 已關閉或到期; 1 參數錯、找不到 issue、權杖無效; 中樞不可連時不結束, 記入 stderr 並於下一輪重送
//stdout: 起動時一行 START(issue、對象、pid、間隔、到期時刻、已通知之留言數), 因已關閉或到期而結束時一行 EXIT(closed、expired); 不含網址與權杖
//  以 detached 起時把 stdout、stderr 導向日誌檔, 首行之 START 供確認在跑(存亡以其 pid 判定)
import fs from 'fs'
import os from 'os'
import crypto from 'crypto'
import path from 'path'
import wme from 'w-manage-ai/src/WManageAiEvent.mjs'

let args = process.argv.slice(2)
let val = (k, d) => {
    let i = args.indexOf(k)
    return i >= 0 ? args[i + 1] : d
}
let fail = (m) => {
    console.error(`FAILED ${m}`)
    process.exit(1)
}

let base = String(val('--base', '')).replace(/\/+$/, '')
let num = val('--issue', '')
let target = val('--target', '')
if (!/^https?:\/\/\S+\/repos\/[^/]+\/[^/]+$/.test(base) || !/^\d+$/.test(num) || !target) {
    fail('usage: node watch-gitea-issue.mjs --base <https://<主機>/api/v1/repos/<擁有者>/<倉庫>> --issue <編號> --target <對象名>')
}
let everyMin = Number(val('--every-min', '10'))
let maxHours = Number(val('--max-hours', '72'))
if (!(everyMin >= 1 && everyMin <= 1440) || !(maxHours > 0 && maxHours <= 720)) {
    fail('--every-min 須為 1～1440、--max-hours 須為 0～720 之正數')
}
let optHub = {}
if (val('--port')) {
    optHub.port = Number(val('--port'))
}
if (val('--event-root')) {
    optHub.eventRoot = path.resolve(val('--event-root'))
}

let token = ''
if (val('--token-env')) {
    token = String(process.env[val('--token-env')] || '').trim()
}
if (!token && val('--token-file')) {
    try {
        token = fs.readFileSync(val('--token-file'), 'utf8').trim()
    }
    catch (err) {
        fail('--token-file 讀不到')
    }
}
let headers = token ? { Authorization: `token ${token}` } : {}

//狀態檔以 base 與編號區分(檔名為雜湊, 不含網址)
let key = `${crypto.createHash('sha256').update(base).digest('hex').slice(0, 16)}-${num}`
let fdState = path.resolve(val('--state-dir', path.join(os.homedir(), '.w-manage-ai', 'event', 'watch-gitea')))
let fpState = path.join(fdState, `${key}.json`)
let state = { seen: [], received: false, errNotified: false }
try {
    state = { ...state, ...JSON.parse(fs.readFileSync(fpState, 'utf8')) }
}
catch (err) {}
let saveState = () => {
    fs.mkdirSync(fdState, { recursive: true })
    let fpTmp = `${fpState}.tmp-${process.pid}`
    fs.writeFileSync(fpTmp, JSON.stringify(state) + '\n', 'utf8')
    fs.renameSync(fpTmp, fpState)
}

let getJson = async (url) => {
    let r = await fetch(url, { headers, signal: AbortSignal.timeout(30000) })
    if (r.status === 404 || r.status === 401 || r.status === 403) {
        fail(`HTTP ${r.status}: 找不到 issue #${num} 或權杖無效`)
    }
    if (!r.ok) {
        throw new Error(`HTTP ${r.status}`)
    }
    return r.json()
}

//發布一則; id 由內容決定, 同一則重送時接收端只通知一次; 中樞不可連者回 false(下一輪重送)
let send = async (id, type, content, meta) => {
    try {
        await wme.eventSend({ id, target, type, source: 'watch-gitea-issue', content: content.slice(0, 4000), meta }, optHub)
        return true
    }
    catch (err) {
        console.error(`${new Date().toISOString()} send ${type} failed: ${err.code || ''} ${err.message}`)
        return false
    }
}

let line = (s) => String(s || '').replace(/\s+/g, ' ').trim()

let tick = async () => {
    let issue = await getJson(`${base}/issues/${num}`)
    let comments = await getJson(`${base}/issues/${num}/comments`)
    for (let c of comments) {
        if (state.seen.includes(c.id)) {
            continue
        }
        if (!state.received) {
            if (!await send(`gitea-${num}-received`, 'gitea-received', `#${num} 已有第一則留言(${line(c.user?.login)})`, { issue: Number(num) })) {
                return null
            }
            state.received = true
            saveState()
        }
        let text = `#${num} ${line(c.user?.login)} ${c.created_at || ''}: ${line(c.body)}`
        if (!await send(`gitea-${num}-c${c.id}`, 'gitea-comment', text, { issue: Number(num), commentId: c.id })) {
            return null
        }
        state.seen.push(c.id)
        saveState()
    }
    return { closed: issue.state === 'closed', count: comments.length }
}

let nErr = 0
let tEnd = Date.now() + maxHours * 3600 * 1000
console.log(`${new Date().toISOString()} START issue=#${num} target=${target} pid=${process.pid} every-min=${everyMin} until=${new Date(tEnd).toISOString()} seen=${state.seen.length}`)
for (;;) {
    let r = null
    try {
        r = await tick()
        nErr = 0
        if (state.errNotified) {
            state.errNotified = false
            saveState()
        }
    }
    catch (err) {
        nErr++
        if (nErr === 3 && !state.errNotified) {
            if (await send(`gitea-${num}-err-${Date.now()}`, 'gitea-watch-error', `#${num} 連續 3 次查詢失敗: ${line(err.message)}`, { issue: Number(num) })) {
                state.errNotified = true
                saveState()
            }
        }
    }
    if (r && r.closed) {
        if (await send(`gitea-${num}-closed`, 'gitea-closed', `#${num} 已關閉(留言 ${r.count} 則)`, { issue: Number(num), state: 'closed' })) {
            console.log(`${new Date().toISOString()} EXIT issue=#${num} closed`)
            process.exit(0)
        }
    }
    let wait = everyMin * 60 * 1000
    if (Date.now() + wait >= tEnd) {
        await send(`gitea-${num}-expired-${Date.now()}`, 'gitea-watch-expired', `#${num} 監看 ${maxHours} 小時到期仍未關閉`, { issue: Number(num) })
        console.log(`${new Date().toISOString()} EXIT issue=#${num} expired`)
        process.exit(0)
    }
    await new Promise((resolve) => setTimeout(resolve, wait))
}
