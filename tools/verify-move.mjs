//技能或文件「只搬移」之機械驗證(取代每輪自寫之一次性腳本)
//用法:
//  node <本 repo>/tools/verify-move.mjs <改前資料夾> <改後資料夾> [--strict] [--notes <註記檔.json>] [--refs] [--root <repo 根>]
//  node <本 repo>/tools/verify-move.mjs --base <git 參照> <改後資料夾> [--strict] [--notes <註記檔.json>] [--refs] [--root <repo 根>]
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
//  [④拆檔] --strict 用於把一檔拆成數檔(只去 \r, 縮排與行內空白皆計; 空行略過):
//         (a) 次數: 每一種行於改後之出現次數須與改前相同(少者與多者皆列 COUNT); 表格之表頭列與分隔列可因跨冊而重複, 只不可減少;
//         (b) 連續段: 改後各檔去掉多出之行後, 須為改前各檔之連續區段, 每段起於標題行、改前檔之第一行、註記檔 cut 所列之行,
//             或不縮排之條目(- 1. | 與粗體起首)且接續同檔前一段之後(次序未倒置); 不符者列 BREAK(段落被從中切開、子項離開其父項或次序改變);
//         (c) 行尾: 改後各檔之 CRLF／LF 須一致且同改前(改前兩種皆有者與 --base 模式不查), 不符者列 EOL;
//         (d) 改後多出之行另列 ADDED 供人判讀(應只有索引、標題與說明), 不影響離開碼;
//         (e) 續拆時索引或引用改指新分冊: 與改前之行只差反引號內之 .md 檔名(所改之名須皆為本次新增之檔)與一處加註之〔…續拆…〕者, 視為原行, 另列 REPOINT, 不算缺漏(未給 --strict 時仍列 MISSING);
//             其他文字亦有改者不在此限, 須逐行註記
//         註記檔 allow 所列之行不計次數, 亦不截斷區段; {"cut":[{"line":"區段可由此行起始","reason":"理由"}]} 只用於 (b)
//結果: 第一行為 VERIFY-MOVE missing=<未註記缺漏數> noted=<已註記數> stale=<過期註記數> refs=<問題數|off>, 有 --strict 時末尾加 strict=<問題數>; 其後依序列 MISSING／NOTED／STALE／REFS／COUNT／BREAK／EOL／ADDED／REPOINT 各行
//離開碼: 0=無未註記缺漏且(有 --refs 時)無引用問題、(有 --strict 時)無拆檔問題; 1=有其中任一; 2=用法或註記檔格式錯誤, 或改前沒有任何 .md(只印用法或說明, 不執行任何檢查)
//已知限制: ①未給 --strict 時以 Set 比對,同一行於改前出現多次而改後只剩一次者不報(只驗每一種行仍存在,不驗次數與次序); ②--refs 之 § 只驗標題編號存在,不核對該節內容
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'

const USAGE = [
    '用法:',
    '  node tools/verify-move.mjs <改前資料夾> <改後資料夾> [--strict] [--notes <註記檔.json>] [--refs] [--root <repo 根>]',
    '  node tools/verify-move.mjs --base <git 參照> <改後資料夾> [--strict] [--notes <註記檔.json>] [--refs] [--root <repo 根>]',
    '註記檔: {"allow":[{"line":"准許不逐字保留之原行","reason":"理由(不可空)"}],"cut":[{"line":"--strict 時區段可由此行起始","reason":"理由"}]}(cut 可省)',
    '離開碼: 0=通過; 1=有未註記之缺漏、引用問題或拆檔問題(--strict); 2=用法或註記檔格式錯誤(不執行檢查)',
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

//parseArgs, 回傳 { err } 或 { pos, base, notes, refs, strict, root }
let parseArgs = (argv) => {
    let o = { pos: [], base: null, notes: null, refs: false, strict: false, root: null }
    for (let i = 0; i < argv.length; i++) {
        let a = argv[i]
        if (a === '--refs') {
            o.refs = true
        }
        else if (a === '--strict') {
            o.strict = true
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

//loadNotes, 讀註記檔 → { allow: Map(正規化行 → { line, reason }), cut: Set(原行) }; 格式不合拋 Error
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
    if (j.cut !== undefined && !Array.isArray(j.cut)) {
        throw new Error('註記檔格式不合: cut 須為 [{"line":"…","reason":"…"}]')
    }
    let chk = (key, it, i) => {
        if (!it || typeof it.line !== 'string' || norm(it.line) === '') {
            throw new Error(`註記檔格式不合: ${key}[${i}] 缺 line(須為非空字串)`)
        }
        if (typeof it.reason !== 'string' || it.reason.trim() === '') {
            throw new Error(`註記檔格式不合: ${key}[${i}] 缺 reason(理由不可空)`)
        }
    }
    let allow = new Map()
    j.allow.forEach((it, i) => {
        chk('allow', it, i)
        allow.set(norm(it.line), { line: it.line, reason: it.reason.trim() })
    })
    let cut = new Set()
    for (let [i, it] of (j.cut || []).entries()) {
        chk('cut', it, i)
        cut.add(it.line)
    }
    return { allow, cut }
}

//rawLines, 展開為逐行紀錄 { rel, no, t, n, head, frame, first }(t 只去 \r; 空行略過; head 為圍欄外之標題行; frame 為圍欄外之表頭列與分隔列; first 為該檔第一個非空行)
let isTableSep = (t) => /^\s*\|[-:| ]*-[-:| ]*$/.test(t || '')
let rawLines = (files) => {
    let r = []
    for (let f of files) {
        let lines = f.text.split('\n').map((s) => s.replace(/\r$/, ''))
        let ids = markFences(lines)
        let first = true
        lines.forEach((t, i) => {
            if (t.trim() !== '') {
                r.push({ rel: f.rel, no: i + 1, t, n: norm(t), head: ids[i] === 0 && /^#{1,6} /.test(t), frame: ids[i] === 0 && (isTableSep(t) || (/^\s*\|/.test(t) && isTableSep(lines[i + 1]))), first })
                first = false
            }
        })
    }
    return r
}
let countBy = (rows) => {
    let m = new Map()
    for (let e of rows) {
        m.set(e.t, (m.get(e.t) || 0) + 1)
    }
    return m
}
//eolOf, 回傳 { crlf, lf } 兩種行尾之個數
let eolOf = (files) => {
    let crlf = 0
    let lf = 0
    for (let f of files) {
        let c = (f.text.match(/\r\n/g) || []).length
        crlf += c
        lf += (f.text.match(/\n/g) || []).length - c
    }
    return { crlf, lf }
}

//restoreIndex, 把只改指新分冊(或另加一處〔…續拆…〕)之行於 afterFiles 內還原為改前之行(就地改 text); 回傳 REPOINT 各行
let reMdName = /`([^`\s]+\.md)`/g
let restoreIndex = (beforeFiles, afterFiles) => {
    let out = []
    let base = (rel) => rel.split('/').pop()
    let namesOf = (t) => [...t.matchAll(reMdName)].map((m) => m[1])
    let mask = (t) => t.replace(reMdName, '`*.md`')
    let olds = new Set(beforeFiles.map((f) => base(f.rel)))
    let news = new Set(afterFiles.map((f) => base(f.rel)).filter((s) => !olds.has(s)))
    let A = rawLines(beforeFiles)
    let inA = countBy(A)
    let inB = countBy(rawLines(afterFiles))
    let gone = A.filter((e) => !inB.has(e.t))
    let isSame = (old, now) => mask(old) === mask(now) && namesOf(old).every((x, j) => x === namesOf(now)[j] || news.has(base(namesOf(now)[j])))
    for (let f of afterFiles) {
        let lines = f.text.split('\n')
        lines.forEach((s, i) => {
            let t = s.replace(/\r$/, '')
            if (inA.has(t)) {
                return
            }
            let forms = [t, ...[...t.matchAll(/〔[^〕]*續拆[^〕]*〕/g)].map((m) => t.slice(0, m.index) + t.slice(m.index + m[0].length))]
            let k = gone.findIndex((e) => forms.some((s) => isSame(e.t, s)))
            if (k < 0) {
                return
            }
            let [e] = gone.splice(k, 1)
            out.push(`REPOINT ${f.rel}:${i + 1}: ${clip(t)}(改前 ${e.rel}:${e.no} 指向 ${namesOf(e.t).join('、')})`)
            lines[i] = e.t + s.slice(t.length)
        })
        f.text = lines.join('\n')
    }
    return out
}

//checkStrict, 拆檔之檢查(次數、連續段、行尾); 回傳 { problems, added }
let checkStrict = (beforeFiles, afterFiles, notes, chkEol) => {
    let problems = []
    let added = []
    let A = rawLines(beforeFiles).filter((e) => !notes.allow.has(e.n))
    let B = rawLines(afterFiles).filter((e) => !notes.allow.has(e.n))
    //(a) 次數
    let ca = countBy(A)
    let cb = countBy(B)
    let seen = new Set()
    for (let e of A) {
        let nb = cb.get(e.t) || 0
        if (!seen.has(e.t) && (e.frame ? ca.get(e.t) > nb : ca.get(e.t) !== nb)) {
            problems.push(`COUNT ${e.rel}:${e.no}: 改前 ${ca.get(e.t)} 次, 改後 ${nb} 次: ${clip(e.t)}`)
        }
        seen.add(e.t)
    }
    //(b) 連續段: 逐檔由前往後, 每次取改前尚未用過之最長相同區段; 不在改前之行為多出之行, 不截斷區段; 表頭列與分隔列不參與
    A = A.filter((e) => !e.frame)
    let pos = new Map()
    A.forEach((e, k) => {
        pos.has(e.t) ? pos.get(e.t).push(k) : pos.set(e.t, [k])
    })
    let used = new Array(A.length).fill(false)
    let byFile = new Map()
    for (let e of B) {
        if (e.frame && ca.has(e.t)) {
            continue
        }
        if (!pos.has(e.t)) {
            added.push(`ADDED ${e.rel}:${e.no}: ${clip(e.t)}`)
            continue
        }
        byFile.has(e.rel) ? byFile.get(e.rel).push(e) : byFile.set(e.rel, [e])
    }
    for (let body of byFile.values()) {
        let p = 0
        let end = 0
        while (p < body.length) {
            let best = null
            for (let k of pos.get(body[p].t)) {
                let len = 0
                while (p + len < body.length && k + len < A.length && !used[k + len] && body[p + len].t === A[k + len].t) {
                    len++
                }
                if (len > 0 && (!best || len > best.len)) {
                    best = { k, len }
                }
            }
            //改前之同一行皆已用過: 為多出之重複行, 已由次數列出
            if (!best) {
                p++
                continue
            }
            let a = A[best.k]
            if (!a.first && !a.head && !notes.cut.has(a.t) && !(best.k >= end && /^([-*+] |\d+[.)] |\||\*\*)/.test(a.t))) {
                problems.push(`BREAK ${body[p].rel}:${body[p].no}: 區段不起於標題或條目, 或次序倒置(改前 ${a.rel}:${a.no}): ${clip(a.t)}`)
            }
            end = best.k + best.len
            used.fill(true, best.k, end)
            p += best.len
        }
    }
    //(c) 行尾
    let eb = eolOf(beforeFiles)
    if (chkEol) {
        for (let f of afterFiles) {
            let e = eolOf([f])
            if ((eb.crlf === 0 && e.crlf > 0) || (eb.lf === 0 && e.lf > 0)) {
                problems.push(`EOL ${f.rel}: 行尾與改前不同(CRLF ${e.crlf}, LF ${e.lf}; 改前皆為 ${eb.crlf === 0 ? 'LF' : 'CRLF'})`)
            }
        }
    }
    return { problems, added }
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
    let notes = { allow: new Map(), cut: new Set() }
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
    let repoint = a.strict ? restoreIndex(beforeFiles, afterFiles) : []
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
        if (notes.allow.has(e.n)) {
            noted.push({ ...e, reason: notes.allow.get(e.n).reason })
        }
        else {
            missing.push(e)
        }
    }
    let stale = []
    let times = (rows, n) => rows.filter((e) => e.n === n).length
    for (let [n, it] of notes.allow) {
        //--strict 時註記亦用於次數不同之行(改前兩次而改後一次者仍在改後, 不算過期)
        if (a.strict && beforeSet.has(n) && times(before, n) !== times(after, n)) {
            continue
        }
        if (afterSet.has(n)) {
            stale.push(`STALE 註記過期(該行在改後仍逐字存在): ${clip(n)}(註記理由: ${it.reason})`)
        }
        else if (!beforeSet.has(n)) {
            stale.push(`STALE 註記無對應(該行於改前不存在): ${clip(n)}(註記理由: ${it.reason})`)
        }
    }
    let refsProblems = a.refs ? checkRefs(root) : null
    let strict = a.strict ? checkStrict(beforeFiles, afterFiles, notes, a.base === null) : null
    let out = []
    out.push(`VERIFY-MOVE missing=${missing.length} noted=${noted.length} stale=${stale.length} refs=${a.refs ? refsProblems.length : 'off'}${strict ? ` strict=${strict.problems.length}` : ''}`)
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
    if (strict) {
        out.push(...strict.problems, ...strict.added, ...repoint)
    }
    console.log(out.join('\n'))
    return missing.length > 0 || (refsProblems && refsProblems.length > 0) || (strict && strict.problems.length > 0) ? 1 : 0
}

process.exitCode = main()
