//技能或文件「只搬移」之機械驗證(取代每輪自寫之一次性腳本)
//用法:
//  node <本 repo>/tools/verify-move.mjs <改前資料夾> <改後資料夾> [--notes <註記檔.json>] [--refs] [--root <repo 根>]
//  node <本 repo>/tools/verify-move.mjs --base <git 參照> <改後資料夾> [--notes <註記檔.json>] [--refs] [--root <repo 根>]
//      --base: 改前＝該改後資料夾(相對其 git 頂層)之同一路徑於該參照之內容(以 git -c core.quotepath=off 取檔名與內容)
//檢查:
//  [①逐字保留] 遞迴取兩邊全部 .md(略過 node_modules、.git); 每行去 \r、去首尾空白、去行首清單符號(- * + 1. 1))後再去首尾空白, 空行略過;
//         改前每一正規化行須與改後任一 .md 之某正規化行完全相等(Set 比對); 缺漏者列出 檔:行 與行文字
//  [②註記] --notes 註記檔 {"allow":[{"line":"原行文字","reason":"理由"}]}: 缺漏行有註記者算已註記(不影響離開碼);
//         過期之註記(註記之行在改後仍逐字存在, 或於改前根本不存在)另列, 不影響離開碼
//  [③引用] --refs 掃 root(預設: 改後資料夾之 git 頂層; 不在 git 內須給 --root)下 skills/**/*.md 與 CLAUDE_global.md(略過 node_modules、skillsOld、skillsTemp、tmp; 圍欄程式碼區塊內略過):
//         (a) markdown 相對連結之目標檔存在;
//         (b) skill[名] 之後(同一行至下一個 skill[、句末「。；;」或句點、行尾, 遇全域設定／README／CLAUDE.md／本技能等字樣即止)出現之 references/<檔>.md 須存在於該技能之 references/,
//             緊接其後之反引號裸檔名(skill[名] 之 `<檔>.md`)須為該技能內某份 .md 之檔名, §N／§N.M 須對得到該技能內某份 .md 之數字編號標題(標題 6.2.1 使 §6.2 與 §6 皆算存在); 技能資料夾不存在即報;
//         (c) 技能內 .md 之反引號 references/<檔>.md(位於 skill[ 範圍之外者)與其 SKILL.md 表格中表頭含「參考檔」之欄內僅寫 <檔>.md 之儲存格, 須存在於該技能之 references/
//             (其他欄之 <檔>.md 多為產出物名稱, 不查)
//結果: 第一行為 VERIFY-MOVE missing=<未註記缺漏數> noted=<已註記數> stale=<過期註記數> refs=<問題數|off>; 其後依序列 MISSING／NOTED／STALE／REFS 各行
//離開碼: 0=無未註記缺漏且(有 --refs 時)無引用問題; 1=有未註記缺漏或引用問題; 2=用法或註記檔格式錯誤, 或改前沒有任何 .md(只印用法或說明, 不執行任何檢查)
//已知限制: ①以 Set 比對,同一行於改前出現多次而改後只剩一次者不報(只驗每一種行仍存在,不驗次數); ②--refs 之 § 只驗標題編號存在,不核對該節內容
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'

const USAGE = [
    '用法:',
    '  node tools/verify-move.mjs <改前資料夾> <改後資料夾> [--notes <註記檔.json>] [--refs] [--root <repo 根>]',
    '  node tools/verify-move.mjs --base <git 參照> <改後資料夾> [--notes <註記檔.json>] [--refs] [--root <repo 根>]',
    '註記檔: {"allow":[{"line":"准許不逐字保留之原行","reason":"理由(不可空)"}]}',
    '離開碼: 0=通過; 1=有未註記之缺漏或引用問題; 2=用法或註記檔格式錯誤(不執行檢查)',
].join('\n')

const SKIP_DIRS = new Set(['node_modules', '.git'])
const REFS_SKIP_DIRS = new Set(['node_modules', '.git', 'skillsOld', 'skillsTemp', 'tmp'])
const BARE_SKIP = new Set(['README.md', 'CLAUDE.md', 'CLAUDE_global.md'])
const CLIP = 200

//usageError, 只印(說明＋)用法並回傳離開碼 2
let usageError = (msg) => {
    if (msg) {
        console.error(msg)
    }
    console.error(USAGE)
    return 2
}

//parseArgs, 回傳 { err } 或 { pos, base, notes, refs, root }
let parseArgs = (argv) => {
    let o = { pos: [], base: null, notes: null, refs: false, root: null }
    for (let i = 0; i < argv.length; i++) {
        let a = argv[i]
        if (a === '--refs') {
            o.refs = true
        }
        else if (a === '--notes' || a === '--root' || a === '--base') {
            let v = argv[i + 1]
            if (v === undefined || v.startsWith('--')) {
                return { err: `參數 ${a} 缺少值` }
            }
            o[a.slice(2)] = v
            i++
        }
        else if (a.startsWith('-')) {
            return { err: `不認得之參數: ${a}` }
        }
        else {
            o.pos.push(a)
        }
    }
    let need = o.base !== null ? 1 : 2
    if (o.pos.length !== need) {
        return { err: o.base !== null ? '--base 模式須且只能給一個改後資料夾' : '須給改前資料夾與改後資料夾(或改用 --base <git 參照> <改後資料夾>)' }
    }
    return o
}

let isDir = (p) => {
    try {
        return fs.statSync(p).isDirectory()
    }
    catch (e) {
        return false
    }
}

//listMd, 遞迴列出資料夾內之 .md(略過 skip 內之資料夾名; 不跟進連結)
let listMd = (fd, skip = SKIP_DIRS) => {
    let r = []
    for (let d of fs.readdirSync(fd, { withFileTypes: true })) {
        if (skip.has(d.name)) {
            continue
        }
        let fp = path.join(fd, d.name)
        if (d.isDirectory()) {
            r.push(...listMd(fp, skip))
        }
        else if (d.name.endsWith('.md')) {
            r.push(fp)
        }
    }
    return r
}
let toPosix = (p) => p.split(path.sep).join('/')
let stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)
let readText = (fp) => stripBom(fs.readFileSync(fp).toString('utf8'))

//git, 以 core.quotepath=off 執行 git(回傳 Buffer 結果; 子行程不開視窗)
let git = (cwd, args, input) => spawnSync('git', ['-c', 'core.quotepath=off', ...args], { cwd, input, encoding: 'buffer', windowsHide: true, maxBuffer: 1 << 28, timeout: 120000 })
let gitTop = (dir) => {
    let r = git(dir, ['rev-parse', '--show-toplevel'])
    return r.status === 0 ? path.resolve(r.stdout.toString('utf8').trim()) : null
}

//loadFolder, 取資料夾內全部 .md → [{ rel, text }]
let loadFolder = (dir) => listMd(dir).map((fp) => ({ rel: toPosix(path.relative(dir, fp)), text: readText(fp) }))

//loadGit, 取 git 參照下 top/relDir 內全部 .md → [{ rel, text }]; 失敗拋 Error
let loadGit = (top, relDir, ref) => {
    let args = ['ls-tree', '-r', '-z', ref]
    if (relDir) {
        args.push('--', relDir)
    }
    let r = git(top, args)
    if (r.status !== 0) {
        throw new Error(`git ls-tree 失敗(參照 ${ref}): ${r.stderr.toString('utf8').trim() || r.error?.message || r.status}`)
    }
    let ents = []
    for (let rec of r.stdout.toString('utf8').split('\0')) {
        let m = /^\d+ blob ([0-9a-f]+)\t([\s\S]+)$/.exec(rec)
        if (!m) {
            continue
        }
        let p = m[2]
        if (relDir && !p.startsWith(relDir + '/')) {
            continue
        }
        let rel = relDir ? p.slice(relDir.length + 1) : p
        if (!rel.endsWith('.md') || rel.split('/').some((s) => SKIP_DIRS.has(s))) {
            continue
        }
        ents.push({ rel, sha: m[1] })
    }
    if (ents.length === 0) {
        return []
    }
    //一次 cat-file --batch 取全部內容: 每筆 "<sha> <type> <size>\n<內容>\n"
    let b = git(top, ['cat-file', '--batch'], Buffer.from(ents.map((e) => e.sha).join('\n') + '\n'))
    if (b.status !== 0) {
        throw new Error(`git cat-file 失敗: ${b.stderr.toString('utf8').trim() || b.status}`)
    }
    let buf = b.stdout
    let pos = 0
    let out = []
    for (let e of ents) {
        let nl = buf.indexOf(10, pos)
        let m = /^[0-9a-f]+ blob (\d+)$/.exec(buf.subarray(pos, nl).toString('latin1'))
        if (nl < 0 || !m) {
            throw new Error(`git cat-file 輸出無法解析(${e.rel})`)
        }
        let size = Number(m[1])
        out.push({ rel: e.rel, text: stripBom(buf.subarray(nl + 1, nl + 1 + size).toString('utf8')) })
        pos = nl + 1 + size + 1
    }
    return out
}

//norm, 行之正規化: 去 \r、首尾空白、行首清單符號後再去首尾空白
let norm = (s) => s.replace(/\r/g, '').trim().replace(/^(?:[-*+]|\d+[.)])\s+/, '').trim()
let clip = (s) => (s.length > CLIP ? `${s.slice(0, CLIP)}…(共 ${s.length} 字)` : s)

//entriesOf, 展開為逐行紀錄 { rel, no, n }(n 為正規化行, 空行略過)
let entriesOf = (files) => {
    let r = []
    for (let f of files) {
        f.text.split('\n').forEach((ln, i) => {
            let n = norm(ln)
            if (n !== '') {
                r.push({ rel: f.rel, no: i + 1, n })
            }
        })
    }
    return r
}

//loadNotes, 讀註記檔 → Map(正規化行 → { line, reason }); 格式不合拋 Error
let loadNotes = (fp) => {
    if (!fs.existsSync(fp)) {
        throw new Error(`註記檔不存在: ${fp}`)
    }
    let j
    try {
        j = JSON.parse(readText(fp))
    }
    catch (e) {
        throw new Error(`註記檔不是合法 JSON: ${e.message}`)
    }
    if (!j || typeof j !== 'object' || !Array.isArray(j.allow)) {
        throw new Error('註記檔格式不合: 須為 {"allow":[{"line":"…","reason":"…"}]}')
    }
    let m = new Map()
    j.allow.forEach((it, i) => {
        if (!it || typeof it.line !== 'string' || norm(it.line) === '') {
            throw new Error(`註記檔格式不合: allow[${i}] 缺 line(須為非空字串)`)
        }
        if (typeof it.reason !== 'string' || it.reason.trim() === '') {
            throw new Error(`註記檔格式不合: allow[${i}] 缺 reason(理由不可空)`)
        }
        m.set(norm(it.line), { line: it.line, reason: it.reason.trim() })
    })
    return m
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

let reInline = /(?<!`)(`{1,2})(?!`)([^`\n]+?)\1(?!`)/g
let reSectionHead = /^#{1,6}\s+(?:§\s*)?(\d+(?:\.\d+)*)(?=[.、:：\s)）]|$)/
let hasSection = (set, sec) => set.has(sec) || [...set].some((k) => k.startsWith(`${sec}.`))
//全域或他份文件之指向字樣: 出現即結束 skill[名] 之範圍(其後之 § 不屬該技能)
let reDocMention = /全域設定|全域規範|全域(?=\s*§)|README|CLAUDE(?:_global)?\.md|專案設定|本技能|本檔|本篇/
let reRefName = /(?<![/\w.-])references\/([^\s`'"」』）)\]、,;，。；:：|<>*?{}（(]+?\.md)/g
let hasGlob = (s) => /[*?<>{}]/.test(s)

//checkRefs, 回傳 [{ where, msg }]
let checkRefs = (root) => {
    let problems = []
    let fdSkills = path.join(root, 'skills')
    //技能索引: 名 → { rels(技能內 .md 相對路徑), bases(檔名), secs(數字編號標題聯集) }
    let skills = new Map()
    let docs = []
    if (isDir(fdSkills)) {
        for (let d of fs.readdirSync(fdSkills, { withFileTypes: true })) {
            if (!d.isDirectory() || REFS_SKIP_DIRS.has(d.name)) {
                continue
            }
            let dir = path.join(fdSkills, d.name)
            let sk = { dir, rels: new Set(), bases: new Set(), secs: new Set() }
            for (let fp of listMd(dir, REFS_SKIP_DIRS)) {
                let lines = readText(fp).split('\n').map((s) => s.replace(/\r$/, ''))
                let ids = markFences(lines)
                let relIn = toPosix(path.relative(dir, fp))
                sk.rels.add(relIn)
                sk.bases.add(path.basename(fp))
                lines.forEach((ln, i) => {
                    let m = ids[i] === 0 ? reSectionHead.exec(ln) : null
                    if (m) {
                        sk.secs.add(m[1])
                    }
                })
                docs.push({ fp, where: toPosix(path.relative(root, fp)), skill: d.name, relIn, lines, ids })
            }
            skills.set(d.name, sk)
        }
    }
    let fpGlobal = path.join(root, 'CLAUDE_global.md')
    if (fs.existsSync(fpGlobal)) {
        let lines = readText(fpGlobal).split('\n').map((s) => s.replace(/\r$/, ''))
        docs.push({ fp: fpGlobal, where: 'CLAUDE_global.md', skill: null, relIn: 'CLAUDE_global.md', lines, ids: markFences(lines) })
    }
    for (let doc of docs) {
        //表格狀態: refCols 為目前表格(表頭含「參考檔」之欄)之欄序; null 表不在表格內或該表無此欄
        let inTable = false
        let refCols = null
        doc.lines.forEach((ln, i) => {
            if (doc.ids[i] > 0) {
                inTable = false
                refCols = null
                return
            }
            let isRow = /^\s*\|/.test(ln)
            let cells = isRow ? ln.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((s) => s.trim()) : []
            if (isRow && !inTable) {
                refCols = cells.map((c, k) => (c.includes('參考檔') ? k : -1)).filter((k) => k >= 0)
            }
            inTable = isRow
            let where = `${doc.where}:${i + 1}`
            let bad = (msg) => problems.push({ where, msg })
            //(a) 相對連結(行內程式碼內之 ](…) 不算)
            for (let m of ln.replace(reInline, '').matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
                let target = m[1]
                if (/^(https?:|mailto:|#)/i.test(target) || /^<.*>$/.test(target)) {
                    continue
                }
                let p = target.split('#')[0]
                try {
                    p = decodeURIComponent(p)
                }
                catch (e) {
                    //保留原字串
                }
                if (p && !fs.existsSync(path.resolve(path.dirname(doc.fp), p))) {
                    bad(`連結目標不存在: ${target}`)
                }
            }
            //(b) skill[名] 之範圍
            let ms = [...ln.matchAll(/skill\[([^\]\s]+)\]/g)]
            ms.forEach((m, k) => {
                let name = m[1]
                let from = m.index + m[0].length
                let seg = ln.slice(from, k + 1 < ms.length ? ms[k + 1].index : ln.length)
                //範圍止於句末(。；)或他份文件之指向字樣; 連結目標(](…))不算範圍內之文字
                let cut = /[。；;]|\.(?![0-9A-Za-z])/.exec(seg)
                if (cut) {
                    seg = seg.slice(0, cut.index)
                }
                cut = reDocMention.exec(seg)
                if (cut) {
                    seg = seg.slice(0, cut.index)
                }
                seg = seg.replace(/\]\([^)]*\)/g, ']')
                let sk = skills.get(name)
                if (!sk) {
                    bad(`引用之技能資料夾不存在: skill[${name}]`)
                    return
                }
                for (let r of seg.matchAll(reRefName)) {
                    if (!hasGlob(r[1]) && !sk.rels.has(`references/${r[1]}`)) {
                        bad(`skill[${name}] 之 references/${r[1]} 不存在`)
                    }
                }
                //裸檔名只查緊接於 skill[名] 之後者(「skill[名] 之 `檔.md`」); 句中他處之反引號檔名多為產出物名稱, 不查
                let bare = /^\s*(?:之|的)?\s*((?:`[^`\s/]+\.md`\s*[、,，和及與]?\s*)+)/.exec(seg)
                for (let r of bare ? bare[1].matchAll(/`([^`\s/]+\.md)`/g) : []) {
                    if (!hasGlob(r[1]) && !BARE_SKIP.has(r[1]) && !sk.bases.has(r[1])) {
                        bad(`skill[${name}] 之 ${r[1]} 不存在(技能內無此檔名)`)
                    }
                }
                for (let r of seg.matchAll(/§\s*(\d+(?:\.\d+)*)/g)) {
                    if (!hasSection(sk.secs, r[1])) {
                        bad(`skill[${name}] 內無對應 §${r[1]} 之編號標題`)
                    }
                }
            })
            //(c) 技能內之自我指向(skill[ 範圍之外)
            if (doc.skill) {
                let own = skills.get(doc.skill)
                let head = ms.length > 0 ? ln.slice(0, ms[0].index) : ln
                for (let r of head.matchAll(/`references\/([^`\s]+?\.md)`/g)) {
                    if (!hasGlob(r[1]) && !own.rels.has(`references/${r[1]}`)) {
                        bad(`references/${r[1]} 不存在於本技能(${doc.skill})`)
                    }
                }
                if (doc.relIn === 'SKILL.md' && isRow && refCols && refCols.length > 0) {
                    for (let k of refCols) {
                        let c = cells[k] || ''
                        if (/^(?:`[^`]+\.md`\s*[、,，/和及與]?\s*)+$/.test(c)) {
                            for (let r of c.matchAll(/`([^`]+\.md)`/g)) {
                                let nm = r[1].replace(/^references\//, '')
                                if (!hasGlob(nm) && !own.rels.has(`references/${nm}`)) {
                                    bad(`表格內之 ${r[1]} 不存在於本技能 references/(${doc.skill})`)
                                }
                            }
                        }
                    }
                }
            }
        })
    }
    return problems
}

let main = () => {
    let a = parseArgs(process.argv.slice(2))
    if (a.err) {
        return usageError(a.err)
    }
    let afterDir = path.resolve(a.pos[a.base !== null ? 0 : 1])
    if (!isDir(afterDir)) {
        return usageError(`改後資料夾不存在: ${afterDir}`)
    }
    let beforeFiles
    let top = null
    try {
        if (a.base !== null) {
            top = gitTop(afterDir)
            if (!top) {
                return usageError(`改後資料夾不在 git 工作樹內,無法取 --base 之改前內容: ${afterDir}`)
            }
            let relDir = toPosix(path.relative(top, afterDir))
            beforeFiles = loadGit(top, relDir, a.base)
        }
        else {
            let beforeDir = path.resolve(a.pos[0])
            if (!isDir(beforeDir)) {
                return usageError(`改前資料夾不存在: ${beforeDir}`)
            }
            beforeFiles = loadFolder(beforeDir)
        }
    }
    catch (e) {
        return usageError(e.message)
    }
    //改前選到 0 份: 參照內無此資料夾或選錯資料夾, 照比對會得 missing=0 之假通過
    if (beforeFiles.length === 0) {
        return usageError(a.base !== null ? `改前(參照 ${a.base})於此資料夾沒有任何 .md, 無從比對; 請確認參照與資料夾(新建之資料夾不適用 --base): ${afterDir}` : `改前資料夾沒有任何 .md, 無從比對: ${path.resolve(a.pos[0])}`)
    }
    let notes = new Map()
    if (a.notes !== null) {
        try {
            notes = loadNotes(path.resolve(a.notes))
        }
        catch (e) {
            return usageError(e.message)
        }
    }
    let root = null
    if (a.refs) {
        root = a.root !== null ? path.resolve(a.root) : (top || gitTop(afterDir))
        if (!root || !isDir(root)) {
            return usageError('--refs 須能判定 repo 根(改後資料夾不在 git 內時請以 --root 指定)')
        }
    }
    //以下才開始檢查
    let afterFiles = loadFolder(afterDir)
    let before = entriesOf(beforeFiles)
    let after = entriesOf(afterFiles)
    let afterSet = new Set(after.map((e) => e.n))
    let beforeSet = new Set(before.map((e) => e.n))
    let missing = []
    let noted = []
    for (let e of before) {
        if (afterSet.has(e.n)) {
            continue
        }
        if (notes.has(e.n)) {
            noted.push({ ...e, reason: notes.get(e.n).reason })
        }
        else {
            missing.push(e)
        }
    }
    let stale = []
    for (let [n, it] of notes) {
        if (afterSet.has(n)) {
            stale.push(`STALE 註記過期(該行在改後仍逐字存在): ${clip(n)}(註記理由: ${it.reason})`)
        }
        else if (!beforeSet.has(n)) {
            stale.push(`STALE 註記無對應(該行於改前不存在): ${clip(n)}(註記理由: ${it.reason})`)
        }
    }
    let refsProblems = a.refs ? checkRefs(root) : null
    let out = []
    out.push(`VERIFY-MOVE missing=${missing.length} noted=${noted.length} stale=${stale.length} refs=${a.refs ? refsProblems.length : 'off'}`)
    out.push(`INFO 改前 ${beforeFiles.length} 份 .md(${before.length} 行); 改後 ${afterFiles.length} 份 .md(${after.length} 行); 以去空行與清單符號後之行逐字比對`)
    for (let e of missing) {
        out.push(`MISSING ${e.rel}:${e.no}: ${clip(e.n)}`)
    }
    for (let e of noted) {
        out.push(`NOTED ${e.rel}:${e.no}: ${clip(e.n)}(註記: ${e.reason})`)
    }
    out.push(...stale)
    for (let p of refsProblems || []) {
        out.push(`REFS ${p.where}: ${p.msg}`)
    }
    console.log(out.join('\n'))
    return missing.length > 0 || (refsProblems && refsProblems.length > 0) ? 1 : 0
}

process.exitCode = main()
