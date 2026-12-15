//update-pks 步驟 2: 安裝前快照(自有套件之實裝版本、package.json 相依宣告、lockfile 內各套件版本,含巢狀副本)
//只讀不寫(除指定之輸出檔); 不連網、不執行任何安裝
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs, usageExit, readJson, walkNodeModules, isOwnName, readLock, lockOwn, posix } from './_lib.mjs'

let USAGE = `用法: node snapshot.mjs --out <輸出.json> [--root <專案根,預設 cwd>]
  於「npm i 之前」執行,把下列各項記成 JSON(輸出檔請放 ./tmp/<案名>/ 下):
  declared      package.json 之 dependencies、devDependencies、peerDependencies、optionalDependencies 宣告
  ownDeclared   宣告中之自有套件(wsemi 與 w-*)範圍; 未安裝者以此範圍為準
  ownInstalled  node_modules 內全部自有套件之「路徑 -> 版本」(含巢狀 node_modules/<套件>/node_modules/…; 不只更新名單內者)
  topLevel      node_modules 頂層全部套件之「名稱 -> 版本」(供 check-imports.mjs 判斷「安裝前頂層存在、安裝後消失」)
  lock          lockfile 內自有套件之「路徑 -> 版本」(只支援 npm 之 package-lock.json、npm-shrinkwrap.json)
  installed     node_modules 是否存在; false 表示無實裝可比
  離開碼: 0 已寫出; 2 參數錯誤(不認得之參數、缺 --out、找不到 package.json)。
  不認得之參數(含 --help)只印本用法並以離開碼 2 結束,不做任何動作。`

let pr = parseArgs(process.argv.slice(2), { values: ['--out', '--root'] })
if (pr.error) {
    usageExit(USAGE, pr.error)
}
let a = pr.args
if (!a.out) {
    usageExit(USAGE, '缺少 --out')
}
let root = path.resolve(a.root || process.cwd())
let pj = readJson(path.join(root, 'package.json'))
if (!pj) {
    usageExit(USAGE, `找不到可讀之 package.json: ${root}`)
}

let declared = {}
let ownDeclared = {}
for (let g of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    if (pj[g] && typeof pj[g] === 'object') {
        declared[g] = { ...pj[g] }
        for (let [k, v] of Object.entries(pj[g])) {
            if (isOwnName(k)) {
                ownDeclared[k] = v
            }
        }
    }
}

let entries = walkNodeModules(root)
let ownInstalled = {}
let topLevel = {}
for (let e of entries) {
    let pkgName = e.pkg.name
    if (isOwnName(e.name) || (pkgName && isOwnName(pkgName))) {
        ownInstalled[e.path] = e.pkg.version
    }
    if (e.path === `node_modules/${e.name}`) {
        topLevel[e.name] = e.pkg.version
    }
}
let sortKeys = (o) => Object.fromEntries(Object.entries(o).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)))
ownInstalled = sortKeys(ownInstalled)
topLevel = sortKeys(topLevel)

let lk = readLock(root)
let lock = lk ? { file: lk.file, lockfileVersion: lk.lockfileVersion, count: lk.map.size, own: lockOwn(lk.map) } : null

let out = {
    tool: 'update-pks/snapshot',
    schema: 1,
    createdAt: new Date().toISOString(),
    installed: entries.length > 0,
    declared,
    ownDeclared: sortKeys(ownDeclared),
    ownInstalled,
    topLevel,
    lock,
}
let outPath = path.resolve(a.out)
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify(out, null, 1) + '\n', 'utf8')

let nTop = Object.keys(ownInstalled).filter((p) => p.split('node_modules/').length === 2).length
let nOwn = Object.keys(ownInstalled).length
console.log(`自有套件實裝 ${nOwn} 個(頂層 ${nTop}、巢狀 ${nOwn - nTop});頂層全部套件 ${Object.keys(topLevel).length} 個;lockfile=${lock ? `${lock.file}(自有 ${Object.keys(lock.own).length})` : '無'}`)
for (let [p, v] of Object.entries(ownInstalled)) {
    console.log(`  ${p}  ${v}`)
}
let notInstalled = Object.keys(ownDeclared).filter((k) => !(k in topLevel))
if (notInstalled.length > 0) {
    console.log(`未安裝(只記 package.json 範圍): ${notInstalled.map((k) => `${k} ${ownDeclared[k]}`).join('、')}`)
}
if (!out.installed && !lock) {
    console.log('WARN node_modules 與 lockfile 皆無,此快照不能作為安裝前基準(compare-closure.mjs 會拒用)')
}
console.log(`SNAPSHOT own=${nOwn} topLevel=${Object.keys(topLevel).length} installed=${out.installed} out=${posix(path.relative(process.cwd(), outPath))}`)
