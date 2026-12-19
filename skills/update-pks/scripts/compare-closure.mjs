//update-pks 步驟 6b-e: 版本閉包比對(更新完再檢查)
//比對安裝前後版本有變之全部自有套件(含被連帶升版者與巢狀副本)並標出使用端; 可選地對舊版與新版之相對 import 閉包逐檔分類
//只讀版控與本機檔案; 不連網、不執行任何安裝(舊版之 npm pack 由使用者另行取得並解開)
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import {
    DEFAULT_EXCLUDES, parseArgs, usageExit, failExit, readJson, posix, isOwnName, nameOfPath, walkNodeModules, parseLock, lockOwn,
    cmpVer, resolveDepPath, scanProject, classifySpec, tokenize, entryOf, exportsTarget, looksBundled, resolveFileLike, closureOf, lineOf,
    graphOf, nearestPackageDir,
} from './_lib.mjs'

let USAGE = `用法: node compare-closure.mjs (--before <snapshot.json> | --before-from-git <rev>) [--lock <lockfile 相對路徑,預設 package-lock.json>]
        [--root <專案根,預設 cwd>] [--out <結果.json>] [--exclude <資料夾名或相對路徑>]...
        [--old-dir <舊版解開之資料夾> --pkg <套件名> [--entry <套件內相對路徑>]...]
        [--graph-entry <專案內相對路徑>]... [--alias <前綴>=<專案內相對資料夾>]... [--max-files <N,預設 20000>]
  步驟 6b-e: 比對安裝前後版本有變之全部自有套件(wsemi 與 w-*,含被連帶升版者與巢狀副本),列出「舊版 -> 新版」並標出使用端。
  「是否載入」之預設判定只展開各套件「進入點」之相對 import 閉包: 打包器自專案入口深層匯入他套件 src(如 <套件>/src/x)者,其 src 再匯入頂層副本之關係不在此閉包內,
    會被標為「否(疑為內嵌…)」而誤判。--graph-entry 自專案入口依打包器慣例展開實際載入圖(相對 import、裸匯入進入 node_modules、--alias 別名、.vue 之 <script>),
    另列各變更套件與各使用端是否在載入圖內。載入圖解析不了者(非字面之 import()/require()、require.context、import.meta.glob、含 loader 之 specifier、
    未知別名、找不到之檔或套件)逐筆列出(同一 specifier 合併計數,全部明細見 --out 之 graph.unresolved),不靜默略過; 有任何未解析或截斷時,載入圖之「否」不得據以判定不載入。
    條件匯入(exports 之 import/require/browser 等)不擇一,取全部條件之聯集(寧多報不漏報)。--graph-entry 可重複; --alias 為 <前綴>=<資料夾>,如 @=src。
  安裝前之來源(二擇一):
    --before          snapshot.mjs 於安裝前產出之 JSON(實裝版本)
    --before-from-git 未於安裝前快照時,自版控中該 <rev> 之 lockfile 重建(git show <rev>:<lockfile>,只讀版控)。限制: lockfile 須入版控,且該 <rev> 為安裝前狀態(已提交安裝後之 lockfile 者須選更早之 rev); lockfile 不入版控者不適用; 只支援 npm 之 package-lock.json、npm-shrinkwrap.json; lockfile 記載之版本通常與實裝一致,但非實測。
  安裝後之來源: 現行 node_modules(含巢狀副本)。
  輸出: 各變更路徑之 舊版 -> 新版(升版、降版、新增、移除); 進入點(exports 或 main; 路徑含 dist 或 .umd/.min 者標疑為打包檔); 使用端 = 專案原始檔(含套件深層匯入)
    與「依 node 相依解析,舊解析與新解析之版本不同」之其他已安裝套件(含共用其頂層副本者; 自有套件另標其進入點之相對 import 閉包是否匯入該相依,否者疑為內嵌,頂層副本之升版不及於它)。
  --old-dir 與 --pkg 併用時另做閉包比對: 舊版以 npm pack <套件>@<舊版> 取得並解開(本腳本不連網),--old-dir 為解開之資料夾(其下有 package/ 者自動進入);
    入口 = 該套件之進入點 + 專案對該套件之深層匯入 + --entry(另給 --graph-entry 時,再加載入圖內到達之該套件檔,含經其他套件深層匯入者,及載入圖內解不到、舊版有而新版已無之深層匯入,後者列為「移除」); 展開相對 import 之遞移封閉集,各檔分 相同 / 只改註解與空白 / 有程式改動 / 新增 / 移除,並列裸匯入(對外相依)之增減。只逐檔判讀「有程式改動」者。
    限制: 只比頂層副本(巢狀副本不併入、不比對); 新版仍有檔而 exports 不匯出該子路徑者不列「移除」,列於「無法對應檔案之深層匯入」(他套件之匯入須給 --graph-entry 才看得到)。
  離開碼: 0 已比對(有無變更皆 0); 1 執行失敗(無法取得安裝前基準、找不到 node_modules 等); 2 參數錯誤(不認得之參數等)。
  不認得之參數(含 --help)只印本用法並以離開碼 2 結束,不做任何動作。`

let cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0)
let isOwnEntry = (e) => isOwnName(e.name) || (!!e.pkg.name && isOwnName(e.pkg.name))

let main = () => {
    let pr = parseArgs(process.argv.slice(2), {
        values: ['--before', '--before-from-git', '--lock', '--root', '--out', '--old-dir', '--pkg', '--max-files'],
        multi: ['--exclude', '--entry', '--graph-entry', '--alias'],
    })
    if (pr.error) {
        usageExit(USAGE, pr.error)
    }
    let a = pr.args
    let maxFiles = 20000
    if (a.maxFiles !== undefined) {
        if (!/^[1-9][0-9]{0,8}$/.test(a.maxFiles)) {
            usageExit(USAGE, '--max-files 須為正整數')
        }
        maxFiles = Number(a.maxFiles)
    }
    let aliasSpecs = []
    for (let s of a.alias) {
        let i = s.indexOf('=')
        if (i <= 0 || i === s.length - 1) {
            usageExit(USAGE, `--alias 須為 <前綴>=<資料夾>: ${s}`)
        }
        aliasSpecs.push({ prefix: s.slice(0, i), rel: s.slice(i + 1) })
    }
    if (aliasSpecs.length > 0 && a.graphEntry.length === 0) {
        usageExit(USAGE, '--alias 須與 --graph-entry 併用')
    }
    if (a.maxFiles !== undefined && a.graphEntry.length === 0) {
        usageExit(USAGE, '--max-files 須與 --graph-entry 併用')
    }
    if (!!a.before === !!a.beforeFromGit) {
        usageExit(USAGE, '--before 與 --before-from-git 須二擇一')
    }
    if (!!a.oldDir !== !!a.pkg) {
        usageExit(USAGE, '--old-dir 須與 --pkg 併用')
    }
    if (a.entry.length > 0 && !a.oldDir) {
        usageExit(USAGE, '--entry 須與 --old-dir 併用')
    }
    let root = path.resolve(a.root || process.cwd())
    let pj = readJson(path.join(root, 'package.json'))
    if (!pj) {
        usageExit(USAGE, `找不到可讀之 package.json: ${root}`)
    }

    //1. 安裝前
    let loadFromGit = (rev) => {
        if (!/^[A-Za-z0-9._\/~^@{}:+-]+$/.test(rev) || rev.startsWith('-')) {
            usageExit(USAGE, '--before-from-git 之 <rev> 含不允許之字元')
        }
        let lockName = a.lock || 'package-lock.json'
        if (path.isAbsolute(lockName) || lockName.split(/[\\/]/).includes('..')) {
            usageExit(USAGE, '--lock 須為專案根下之相對路徑')
        }
        let g = (args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 128 * 1024 * 1024 })
        let pre = g(['rev-parse', '--show-prefix'])
        if (pre.error || pre.status !== 0) {
            failExit(`git 不可用或專案根不在 git 工作樹內: ${pre.error ? pre.error.message : String(pre.stderr || '').trim().slice(0, 200)}`, 1)
        }
        let relLock = pre.stdout.trim() + posix(lockName)
        let sh = g(['show', `${rev}:${relLock}`])
        if (sh.error || sh.status !== 0) {
            failExit(`版控中 ${rev} 無 ${relLock}(lockfile 不入版控或 rev 不存在者不適用此法,請於安裝前以 snapshot.mjs 快照): ${sh.error ? sh.error.message : String(sh.stderr || '').trim().slice(0, 200)}`, 1)
        }
        let lock
        try {
            lock = parseLock(sh.stdout)
        }
        catch (e) {
            failExit(`版控中 ${rev}:${relLock} 無法解析為 JSON`, 1)
        }
        return { source: `git:${rev}:${relLock}`, map: new Map(Object.entries(lockOwn(lock.map))) }
    }
    let before
    if (a.before) {
        let snap = readJson(path.resolve(a.before))
        if (!snap || !snap.ownInstalled || typeof snap.ownInstalled !== 'object') {
            usageExit(USAGE, '--before 須為 snapshot.mjs 產出之 JSON')
        }
        let pick = (o) => new Map(Object.entries(o).filter(([, v]) => typeof v === 'string'))
        if (snap.installed === false) {
            if (!snap.lock || !snap.lock.own) {
                failExit('快照時無 node_modules 且無 lockfile,不能作為安裝前基準(改用 --before-from-git 或先安裝後再比對無意義)', 1)
            }
            before = { source: `snapshot(${snap.lock.file},快照時無 node_modules)`, map: pick(snap.lock.own) }
        }
        else {
            before = { source: 'snapshot(實裝)', map: pick(snap.ownInstalled) }
        }
    }
    else {
        before = loadFromGit(a.beforeFromGit)
    }

    //2. 安裝後
    let entries = walkNodeModules(root)
    if (entries.length === 0) {
        failExit('找不到 node_modules(或為空),無法取得安裝後之版本', 1)
    }
    let byPath = new Map(entries.map((e) => [e.path, e]))
    let afterMap = new Map()
    for (let e of entries) {
        if (isOwnEntry(e) && e.pkg.version) {
            afterMap.set(e.path, e.pkg.version)
        }
    }

    //3. 差異
    let changes = []
    for (let p of [...new Set([...before.map.keys(), ...afterMap.keys()])].sort(cmp)) {
        let v0 = before.map.has(p) ? before.map.get(p) : null
        let v1 = afterMap.has(p) ? afterMap.get(p) : null
        if (v0 === v1) {
            continue
        }
        let kind = v0 === null ? 'added' : v1 === null ? 'removed' : cmpVer(v1, v0) > 0 ? 'up' : cmpVer(v1, v0) < 0 ? 'down' : 'changed'
        changes.push({ path: p, name: nameOfPath(p), from: v0, to: v1, kind })
    }
    let names = [...new Set(changes.map((c) => c.name))].sort(cmp)
    let n = { up: 0, down: 0, added: 0, removed: 0, changed: 0 }
    for (let c of changes) {
        n[c.kind]++
    }

    //4. 使用端: 專案原始檔
    let projByName = new Map()
    for (let [spec, e] of scanProject(root, [...DEFAULT_EXCLUDES, ...a.exclude])) {
        let c = classifySpec(spec)
        if (c.kind !== 'bare') {
            continue
        }
        let u = projByName.get(c.name)
        if (!u) {
            u = { files: new Set(), deep: new Set() }
            projByName.set(c.name, u)
        }
        for (let f of e.files) {
            u.files.add(f)
        }
        if (spec !== c.name) {
            u.deep.add(spec)
        }
    }

    //4b. 載入圖(選用, --graph-entry): 自專案入口展開實際載入之檔
    let graph = null
    if (a.graphEntry.length > 0) {
        let entryFiles = []
        for (let e of a.graphEntry) {
            let fp = path.resolve(root, e)
            if (!fs.existsSync(fp) || !fs.statSync(fp).isFile()) {
                failExit(`--graph-entry 找不到入口檔: ${e}`, 1)
            }
            entryFiles.push(fp)
        }
        let aliases = aliasSpecs.map((s) => ({ prefix: s.prefix, dir: path.resolve(root, s.rel) }))
        for (let al of aliases) {
            if (!fs.existsSync(al.dir) || !fs.statSync(al.dir).isDirectory()) {
                failExit(`--alias 之資料夾不存在: ${al.prefix}=${al.dir}`, 1)
            }
        }
        let g = graphOf(entryFiles, { aliases, maxFiles })
        let under = (fp, dir) => posix(fp).startsWith(posix(dir).replace(/\/+$/, '') + '/')
        let rel = (fp) => posix(path.relative(root, fp))
        let nmFiles = [...g.files.keys()].filter((f) => rel(f).includes('node_modules/')).length
        //未解析與截斷時,「否」不得據以判定不載入
        let uncertain = g.unresolved.length > 0 || g.truncated
        let qual = uncertain ? `(但有 ${g.unresolved.length} 項未解析${g.truncated ? '且載入圖被截斷' : ''},不能據以判定不載入)` : ''
        graph = {
            g, under, rel, uncertain, qual, nmFiles,
            filesUnder: (dir) => [...g.files.keys()].filter((f) => under(f, dir)),
            importersOf: (dir) => [...new Set(g.edges.filter((e) => e.to.some((t) => under(t, dir)) && !under(e.from, dir)).map((e) => rel(e.from)))].sort(cmp),
            loads: (consumerDir, depDir) => {
                if (![...g.files.keys()].some((f) => under(f, consumerDir))) {
                    return 'not-reached'
                }
                return g.edges.some((e) => under(e.from, consumerDir) && e.to.some((t) => under(t, depDir))) ? 'yes' : 'no'
            },
        }
    }

    //5. 使用端: 其他已安裝套件(依相依解析模擬)
    let afterPaths = new Set(entries.map((e) => e.path))
    let beforePaths = new Set(before.map.keys())
    let loadCache = new Map()
    let loadsDep = (x, d) => {
        let key = `${x.path}|${d}`
        if (loadCache.has(key)) {
            return loadCache.get(key)
        }
        let r = 'unknown'
        let en = entryOf(x.pkg)
        let fp = en ? resolveFileLike(x.dir, en.file) : null
        if (fp) {
            let { files } = closureOf(fp)
            r = [...files.values()].some((f) => f.bare.includes(d)) ? 'yes' : 'no'
        }
        loadCache.set(key, r)
        return r
    }
    let consumers = []
    for (let d of names) {
        for (let x of entries) {
            let deps = { ...x.pkg.peerDependencies, ...x.pkg.optionalDependencies, ...x.pkg.dependencies }
            if (!(d in deps)) {
                continue
            }
            let ra = resolveDepPath(x.path, d, afterPaths)
            let rb = resolveDepPath(x.path, d, beforePaths)
            let va = ra && afterMap.has(ra) ? afterMap.get(ra) : null
            let vb = rb && before.map.has(rb) ? before.map.get(rb) : null
            if (ra === rb && va === vb) {
                continue
            }
            let own = isOwnEntry(x)
            consumers.push({
                dep: d,
                pkg: x.pkg.name || x.name,
                version: x.pkg.version,
                path: x.path,
                own,
                before: rb ? { path: rb, version: vb } : null,
                after: ra ? { path: ra, version: va } : null,
                newlyInstalled: own && !before.map.has(x.path),
                loadsDep: own ? loadsDep(x, d) : null,
                graphLoads: graph && ra ? graph.loads(x.dir, path.join(root, ra)) : null,
            })
        }
    }

    //6. 輸出
    let L = (s) => console.log(s)
    let KIND = { up: '升版', down: '降版', added: '新增', removed: '移除', changed: '變動' }
    let LOADS = { yes: '是', no: '否(疑為內嵌或只經深層匯入,頂層副本之升版不及於它)', unknown: '未知(找不到進入點檔)' }
    L(`COMPARE-CLOSURE 安裝前來源=${before.source}; 自有套件變更 ${changes.length} 項(升版 ${n.up}、降版 ${n.down}、新增 ${n.added}、移除 ${n.removed}、其他 ${n.changed})`)
    for (let name of names) {
        L(name)
        for (let c of changes.filter((x) => x.name === name)) {
            L(`  ${c.path}  ${c.from === null ? '(無)' : c.from} -> ${c.to === null ? '(無)' : c.to}  [${KIND[c.kind]}]`)
            let e = c.to !== null ? byPath.get(c.path) : null
            let en = e ? entryOf(e.pkg) : null
            if (en) {
                L(`    進入點: ${en.from}=${en.file}${looksBundled(en.file) ? '(疑為打包檔; src 比對僅作索引,行為須以新舊兩版打包檔對同一組輸入實算)' : ''}`)
            }
            if (graph && c.to !== null) {
                let dir = path.join(root, c.path)
                let fu = graph.filesUnder(dir)
                let imp = graph.importersOf(dir)
                L(`    載入圖(自 --graph-entry): ${fu.length > 0 ? `是(圖內 ${fu.length} 檔; 自外部匯入者 ${imp.slice(0, 5).join(', ') || '無(入口自身即在其內)'}${imp.length > 5 ? ' …' : ''})` : `否${graph.qual}`}`)
            }
        }
        let u = projByName.get(name)
        if (u) {
            let fl = [...u.files].sort(cmp)
            L(`    專案使用(只取得頂層副本): ${fl.length} 檔(${fl.slice(0, 8).join(', ')}${fl.length > 8 ? ' …' : ''}); 深層匯入: ${[...u.deep].sort(cmp).join(', ') || '無'}`)
        }
        else {
            L('    專案使用: 無(專案原始檔未直接匯入)')
        }
        for (let cs of consumers.filter((x) => x.dep === name)) {
            let fmt = (r) => (r ? `${r.path}@${r.version}` : '無')
            let unc = !!graph && graph.uncertain
            let GL = {
                yes: '到達並匯入該相依(是)',
                no: unc ? `到達但未見匯入該相依${graph.qual}` : '到達但未見匯入該相依',
                'not-reached': unc ? `未見到達該使用端${graph.qual}` : '未到達該使用端(此入口不載入它)',
            }
            L(`    使用端: ${cs.pkg}@${cs.version}(${cs.path}${cs.own ? '' : ',非自有套件'})  舊解析 ${fmt(cs.before)} -> 新解析 ${fmt(cs.after)}${cs.own ? `; 進入點閉包匯入該相依: ${LOADS[cs.loadsDep]}` : ''}${graph ? `; 載入圖: ${cs.graphLoads ? GL[cs.graphLoads] : '未判定(新解析無此相依)'}` : ''}${cs.newlyInstalled ? '; 本次新出現' : ''}`)
        }
    }
    L('提醒: 以上為版本與使用端之機械比對; 變更紀錄之判讀(6b-a)、站點判定(6b-b)仍須人工,打包檔為進入點者見 6b 開頭。')
    L('範圍: 「進入點閉包匯入該相依」只就各套件之進入點展開相對 import; 打包器自專案入口深層匯入他套件 src 者不在其內,「否」不代表未載入(須以 --graph-entry 展開實際載入圖,或讀原始碼確認)。')

    //6b. 載入圖摘要與未解析逐筆
    let graphOut = null
    if (graph) {
        let g = graph.g
        let isNm = (fp) => graph.rel(fp).includes('node_modules/')
        let groups = new Map()
        for (let u of g.unresolved) {
            let k = `${u.kind}\t${u.spec}\t${u.reason}`
            let cur = groups.get(k)
            if (!cur) {
                cur = { kind: u.kind, spec: u.spec, reason: u.reason, count: 0, first: `${graph.rel(u.from)}${u.line ? ':' + u.line : ''}`, project: false }
                groups.set(k, cur)
            }
            cur.count++
            if (!isNm(u.from)) {
                cur.project = true
            }
        }
        let lines = [...groups.values()].sort((x, y) => (x.project === y.project ? cmp(x.kind + x.spec, y.kind + y.spec) : x.project ? -1 : 1))
        L(`GRAPH 入口 ${a.graphEntry.length} 個(${a.graphEntry.join(', ')}); 載入圖共 ${g.files.size} 檔(node_modules 內 ${graph.nmFiles}); 解析不了 ${g.unresolved.length} 筆(合併後 ${lines.length} 種); 條件匯入聯集有多個候選 ${g.ambiguous.length} 處; 目錄連結之套件 ${g.linked.length} 個; 截斷 ${g.truncated ? `是(達 --max-files ${maxFiles})` : '否'}`)
        let CAP = 100
        for (let x of lines.slice(0, CAP)) {
            L(`  未解析[${x.kind}] ${x.spec} ×${x.count}(${x.project ? '專案檔' : 'node_modules'}; 首見 ${x.first}): ${x.reason}`)
        }
        if (lines.length > CAP) {
            L(`  … 另 ${lines.length - CAP} 種未列(僅限 node_modules 內者排後); 全部明細見 --out 之 graph.unresolved`)
        }
        if (g.linked.length > 0) {
            L(`  目錄連結之套件(以連結位置計,不跟進其實際位置): ${g.linked.map((d) => graph.rel(d)).join(', ')}`)
        }
        L(`GRAPH files=${g.files.size} unresolved=${g.unresolved.length} truncated=${g.truncated ? 'yes' : 'no'}`)
        graphOut = {
            entries: a.graphEntry,
            aliases: aliasSpecs,
            maxFiles,
            files: g.files.size,
            nodeModulesFiles: graph.nmFiles,
            truncated: g.truncated,
            unresolved: g.unresolved.map((u) => ({ from: graph.rel(u.from), spec: u.spec, kind: u.kind, reason: u.reason, line: u.line ?? null })),
            ambiguous: g.ambiguous.map((x) => ({ pkg: graph.rel(x.pkgDir), spec: x.spec, targets: x.targets.map((t) => graph.rel(t)) })),
            linked: g.linked.map((d) => graph.rel(d)),
        }
    }

    //7. 閉包比對(選用)
    let closureDiff = null
    if (a.oldDir) {
        let top = byPath.get(`node_modules/${a.pkg}`)
        if (!top) {
            failExit(`頂層 node_modules 找不到套件 ${a.pkg}`, 1)
        }
        let oldBase = path.resolve(a.oldDir)
        if (fs.existsSync(path.join(oldBase, 'package', 'package.json'))) {
            oldBase = path.join(oldBase, 'package')
        }
        let oldPkg = readJson(path.join(oldBase, 'package.json'))
        if (!oldPkg) {
            failExit('--old-dir 內找不到 package.json(請先 npm pack <套件>@<舊版> 並解開)', 1)
        }
        let newBase = top.dir
        let rels = new Set()
        let enTop = entryOf(top.pkg)
        if (enTop) {
            rels.add(enTop.file)
        }
        let unresolvedDeep = []
        let pu = projByName.get(a.pkg)
        for (let spec of pu ? [...pu.deep].sort(cmp) : []) {
            let t = exportsTarget(top.pkg, spec.slice(a.pkg.length + 1))
            if (t) {
                rels.add(t)
            }
            else {
                unresolvedDeep.push(spec)
            }
        }
        for (let e of a.entry) {
            rels.add(e.replace(/^\.\//, ''))
        }
        //給 --graph-entry 時, 載入圖內到達之該套件檔(含經其他套件深層匯入者; 不含其巢狀 node_modules)併入入口
        //去重依實際檔: 既有入口之寫法可能不帶副檔名(main、深層匯入、--entry)
        let graphAdded = 0
        if (graph) {
            let have = new Set([...rels].map((rel) => resolveFileLike(newBase, rel)).filter(Boolean).map(posix))
            for (let f of graph.filesUnder(newBase)) {
                let rel = posix(path.relative(newBase, f))
                if (!rel.split('/').includes('node_modules') && !have.has(posix(f))) {
                    rels.add(rel)
                    graphAdded++
                }
            }
        }
        //他套件以套件名深層匯入而解不到者, 載入圖只記為未解析; 指向本頂層副本者分兩類:
        //新版仍有檔而 exports 不匯出該子路徑 → 列入「無法對應檔案之深層匯入」(同專案之同類匯入); 舊版有檔而新版已無 → 併入入口, 比對時列為「移除」
        let goneAdded = 0
        if (graph) {
            let have = new Set([...rels].map((rel) => resolveFileLike(oldBase, rel)).filter(Boolean).map(posix))
            for (let u of graph.g.unresolved) {
                if (u.kind !== 'bare' || !u.spec.startsWith(`${a.pkg}/`) || nearestPackageDir(path.dirname(u.from), a.pkg) !== newBase) {
                    continue
                }
                let sub = u.spec.slice(a.pkg.length + 1)
                let t = exportsTarget(oldPkg, sub)
                let f = t ? resolveFileLike(oldBase, t) : null
                let rel = f ? posix(path.relative(oldBase, f)) : null
                if (exportsTarget(top.pkg, sub) === null && resolveFileLike(newBase, rel ?? sub)) {
                    if (!unresolvedDeep.includes(u.spec)) {
                        unresolvedDeep.push(u.spec)
                    }
                }
                else if (f && !have.has(posix(f)) && !resolveFileLike(newBase, rel)) {
                    rels.add(rel)
                    have.add(posix(f))
                    goneAdded++
                }
            }
        }
        let collect = (base) => {
            let m = new Map()
            for (let rel of rels) {
                let fp = resolveFileLike(base, rel)
                if (!fp) {
                    continue
                }
                for (let [f, info] of closureOf(fp).files) {
                    m.set(posix(path.relative(base, f)), info)
                }
            }
            return m
        }
        let newC = collect(newBase)
        let oldC = collect(oldBase)
        let compareFiles = (oFp, nFp) => {
            let ot = fs.readFileSync(oFp, 'utf8')
            let nt = fs.readFileSync(nFp, 'utf8')
            let norm = (t) => t.replace(/\r\n/g, '\n')
            if (norm(ot) === norm(nt)) {
                return { status: 'same' }
            }
            if (!/\.(mjs|cjs|js|jsx|ts|tsx|mts|cts)$/.test(nFp)) {
                return ot.replace(/\s+/g, ' ').trim() === nt.replace(/\s+/g, ' ').trim() ? { status: 'comment-only' } : { status: 'code-changed', note: '非 JS 檔,逐字不同' }
            }
            let ota = tokenize(ot)
            let nta = tokenize(nt)
            let raw = (t, txt) => txt.slice(t.s, t.e)
            let len = Math.min(ota.length, nta.length)
            let k = 0
            while (k < len && raw(ota[k], ot) === raw(nta[k], nt)) {
                k++
            }
            if (k === len && ota.length === nta.length) {
                return { status: 'comment-only' }
            }
            let o1 = ota[k]
            let n1 = nta[k]
            return {
                status: 'code-changed',
                first: {
                    oldLine: o1 ? lineOf(ot, o1.s) : null,
                    newLine: n1 ? lineOf(nt, n1.s) : null,
                    oldTok: o1 ? raw(o1, ot).slice(0, 40) : '(檔尾)',
                    newTok: n1 ? raw(n1, nt).slice(0, 40) : '(檔尾)',
                },
            }
        }
        let files = {}
        for (let rel of [...new Set([...newC.keys(), ...oldC.keys()])].sort(cmp)) {
            let oFp = path.join(oldBase, rel)
            let nFp = path.join(newBase, rel)
            let oEx = fs.existsSync(oFp)
            let nEx = fs.existsSync(nFp)
            if (nEx && !oEx) {
                files[rel] = { status: 'added' }
            }
            else if (oEx && !nEx) {
                files[rel] = { status: 'removed' }
            }
            else if (oEx && nEx) {
                files[rel] = compareFiles(oFp, nFp)
            }
        }
        let bareOf = (m) => new Set([...m.values()].flatMap((i) => i.bare))
        let nb = bareOf(newC)
        let ob = bareOf(oldC)
        let bareAdded = [...nb].filter((x) => !ob.has(x)).sort(cmp)
        let bareRemoved = [...ob].filter((x) => !nb.has(x)).sort(cmp)
        let cnt = { same: 0, 'comment-only': 0, 'code-changed': 0, added: 0, removed: 0 }
        for (let v of Object.values(files)) {
            cnt[v.status]++
        }
        closureDiff = { pkg: a.pkg, oldVersion: oldPkg.version || null, newVersion: top.pkg.version, entries: [...rels].sort(cmp), files, bareAdded, bareRemoved, unresolvedDeep, counts: cnt }
        let graphNote = graph ? `(其中自載入圖併入 ${graphAdded} 個${goneAdded > 0 ? `、併入新版已無之深層匯入 ${goneAdded} 個` : ''}${graph.uncertain ? ',載入圖有未解析或截斷,入口可能不全' : ''})` : ''
        L(`CLOSURE-DIFF 套件 ${a.pkg}: 舊版 ${oldPkg.version || '?'} vs 新版 ${top.pkg.version || '?'}; 入口 ${rels.size} 個${graphNote}: ${[...rels].sort(cmp).join(', ')}`)
        let list = (st, title) => {
            let rs = Object.entries(files).filter(([, v]) => v.status === st)
            if (rs.length === 0) {
                return
            }
            L(`  ${title} (${rs.length}):`)
            for (let [rel, v] of rs) {
                let f = v.first ? `  首個差異: 舊 L${v.first.oldLine ?? '-'} ${v.first.oldTok} / 新 L${v.first.newLine ?? '-'} ${v.first.newTok}` : ''
                L(`    - ${rel}${v.note ? `(${v.note})` : ''}${f}`)
            }
        }
        list('added', '新增')
        list('removed', '移除')
        list('code-changed', '有程式改動(須逐檔判讀對一般輸入之行為)')
        list('comment-only', '只改註解或空白')
        L(`  相同 ${cnt.same} 檔; 裸匯入(對外相依)新增 [${bareAdded.join(', ')}] 移除 [${bareRemoved.join(', ')}]${unresolvedDeep.length > 0 ? `; 無法對應檔案之深層匯入 [${unresolvedDeep.join(', ')}]` : ''}`)
        L(`CLOSURE-DIFF same=${cnt.same} comment-only=${cnt['comment-only']} code-changed=${cnt['code-changed']} added=${cnt.added} removed=${cnt.removed}`)
    }
    L(`COMPARE-CLOSURE changed=${changes.length} up=${n.up} down=${n.down} added=${n.added} removed=${n.removed} consumers=${consumers.length} before=${before.source.split(':')[0].split('(')[0]}`)
    if (a.out) {
        let outPath = path.resolve(a.out)
        fs.mkdirSync(path.dirname(outPath), { recursive: true })
        let projectUsers = {}
        for (let name of names) {
            let u = projByName.get(name)
            projectUsers[name] = u ? { files: [...u.files].sort(cmp), deep: [...u.deep].sort(cmp) } : null
        }
        let outObj = { tool: 'update-pks/compare-closure', schema: 1, before: { source: before.source, count: before.map.size }, changes, consumers, projectUsers, closureDiff }
        if (graphOut) {
            outObj.graph = graphOut
        }
        fs.writeFileSync(outPath, JSON.stringify(outObj, null, 1) + '\n', 'utf8')
    }
}

main()
