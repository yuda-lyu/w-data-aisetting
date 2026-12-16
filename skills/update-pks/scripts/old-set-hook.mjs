//update-pks 步驟 6b-g: 實算舊版時以封閉集整組替換之解析掛鉤(不重裝、不動使用端)
//用法: 以環境變數指定後,以 node --import <本檔之 file URL> 起使用端之實際程式:
//  UPKS_OLD_DIR    舊夾(其下有 node_modules,內含舊版之套件連同其當期之相依;如 ./tmp/<案名>/old)
//  UPKS_OLD_NAMES  要導向舊夾之套件名,逗號分隔(如 pkg-a,pkg-b)
//  UPKS_ROOT       使用端之根(選填,預設 process.cwd())
//行為:
//  1. 使用端(舊夾以外之檔)匯入所指定之套件(含深層匯入)者,改自舊夾解析;其相依隨之自舊夾解析。
//  2. 舊夾內之檔匯入者,舊夾內有則用之;舊夾內沒有者改自使用端之根解析,不向上找到舊夾上層之 node_modules(舊夾位於他專案之樹下時)。
//  3. 其餘照使用端解析。import 與 require 兩路皆導向:require 之解析改 context.parentURL 無效(Node v24.22.1 實測),改以 createRequire 解析;
//     掛鉤內呼叫 require.resolve 會再進入掛鉤,以「來源為錨點」者直接放行止住遞迴。
//  4. 每個被導向之套件於首次解析時,於 stderr 印一行 `[old-set-hook] <套件名> <版本> <package.json 路徑>`(實際載入之版本,供對拍之 meta 記錄)。
//只用 node 內建模組;不連網、不安裝;須 Node 提供 module.registerHooks(本機實測 v24.22.1)。
import fs from 'node:fs'
import path from 'node:path'
import { registerHooks, createRequire } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'

let fail = (msg) => {
    throw new Error(`[old-set-hook] ${msg}`)
}
if (typeof registerHooks !== 'function') {
    fail(`此 Node(${process.version})未提供 module.registerHooks`)
}
let oldDirRaw = String(process.env.UPKS_OLD_DIR || '').trim()
let names = String(process.env.UPKS_OLD_NAMES || '').split(',').map((s) => s.trim()).filter((s) => s !== '')
if (oldDirRaw === '' || names.length === 0) {
    fail('須以環境變數 UPKS_OLD_DIR(舊夾)與 UPKS_OLD_NAMES(套件名,逗號分隔)指定')
}
let oldDir = path.resolve(oldDirRaw)
if (!fs.existsSync(path.join(oldDir, 'node_modules'))) {
    fail(`舊夾下無 node_modules: ${oldDir}`)
}
let rootDir = path.resolve(String(process.env.UPKS_ROOT || '').trim() || process.cwd())

//錨點檔不必存在:只作為解析之起點
let oldAnchorPath = path.join(oldDir, '__upks_old_anchor__.mjs')
let rootAnchorPath = path.join(rootDir, '__upks_root_anchor__.mjs')
let oldAnchor = pathToFileURL(oldAnchorPath).href
let rootAnchor = pathToFileURL(rootAnchorPath).href
let reqOld = createRequire(oldAnchorPath)
let reqRoot = createRequire(rootAnchorPath)
let win = process.platform === 'win32'
let norm = (u) => (win ? String(u || '').toLowerCase() : String(u || ''))
let oldPrefix = norm(pathToFileURL(oldDir + path.sep).href)
let inOld = (u) => norm(u).startsWith(oldPrefix)

let pkgName = (s) => {
    if (/^(\.|\/|\\|[a-zA-Z]:|node:|file:|data:)/.test(s)) {
        return null
    }
    let p = s.split('/')
    return s.startsWith('@') ? `${p[0]}/${p[1]}` : p[0]
}
let logged = new Set()
let logVersion = (name, url) => {
    if (logged.has(name) || !String(url).startsWith('file:')) {
        return
    }
    logged.add(name)
    let d = path.dirname(fileURLToPath(url))
    while (true) {
        let pj = path.join(d, 'package.json')
        if (fs.existsSync(pj)) {
            try {
                let j = JSON.parse(fs.readFileSync(pj, 'utf8'))
                if (j.name === name) {
                    process.stderr.write(`[old-set-hook] ${name} ${j.version} ${pj}\n`)
                    return
                }
            }
            catch (e) {
            }
        }
        let up = path.dirname(d)
        if (up === d) {
            process.stderr.write(`[old-set-hook] ${name} ? ${url}\n`)
            return
        }
        d = up
    }
}
let viaRequire = (req, specifier) => {
    return { url: pathToFileURL(req.resolve(specifier)).href, shortCircuit: true }
}

registerHooks({
    resolve(specifier, context, nextResolve) {
        let parent = context.parentURL || ''
        let n = pkgName(specifier)
        //錨點來源(掛鉤自己之解析,含 require.resolve 之再進入)與非套件之 specifier: 照常解析
        if (!n || parent === oldAnchor || parent === rootAnchor) {
            return nextResolve(specifier, context)
        }
        let isReq = (context.conditions || []).includes('require')
        if (!inOld(parent)) {
            if (!names.includes(n)) {
                return nextResolve(specifier, context)
            }
            let r = isReq ? viaRequire(reqOld, specifier) : nextResolve(specifier, { ...context, parentURL: oldAnchor })
            if (!inOld(r.url)) {
                fail(`${specifier} 未於舊夾解析到(得 ${r.url})`)
            }
            logVersion(n, r.url)
            return r
        }
        //舊夾內之檔: 舊夾內有者用之,否則自使用端之根解析
        let r = null
        try {
            r = nextResolve(specifier, context)
        }
        catch (e) {
        }
        if (r && (inOld(r.url) || String(r.url).startsWith('node:'))) {
            return r
        }
        return isReq ? viaRequire(reqRoot, specifier) : nextResolve(specifier, { ...context, parentURL: rootAnchor })
    },
})
