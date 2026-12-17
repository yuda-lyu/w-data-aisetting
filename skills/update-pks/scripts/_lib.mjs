//update-pks 內附腳本之共用函式(snapshot.mjs、check-imports.mjs、compare-closure.mjs、self-test.mjs 引用)
//只用 node 內建模組,無第三方依賴; 不連網、不執行任何安裝、不寫本機路徑或內網位址
import fs from 'node:fs'
import path from 'node:path'
import { builtinModules } from 'node:module'

export let SOURCE_EXTS = new Set(['.mjs', '.cjs', '.js', '.jsx', '.ts', '.tsx', '.mts', '.cts', '.vue'])
export let DEFAULT_EXCLUDES = ['node_modules', '.git', 'tmp', 'dist', 'coverage']

//不可見字元以 String.fromCharCode 取得(原始檔內不放不可見字元)
let BOM = String.fromCharCode(0xFEFF)
let NBSP = String.fromCharCode(0xA0)
export let stripBom = (s) => (s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s)

export let posix = (p) => String(p).replace(/\\/g, '/')

//---- 參數與離開 ----
let writeErr = (s) => {
    try {
        fs.writeSync(2, s)
    }
    catch (e) {
        process.stderr.write(s)
    }
}

//usageExit, 印用法(含不認得參數之訊息)並以離開碼 2 結束; 不做任何其他動作
export let usageExit = (usage, msg) => {
    writeErr((msg ? msg + '\n' : '') + usage + '\n')
    process.exit(2)
}

//failExit, 執行期失敗(非參數問題)之離開
export let failExit = (msg, code = 1) => {
    writeErr(msg + '\n')
    process.exit(code)
}

let camel = (s) => s.slice(2).replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())

//parseArgs, spec={ values:[], multi:[], flags:[] }; 不認得之參數(含 --help、位置參數)回傳 { error }
export let parseArgs = (argv, spec) => {
    let o = {}
    for (let k of spec.multi || []) {
        o[camel(k)] = []
    }
    for (let i = 0; i < argv.length; i++) {
        let a = argv[i]
        if ((spec.flags || []).includes(a)) {
            o[camel(a)] = true
            continue
        }
        let isMulti = (spec.multi || []).includes(a)
        if (isMulti || (spec.values || []).includes(a)) {
            let v = argv[i + 1]
            if (v === undefined || v.startsWith('--')) {
                return { error: `參數 ${a} 缺少值` }
            }
            i++
            if (isMulti) {
                o[camel(a)].push(v)
            }
            else {
                o[camel(a)] = v
            }
            continue
        }
        return { error: `不認得之參數: ${a}` }
    }
    return { args: o }
}

export let readJson = (fp) => {
    try {
        return JSON.parse(stripBom(fs.readFileSync(fp, 'utf8')))
    }
    catch (e) {
        return null
    }
}

//---- 自有套件與 node_modules ----
export let isOwnName = (name) => name === 'wsemi' || /^w-/.test(name || '')

//nameOfPath, 'node_modules/a/node_modules/@s/b' -> '@s/b'
export let nameOfPath = (p) => {
    let i = p.lastIndexOf('node_modules/')
    return i < 0 ? null : p.slice(i + 'node_modules/'.length)
}

let slimPkg = (j) => ({
    name: typeof j.name === 'string' ? j.name : null,
    version: typeof j.version === 'string' ? j.version : null,
    dependencies: j.dependencies && typeof j.dependencies === 'object' ? j.dependencies : {},
    peerDependencies: j.peerDependencies && typeof j.peerDependencies === 'object' ? j.peerDependencies : {},
    optionalDependencies: j.optionalDependencies && typeof j.optionalDependencies === 'object' ? j.optionalDependencies : {},
    bin: j.bin ?? null,
    main: j.main ?? null,
    exports: j.exports ?? null,
    module: j.module ?? null,
    browser: j.browser ?? null,
    type: j.type ?? null,
})

//walkNodeModules, 走訪 <root>/node_modules(含巢狀 node_modules); 回傳 [{ path, name, dir, link, pkg }]
//path 為相對 root 之 posix 路徑(如 node_modules/a/node_modules/b); 目錄連結者只記錄、不往下走(防迴圈)
export let walkNodeModules = (root) => {
    let out = []
    let visit
    let handle = (nmDir, prefix, name, dirent) => {
        let link = dirent.isSymbolicLink()
        if (!link && !dirent.isDirectory()) {
            return
        }
        let dir = path.join(nmDir, name)
        let j = readJson(path.join(dir, 'package.json'))
        if (!j) {
            return
        }
        let p = `${prefix}/${name}`
        out.push({ path: p, name, dir, link, pkg: slimPkg(j) })
        if (!link) {
            visit(path.join(dir, 'node_modules'), `${p}/node_modules`)
        }
    }
    visit = (nmDir, prefix) => {
        let ents
        try {
            ents = fs.readdirSync(nmDir, { withFileTypes: true })
        }
        catch (e) {
            return
        }
        for (let e of ents) {
            if (e.name.startsWith('.')) {
                continue
            }
            if (e.name.startsWith('@')) {
                if (!e.isDirectory()) {
                    continue
                }
                let sub
                try {
                    sub = fs.readdirSync(path.join(nmDir, e.name), { withFileTypes: true })
                }
                catch (err) {
                    continue
                }
                for (let s of sub) {
                    if (!s.name.startsWith('.')) {
                        handle(nmDir, prefix, `${e.name}/${s.name}`, s)
                    }
                }
                continue
            }
            handle(nmDir, prefix, e.name, e)
        }
    }
    visit(path.join(root, 'node_modules'), 'node_modules')
    return out
}

//parseLock, 解析 package-lock.json 文字(v2/v3 之 packages、v1 之 dependencies); 回傳 { lockfileVersion, map: Map(path -> version) }
export let parseLock = (text) => {
    let j = JSON.parse(stripBom(String(text)))
    let map = new Map()
    if (j.packages && typeof j.packages === 'object') {
        for (let [k, v] of Object.entries(j.packages)) {
            if (k === '' || !k.includes('node_modules/')) {
                continue
            }
            if (v && typeof v.version === 'string') {
                map.set(posix(k), v.version)
            }
        }
    }
    else if (j.dependencies && typeof j.dependencies === 'object') {
        let rec = (deps, prefix) => {
            for (let [name, v] of Object.entries(deps)) {
                let p = `${prefix}node_modules/${name}`
                if (v && typeof v.version === 'string') {
                    map.set(p, v.version)
                }
                if (v && v.dependencies) {
                    rec(v.dependencies, p + '/')
                }
            }
        }
        rec(j.dependencies, '')
    }
    return { lockfileVersion: j.lockfileVersion ?? null, map }
}

//lockOwn, 取 lock map 內之自有套件(含巢狀副本)
export let lockOwn = (map) => {
    let o = {}
    for (let [p, v] of [...map].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
        let nm = nameOfPath(p)
        if (nm && isOwnName(nm)) {
            o[p] = v
        }
    }
    return o
}

export let LOCK_NAMES = ['package-lock.json', 'npm-shrinkwrap.json']

//readLock, 讀 root 下之 lockfile(只支援 npm 之 package-lock.json、npm-shrinkwrap.json); 無則回 null
export let readLock = (root, names = LOCK_NAMES) => {
    for (let nm of names) {
        let fp = path.join(root, nm)
        if (!fs.existsSync(fp)) {
            continue
        }
        try {
            let r = parseLock(fs.readFileSync(fp, 'utf8'))
            return { file: nm, ...r }
        }
        catch (e) {
            return null
        }
    }
    return null
}

//declaredNames, package.json 四類相依宣告之套件名集合
export let declaredNames = (pj) => {
    let s = new Set()
    for (let g of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
        for (let k of Object.keys((pj && pj[g]) || {})) {
            s.add(k)
        }
    }
    return s
}

//cmpVer, 簡易 semver 比較(a>b 回 1; 預發布小於正式版)
export let cmpVer = (a, b) => {
    let na = String(a).split(/[-+]/)[0].split('.').map(Number)
    let nb = String(b).split(/[-+]/)[0].split('.').map(Number)
    for (let i = 0; i < 3; i++) {
        let d = (na[i] || 0) - (nb[i] || 0)
        if (d) {
            return d > 0 ? 1 : -1
        }
    }
    let ra = String(a).includes('-')
    let rb = String(b).includes('-')
    if (ra !== rb) {
        return ra ? -1 : 1
    }
    return 0
}

//resolveDepPath, 自 xPath 之套件由內往外找 node_modules/<dep>, 回傳第一個在 pathSet 內之路徑(模擬 node 之相依解析)
export let resolveDepPath = (xPath, dep, pathSet) => {
    let cand = `${xPath}/node_modules/${dep}`
    if (pathSet.has(cand)) {
        return cand
    }
    let cur = xPath
    for (;;) {
        let idx = cur.lastIndexOf('node_modules/')
        if (idx < 0) {
            return null
        }
        let nm = cur.slice(0, idx + 'node_modules'.length)
        let c = `${nm}/${dep}`
        if (pathSet.has(c)) {
            return c
        }
        cur = cur.slice(0, idx).replace(/\/$/, '')
        if (!cur) {
            return null
        }
    }
}

//---- 詞法器: 去註解並辨識字串、模板、正規式字面,避免註解範例與字串內之 import/require 字樣被誤收 ----
let KW_BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await'])
let isDigit = (c) => {
    let k = c.charCodeAt(0)
    return k >= 48 && k <= 57
}
let isIdStart = (c) => {
    let k = c.charCodeAt(0)
    return (k >= 65 && k <= 90) || (k >= 97 && k <= 122) || k === 95 || k === 36 || k >= 128
}
let isIdPart = (c) => isIdStart(c) || isDigit(c)

let skipQuoted = (src, i) => {
    let q = src[i]
    i++
    while (i < src.length && src[i] !== q && src[i] !== '\n') {
        if (src[i] === '\\') {
            i++
        }
        i++
    }
    return src[i] === q ? i + 1 : i
}

let skipBraces
let skipTemplate = (src, i) => {
    let n = src.length
    i++
    while (i < n) {
        let c = src[i]
        if (c === '\\') {
            i += 2
            continue
        }
        if (c === '`') {
            return i + 1
        }
        if (c === '$' && src[i + 1] === '{') {
            i = skipBraces(src, i + 2)
            continue
        }
        i++
    }
    return n
}
skipBraces = (src, i) => {
    let n = src.length
    let depth = 1
    while (i < n) {
        let c = src[i]
        if (c === '"' || c === "'") {
            i = skipQuoted(src, i)
            continue
        }
        if (c === '`') {
            i = skipTemplate(src, i)
            continue
        }
        if (c === '/' && src[i + 1] === '/') {
            let e = src.indexOf('\n', i)
            i = e < 0 ? n : e
            continue
        }
        if (c === '/' && src[i + 1] === '*') {
            let e = src.indexOf('*/', i + 2)
            i = e < 0 ? n : e + 2
            continue
        }
        if (c === '{') {
            depth++
        }
        else if (c === '}') {
            depth--
            if (depth === 0) {
                return i + 1
            }
        }
        i++
    }
    return n
}

//tokenize, 回傳 [{ t:'id'|'str'|'tpl'|'re'|'num'|'p', v, s, e }](s、e 為原文起訖索引; 註解與空白已略去)
export let tokenize = (src) => {
    let toks = []
    let n = src.length
    let i = 0
    let prev = null
    let push = (t, v, s, e) => {
        prev = { t, v, s, e }
        toks.push(prev)
    }
    let regexOk = () => {
        if (!prev) {
            return true
        }
        if (prev.t === 'id') {
            return KW_BEFORE_REGEX.has(prev.v)
        }
        if (prev.t === 'p') {
            return !(prev.v === ')' || prev.v === ']' || prev.v === '}')
        }
        return false
    }
    if (src.startsWith('#!')) {
        let e = src.indexOf('\n')
        i = e < 0 ? n : e
    }
    while (i < n) {
        let c = src[i]
        if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\v' || c === NBSP || c === BOM) {
            i++
            continue
        }
        let c2 = src[i + 1]
        if (c === '/' && c2 === '/') {
            let e = src.indexOf('\n', i)
            i = e < 0 ? n : e
            continue
        }
        if (c === '/' && c2 === '*') {
            let e = src.indexOf('*/', i + 2)
            i = e < 0 ? n : e + 2
            continue
        }
        if (c === '"' || c === "'") {
            let s0 = i
            let j = i + 1
            let v = ''
            while (j < n && src[j] !== c && src[j] !== '\n') {
                if (src[j] === '\\' && j + 1 < n) {
                    v += src[j + 1]
                    j += 2
                    continue
                }
                v += src[j]
                j++
            }
            i = src[j] === c ? j + 1 : j
            push('str', v, s0, i)
            continue
        }
        if (c === '`') {
            let s0 = i
            i = skipTemplate(src, i)
            push('tpl', '', s0, i)
            continue
        }
        if (c === '/' && regexOk()) {
            let j = i + 1
            let inClass = false
            let ok = false
            while (j < n) {
                let d = src[j]
                if (d === '\n') {
                    break
                }
                if (d === '\\') {
                    j += 2
                    continue
                }
                if (d === '[') {
                    inClass = true
                }
                else if (d === ']') {
                    inClass = false
                }
                else if (d === '/' && !inClass) {
                    ok = true
                    break
                }
                j++
            }
            if (ok) {
                let s0 = i
                j++
                while (j < n && isIdPart(src[j])) {
                    j++
                }
                i = j
                push('re', '', s0, i)
                continue
            }
        }
        if (isDigit(c) || (c === '.' && c2 !== undefined && isDigit(c2))) {
            let s0 = i
            i++
            while (i < n && (isIdPart(src[i]) || src[i] === '.')) {
                i++
            }
            push('num', '', s0, i)
            continue
        }
        if (isIdStart(c)) {
            let s0 = i
            i++
            while (i < n && isIdPart(src[i])) {
                i++
            }
            push('id', src.slice(s0, i), s0, i)
            continue
        }
        let m = /^(?:===|!==|==|!=)/.exec(src.slice(i, i + 3))
        if (m) {
            push('p', m[0], i, i + m[0].length)
            i += m[0].length
            continue
        }
        push('p', c, i, i + 1)
        i++
    }
    return toks
}

let isP = (t, v) => !!t && t.t === 'p' && t.v === v
let isId = (t, v) => !!t && t.t === 'id' && (v === undefined || t.v === v)
let fromSpec = (toks, j) => (isId(toks[j], 'from') && toks[j + 1] && toks[j + 1].t === 'str' ? toks[j + 1].v : null)

//extractSpecs, 自 token 列取出 import/export-from/import()/require() 之字面 specifier: [{ spec, kind }]
export let extractSpecs = (toks) => {
    let res = []
    let n = toks.length
    let skipToCloseBrace = (j) => {
        while (j < n && !isP(toks[j], '}')) {
            j++
        }
        return j + 1
    }
    for (let i = 0; i < n; i++) {
        let tk = toks[i]
        if (tk.t !== 'id' || isP(toks[i - 1], '.')) {
            continue
        }
        if (tk.v === 'import') {
            let a = toks[i + 1]
            if (!a || isP(a, '.')) {
                continue
            }
            if (a.t === 'str') {
                res.push({ spec: a.v, kind: 'import' })
                continue
            }
            if (isP(a, '(')) {
                let b = toks[i + 2]
                let c = toks[i + 3]
                if (b && b.t === 'str' && (isP(c, ')') || isP(c, ','))) {
                    res.push({ spec: b.v, kind: 'import()' })
                }
                continue
            }
            let j = i + 1
            for (let g = 0; g < 400 && j < n; g++) {
                let q = toks[j]
                if (isP(q, '{')) {
                    j = skipToCloseBrace(j)
                    continue
                }
                let sp = fromSpec(toks, j)
                if (sp !== null) {
                    res.push({ spec: sp, kind: 'import' })
                    break
                }
                if (q.t === 'id' || isP(q, ',') || isP(q, '*')) {
                    j++
                    continue
                }
                break
            }
            continue
        }
        if (tk.v === 'export') {
            let a = toks[i + 1]
            let j = -1
            if (isP(a, '{')) {
                j = skipToCloseBrace(i + 1)
            }
            else if (isP(a, '*')) {
                j = i + 2
                if (isId(toks[j], 'as') && isId(toks[j + 1])) {
                    j += 2
                }
            }
            if (j >= 0) {
                let sp = fromSpec(toks, j)
                if (sp !== null) {
                    res.push({ spec: sp, kind: 'export-from' })
                }
            }
            continue
        }
        if (tk.v === 'require') {
            let a = toks[i + 1]
            let b = toks[i + 2]
            let c = toks[i + 3]
            if (isP(a, '(') && b && b.t === 'str' && (isP(c, ')') || isP(c, ','))) {
                res.push({ spec: b.v, kind: 'require' })
            }
        }
    }
    return res
}

//cliReasons, 判定檔案是否為「命令列進入點或含直接執行判定」(從嚴); 回傳原因陣列,空陣列表示一般模組
export let cliReasons = (txt, toks) => {
    let set = new Set()
    if (txt.startsWith('#!')) {
        set.add('檔頭有 #!')
    }
    let CMP = new Set(['===', '!==', '==', '!='])
    let SELF_PATH_FNS = new Set(['fileURLToPath', 'createRequire', 'URL'])
    let NOT_CALL = new Set(['if', 'while', 'for', 'switch', 'return', 'typeof', 'catch', 'with', 'await', 'void', 'new'])
    let n = toks.length
    for (let i = 0; i < n; i++) {
        let t = toks[i]
        if (t.t !== 'id') {
            continue
        }
        if (t.v === 'process' && isP(toks[i + 1], '.') && isId(toks[i + 2], 'argv')) {
            set.add('讀 process.argv')
            continue
        }
        if (t.v === 'isDirectRun' && isP(toks[i + 1], '(')) {
            set.add('isDirectRun()')
            continue
        }
        if (t.v !== 'import' || !isP(toks[i + 1], '.') || !isId(toks[i + 2], 'meta')) {
            continue
        }
        let end = i + 3
        if (isP(toks[i + 3], '.') && isId(toks[i + 4])) {
            if (toks[i + 4].v === 'main') {
                set.add('import.meta.main')
            }
            end = i + 5
        }
        let k = end
        while (isP(toks[k], ')')) {
            k++
        }
        let right = toks[k]
        if (right && right.t === 'p' && CMP.has(right.v)) {
            set.add('import.meta 與他值比對')
        }
        let h = i - 1
        while (h >= 0 && (isP(toks[h], '(') || isP(toks[h], '.') || toks[h].t === 'id')) {
            h--
        }
        let left = toks[h]
        if (left && left.t === 'p' && CMP.has(left.v)) {
            set.add('import.meta 與他值比對')
        }
        if (isP(toks[i - 1], '(') && isId(toks[i - 2]) && isP(toks[end], ')')) {
            let f = toks[i - 2].v
            if (!SELF_PATH_FNS.has(f) && !NOT_CALL.has(f)) {
                set.add(`import.meta 為唯一引數之呼叫 ${f}()`)
            }
        }
    }
    return [...set]
}

//classifySpec, 回傳 { kind: relative|builtin|url|hash|bundler|alias|bare, name? }
let BUILTINS = new Set(builtinModules)
export let classifySpec = (spec) => {
    if (!spec) {
        return { kind: 'bundler' }
    }
    if (spec.startsWith('.') || spec.startsWith('/')) {
        return { kind: 'relative' }
    }
    if (spec.startsWith('node:')) {
        return { kind: 'builtin' }
    }
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(spec)) {
        return { kind: 'url' }
    }
    if (spec.startsWith('#')) {
        return { kind: 'hash' }
    }
    if (/[!?${}\s]/.test(spec)) {
        return { kind: 'bundler' }
    }
    let m = /^((?:@[a-z0-9~][a-z0-9._~-]*\/)?[a-z0-9~][a-z0-9._~-]*)(\/.*)?$/i.exec(spec)
    if (!m) {
        return { kind: 'alias' }
    }
    if (BUILTINS.has(spec) || BUILTINS.has(m[1])) {
        return { kind: 'builtin' }
    }
    return { kind: 'bare', name: m[1] }
}

//---- 原始檔掃描 ----
export let readSource = (fp) => {
    let txt = fs.readFileSync(fp, 'utf8')
    if (fp.endsWith('.vue')) {
        let parts = []
        txt.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (all, body) => {
            parts.push(body)
            return ''
        })
        txt = parts.join('\n')
    }
    return txt
}

export let listSources = (root, excludes) => {
    let ex = new Set(excludes || [])
    let out = []
    let rec = (dir) => {
        let ents
        try {
            ents = fs.readdirSync(dir, { withFileTypes: true })
        }
        catch (e) {
            return
        }
        for (let e of ents) {
            let fp = path.join(dir, e.name)
            if (e.isDirectory()) {
                if (e.name.startsWith('.') || ex.has(e.name) || ex.has(posix(path.relative(root, fp)))) {
                    continue
                }
                rec(fp)
                continue
            }
            if (e.isFile() && SOURCE_EXTS.has(path.extname(e.name).toLowerCase())) {
                out.push(fp)
            }
        }
    }
    rec(root)
    return out
}

//scanProject, 掃描專案原始檔收集 specifier: Map(spec -> { files:Set(相對路徑), kinds:Set })
export let scanProject = (root, excludes) => {
    let map = new Map()
    for (let fp of listSources(root, excludes)) {
        let st
        try {
            st = fs.statSync(fp)
        }
        catch (e) {
            continue
        }
        if (st.size > 8 * 1024 * 1024) {
            continue
        }
        let rel = posix(path.relative(root, fp))
        for (let { spec, kind } of extractSpecs(tokenize(readSource(fp)))) {
            let e = map.get(spec)
            if (!e) {
                e = { files: new Set(), kinds: new Set() }
                map.set(spec, e)
            }
            e.files.add(rel)
            e.kinds.add(kind)
        }
    }
    return map
}

//---- 進入點與閉包 ----
let pickCond = (v) => {
    if (typeof v === 'string') {
        return v
    }
    if (Array.isArray(v)) {
        for (let x of v) {
            let r = pickCond(x)
            if (r) {
                return r
            }
        }
        return null
    }
    if (v && typeof v === 'object') {
        for (let k of ['import', 'node', 'default', 'require', 'module']) {
            if (k in v) {
                let r = pickCond(v[k])
                if (r) {
                    return r
                }
            }
        }
    }
    return null
}

let hasSubpathKeys = (ex) => ex && typeof ex === 'object' && !Array.isArray(ex) && Object.keys(ex).some((k) => k.startsWith('.'))

//entryOf, 以套件名匯入時之進入點(exports 之 '.' 依 import>node>default>require 取; 否則 main; Node 不讀 module); 回傳 { file, from } 或 null
export let entryOf = (pkg) => {
    let ex = pkg.exports
    if (ex !== null && ex !== undefined) {
        let dot = hasSubpathKeys(ex) ? ex['.'] : ex
        let r = pickCond(dot)
        return r ? { file: r.replace(/^\.\//, ''), from: 'exports' } : null
    }
    return { file: String(pkg.main || 'index.js').replace(/^\.\//, ''), from: 'main' }
}

//exportsTarget, 深層匯入 <套件>/<sub> 於 exports 之對應檔(無 exports 者即 sub 本身); 對不到回 null
export let exportsTarget = (pkg, sub) => {
    let ex = pkg.exports
    if (ex === null || ex === undefined) {
        return sub
    }
    if (!hasSubpathKeys(ex)) {
        return null
    }
    let key = './' + sub
    if (key in ex) {
        let r = pickCond(ex[key])
        return r ? r.replace(/^\.\//, '') : null
    }
    for (let k of Object.keys(ex)) {
        if (!k.includes('*')) {
            continue
        }
        let [pre, suf] = k.split('*')
        if (key.startsWith(pre) && key.endsWith(suf) && key.length >= pre.length + suf.length) {
            let t = pickCond(ex[k])
            if (t) {
                return t.replace('*', key.slice(pre.length, key.length - suf.length)).replace(/^\.\//, '')
            }
        }
    }
    return null
}

export let looksBundled = (file) => /(^|\/)dist\//.test(file) || /\.(umd|min|bundle|iife)\./.test(file)

let condKeys = (v, acc) => {
    if (Array.isArray(v)) {
        v.forEach((x) => condKeys(x, acc))
    }
    else if (v && typeof v === 'object') {
        for (let [k, x] of Object.entries(v)) {
            if (!k.startsWith('.')) {
                acc.add(k)
            }
            condKeys(x, acc)
        }
    }
    return acc
}

//isBrowserOnly, package.json 是否標為瀏覽器專用: 只有 browser 欄位(無 main、exports), 或 exports 之條件只含 browser/style 類而無 import、require、node、default
export let isBrowserOnly = (pkg) => {
    let ex = pkg.exports
    if (ex === null || ex === undefined) {
        return typeof pkg.browser === 'string' && !pkg.main
    }
    if (typeof ex === 'string' || Array.isArray(ex)) {
        return false
    }
    let keys = condKeys(ex, new Set())
    return keys.has('browser') && !['import', 'require', 'node', 'default', 'module'].some((k) => keys.has(k))
}

//browserEntryOf, 瀏覽器專用套件之入口檔(相對套件根)
export let browserEntryOf = (pkg) => {
    if (typeof pkg.browser === 'string') {
        return pkg.browser.replace(/^\.\//, '')
    }
    let ex = pkg.exports
    if (ex !== null && ex !== undefined) {
        let dot = hasSubpathKeys(ex) ? ex['.'] : ex
        let find = (v) => {
            if (typeof v === 'string') {
                return v
            }
            if (Array.isArray(v)) {
                for (let x of v) {
                    let r = find(x)
                    if (r) {
                        return r
                    }
                }
                return null
            }
            if (v && typeof v === 'object') {
                if ('browser' in v) {
                    let r = find(v.browser)
                    if (r) {
                        return r
                    }
                }
                for (let x of Object.values(v)) {
                    let r = find(x)
                    if (r) {
                        return r
                    }
                }
            }
            return null
        }
        let r = find(dot)
        return r ? r.replace(/^\.\//, '') : null
    }
    return null
}

let EXT_TRY = ['', '.js', '.mjs', '.cjs', '.json', '.ts', '.tsx', '.jsx', '.vue', '/index.js', '/index.mjs', '/index.cjs']
let isFile = (fp) => {
    try {
        return fs.statSync(fp).isFile()
    }
    catch (e) {
        return false
    }
}

//resolveFileLike, 在 base 目錄下以 Node 慣例補副檔名找檔; 找不到回 null
export let resolveFileLike = (base, rel) => {
    let b = path.resolve(base, rel)
    for (let e of EXT_TRY) {
        if (isFile(b + e)) {
            return b + e
        }
    }
    return null
}

let CODE_EXT = /\.(mjs|cjs|js|jsx|ts|tsx|mts|cts|vue)$/

//closureOf, 自入口檔展開相對 import 之遞移封閉集; 回傳 { files: Map(絕對路徑 -> { code, bare:[套件名], specs:[] }), missing:[{ from, spec }] }
export let closureOf = (entry, maxFiles = 800) => {
    let files = new Map()
    let missing = []
    let queue = [entry]
    while (queue.length > 0 && files.size < maxFiles) {
        let fp = queue.shift()
        if (files.has(fp)) {
            continue
        }
        if (!CODE_EXT.test(fp)) {
            files.set(fp, { code: false, bare: [], specs: [] })
            continue
        }
        let specs = extractSpecs(tokenize(readSource(fp))).map((x) => x.spec)
        let bare = []
        for (let s of specs) {
            let c = classifySpec(s)
            if (c.kind === 'bare') {
                bare.push(c.name)
            }
            else if (c.kind === 'relative' && s.startsWith('.')) {
                let r = resolveFileLike(path.dirname(fp), s)
                if (r === null) {
                    missing.push({ from: fp, spec: s })
                }
                else if (!files.has(r)) {
                    queue.push(r)
                }
            }
        }
        files.set(fp, { code: true, bare: [...new Set(bare)], specs })
    }
    return { files, missing }
}

//nearestPackageDir, 自 fromDir 向上找 node_modules/<name>; 找不到回 null
export let nearestPackageDir = (fromDir, name) => {
    let cur = fromDir
    for (;;) {
        let cand = path.join(cur, 'node_modules', name)
        if (fs.existsSync(cand)) {
            return cand
        }
        let up = path.dirname(cur)
        if (up === cur) {
            return null
        }
        cur = up
    }
}

//staticCheck, 不執行模組,只展開相對 import 閉包並確認其中之裸匯入套件目錄存在; 回傳 { fileCount, missingFiles, missingPkgs }
export let staticCheck = (entryAbs) => {
    let { files, missing } = closureOf(entryAbs)
    let missingPkgs = []
    for (let [fp, info] of files) {
        for (let name of info.bare) {
            if (!nearestPackageDir(path.dirname(fp), name)) {
                missingPkgs.push({ from: fp, pkg: name })
            }
        }
    }
    return { fileCount: files.size, missingFiles: missing, missingPkgs }
}

export let lineOf = (text, idx) => {
    let n = 1
    for (let k = 0; k < idx && k < text.length; k++) {
        if (text.charCodeAt(k) === 10) {
            n++
        }
    }
    return n
}

//samePath, 兩路徑是否指同一檔(realpath; Windows 不分大小寫)
export let samePath = (a, b) => {
    let norm = (p) => {
        let r
        try {
            r = fs.realpathSync(p)
        }
        catch (e) {
            r = path.resolve(p)
        }
        return process.platform === 'win32' ? r.toLowerCase() : r
    }
    return norm(a) === norm(b)
}

//---- 載入圖(compare-closure 之 --graph-entry): 自專案入口依打包器慣例展開實際載入之檔 ----
//與 closureOf 不同: closureOf 只跟相對 import; 本節另跟進裸匯入(進入 node_modules 內之套件)、別名與 .vue 之 <script>,
//故可看出「專案以打包器深層匯入他套件 src,該 src 再匯入頂層副本」之實際載入; 解析不了者逐筆記錄於 unresolved,不靜默略過

//dynamicSites, 自 token 列找出無法靜態解析之載入: import()/require() 之引數非字面字串、require.context、import.meta.glob 等; 回傳 [{ kind, at }](at 為原文起點)
export let dynamicSites = (toks) => {
    let res = []
    let literalCall = (i) => {
        let b = toks[i + 2]
        let c = toks[i + 3]
        return !!b && b.t === 'str' && (isP(c, ')') || isP(c, ','))
    }
    for (let i = 0; i < toks.length; i++) {
        let tk = toks[i]
        if (tk.t !== 'id' || isP(toks[i - 1], '.')) {
            continue
        }
        if (tk.v === 'import') {
            let a = toks[i + 1]
            if (isP(a, '(') && !literalCall(i)) {
                res.push({ kind: 'dynamic-import', at: tk.s })
            }
            else if (isP(a, '.') && isId(toks[i + 2], 'meta') && isP(toks[i + 3], '.') && ['glob', 'globEager', 'webpackContext'].includes((toks[i + 4] || {}).v)) {
                res.push({ kind: 'context', at: tk.s })
            }
        }
        else if (tk.v === 'require' && !isId(toks[i - 1], 'function')) {
            let a = toks[i + 1]
            if (isP(a, '(') && !literalCall(i)) {
                res.push({ kind: 'dynamic-require', at: tk.s })
            }
            else if (isP(a, '.') && isId(toks[i + 2], 'context') && isP(toks[i + 3], '(')) {
                res.push({ kind: 'context', at: tk.s })
            }
        }
    }
    return res
}

//.vue 之 <script src="..."> 所指之外部檔(readSource 只取內嵌之 <script> 本文)
export let vueScriptSrcs = (raw) => [...raw.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1])

let leafTargets = (v, out) => {
    if (typeof v === 'string') {
        out.push(v)
    }
    else if (Array.isArray(v)) {
        v.forEach((x) => leafTargets(x, out))
    }
    else if (v && typeof v === 'object') {
        for (let [k, x] of Object.entries(v)) {
            if (k !== 'types' && !k.startsWith('.')) {
                leafTargets(x, out)
            }
        }
    }
    return out
}

//pkgTargets, 套件之進入點或深層匯入(sub 為空字串即套件名本身)可能被載入之檔(相對套件根)。
//打包器依 browser、module、import、require、default 等條件擇一,本函數不擇一,取全部條件之聯集(寧多報、不漏報); 回傳 { files:[相對路徑], reason }
export let pkgTargets = (pj, sub) => {
    let ex = pj.exports
    let strip = (arr) => arr.filter((t) => typeof t === 'string' && !/\.d\.[cm]?ts$/.test(t)).map((t) => t.replace(/^\.\//, ''))
    if (ex !== null && ex !== undefined) {
        if (typeof ex === 'string' || Array.isArray(ex) || !hasSubpathKeys(ex)) {
            return sub === '' ? { files: strip(leafTargets(ex, [])) } : { files: [], reason: 'exports 未匯出此子路徑' }
        }
        let key = sub === '' ? '.' : './' + sub
        if (key in ex) {
            return { files: strip(leafTargets(ex[key], [])) }
        }
        for (let k of Object.keys(ex)) {
            if (!k.includes('*')) {
                continue
            }
            let [pre, suf] = k.split('*')
            if (key.startsWith(pre) && key.endsWith(suf) && key.length >= pre.length + suf.length) {
                let mid = key.slice(pre.length, key.length - suf.length)
                return { files: strip(leafTargets(ex[k], []).map((t) => t.replace('*', mid))) }
            }
        }
        return { files: [], reason: 'exports 未對應此子路徑' }
    }
    if (sub !== '') {
        return { files: [sub] }
    }
    return { files: strip([pj.module, typeof pj.browser === 'string' ? pj.browser : null, pj.main || 'index.js']) }
}

//graphOf, 自入口檔展開載入圖。entryFiles: 絕對路徑; opts: { aliases:[{ prefix, dir(絕對) }], maxFiles }
//回傳 { files: Map(絕對路徑 -> { code }), edges:[{ from, spec, name, pkgDir, to:[絕對路徑] }], unresolved:[{ from, spec, kind, reason, line? }],
//       ambiguous:[{ pkgDir, spec, targets:[絕對路徑] }], linked:[pkgDir], truncated }
export let graphOf = (entryFiles, opts = {}) => {
    let aliases = opts.aliases || []
    let maxFiles = opts.maxFiles || 20000
    let files = new Map()
    let edges = []
    let unresolved = []
    let ambiguous = []
    let linked = new Set()
    let queue = []
    let queued = new Set()
    let enqueue = (fp) => {
        if (!queued.has(fp)) {
            queued.add(fp)
            queue.push(fp)
        }
    }
    let unres = (from, spec, kind, reason, line) => {
        unresolved.push(line ? { from, spec, kind, reason, line } : { from, spec, kind, reason })
    }
    for (let e of entryFiles) {
        enqueue(e)
    }
    let truncated = false
    while (queue.length > 0) {
        if (files.size >= maxFiles) {
            truncated = true
            break
        }
        let fp = queue.shift()
        if (!CODE_EXT.test(fp)) {
            files.set(fp, { code: false })
            continue
        }
        let txt
        let raw
        try {
            txt = readSource(fp)
            raw = fp.endsWith('.vue') ? fs.readFileSync(fp, 'utf8') : ''
        }
        catch (e) {
            unres(fp, fp, 'read', `讀檔失敗: ${e.code || e.message}`)
            files.set(fp, { code: false })
            continue
        }
        let toks = tokenize(txt)
        let specs = [...new Set(extractSpecs(toks).map((x) => x.spec))]
        for (let d of dynamicSites(toks)) {
            unres(fp, txt.slice(d.at, d.at + 60).replace(/\s+/g, ' '), d.kind, d.kind === 'context' ? '依目錄或樣式載入,未展開' : '引數非字面字串,未展開', lineOf(txt, d.at))
        }
        for (let s of vueScriptSrcs(raw)) {
            specs.push(s.startsWith('.') ? s : `./${s}`)
        }
        files.set(fp, { code: true, specs })
        for (let spec of specs) {
            let c = classifySpec(spec)
            if (c.kind === 'builtin') {
                continue
            }
            if (/[!?]/.test(spec) || c.kind === 'bundler') {
                unres(fp, spec, 'bundler', '含 loader 或查詢字串,未展開')
                continue
            }
            if (c.kind === 'relative') {
                if (spec.startsWith('/')) {
                    unres(fp, spec, 'absolute', '絕對路徑,未展開')
                    continue
                }
                let r = resolveFileLike(path.dirname(fp), spec)
                if (r === null) {
                    unres(fp, spec, 'relative', '找不到檔')
                }
                else {
                    enqueue(r)
                }
                continue
            }
            if (c.kind === 'alias' || c.kind === 'bare') {
                let al = aliases.find((a) => spec === a.prefix || spec.startsWith(`${a.prefix}/`))
                if (al) {
                    let r = resolveFileLike(al.dir, spec.slice(al.prefix.length).replace(/^\//, ''))
                    if (r === null) {
                        unres(fp, spec, 'alias', '別名對應之檔不存在')
                    }
                    else {
                        enqueue(r)
                    }
                    continue
                }
            }
            if (c.kind === 'alias') {
                unres(fp, spec, 'alias', '未知別名(以 --alias <前綴>=<資料夾> 指定)')
                continue
            }
            if (c.kind === 'hash') {
                unres(fp, spec, 'hash', 'package.json imports(#)未展開')
                continue
            }
            if (c.kind === 'url') {
                unres(fp, spec, 'url', '非檔案之網址或協定,未展開')
                continue
            }
            let name = c.name
            let pkgDir = nearestPackageDir(path.dirname(fp), name)
            if (!pkgDir) {
                unres(fp, spec, 'bare', '找不到套件(node_modules 內無)')
                continue
            }
            try {
                if (fs.lstatSync(pkgDir).isSymbolicLink()) {
                    linked.add(pkgDir)
                }
            }
            catch (e) {
            }
            let pj = readJson(path.join(pkgDir, 'package.json'))
            if (!pj) {
                unres(fp, spec, 'bare', '套件無可讀之 package.json')
                continue
            }
            let t = pkgTargets(pj, spec === name ? '' : spec.slice(name.length + 1))
            if (t.files.length === 0) {
                unres(fp, spec, 'bare', t.reason || '找不到進入點')
                continue
            }
            let rs = [...new Set(t.files.map((rel) => resolveFileLike(pkgDir, rel)).filter(Boolean))]
            if (rs.length === 0) {
                unres(fp, spec, 'bare', '進入點檔不存在')
                continue
            }
            if (rs.length > 1) {
                ambiguous.push({ pkgDir, spec, targets: rs })
            }
            edges.push({ from: fp, spec, name, pkgDir, to: rs })
            for (let r of rs) {
                enqueue(r)
            }
        }
    }
    return { files, edges, unresolved, ambiguous, linked: [...linked], truncated }
}
