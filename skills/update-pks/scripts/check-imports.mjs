//update-pks 步驟 6a: 使用端引用之可解析性(更新完再檢查)
//掃描專案原始檔收集 bare specifier,於子行程逐一實際匯入; 不連網、不執行任何安裝
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
    DEFAULT_EXCLUDES, parseArgs, usageExit, readJson, posix, isOwnName, declaredNames, walkNodeModules,
    scanProject, classifySpec, tokenize, cliReasons, isBrowserOnly, browserEntryOf, nearestPackageDir, staticCheck, samePath, resolveFileLike,
} from './_lib.mjs'

let USAGE = `用法: node check-imports.mjs [--root <專案根,預設 cwd>] [--before <snapshot.json>] [--out <結果.json>]
        [--exclude <資料夾名或相對路徑>]... [--skip <specifier>]... [--timeout-ms <毫秒,預設 15000>] [--list-only] [--keep-path]
  步驟 6a: 掃描專案原始檔收集 bare specifier(含套件深層路徑),逐一於子行程實際匯入(specifier 以環境變數 UPKS_SPEC 傳入、不放命令列引數),抓出「只靠間接帶入而消失」者。
  收集: 以詞法器略過註解、字串、模板與正規式字面內之 import/require 字樣; 預設不掃 node_modules、.git、tmp、dist、coverage(--exclude 追加); 相對路徑、內建模組、url、別名(@/、~/)、含 ! ? 之打包器語法不匯入,只計數。
  分類(每個 specifier 一類):
    ok        匯入成功
    excluded  命令列進入點或含直接執行判定,只確認檔案存在、不匯入: 檔頭有 #!、列於所屬套件 bin、讀 process.argv(從嚴)、isDirectRun(、import.meta.main、import.meta.url 與他值之相等或不等比對、以 import.meta(.url) 為唯一引數之函數呼叫(fileURLToPath、createRequire、new URL 除外)
    browser   瀏覽器模組,Node 直接匯入會誤報失敗,不計為消失,須改以打包器或靜態檢查: 匯入失敗為 ERR_UNKNOWN_FILE_EXTENSION(.css .scss .sass .less .styl .pcss,或 .vue、圖、字型等資產)、載入時存取 window、document 等瀏覽器全域、套件只有 browser 入口(browser 欄位而無 main、exports,或 exports 之條件無 import、require、node、default),specifier 本身指向樣式、資產檔,或省略副檔名而補上後找得到檔(Node 之 import 不補副檔名,打包器與 require 會補); 本腳本另做靜態檢查(展開相對 import 閉包,確認其中套件目錄與相對檔存在,不執行)
    browser-missing  瀏覽器模組之靜態檢查發現缺套件或缺檔,計為失敗
    file      .json .node .wasm 等 Node 不能無屬性直接匯入者,只確認解析且檔案存在
    fail      匯入失敗、解析失敗或逾時(載入即懸置); 有 --before 時標出「安裝前頂層存在、現已消失」之套件
    skipped   以 --skip 手動排除(掃描誤收之最後手段)
  僅以 require() 使用者於 import 失敗時改以 require 再試一次。
  子行程以 node 之絕對路徑起、windowsHide、PATH 預設只給一個空資料夾(--keep-path 取消),使排除漏收而誤執行時,經 PATH 尋找之外部 CLI 找不到; 匯入成功後立即結束子行程。
  另列「只靠間接帶入之風險」: 解析成功、未列於 package.json、非自有套件、且不在任何自有套件之 dependencies 者; 專案根之設定檔(babel、eslint、vue、postcss、vite、webpack 等以字串引用套件者)須另以其工具載入一次。
  --list-only 只印收得之 specifier,不匯入。
  離開碼: 0 無失敗; 1 有 fail 或 browser-missing; 2 參數錯誤(不認得之參數、找不到 package.json 等)。
  不認得之參數(含 --help)只印本用法並以離開碼 2 結束,不做任何動作。`

let CSS_EXTS = new Set(['.css', '.scss', '.sass', '.less', '.styl', '.stylus', '.pcss', '.postcss'])
let ASSET_EXTS = new Set(['.vue', '.svelte', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.bmp', '.woff', '.woff2', '.ttf', '.otf', '.eot', '.mp3', '.mp4', '.webm', '.ogg', '.wav', '.html', '.htm', '.md', '.txt', '.glsl', '.frag', '.vert'])
let DATA_EXTS = new Set(['.json', '.node', '.wasm'])
let CODE_EXTS = new Set(['.mjs', '.cjs', '.js', '.jsx', '.ts', '.tsx', '.mts', '.cts'])
let DOM_RE = /^(window|document|self|navigator|localStorage|sessionStorage|HTMLElement|customElements|location|requestAnimationFrame|alert|Element|Node|Worker|screen|devicePixelRatio|XMLHttpRequest|FileReader|Image) is not defined/
let CONFIG_RE = /^(?:\.babelrc(?:\..+)?|babel\.config\..+|\.eslintrc(?:\..+)?|eslint\.config\..+|vue\.config\..+|postcss\.config\..+|\.postcssrc(?:\..+)?|vite\.config\..+|webpack\.config\..+|rollup\.config\..+|tailwind\.config\..+|jest\.config\..+|prettier\.config\..+|\.prettierrc(?:\..+)?|svelte\.config\..+|nuxt\.config\..+|tsconfig(?:\..+)?\.json|\.mocharc\..+)$/

//子行程程式碼: 單行、只用單引號(免 Windows 命令列引號問題); specifier 與模式以環境變數傳入,以 fs.writeSync 寫回報行後立即結束
let REPORT = "let fs = await import('node:fs'); let out = (s) => fs.writeSync(1, s + '\\n'); let brief = (e) => JSON.stringify({ code: (e && e.code) || null, name: (e && e.name) || null, message: String((e && e.message) || e).slice(0, 600) });"
let RESOLVE_CODE = REPORT + " try { out('UPKS_OK ' + import.meta.resolve(process.env.UPKS_SPEC)) } catch (e) { out('UPKS_ERR ' + brief(e)) } process.exit(0)"
let IMPORT_CODE = REPORT + " try { if (process.env.UPKS_MODE === 'require') { let m = await import('node:module'); let u = await import('node:url'); m.createRequire(u.pathToFileURL(process.cwd() + '/noop.cjs').href)(process.env.UPKS_SPEC) } else { await import(process.env.UPKS_SPEC) } out('UPKS_OK') } catch (e) { out('UPKS_ERR ' + brief(e)) } process.exit(0)"

let cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0)

let main = () => {
    let pr = parseArgs(process.argv.slice(2), {
        values: ['--root', '--before', '--out', '--timeout-ms'],
        multi: ['--exclude', '--skip'],
        flags: ['--list-only', '--keep-path'],
    })
    if (pr.error) {
        usageExit(USAGE, pr.error)
    }
    let a = pr.args
    let root = path.resolve(a.root || process.cwd())
    let pj = readJson(path.join(root, 'package.json'))
    if (!pj) {
        usageExit(USAGE, `找不到可讀之 package.json: ${root}`)
    }
    let timeoutMs = a.timeoutMs === undefined ? 15000 : Number(a.timeoutMs)
    if (!Number.isFinite(timeoutMs) || timeoutMs < 1000) {
        usageExit(USAGE, '--timeout-ms 須為不小於 1000 之數字')
    }
    let before = null
    if (a.before) {
        before = readJson(path.resolve(a.before))
        if (!before || !before.topLevel || typeof before.topLevel !== 'object') {
            usageExit(USAGE, '--before 須為 snapshot.mjs 產出之 JSON')
        }
    }
    let skipSet = new Set(a.skip)
    let rel = (p) => (path.isAbsolute(p) ? posix(path.relative(root, p)) : p)

    //1. 收集 specifier
    let projSpecs = scanProject(root, [...DEFAULT_EXCLUDES, ...a.exclude])
    let items = []
    let ignored = {}
    for (let spec of [...projSpecs.keys()].sort(cmp)) {
        let c = classifySpec(spec)
        if (c.kind !== 'bare') {
            if (!ignored[c.kind]) {
                ignored[c.kind] = []
            }
            ignored[c.kind].push(spec)
            continue
        }
        let e = projSpecs.get(spec)
        items.push({ spec, pkg: c.name, files: [...e.files].sort(cmp), kinds: [...e.kinds] })
    }
    let ignoredText = Object.entries(ignored).map(([k, v]) => `${k} ${v.length}`).join('、') || '無'
    let configFiles = []
    try {
        for (let e of fs.readdirSync(root, { withFileTypes: true })) {
            if (e.isFile() && CONFIG_RE.test(e.name)) {
                configFiles.push(e.name)
            }
        }
    }
    catch (e) {
    }
    configFiles.sort(cmp)

    if (a.listOnly) {
        console.log(`CHECK-IMPORTS --list-only: 收得 specifier ${items.length} 個(略過: ${ignoredText})`)
        for (let it of items) {
            console.log(`  ${it.spec}  [${it.kinds.join(',')}]  ${it.files.length} 檔: ${it.files.slice(0, 3).join(', ')}`)
        }
        console.log(`CHECK-IMPORTS total=${items.length} listOnly=true`)
        return
    }

    //2. 環境
    let declared = declaredNames(pj)
    if (pj.name) {
        declared.add(pj.name)
    }
    let ownDeps = new Set()
    for (let e of walkNodeModules(root)) {
        if (isOwnName(e.name) || (e.pkg.name && isOwnName(e.pkg.name))) {
            for (let g of ['dependencies', 'optionalDependencies']) {
                for (let k of Object.keys(e.pkg[g])) {
                    ownDeps.add(k)
                }
            }
        }
    }
    let env = { ...process.env }
    let emptyDir = null
    if (!a.keepPath) {
        emptyDir = path.resolve('tmp', 'upks-empty-path')
        fs.mkdirSync(emptyDir, { recursive: true })
        for (let k of Object.keys(env)) {
            if (k.toLowerCase() === 'path') {
                delete env[k]
            }
        }
        env.PATH = emptyDir
    }

    let runChild = (code, spec, mode) => {
        let r = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
            cwd: root,
            env: { ...env, UPKS_SPEC: spec, UPKS_MODE: mode },
            encoding: 'utf8',
            windowsHide: true,
            timeout: timeoutMs,
            maxBuffer: 4 * 1024 * 1024,
            stdio: ['ignore', 'pipe', 'pipe'],
        })
        let timedOut = !!(r.error && r.error.code === 'ETIMEDOUT')
        let lines = String(r.stdout || '').split(/\r?\n/)
        let marker = null
        for (let i = lines.length - 1; i >= 0; i--) {
            if (lines[i].startsWith('UPKS_')) {
                marker = lines[i]
                break
            }
        }
        let spawnError = r.error && !timedOut ? String(r.error.code || r.error.message) : null
        let tail = String(r.stderr || '').trim().split(/\r?\n/).slice(-2).join(' | ').slice(0, 300)
        return { status: r.status, timedOut, spawnError, marker, tail }
    }
    let parseMarker = (line) => {
        if (!line) {
            return null
        }
        if (line.startsWith('UPKS_OK')) {
            return { ok: true, value: line.slice(8).trim() }
        }
        if (line.startsWith('UPKS_ERR ')) {
            try {
                return { ok: false, err: JSON.parse(line.slice(9)) }
            }
            catch (e) {
                return { ok: false, err: { message: line.slice(9, 300) } }
            }
        }
        return null
    }
    let errBrief = (err) => `${err.code || err.name || 'Error'}: ${String(err.message || '').replace(/\s+/g, ' ').slice(0, 220)}`
    let pkgOf = (name) => {
        let dir = nearestPackageDir(root, name)
        if (!dir) {
            return null
        }
        let json = readJson(path.join(dir, 'package.json'))
        return json ? { dir, json } : null
    }
    let isBinEntry = (fp) => {
        let dir = path.dirname(fp)
        for (;;) {
            let j = readJson(path.join(dir, 'package.json'))
            if (j && (j.name || j.bin)) {
                let bins = typeof j.bin === 'string' ? [j.bin] : (j.bin && typeof j.bin === 'object' ? Object.values(j.bin) : [])
                return bins.some((b) => typeof b === 'string' && samePath(path.resolve(dir, b), fp))
            }
            let up = path.dirname(dir)
            if (up === dir) {
                return false
            }
            dir = up
        }
    }
    let finalizeBrowser = (res, fp) => {
        if (!fp) {
            return
        }
        let st = staticCheck(fp)
        let missPkgs = [...new Set(st.missingPkgs.map((x) => x.pkg))].slice(0, 10)
        let missFiles = st.missingFiles.slice(0, 5).map((x) => `${rel(x.from)} -> ${x.spec}`)
        res.static = { files: st.fileCount, missingPkgs: missPkgs, missingFiles: missFiles }
        if (missPkgs.length > 0 || missFiles.length > 0) {
            res.category = 'browser-missing'
            res.reason += `; 靜態檢查缺 ${[...missPkgs.map((x) => `套件 ${x}`), ...missFiles.map((x) => `檔 ${x}`)].join('、')}`
        }
    }
    let classifyError = (err) => {
        let code = err.code || ''
        let msg = String(err.message || '')
        if (code === 'ERR_UNKNOWN_FILE_EXTENSION') {
            let m = /Unknown file extension "([^"]+)"/.exec(msg)
            let ext = m ? m[1].toLowerCase() : ''
            if (CSS_EXTS.has(ext)) {
                return `匯入樣式檔(${ext}),Node 不能直接匯入`
            }
            if (ASSET_EXTS.has(ext)) {
                return `匯入資產檔(${ext}),須打包器`
            }
        }
        if (err.name === 'ReferenceError') {
            let m = DOM_RE.exec(msg)
            if (m) {
                return `載入時存取瀏覽器全域 ${m[1]}`
            }
        }
        if (code === 'ERR_IMPORT_ATTRIBUTE_MISSING') {
            return '匯入 JSON 未帶屬性(with { type: json }),須打包器或補屬性'
        }
        return null
    }
    let failFrom = (it, err, res) => {
        res.category = 'fail'
        res.reason = errBrief(err)
        let m = /Cannot find (package|module) '([^']+)' imported from (.+)$/.exec(String(err.message || ''))
        if (m && m[1] === 'package' && !/^[a-zA-Z]:[\\/]|^\//.test(m[2])) {
            let name = m[2]
            res.missing = name
            res.reason = name === it.pkg ? `套件 ${name} 不可解析(未安裝)` : `相依消失: 缺套件 ${name}(由 ${rel(m[3])} 載入)`
            if (before && before.topLevel[name] !== undefined) {
                res.goneFrom = before.topLevel[name]
            }
        }
    }
    let tryRequire = (it, res) => {
        let m = parseMarker(runChild(IMPORT_CODE, it.spec, 'require').marker)
        if (m && m.ok) {
            res.category = 'ok'
            res.reason = '僅 require 可載入(import 失敗)'
            return true
        }
        return false
    }

    //3. 逐一檢查
    let checkItem = (it) => {
        let res = { spec: it.spec, pkg: it.pkg, kinds: it.kinds, nFiles: it.files.length, files: it.files.slice(0, 3), category: null, reason: '' }
        if (skipSet.has(it.spec)) {
            res.category = 'skipped'
            res.reason = '--skip 手動排除'
            return res
        }
        let rv = runChild(RESOLVE_CODE, it.spec, 'import')
        let mk = parseMarker(rv.marker)
        if (rv.timedOut) {
            res.category = 'fail'
            res.reason = `解析逾時(${timeoutMs} ms)`
            return res
        }
        if (!mk) {
            res.category = 'fail'
            res.reason = `解析子行程無回報(離開碼 ${rv.status}${rv.spawnError ? ', ' + rv.spawnError : ''}) ${rv.tail}`
            return res
        }
        if (!mk.ok) {
            let po = pkgOf(it.pkg)
            if (po && isBrowserOnly(po.json)) {
                res.category = 'browser'
                res.reason = 'package.json 標為瀏覽器專用(只有 browser 入口)'
                let be = browserEntryOf(po.json)
                let bf = be ? path.join(po.dir, be) : null
                finalizeBrowser(res, bf && fs.existsSync(bf) ? bf : null)
                return res
            }
            if (it.kinds.includes('require') && tryRequire(it, res)) {
                return res
            }
            failFrom(it, mk.err, res)
            return res
        }
        let fp = null
        if (mk.value.startsWith('file:')) {
            try {
                fp = fileURLToPath(mk.value)
            }
            catch (e) {
                fp = null
            }
        }
        if (fp) {
            if (!fs.existsSync(fp)) {
                let full = resolveFileLike(path.dirname(fp), path.basename(fp))
                if (full) {
                    res.category = 'browser'
                    res.reason = `省略副檔名(實為 ${rel(full)}),須由打包器解析`
                    finalizeBrowser(res, full)
                    return res
                }
                res.category = 'fail'
                res.reason = `解析至 ${rel(fp)},但檔案不存在`
                return res
            }
            let ext = path.extname(fp).toLowerCase()
            if (CSS_EXTS.has(ext) || ASSET_EXTS.has(ext)) {
                res.category = 'browser'
                res.reason = `指向${CSS_EXTS.has(ext) ? '樣式' : '資產'}檔(${ext}),Node 不能直接匯入; 已確認解析且檔案存在`
                return res
            }
            if (DATA_EXTS.has(ext)) {
                res.category = 'file'
                res.reason = `${ext} 檔,已確認解析且檔案存在`
                return res
            }
            let reasons = []
            if (CODE_EXTS.has(ext)) {
                let txt = fs.readFileSync(fp, 'utf8')
                reasons = cliReasons(txt, tokenize(txt))
            }
            if (isBinEntry(fp)) {
                reasons.push('列於所屬套件 bin')
            }
            if (reasons.length > 0) {
                res.category = 'excluded'
                res.reason = `${reasons.join('、')}(只確認檔案存在)`
                return res
            }
        }
        let ir = runChild(IMPORT_CODE, it.spec, 'import')
        let im = parseMarker(ir.marker)
        if (ir.timedOut) {
            res.category = 'fail'
            res.reason = `匯入逾時(${timeoutMs} ms,載入即懸置)`
            return res
        }
        if (!im) {
            res.category = 'fail'
            res.reason = `匯入子行程無回報(離開碼 ${ir.status}${ir.spawnError ? ', ' + ir.spawnError : ''}) ${ir.tail}`
            return res
        }
        if (im.ok) {
            res.category = 'ok'
            return res
        }
        let why = classifyError(im.err)
        if (why) {
            res.category = 'browser'
            res.reason = why
            finalizeBrowser(res, fp)
            return res
        }
        if (it.kinds.includes('require') && tryRequire(it, res)) {
            return res
        }
        failFrom(it, im.err, res)
        return res
    }
    let results = items.map(checkItem)
    if (emptyDir) {
        try {
            fs.rmdirSync(emptyDir)
        }
        catch (e) {
        }
    }

    //4. 彙整
    let resolvedOk = new Set(['ok', 'excluded', 'browser', 'browser-missing', 'file'])
    let indirectRisk = []
    for (let r of results) {
        r.undeclared = !declared.has(r.pkg) && !isOwnName(r.pkg)
        r.viaOwn = ownDeps.has(r.pkg)
        if (resolvedOk.has(r.category) && r.undeclared && !r.viaOwn && !indirectRisk.includes(r.pkg)) {
            indirectRisk.push(r.pkg)
        }
    }
    indirectRisk.sort(cmp)
    let by = (c) => results.filter((r) => r.category === c)
    let cnt = {}
    for (let c of ['ok', 'excluded', 'browser', 'browser-missing', 'file', 'skipped', 'fail']) {
        cnt[c] = by(c).length
    }
    let useText = (r) => `使用端 ${r.files.join(', ')}${r.nFiles > r.files.length ? ` 等 ${r.nFiles} 檔` : ''}`
    let L = (s) => console.log(s)
    L(`CHECK-IMPORTS 收得 specifier ${items.length} 個(略過: ${ignoredText})`)
    let section = (c, title, fmt) => {
        let rs = by(c)
        if (rs.length === 0) {
            return
        }
        L(`[${c}] ${rs.length} 個: ${title}`)
        for (let r of rs) {
            L(`  - ${r.spec}: ${fmt(r)}`)
        }
    }
    section('excluded', '命令列進入點或含直接執行判定,只確認檔案存在', (r) => r.reason)
    section('browser', '瀏覽器模組,需改以打包器或靜態檢查,不計為消失', (r) => `${r.reason}${r.static ? `; 靜態檢查 ${r.static.files} 檔,缺 0` : ''}`)
    section('browser-missing', '瀏覽器模組之靜態檢查有缺,計為失敗', (r) => r.reason)
    section('file', '資料檔,只確認解析且存在', (r) => r.reason)
    section('skipped', '手動排除', (r) => r.reason)
    section('fail', '匯入失敗(處置見 SKILL 6a 第 3 點)', (r) => `${r.reason}${r.goneFrom !== undefined ? ` [安裝前頂層有 ${r.missing}@${r.goneFrom},現已消失]` : ''}${r.undeclared ? ' [未列於 package.json]' : ''}; ${useText(r)}`)
    if (indirectRisk.length > 0) {
        L(`[只靠間接帶入之風險] ${indirectRisk.length} 個(解析成功、未宣告、非自有、不在任何自有套件之 dependencies): ${indirectRisk.join('、')}`)
    }
    if (configFiles.length > 0) {
        L(`[設定檔] 須另以其工具載入一次(本腳本不匯入): ${configFiles.join('、')}`)
    }
    let fails = cnt.fail + cnt['browser-missing']
    L(`CHECK-IMPORTS total=${items.length} ok=${cnt.ok} excluded=${cnt.excluded} browser=${cnt.browser} browser-missing=${cnt['browser-missing']} file=${cnt.file} skipped=${cnt.skipped} fail=${cnt.fail} indirectRisk=${indirectRisk.length} exit=${fails > 0 ? 1 : 0}`)
    if (a.out) {
        let outPath = path.resolve(a.out)
        fs.mkdirSync(path.dirname(outPath), { recursive: true })
        fs.writeFileSync(outPath, JSON.stringify({ tool: 'update-pks/check-imports', schema: 1, counts: cnt, specs: results, indirectRisk, ignored, configFiles }, null, 1) + '\n', 'utf8')
    }
    process.exitCode = fails > 0 ? 1 : 0
}

main()
