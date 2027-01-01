//全域技能與全域設定原稿之自檢(主控 agent, 2026-10-22; 使用者指示: 調整時或推送前輔助自檢)
//用法: node <本 repo>/tools/check-skills.mjs [--quiet]
//      repo 根目錄由本檔位置推得(tools/ 之上一層),不依賴工作目錄; --quiet 只印錯誤
//檢查:
//  [技能] skills/<名>/SKILL.md 存在; frontmatter 有 name 與 description; name 與資料夾名相同且為小寫連字號(≤64 字);
//         description 非空且不逾 200 字(DESC_LIMIT, code point): Claude Code 之技能清單總預算為 context 之 1%, 超出時從最少用之技能起把說明截掉,
//         說明一長, 不常用之技能就只剩名稱而不再自動觸發
//  [全域] CLAUDE_global.md 不逾 GLOBAL_LINES 行與 GLOBAL_BYTES 位元組(每個 session 與子代理都整份載入); 〈情境與技能〉表右欄之技能名須為既有技能
//  [連結] 技能內 markdown 相對連結之目標檔存在(含 references/ 等子檔; 略過 http、mailto、純錨點)
//  [引用] CLAUDE_global.md 與技能內 skill[名] 之名稱須為 skills/ 下既有技能
//  [同步] sync.bat 須純 ASCII 且全為 CRLF(cmd.exe 對 LF 批次檔之 goto 標籤不可靠)
//  [設定] settings_global.json 須為合法 JSON、不得寫死使用者路徑(用 {{HOME}})、只用已知佔位字、hook 指令引用之 hooks/<檔> 須存在
//  [依賴] skills/.npmrc 須存在且除註解外只有一行 registry=<http(s) 網址>(不得含權杖等其他設定);
//         skills/package.json 之自有套件(wsemi、w-*)寫 ^x.y.z、外部套件寫確切版本 x.y.z(外部經檢查才升版, ^ 會讓各台 npm update 未經檢查即升)
//  [公開] 本 repo 為 GitHub 公開庫: 追蹤檔(含未忽略之新檔)不得含金鑰樣式; 內網 IPv4(127.0.0.1、0.0.0.0 除外)只可出現於 CLAUDE_global.md 與 skills/.npmrc 之 registry 一行
//  [同步區塊] 同名 <!-- sync-block:名 --> 區塊在各成員技能之 SKILL.md 須逐字相同(內容去行尾空白與首尾空行後比 sha256; 成員與區塊名設於 SYNC_BLOCKS;
//         成員資料夾不存在、缺區塊、同名多組、標記不成對、內容不一致、非成員或未列於設定之區塊名,皆為錯誤)
//  [工具] 技能內指令(圍欄程式碼區塊或行內程式碼之指令位置)用到本機沒有之工具(MISSING_TOOLS: jq、rg、pwsh、wmic)則提示; 同段已寫「若有／本機未必有／
//         已移除／須另裝／未內建」、同行寫「改用／替代」、或路徑列於 MISSING_TOOL_ALLOW(如 dispatch-codex 之 rg)者不報
//  [節號] 技能內「§N.M」自我引用須對得到本技能內某份 .md 之編號標題(找不到即提示); 前綴指向他技能(skill[名]、技能名)、全域設定、他份文件
//         (含 .md 檔名者改查該檔)或文獻引用(年份)者為跨文件引用,不在此限
//  [連結] 另: 行內程式碼內之 ](…) 字樣不算連結(說明文件常以行內程式碼寫出正規式或範例)
//  [命名] 技能名(資料夾名)須為 role-<角色,英文 er 或 or 結尾>-for-<用途>(使用者 2026-12-05 定, 同日裁示放寬 or; README〈技能命名規則〉);
//         dispatch-*、fetch-*、manage-*(使用者 2026-12-13 指名 manage-claude)、update-pks 除外
//  [舊名] tools/renamed-skills.json 之舊名(renamed 之鍵)與已退役之前綴(retiredPrefixes 之鍵)不得再出現於追蹤檔;
//         同一行同時寫出其新名者視為改名紀錄而不報; 略過 skillsOld/、skillsTemp/、tmp/、使用者草稿(CLAUDE_temp*.md、g_*.md)、
//         日期歸檔(*_YYYYMMDD.md)與 renamed-skills.json 本身
//  [中立] skills/dispatch-*/ 之現行敘述不得含代使用端取捨之字樣(NEUTRAL_BANNED; 模型之資料政策只標示,是否使用由使用端依其專案自行決定);
//         例外: references/*-check-history.md(各版查核之歷程紀錄)、同一行含「官方」且禁詞位於「」內之逐字引用
//  [隱形] 追蹤檔(含未忽略之新檔)含罕見空白或不可見字元(U+00A0、U+00AD、U+200B～U+200F、U+2028、U+2029、U+2060、非檔首之 U+FEFF)即提示
//  [引數] SKILL.md 不得含 $ 緊接數字: 帶引數調用時, Claude Code 以引數取代 $0、$1…(程式碼區塊內亦然), 費用、awk 欄位、Excel 絕對位址因而變成別的字;
//         references/ 等子檔不經取代, 不在此限
//結果: 第一行為 CHECK-SKILLS errors=<n> warnings=<m>; 有錯誤離開碼 1, 只有提示離開碼 0
import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'

//同步區塊: 同名區塊在各成員技能之 SKILL.md 須逐字相同(三份 officecli 技能之共同段落,使用者 2026-11-30 裁示指定一份為準、逐字同步)
//  標記(獨立成行,圍欄程式碼區塊內者不算): <!-- sync-block:名 --> 開始, <!-- /sync-block:名 --> 結束; 清單之第一個成員為比對基準
const SYNC_BLOCKS = {
    'officecli-install': ['role-operator-for-docx', 'role-operator-for-pptx', 'role-operator-for-xlsx'],
    'officecli-engine': ['role-operator-for-docx', 'role-operator-for-pptx', 'role-operator-for-xlsx'],
}

//本機沒有之工具(技能內之指令不得依賴; 已明寫替代或「若有」者排除)
const MISSING_TOOLS = [
    { name: 'jq', alt: '以 node 解析 JSON' },
    { name: 'rg', alt: 'Grep 工具或 git grep' },
    { name: 'pwsh', alt: 'Windows 內建為 powershell.exe(5.1),PowerShell 7 須另裝' },
    { name: 'wmic', alt: 'Windows 11 已移除;取 PID 用 tasklist,查程序狀態用 w-process-status' },
]
//例外: 指令在他處環境執行者(依路徑)
const MISSING_TOOL_ALLOW = [
    { tool: 'rg', re: /^skills\/dispatch-codex\//, why: 'Codex 沙箱自帶 rg,指令在 Codex 內執行' },
]

//[命名] 技能名之規則與例外(使用者 2026-12-05: 第 1 字 role、第 2 字為角色〔英文 er 結尾之名詞;同日裁示 role-operator-for-* 而放寬為 er 或 or〕、第 3 字 for、其後為用途)
const NAMING_RULE = /^role-[a-z]+(er|or)-for-[a-z0-9]+(-[a-z0-9]+)*$/
const NAMING_EXEMPT = [/^dispatch-[a-z0-9]+(-[a-z0-9]+)*$/, /^fetch-[a-z0-9]+(-[a-z0-9]+)*$/, /^manage-[a-z0-9]+(-[a-z0-9]+)*$/, /^update-pks$/]

//[中立] 代使用端取捨之字樣(dispatch-* 技能之現行敘述不得出現): 標示模型之資料政策即可,是否使用由使用端依其專案自行決定
const NEUTRAL_BANNED = ['勿走', '勿送', '殿後', '只送無害']

//技能說明與全域設定之大小上限
const DESC_LIMIT = 200
const GLOBAL_LINES = 160
const GLOBAL_BYTES = 13000

let quiet = process.argv.includes('--quiet')
let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let fdSkills = path.join(root, 'skills')
let errs = []
let warns = []
let err = (where, msg) => errs.push(`ERROR ${where}: ${msg}`)
let warn = (where, msg) => warns.push(`WARN  ${where}: ${msg}`)
let rel = (fp) => path.relative(root, fp).replace(/\\/g, '/')

if (!fs.existsSync(fdSkills) || !fs.existsSync(path.join(root, 'CLAUDE_global.md'))) {
    console.log(`CHECK-SKILLS errors=1 warnings=0\nERROR 位置: 本檔須位於 w-data-aisetting 之 tools/ 下(找不到 skills/ 或 CLAUDE_global.md): ${root}`)
    process.exit(1)
}

//listMd, 遞迴列出資料夾內之 .md(略過 node_modules)
let listMd = (fd) => {
    let r = []
    for (let d of fs.readdirSync(fd, { withFileTypes: true })) {
        if (d.name === 'node_modules') {
            continue
        }
        let fp = path.join(fd, d.name)
        if (d.isDirectory()) {
            r.push(...listMd(fp))
        }
        else if (d.name.endsWith('.md')) {
            r.push(fp)
        }
    }
    return r
}

//parseFrontmatter, 只解析 name 與 description(單行值,或 | / > 區塊)
let parseFrontmatter = (txt) => {
    let lines = txt.replace(/^\u{FEFF}/u, '').split(/\r?\n/)
    if (lines[0] !== '---') {
        return null
    }
    let end = lines.indexOf('---', 1)
    if (end < 0) {
        return null
    }
    let fm = {}
    for (let i = 1; i < end; i++) {
        let m = /^([A-Za-z_-]+):\s*(.*)$/.exec(lines[i])
        if (!m) {
            continue
        }
        let [, k, v] = m
        if (/^[|>][+-]?$/.test(v.trim())) {
            let buf = []
            while (i + 1 < end && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === '')) {
                buf.push(lines[++i].trim())
            }
            v = buf.join('\n').trim()
        }
        fm[k] = v.trim().replace(/^(['"])(.*)\1$/, '$2')
    }
    return fm
}

//markFences, 回傳每行所屬之圍欄程式碼區塊編號(0 為不在圍欄內; 含圍欄行本身; 未結束之圍欄延伸至檔尾)
let markFences = (lines) => {
    let ids = new Array(lines.length).fill(0)
    let open = null
    let k = 0
    for (let i = 0; i < lines.length; i++) {
        let m = /^[ \t]*(`{3,}|~{3,})(.*)$/.exec(lines[i])
        if (open) {
            ids[i] = k
            if (m && m[1][0] === open.ch && m[1].length >= open.len && m[2].trim() === '') {
                open = null
            }
        }
        else if (m && !(m[1][0] === '`' && m[2].includes('`'))) {
            k++
            open = { ch: m[1][0], len: m[1].length }
            ids[i] = k
        }
    }
    return ids
}

//reInline, 行內程式碼(單或雙反引號; 不跨行); 供[連結]略過行內程式碼與[工具]取指令位置共用
let reInline = /(?<!`)(`{1,2})(?!`)([^`\n]+?)\1(?!`)/g
//escRe, 字串轉正規式字面
let escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

//parseSyncBlocks, 解析一份 SKILL.md 之同步區塊標記(獨立成行者; 圍欄程式碼區塊內者略過)
//  回傳 { first: Map(名→首見行), blocks: Map(名→[{ begin, end, lines }]), problems: [{ name, line, msg }] }; begin/end 為標記行號(1 起算), lines 為兩標記之間之行
let reSyncBegin = /^[ \t]*<!--[ \t]*sync-block:([^\s>]+?)[ \t]*-->[ \t]*$/
let reSyncEnd = /^[ \t]*<!--[ \t]*\/sync-block:([^\s>]+?)[ \t]*-->[ \t]*$/
let parseSyncBlocks = (txt) => {
    let lines = txt.replace(/^\u{FEFF}/u, '').split(/\r?\n/)
    let ids = markFences(lines)
    let first = new Map()
    let blocks = new Map()
    let problems = []
    let open = null
    for (let i = 0; i < lines.length; i++) {
        if (ids[i] > 0) {
            continue
        }
        let mb = reSyncBegin.exec(lines[i])
        let me = mb ? null : reSyncEnd.exec(lines[i])
        if (!mb && !me) {
            continue
        }
        let name = (mb || me)[1]
        if (!first.has(name)) {
            first.set(name, i + 1)
        }
        if (mb) {
            if (open) {
                problems.push({ name: open.name, line: open.line, msg: `開始標記(第 ${open.line} 行)之後未見結束標記,即遇第 ${i + 1} 行之開始標記 ${name}(標記不成對;不支援巢狀)` })
            }
            open = { name, line: i + 1 }
        }
        else if (!open) {
            problems.push({ name, line: i + 1, msg: `第 ${i + 1} 行之結束標記沒有對應之開始標記(標記不成對)` })
        }
        else if (open.name !== name) {
            problems.push({ name: open.name, line: open.line, msg: `開始標記(第 ${open.line} 行)與第 ${i + 1} 行之結束標記名稱不符(結束標記為 ${name};標記不成對)` })
            problems.push({ name, line: i + 1, msg: `第 ${i + 1} 行之結束標記與第 ${open.line} 行之開始標記(${open.name})名稱不符(標記不成對)` })
            open = null
        }
        else {
            if (!blocks.has(name)) {
                blocks.set(name, [])
            }
            blocks.get(name).push({ begin: open.line, end: i + 1, lines: lines.slice(open.line, i) })
            open = null
        }
    }
    if (open) {
        problems.push({ name: open.name, line: open.line, msg: `開始標記(第 ${open.line} 行)直到檔尾都沒有結束標記(標記不成對)` })
    }
    return { first, blocks, problems }
}

//normSyncBlock, 區塊內容正規化: CRLF 已於切行時去除, 去每行行尾空白, 去首尾空行; fileLine0 為正規化後第一行在檔內之行號
let normSyncBlock = (b) => {
    let ls = b.lines.map((s) => s.replace(/\s+$/, ''))
    let a = 0
    let z = ls.length
    while (a < z && ls[a] === '') {
        a++
    }
    while (z > a && ls[z - 1] === '') {
        z--
    }
    ls = ls.slice(a, z)
    return { lines: ls, fileLine0: b.begin + 1 + a, hash: createHash('sha256').update(ls.join('\n')).digest('hex') }
}

//skills
let skillNames = new Set()
let dirs = fs.readdirSync(fdSkills, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'node_modules')
for (let d of dirs) {
    skillNames.add(d.name)
}
for (let d of dirs) {
    let where = `skills/${d.name}`
    let fpSkill = path.join(fdSkills, d.name, 'SKILL.md')
    if (!fs.existsSync(fpSkill)) {
        err(where, '缺 SKILL.md')
        continue
    }
    let fm = parseFrontmatter(fs.readFileSync(fpSkill, 'utf8'))
    if (!fm) {
        err(`${where}/SKILL.md`, 'frontmatter 缺或格式錯(首行須為 ---,並以 --- 結束)')
        continue
    }
    if (!fm.name) {
        err(`${where}/SKILL.md`, 'frontmatter 缺 name')
    }
    else {
        if (fm.name !== d.name) {
            err(`${where}/SKILL.md`, `name「${fm.name}」與資料夾名「${d.name}」不同`)
        }
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name) || fm.name.length > 64) {
            err(`${where}/SKILL.md`, `name「${fm.name}」須為小寫英數與連字號、至多 64 字`)
        }
    }
    //[命名] 依資料夾名判定(name 與資料夾名不同者已於上方報錯)
    if (!NAMING_RULE.test(d.name) && !NAMING_EXEMPT.some((re) => re.test(d.name))) {
        err(where, `技能名「${d.name}」不合命名規則 role-<角色,英文 er 或 or 結尾>-for-<用途>(dispatch-*、fetch-*、manage-*、update-pks 除外;見 README〈技能命名規則〉)`)
    }
    if (!fm.description) {
        err(`${where}/SKILL.md`, 'frontmatter 缺 description 或為空')
    }
    else if (Array.from(fm.description).length > DESC_LIMIT) {
        err(`${where}/SKILL.md`, `description ${Array.from(fm.description).length} 字,逾 ${DESC_LIMIT}(技能清單有總預算,說明過長會使其他技能之說明被截掉;只留何時用與做什麼,細節寫進內文)`)
    }
}

//[全域] CLAUDE_global.md 之大小與〈情境與技能〉表
let txtGlobal = fs.readFileSync(path.join(root, 'CLAUDE_global.md'), 'utf8')
let nGlobalLines = txtGlobal.replace(/\r?\n$/, '').split(/\r?\n/).length
let nGlobalBytes = Buffer.byteLength(txtGlobal, 'utf8')
if (nGlobalLines > GLOBAL_LINES || nGlobalBytes > GLOBAL_BYTES) {
    err('CLAUDE_global.md', `${nGlobalLines} 行、${nGlobalBytes} 位元組,逾上限 ${GLOBAL_LINES} 行或 ${GLOBAL_BYTES} 位元組(細節寫進技能,本檔只留不寫就會做錯之事)`)
}
{
    //表之範圍: 標題含「情境與技能」之節,至下一個標題為止; 右欄(最後一格)內之小寫連字號字樣皆須為既有技能
    let inTable = false
    txtGlobal.split(/\r?\n/).forEach((ln, i) => {
        if (/^#+ /.test(ln)) {
            inTable = ln.includes('情境與技能')
            return
        }
        if (!inTable || !ln.startsWith('|')) {
            return
        }
        let cell = ln.replace(/\|\s*$/, '').split('|').pop()
        for (let name of cell.match(/[a-z0-9]+(?:-[a-z0-9]+)+/g) || []) {
            if (!dirs.some((d) => d.name === name)) {
                err(`CLAUDE_global.md:${i + 1}`, `〈情境與技能〉表之技能不存在: ${name}`)
            }
        }
    })
}

//同步區塊(SYNC_BLOCKS): 各成員 SKILL.md 之同名區塊逐字相同; 只掃 skills/<技能>/SKILL.md
let syncParsed = new Map()
for (let d of dirs) {
    let fpSkill = path.join(fdSkills, d.name, 'SKILL.md')
    if (fs.existsSync(fpSkill)) {
        syncParsed.set(d.name, parseSyncBlocks(fs.readFileSync(fpSkill, 'utf8')))
    }
}
let fpSync = (skill) => `skills/${skill}/SKILL.md`
//④ 非成員之 SKILL.md 出現設定中之區塊名, 或任何 SKILL.md 出現未列於設定之區塊名(避免漏設)
for (let [skill, ps] of syncParsed) {
    for (let [name, line] of ps.first) {
        if (!Object.hasOwn(SYNC_BLOCKS, name)) {
            err(`${fpSync(skill)}:${line}`, `同步區塊名 ${name} 未列於 check-skills.mjs 之 SYNC_BLOCKS(新增同步區塊須先設定其成員技能)`)
        }
        else if (!SYNC_BLOCKS[name].includes(skill)) {
            err(`${fpSync(skill)}:${line}`, `同步區塊 ${name} 出現於非成員技能 ${skill}(設定之成員: ${SYNC_BLOCKS[name].join('、')};確要加入請先更新 SYNC_BLOCKS)`)
        }
    }
}
//showAt, 取相異處附近至多 60 字(相異欄在 40 之後則從其前 20 字起)
let showAt = (s, col) => {
    if (s === undefined) {
        return '(此處已無行)'
    }
    let st = col > 40 ? col - 20 : 0
    return `「${st > 0 ? '…' : ''}${s.slice(st, st + 60)}」`
}
for (let [name, members] of Object.entries(SYNC_BLOCKS)) {
    let valid = []
    for (let skill of members) {
        //① 成員技能資料夾須存在
        if (!dirs.some((d) => d.name === skill)) {
            err(`skills/${skill}`, `同步區塊 ${name}: 設定之成員技能資料夾不存在(SYNC_BLOCKS 與 skills/ 不一致)`)
            continue
        }
        let ps = syncParsed.get(skill)
        if (!ps) {
            err(`skills/${skill}`, `同步區塊 ${name}: 成員技能缺 SKILL.md,無法含此區塊`)
            continue
        }
        //② 缺區塊、同名多組、標記不成對
        let probs = ps.problems.filter((p) => p.name === name)
        for (let p of probs) {
            err(`${fpSync(skill)}:${p.line}`, `同步區塊 ${name}: ${p.msg}`)
        }
        let bs = ps.blocks.get(name) || []
        if (bs.length > 1) {
            err(`${fpSync(skill)}:${bs[1].begin}`, `同步區塊 ${name}: ${skill} 出現 ${bs.length} 組(開始標記在第 ${bs.map((b) => b.begin).join('、')} 行),每個成員只可有一組`)
        }
        else if (bs.length === 0 && probs.length === 0) {
            err(fpSync(skill), `同步區塊 ${name}: ${skill} 缺此區塊(須含 <!-- sync-block:${name} --> 與 <!-- /sync-block:${name} -->)`)
        }
        else if (bs.length === 1 && probs.length === 0) {
            valid.push({ skill, ...normSyncBlock(bs[0]) })
        }
    }
    //③ 內容逐字相同(正規化後比 sha256), 以第一個有效成員為基準
    if (valid.length > 1) {
        let ref = valid[0]
        let hashes = valid.map((v) => `${v.skill}=${v.hash.slice(0, 8)}`).join(' ')
        for (let v of valid.slice(1)) {
            if (v.hash === ref.hash) {
                continue
            }
            let n = Math.max(v.lines.length, ref.lines.length)
            let i = 0
            while (i < n && v.lines[i] === ref.lines[i]) {
                i++
            }
            let a = v.lines[i]
            let b = ref.lines[i]
            let col = 0
            if (a !== undefined && b !== undefined) {
                while (col < Math.min(a.length, b.length) && a[col] === b[col]) {
                    col++
                }
            }
            err(`${fpSync(v.skill)}:${v.fileLine0 + i}`, `同步區塊 ${name}: ${v.skill} 與基準 ${ref.skill} 內容不一致(雜湊前 8 碼 ${hashes});第一個相異處在區塊內第 ${i + 1} 行(相對區塊內容,已去首尾空行;本檔第 ${v.fileLine0 + i} 行): 本檔 ${showAt(a, col)} vs 基準 ${showAt(b, col)}`)
        }
    }
}

//mdFiles, 技能內全部 .md 與全域設定原稿
let mdFiles = listMd(fdSkills)
let fpGlobal = path.join(root, 'CLAUDE_global.md')
for (let fp of [...mdFiles, fpGlobal]) {
    let txt = fs.readFileSync(fp, 'utf8')
    //去掉圍欄程式碼區塊, 避免把範例當成連結或引用
    let body = txt.replace(/^```[\s\S]*?^```/gm, '')
    //markdown 相對連結(行內程式碼內之 ](…) 不算: 說明文件常以行內程式碼寫出正規式或連結語法範例)
    if (fp !== fpGlobal) {
        let bodyLink = body.replace(reInline, '')
        for (let m of bodyLink.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
            let target = m[1]
            if (/^(https?:|mailto:|#)/i.test(target) || /^<.*>$/.test(target)) {
                continue
            }
            let p = decodeURIComponent(target.split('#')[0])
            if (!p) {
                continue
            }
            //不像路徑者(無 / 且無副檔名, 如 [標記](§1))多為誤寫成連結之文字: 渲染後成為壞連結, 只提示
            if (!/[/\\]/.test(p) && !/\.[A-Za-z0-9]{1,5}$/.test(p)) {
                warn(rel(fp), `疑似誤寫成連結(渲染後為壞連結): [${m[0].slice(0, 40)}`)
                continue
            }
            if (!fs.existsSync(path.resolve(path.dirname(fp), p))) {
                err(rel(fp), `連結目標不存在: ${target}`)
            }
        }
    }
    //skill[名] 引用
    for (let m of body.matchAll(/skill\[([^\]\s]+)\]/g)) {
        if (!skillNames.has(m[1])) {
            err(rel(fp), `引用之技能不存在: skill[${m[1]}]`)
        }
    }
}

//[節號] 技能內「§N.M」自我引用之存在性(提示)
//  存在集合: 各技能資料夾內每份 .md 之數字編號標題(圍欄程式碼區塊外; `## 6.2 …`、`## 6. …`、`## §3 …`);
//    §N.M 等於某標題編號、或為某標題編號之上層(標題 6.2.1 使 §6.2 與 §6 皆算存在)即存在
//  歸屬: 自該 § 往前 120 字內(同一行)取最近之指向——技能名(skill[名] 或裸名)非本技能、全域設定、README、CLAUDE.md、年份(文獻引用)
//    者為跨文件引用,不查; 本技能名或「本技能」者為自我引用; 緊鄰 `<檔名>.md` 者改查本技能內同名之檔(本技能內無此檔名者為他技能之檔,不查);
//    無指向者視為自我引用(以本技能內全部 .md 之標題聯集查,寬鬆於逐檔,只抓「到處都沒有」之懸空引用)
let reSectionHead = /^#{1,6}\s+(?:§\s*)?(\d+(?:\.\d+)*)(?=[.、:\s)）]|$)/
let sectionSetOf = (lines) => {
    let ids = markFences(lines)
    let set = new Set()
    lines.forEach((ln, i) => {
        let m = ids[i] === 0 ? reSectionHead.exec(ln) : null
        if (m) {
            set.add(m[1])
        }
    })
    return set
}
let hasSection = (set, sec) => set.has(sec) || [...set].some((k) => k.startsWith(`${sec}.`))
let reSkillName = new RegExp(`(?<![\\w-])(${[...skillNames].sort((a, b) => b.length - a.length).map(escRe).join('|')})(?![\\w-])`, 'g')
let reDocMention = /(全域設定|全域規範|全域(?=\s*§)|該技能|CLAUDE(?:_global)?\.md|README(?:\.md)?|專案設定|(本技能|本檔|本篇))/g
let reFileTail = /([\w㐀-鿿.-]+\.md)[`'"」』）)]*\s*(?:之|的|中|內)?[（(]?\s*$/
let reCiteTail = /(?:19|20)\d{2}[^\n\d]{0,6}$/
let skillMd = new Map()
for (let fp of mdFiles) {
    let sk = path.relative(fdSkills, fp).split(path.sep)[0]
    if (!skillMd.has(sk)) {
        skillMd.set(sk, [])
    }
    let lines = fs.readFileSync(fp, 'utf8').split(/\r?\n/)
    skillMd.get(sk).push({ fp, relp: rel(fp), lines, set: sectionSetOf(lines) })
}
for (let [sk, files] of skillMd) {
    let union = new Set(files.flatMap((f) => [...f.set]))
    for (let f of files) {
        let ids = markFences(f.lines)
        f.lines.forEach((ln, i) => {
            if (ids[i] > 0) {
                return
            }
            for (let m of ln.matchAll(/§\s*(\d+(?:\.\d+)*)/g)) {
                let before = ln.slice(Math.max(0, m.index - 120), m.index)
                let sec = m[1]
                let target = null //null＝跨文件不查; { set, label }＝查此集合
                let mf = reFileTail.exec(before)
                if (mf) {
                    let base = mf[1].split('/').pop()
                    let hit = files.filter((x) => path.basename(x.fp) === base)
                    target = hit.length > 0 ? { set: new Set(hit.flatMap((x) => [...x.set])), label: base } : null
                }
                else if (!reCiteTail.test(before)) {
                    //最近之指向: 技能名／全域或他份文件／本技能字樣(後者連同 § 本身比對,使「全域 §14 與 §12.2」之清單後項亦歸全域)
                    let last = null
                    for (let a of before.matchAll(reSkillName)) {
                        last = { end: a.index + a[0].length, self: a[1] === sk }
                    }
                    for (let a of (before + '§').matchAll(reDocMention)) {
                        let end = a.index + a[0].length
                        if (!last || end > last.end) {
                            last = { end, self: a[2] !== undefined }
                        }
                    }
                    target = !last || last.self ? { set: union, label: '本技能' } : null
                }
                if (target && !hasSection(target.set, sec)) {
                    warn(`${f.relp}:${i + 1}`, `「§${sec}」在${target.label}內找不到對應之編號標題(引用本技能之節請與標題編號一致;引用他技能、全域設定或他份文件者於 § 前寫明其名稱)`)
                }
            }
        })
    }
}

//用到本機沒有之工具(MISSING_TOOLS): 圍欄程式碼區塊內之行, 或行內程式碼(單反引號)之內容, 工具名位於指令位置者
//  不報: (a) 同一行或同一段落(連續非空行; 圍欄區塊則含其前一個非空段落)寫明本機無或條件式(「若有／未必有／本機無／沒有 <名>」「<名> 不存在／未安裝／若有」);
//        (b) 同一行含「改用」或「替代」; (c) 路徑符合 MISSING_TOOL_ALLOW
let toolRules = MISSING_TOOLS.map((t) => {
    let n = escRe(t.name)
    return {
        ...t,
        reCmd: new RegExp(`(?:^\\s*|[|;&(]\\s*|\\$\\(\\s*|^\\s*\\$\\s+)${n}(?=\\s|$)`),
        reCond: [
            new RegExp(`(?:若有|未必有|本機無|本機沒有|預設無|沒有|缺|無|未內建|已移除|須另裝)\\s*\`?${n}\\b`),
            new RegExp(`\`?${n}\`?\\s*(?:不存在|未安裝|若有)`),
            //敘述該工具已移除、未內建或須另裝(名稱之後 24 字內): 如「`wmic`(Windows 11 已移除)」「`pwsh`〕須另裝」
            new RegExp(`(?<![\\w./-])\`?${n}(?![\\w-])\`?[^\\n]{0,24}?(?:已移除|已被移除|已棄用|已淘汰|須另裝|未內建)`),
        ],
    }
})
for (let fp of [...mdFiles, fpGlobal]) {
    let relp = rel(fp)
    let lines = fs.readFileSync(fp, 'utf8').split(/\r?\n/)
    let ids = markFences(lines)
    //切成圍欄區塊與段落(連續非空行)兩種單元
    let units = []
    for (let i = 0; i < lines.length;) {
        if (ids[i] > 0) {
            let j = i
            while (j + 1 < lines.length && ids[j + 1] === ids[i]) {
                j++
            }
            units.push({ fence: true, s: i, e: j })
            i = j + 1
        }
        else if (lines[i].trim() === '') {
            i++
        }
        else {
            let j = i
            while (j + 1 < lines.length && ids[j + 1] === 0 && lines[j + 1].trim() !== '') {
                j++
            }
            units.push({ fence: false, s: i, e: j })
            i = j + 1
        }
    }
    units.forEach((u, ui) => {
        let ctx = lines.slice(u.s, u.e + 1)
        if (u.fence && ui > 0 && !units[ui - 1].fence) {
            ctx = [...lines.slice(units[ui - 1].s, units[ui - 1].e + 1), ...ctx]
        }
        let ctxText = ctx.join('\n')
        for (let i = u.fence ? u.s + 1 : u.s; i <= u.e; i++) {
            let ln = lines[i]
            let segs = u.fence ? [ln] : [...ln.matchAll(reInline)].map((m) => m[2])
            for (let t of toolRules) {
                if (!segs.some((sg) => t.reCmd.test(sg))) {
                    continue
                }
                let allowed = MISSING_TOOL_ALLOW.some((a) => a.tool === t.name && a.re.test(relp))
                if (allowed || /改用|替代/.test(ln) || t.reCond.some((re) => re.test(ctxText))) {
                    continue
                }
                warn(`${relp}:${i + 1}`, `用到本機沒有之工具 ${t.name}(${t.alt});確屬條件式者於同段寫明「若有／本機未必有 ${t.name}」`)
            }
        }
    })
}

//sync.bat
let fpBat = path.join(root, 'sync.bat')
if (fs.existsSync(fpBat)) {
    let buf = fs.readFileSync(fpBat)
    if (buf.some((b) => b > 0x7f)) {
        err('sync.bat', '含非 ASCII 字元(須純 ASCII)')
    }
    let s = buf.toString('latin1')
    let nLf = (s.match(/\n/g) || []).length
    let nCrlf = (s.match(/\r\n/g) || []).length
    if (nLf !== nCrlf) {
        err('sync.bat', `換行須全為 CRLF(LF ${nLf} 個,其中 CRLF ${nCrlf} 個)`)
    }
}
else {
    err('sync.bat', '不存在')
}

//settings_global.json(sync.bat 以 tools/install-settings.mjs 產生各台之 ~/.claude/settings.json)
let fpSet = path.join(root, 'settings_global.json')
if (fs.existsSync(fpSet)) {
    let s = fs.readFileSync(fpSet, 'utf8')
    try {
        JSON.parse(s)
    }
    catch (e) {
        err('settings_global.json', `不是合法 JSON: ${e.message}`)
    }
    if (/[A-Za-z]:[\\/]+Users[\\/]+[^{\\/"]+|\/home\/[^{/"]+/i.test(s)) {
        err('settings_global.json', '寫死使用者路徑(改用佔位字 {{HOME}},由 sync.bat 依各台填入)')
    }
    for (let m of s.matchAll(/\{\{(\w+)\}\}/g)) {
        if (m[1] !== 'HOME') {
            err('settings_global.json', `未知之佔位字 ${m[0]}(只支援 {{HOME}})`)
        }
    }
    for (let m of s.matchAll(/\{\{HOME\}\}\/\.claude\/hooks\/([^"\\]+)/g)) {
        if (!fs.existsSync(path.join(root, 'hooks', m[1]))) {
            err('settings_global.json', `hook 指令引用之 hooks/${m[1]} 不存在`)
        }
    }
}
else {
    err('settings_global.json', '不存在')
}

//skills/.npmrc 與 skills/package.json(技能根之安裝來源與版本寫法)
let fpNpmrc = path.join(fdSkills, '.npmrc')
if (fs.existsSync(fpNpmrc)) {
    let lines = fs.readFileSync(fpNpmrc, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !/^[#;]/.test(s))
    let nReg = lines.filter((s) => /^registry=https?:\/\/[^\s]+\/$/.test(s)).length
    if (nReg !== 1 || lines.length !== 1) {
        err('skills/.npmrc', `除註解外須只有一行 registry=<http(s) 網址,結尾 />(現有 ${lines.length} 行設定,其中合格之 registry ${nReg} 行);權杖等設定不得入庫`)
    }
}
else {
    err('skills/.npmrc', '不存在(技能根之自有套件須自內網 Verdaccio 安裝)')
}
let fpSkPj = path.join(fdSkills, 'package.json')
try {
    let deps = JSON.parse(fs.readFileSync(fpSkPj, 'utf8')).dependencies || {}
    for (let [n, v] of Object.entries(deps)) {
        let own = n === 'wsemi' || n.startsWith('w-')
        if (own && !/^\^\d+\.\d+\.\d+$/.test(v)) {
            err('skills/package.json', `自有套件 ${n} 須寫 ^x.y.z(現為 ${v})`)
        }
        if (!own && !/^\d+\.\d+\.\d+$/.test(v)) {
            err('skills/package.json', `外部套件 ${n} 須釘確切版本 x.y.z(現為 ${v});升版經供應鏈檢查後才改`)
        }
    }
}
catch (e) {
    err('skills/package.json', `讀取或解析失敗: ${e.message}`)
}

//公開庫衛生: 追蹤檔與未忽略之新檔
let files = []
try {
    files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter(Boolean)
}
catch (e) {
    warn('git', `無法列出檔案,略過公開庫衛生檢查: ${e.message}`)
}
let reSecret = /(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/
let reSkillMd = /^skills\/[^/]+\/SKILL\.md$/
let reIp = /(?<![\d.])((?:10|127|172|192|100)\.\d{1,3}\.\d{1,3}\.\d{1,3})(?![\d.])/g
//[隱形] 以 \u{…} 書寫, 不放原始字元(工具寫檔時會把四位 \\u 跳脫解碼為原始字元, 肉眼不可見)
let reHidden = /[\u{A0}\u{AD}\u{200B}-\u{200F}\u{2028}\u{2029}\u{2060}\u{FEFF}]/gu
let isInternal = (ip) => {
    let [a, b] = ip.split('.').map(Number)
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
}
for (let f of files) {
    if (f.includes('node_modules/')) {
        continue
    }
    let fp = path.join(root, f)
    let st
    try {
        st = fs.statSync(fp)
    }
    catch (e) {
        continue
    }
    if (!st.isFile() || st.size > 2 * 1024 * 1024) {
        continue
    }
    let buf = fs.readFileSync(fp)
    if (buf.includes(0)) {
        continue //二進位檔
    }
    let txt = buf.toString('utf8')
    let lines = txt.split(/\r?\n/)
    lines.forEach((ln, i) => {
        let hid = new Map()
        for (let m of ln.matchAll(reHidden)) {
            if (i === 0 && m.index === 0 && m[0].codePointAt(0) === 0xfeff) {
                continue //檔首 BOM
            }
            let k = `U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`
            hid.set(k, (hid.get(k) || 0) + 1)
        }
        for (let [k, c] of hid) {
            warn(`${f}:${i + 1}`, `含不可見或罕見空白字元 ${k}(${c} 處); 說明文字改寫為可見之「${k}」, 程式改用 \\u{…} 或 String.fromCodePoint`)
        }
        if (reSkillMd.test(f) && /\$\d/.test(ln)) {
            err(`${f}:${i + 1}`, '$ 緊接數字: 帶引數調用時會被引數取代; 金額改寫「N 美元」, awk 欄位寫 $(1), JSON 內之 $ 寫 \\u0024, 或移到 references/')
        }
        if (reSecret.test(ln)) {
            err(`${f}:${i + 1}`, '疑似金鑰或私鑰(公開庫不得含)')
        }
        //例外: CLAUDE_global.md(內網 Gitea 資訊)、skills/.npmrc 之 registry 一行(自有套件之 Verdaccio,同一主機已見於 CLAUDE_global.md;使用者 2026-10-29)
        let allowIp = f === 'CLAUDE_global.md' || (f === 'skills/.npmrc' && /^registry=http:\/\/[\d.]+:\d+\/$/.test(ln))
        if (!allowIp) {
            for (let m of ln.matchAll(reIp)) {
                if (isInternal(m[1])) {
                    err(`${f}:${i + 1}`, `內網位址 ${m[1]}(僅 CLAUDE_global.md 與 skills/.npmrc 之 registry 一行可含)`)
                }
            }
        }
    })
}

//[舊名] 已改名技能之舊名與已退役之前綴不得再出現(tools/renamed-skills.json; 無此檔則不查)
let fpRenamed = path.join(root, 'tools', 'renamed-skills.json')
if (fs.existsSync(fpRenamed)) {
    let rn = null
    try {
        rn = JSON.parse(fs.readFileSync(fpRenamed, 'utf8'))
    }
    catch (e) {
        err('tools/renamed-skills.json', `不是合法 JSON: ${e.message}`)
    }
    if (rn) {
        //olds: [{ old, neu, re }]; 舊名前後不得接英數、底線、連字號(前)或英數、底線(後), 前綴只限前方
        let olds = []
        for (let [o, nn] of Object.entries(rn.renamed || {})) {
            if (skillNames.has(o)) {
                err('tools/renamed-skills.json', `舊名 ${o} 仍為 skills/ 下之技能資料夾(改名未完成或誤列)`)
            }
            if (!skillNames.has(nn)) {
                err('tools/renamed-skills.json', `新名 ${nn} 不是 skills/ 下之技能(舊名 ${o})`)
            }
            olds.push({ old: o, neu: nn, re: new RegExp(`(?<![A-Za-z0-9_-])${escRe(o)}(?![A-Za-z0-9_])`) })
        }
        for (let [p, np] of Object.entries(rn.retiredPrefixes || {})) {
            olds.push({ old: `${p}*`, neu: `${np}*`, neuText: np, re: new RegExp(`(?<![A-Za-z0-9_-])${escRe(p)}`) })
        }
        let skipOld = (f) => /^(skillsOld|skillsTemp|tmp)\//.test(f) || f.includes('node_modules/') || /^CLAUDE_temp[^/]*\.md$/.test(f) || /^g_[^/]*\.md$/.test(f) ||
            /_\d{8}\.md$/.test(f) || f === 'tools/renamed-skills.json'
        for (let f of files) {
            if (skipOld(f)) {
                continue
            }
            let buf
            try {
                buf = fs.readFileSync(path.join(root, f))
            }
            catch (e) {
                continue
            }
            if (buf.includes(0) || buf.length > 2 * 1024 * 1024) {
                continue
            }
            buf.toString('utf8').split(/\r?\n/).forEach((ln, i) => {
                for (let o of olds) {
                    if (o.re.test(ln) && !ln.includes(o.neuText || o.neu)) {
                        err(`${f}:${i + 1}`, `舊技能名 ${o.old}(已改名為 ${o.neu};見 tools/renamed-skills.json;同一行寫出新名者視為改名紀錄)`)
                    }
                }
            })
        }
    }
}

//[中立] dispatch-* 技能之現行敘述不得代使用端取捨(禁詞見 NEUTRAL_BANNED)
//  略過: references/*-check-history.md(歷程紀錄); 逐字引用官方原文者(同一行含「官方」且禁詞位於「」之內)
let inQuote = (ln, at) => (ln.slice(0, at).match(/「/g) || []).length > (ln.slice(0, at).match(/」/g) || []).length
for (let fp of mdFiles) {
    let rp = rel(fp)
    if (!/^skills\/dispatch-[^/]+\//.test(rp) || /\/references\/[^/]*-check-history\.md$/.test(rp)) {
        continue
    }
    fs.readFileSync(fp, 'utf8').split(/\r?\n/).forEach((ln, i) => {
        for (let w of NEUTRAL_BANNED) {
            for (let at = ln.indexOf(w); at >= 0; at = ln.indexOf(w, at + 1)) {
                if (ln.includes('官方') && inQuote(ln, at)) {
                    continue
                }
                err(`${rp}:${i + 1}`, `代使用端取捨之字樣「${w}」(改為中性之事實敘述: 標示該模型之資料政策,是否使用由使用端依其專案自行決定; 逐字引官方原文者須同一行寫「官方」並置於「」內)`)
            }
        }
    })
}

console.log(`CHECK-SKILLS errors=${errs.length} warnings=${warns.length} skills=${dirs.length} md=${mdFiles.length}`)
for (let s of errs) {
    console.log(s)
}
if (!quiet) {
    for (let s of warns) {
        console.log(s)
    }
}
process.exitCode = errs.length > 0 ? 1 : 0
