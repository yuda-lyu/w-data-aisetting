//update-pks 內附腳本之自驗: 於 ./tmp/update-pks-selftest/(相對 process.cwd())建合成夾具,
//驗 snapshot.mjs、check-imports.mjs、compare-closure.mjs、old-set-hook.mjs 與 _lib.mjs 之正例與反例,結束刪除夾具。
//用法: node self-test.mjs (不接受任何參數); 末行 RESULT cases=N fail=M, fail>0 時離開碼 1。
//只用 node 內建模組; 不連網; 不執行安裝; 版控案例(--before-from-git)需本機有 git,無則略過並註明。
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tokenize, extractSpecs, cliReasons, classifySpec, dynamicSites } from './_lib.mjs'

if (process.argv.length > 2) {
    console.error('用法: node self-test.mjs (不接受任何參數;於要放 ./tmp/ 之專案根執行)')
    process.exit(2)
}

let here = path.dirname(fileURLToPath(import.meta.url))
let base = path.resolve('tmp', 'update-pks-selftest')
let cases = 0
let fails = 0
let ok = (name, cond, detail) => {
    cases++
    if (cond) {
        console.log(`PASS ${name}`)
    }
    else {
        fails++
        console.log(`FAIL ${name}${detail ? `: ${String(detail).replace(/\s+/g, ' ').slice(0, 400)}` : ''}`)
    }
}

let P = (rel) => path.join(base, rel)
let w = (rel, text) => {
    let fp = P(rel)
    fs.mkdirSync(path.dirname(fp), { recursive: true })
    fs.writeFileSync(fp, text, 'utf8')
}
let wj = (rel, obj) => w(rel, JSON.stringify(obj, null, 1))
let rj = (rel) => JSON.parse(fs.readFileSync(P(rel), 'utf8'))
let pkg = (proj, nmPath, pj, files = {}) => {
    let dir = `${proj}/node_modules/${nmPath}`
    wj(`${dir}/package.json`, pj)
    for (let [f, t] of Object.entries(files)) {
        w(`${dir}/${f}`, t)
    }
}
let run = (script, args) => {
    let r = spawnSync(process.execPath, [path.join(here, script), ...args], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
    return { status: r.status, out: String(r.stdout || '') + String(r.stderr || '') }
}
let rmTree = (dir) => {
    if (!fs.existsSync(dir)) {
        return
    }
    for (let e of fs.readdirSync(dir, { withFileTypes: true })) {
        let fp = path.join(dir, e.name)
        if (e.isSymbolicLink()) {
            throw new Error(`夾具內有目錄連結,拒絕遞迴刪除: ${fp}`)
        }
        if (e.isDirectory()) {
            rmTree(fp)
        }
        else {
            try {
                fs.chmodSync(fp, 0o666)
            }
            catch (err) {
            }
            fs.unlinkSync(fp)
        }
    }
    fs.rmdirSync(dir)
}
let git = (dir, args) => spawnSync('git', ['-C', P(dir), '-c', 'user.name=t', '-c', 'user.email=t@t.t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', windowsHide: true })
let sortedEq = (x, y) => JSON.stringify([...x].sort()) === JSON.stringify([...y].sort())
let hasUsage = (r) => r.out.includes('用法')

let main = () => {
    //---- A. _lib.mjs 單元: 詞法器與 specifier 收集 ----
    let src = [
        "import a from 'pkg-a'",
        'import { b, c as d } from "pkg-b"',
        "import * as e from 'pkg-e'",
        "import 'pkg-side'",
        "export { f } from 'pkg-f'",
        "export * from 'pkg-g'",
        "export * as h from 'pkg-h'",
        "let i = await import('pkg-i')",
        "let j = require('pkg-j')",
        "import def, { z } from 'pkg-def'",
        "import type { T } from 'pkg-type'",
        "// import x from 'c-line'",
        "/* require('c-block') */",
        'let s1 = "import(\'s-str\')"',
        "let s2 = 'require(\"s-str2\")'",
        "let r1 = /import\\('r-re'\\)/",
        "let r2 = /['\"]/.test(a) ? 1 : 2",
        "let t1 = `x ${ 'y' } import('t-tpl') ${ `n ${1}` }`",
        'let k = a / b / c',
        "let o = x.require('prop-req')",
        'let m = import.meta.url',
        "let p = require.resolve('not-this')",
        'export const q = 1',
        "import { late } from 'pkg-late'",
    ].join('\n')
    let specs = extractSpecs(tokenize(src)).map((x) => x.spec)
    let want = ['pkg-a', 'pkg-b', 'pkg-e', 'pkg-side', 'pkg-f', 'pkg-g', 'pkg-h', 'pkg-i', 'pkg-j', 'pkg-def', 'pkg-type', 'pkg-late']
    ok('A1 收集 specifier 與預期完全相同(含 import、export-from、import()、require、type import)', sortedEq(specs, want), JSON.stringify(specs))
    for (let bad of ['c-line', 'c-block', 's-str', 's-str2', 'r-re', 't-tpl', 'prop-req', 'not-this']) {
        ok(`A2 反例: 註解、字串、正規式、模板、屬性呼叫內之 ${bad} 不得被收集`, !specs.includes(bad))
    }
    let cr = (s) => cliReasons(s, tokenize(s))
    ok('A3 isMain(import.meta.url) 判為直接執行判定', cr("if (cond() && isMain(import.meta.url)) { main() }").length > 0)
    ok('A3 esMain(import.meta) 判為直接執行判定', cr('esMain(import.meta) && main()').length > 0)
    ok('A3 process.argv 判為命令列進入點', cr('let x = process.argv[1]').length > 0)
    ok('A3 import.meta.main 判為直接執行判定', cr('if (import.meta.main) { main() }').length > 0)
    ok('A3 import.meta.url 與他值比對判為直接執行判定', cr("let m = import.meta.url == 'x'").length > 0)
    ok('A3 檔頭 #! 判為命令列進入點', cr("#!/usr/bin/env node\nconsole.log(1)").length > 0)
    for (let good of [
        "import { fileURLToPath } from 'node:url'\nlet f = fileURLToPath(import.meta.url)",
        'let r = createRequire(import.meta.url)',
        'let u = new URL(import.meta.url)',
        "let u2 = new URL('./x', import.meta.url)",
        'let d = path.dirname(fileURLToPath(import.meta.url))',
        "if (fileURLToPath(import.meta.url).endsWith('x')) { f() }",
    ]) {
        ok(`A4 反例: 只取自身路徑者不得判為直接執行: ${good.split('\n').pop()}`, cr(good).length === 0, JSON.stringify(cr(good)))
    }
    ok('A5 classifySpec: 內建、別名、相對、url、打包器語法皆非 bare', ['fs', 'node:fs', 'fs/promises'].every((s) => classifySpec(s).kind === 'builtin') && classifySpec('@/x').kind === 'alias' && classifySpec('./x').kind === 'relative' && classifySpec('https://x.y/z').kind === 'url' && classifySpec('a?raw').kind === 'bundler')
    ok('A5 classifySpec: 深層匯入取套件名(含 scope)', classifySpec('pkg/sub/a.mjs').name === 'pkg' && classifySpec('@s/n/sub').name === '@s/n')

    //---- B. snapshot.mjs ----
    let buildP1 = (root) => {
        wj(`${root}/package.json`, { name: 'p1', version: '1.0.0', dependencies: { wsemi: '^1.0.0', 'w-foo': '^1.0.0', lodash: '^4.0.0' }, devDependencies: { 'w-dev': '^2.0.0' } })
        pkg(root, 'wsemi', { name: 'wsemi', version: '1.0.0', main: 'index.mjs' }, { 'index.mjs': 'export default 1\n' })
        pkg(root, 'w-foo', { name: 'w-foo', version: '1.0.0', main: 'index.mjs', dependencies: { wsemi: '^0.9.0' } }, { 'index.mjs': "import 'wsemi'\nexport default 1\n" })
        pkg(root, 'w-foo/node_modules/wsemi', { name: 'wsemi', version: '0.9.0', main: 'index.mjs' }, { 'index.mjs': 'export default 0\n' })
        pkg(root, 'lodash', { name: 'lodash', version: '4.17.0' })
        pkg(root, '@scope/pkg', { name: '@scope/pkg', version: '1.0.0' })
        w(`${root}/node_modules/.bin/x`, '')
        wj(`${root}/package-lock.json`, {
            name: 'p1',
            lockfileVersion: 3,
            packages: {
                '': { name: 'p1' },
                'node_modules/wsemi': { version: '1.0.0' },
                'node_modules/w-foo': { version: '1.0.0' },
                'node_modules/w-foo/node_modules/wsemi': { version: '0.9.0' },
                'node_modules/lodash': { version: '4.17.0' },
                'node_modules/@scope/pkg': { version: '1.0.0' },
            },
        })
    }
    buildP1('p1')
    let r = run('snapshot.mjs', ['--out', P('out/snap1.json'), '--root', P('p1')])
    ok('B1 snapshot 正例: 離開碼 0', r.status === 0, r.out)
    let s1 = rj('out/snap1.json')
    ok('B2 ownInstalled 含頂層與巢狀副本、不含非自有套件', JSON.stringify(s1.ownInstalled) === JSON.stringify({ 'node_modules/w-foo': '1.0.0', 'node_modules/w-foo/node_modules/wsemi': '0.9.0', 'node_modules/wsemi': '1.0.0' }), JSON.stringify(s1.ownInstalled))
    ok('B3 topLevel 含 scope 套件、不含巢狀副本與 .bin', s1.topLevel.lodash === '4.17.0' && s1.topLevel['@scope/pkg'] === '1.0.0' && Object.keys(s1.topLevel).length === 4 && !('.bin' in s1.topLevel), JSON.stringify(s1.topLevel))
    ok('B4 lock.own 與實裝一致、declared 與 ownDeclared 有記錄(未安裝之自有套件記範圍)', JSON.stringify(s1.lock.own) === JSON.stringify({ 'node_modules/w-foo': '1.0.0', 'node_modules/w-foo/node_modules/wsemi': '0.9.0', 'node_modules/wsemi': '1.0.0' }) && s1.declared.dependencies.lodash === '^4.0.0' && s1.ownDeclared['w-dev'] === '^2.0.0' && !('node_modules/w-dev' in s1.ownInstalled), JSON.stringify(s1.lock))
    r = run('snapshot.mjs', ['--bogus'])
    ok('B5 反例: 不認得之參數 -> 印用法、離開碼 2', r.status === 2 && hasUsage(r), `${r.status} ${r.out}`)
    r = run('snapshot.mjs', ['--help'])
    ok('B5 反例: --help 亦只印用法、離開碼 2', r.status === 2 && hasUsage(r), `${r.status}`)
    r = run('snapshot.mjs', ['--root', P('p1')])
    ok('B6 反例: 缺 --out -> 離開碼 2', r.status === 2 && hasUsage(r), `${r.status}`)
    fs.mkdirSync(P('empty'), { recursive: true })
    r = run('snapshot.mjs', ['--out', P('out/x.json'), '--root', P('empty')])
    ok('B7 反例: 專案根無 package.json -> 離開碼 2 且未寫出檔案', r.status === 2 && !fs.existsSync(P('out/x.json')), `${r.status}`)
    wj('p0/package.json', { name: 'p0', dependencies: { 'w-x': '^1.0.0' } })
    r = run('snapshot.mjs', ['--out', P('out/snap0.json'), '--root', P('p0')])
    ok('B8 無 node_modules 且無 lockfile: 仍寫出,installed=false、記 package.json 範圍並警告', r.status === 0 && rj('out/snap0.json').installed === false && rj('out/snap0.json').ownDeclared['w-x'] === '^1.0.0' && r.out.includes('WARN'), r.out)

    //---- C. compare-closure.mjs(快照模式) ----
    rmTree(P('p1/node_modules/w-foo/node_modules/wsemi'))
    wj('p1/node_modules/wsemi/package.json', { name: 'wsemi', version: '1.1.0', main: 'index.mjs' })
    pkg('p1', 'w-new', { name: 'w-new', version: '0.1.0' })
    w('p1/src/app.mjs', "import { a } from 'wsemi'\nimport deep from 'wsemi/src/deep.mjs'\n")
    r = run('compare-closure.mjs', ['--before', P('out/snap1.json'), '--root', P('p1'), '--out', P('out/cmp1.json')])
    ok('C1 正例: 離開碼 0', r.status === 0, r.out)
    ok('C2 列出頂層副本 1.0.0 -> 1.1.0 [升版]', /node_modules\/wsemi\s+1\.0\.0 -> 1\.1\.0\s+\[升版\]/.test(r.out), r.out)
    ok('C3 巢狀副本消失列為 0.9.0 -> (無) [移除]', /w-foo\/node_modules\/wsemi\s+0\.9\.0 -> \(無\)\s+\[移除\]/.test(r.out), r.out)
    ok('C4 新出現之自有套件列為 [新增]', /w-new\s+\(無\) -> 0\.1\.0\s+\[新增\]/.test(r.out), r.out)
    ok('C5 偵測連帶改用: w-foo 之解析由巢狀 0.9.0 改為頂層 1.1.0,且其進入點閉包匯入該相依', /w-foo@1\.0\.0.*舊解析 node_modules\/w-foo\/node_modules\/wsemi@0\.9\.0 -> 新解析 node_modules\/wsemi@1\.1\.0; 進入點閉包匯入該相依: 是/.test(r.out), r.out)
    ok('C6 標出專案使用端與深層匯入', r.out.includes('src/app.mjs') && r.out.includes('wsemi/src/deep.mjs'), r.out)
    ok('C7 末行統計: changed=3 up=1 added=1 removed=1 consumers=1 before=snapshot', /COMPARE-CLOSURE changed=3 up=1 down=0 added=1 removed=1 consumers=1 before=snapshot/.test(r.out), r.out)
    ok('C8 --out JSON 之 changes 為 3 項', rj('out/cmp1.json').changes.length === 3)
    run('snapshot.mjs', ['--out', P('out/snap1b.json'), '--root', P('p1')])
    r = run('compare-closure.mjs', ['--before', P('out/snap1b.json'), '--root', P('p1')])
    ok('C9 對照: 安裝前後相同 -> changed=0 consumers=0', /COMPARE-CLOSURE changed=0 up=0 down=0 added=0 removed=0 consumers=0/.test(r.out), r.out)
    r = run('compare-closure.mjs', ['--bogus'])
    ok('C10 反例: 不認得之參數 -> 印用法、離開碼 2', r.status === 2 && hasUsage(r), `${r.status}`)
    r = run('compare-closure.mjs', ['--root', P('p1')])
    ok('C11 反例: 未指定安裝前來源 -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('compare-closure.mjs', ['--before', P('out/snap1.json'), '--before-from-git', 'HEAD', '--root', P('p1')])
    ok('C12 反例: 兩種來源併用 -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('compare-closure.mjs', ['--before', P('out/snap1.json'), '--old-dir', P('p1'), '--root', P('p1')])
    ok('C13 反例: --old-dir 缺 --pkg -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('compare-closure.mjs', ['--before', P('out/snap0.json'), '--root', P('p1')])
    ok('C14 反例: 快照無實裝且無 lockfile -> 拒用,離開碼 1', r.status === 1 && r.out.includes('不能作為安裝前基準'), `${r.status} ${r.out}`)
    r = run('compare-closure.mjs', ['--before', P('out/snap1.json'), '--root', P('empty')])
    ok('C15 反例: 專案根無 package.json -> 離開碼 2', r.status === 2, `${r.status}`)

    //---- D. compare-closure.mjs(自版控 lockfile 重建安裝前版本) ----
    let hasGit = spawnSync('git', ['--version'], { encoding: 'utf8', windowsHide: true }).status === 0
    if (!hasGit) {
        console.log('SKIP D 組(--before-from-git): 本機無 git')
    }
    else {
        let lockOld = { name: 'p3', lockfileVersion: 3, packages: { '': { name: 'p3' }, 'node_modules/wsemi': { version: '1.0.0' }, 'node_modules/w-foo': { version: '1.0.0' }, 'node_modules/w-foo/node_modules/wsemi': { version: '0.9.0' } } }
        wj('p3/package.json', { name: 'p3', dependencies: { wsemi: '^1.0.0', 'w-foo': '^1.0.0' } })
        wj('p3/package-lock.json', lockOld)
        git('p3', ['init', '-q'])
        git('p3', ['add', '-A'])
        let cm = git('p3', ['commit', '-q', '-m', 'init'])
        ok('D0 夾具: git 提交成功', cm.status === 0, cm.stderr)
        pkg('p3', 'wsemi', { name: 'wsemi', version: '1.1.0', main: 'index.mjs' })
        pkg('p3', 'w-foo', { name: 'w-foo', version: '1.0.0', main: 'index.mjs', dependencies: { wsemi: '^1.0.0' } })
        wj('p3/package-lock.json', { ...lockOld, packages: { '': { name: 'p3' }, 'node_modules/wsemi': { version: '1.1.0' }, 'node_modules/w-foo': { version: '1.0.0' } } })
        r = run('compare-closure.mjs', ['--before-from-git', 'HEAD', '--root', P('p3')])
        ok('D1 正例: 以版控 HEAD 之 lockfile 重建安裝前版本(不採工作樹已改之 lockfile)', r.status === 0 && /node_modules\/wsemi\s+1\.0\.0 -> 1\.1\.0\s+\[升版\]/.test(r.out) && /w-foo\/node_modules\/wsemi\s+0\.9\.0 -> \(無\)\s+\[移除\]/.test(r.out), r.out)
        ok('D2 末行標示來源為 git', /COMPARE-CLOSURE changed=2 .* before=git/.test(r.out), r.out)
        wj('p4/package.json', { name: 'p4' })
        git('p4', ['init', '-q'])
        git('p4', ['add', '-A'])
        git('p4', ['commit', '-q', '-m', 'init'])
        wj('p4/package-lock.json', lockOld)
        pkg('p4', 'wsemi', { name: 'wsemi', version: '1.1.0' })
        r = run('compare-closure.mjs', ['--before-from-git', 'HEAD', '--root', P('p4')])
        ok('D3 反例: lockfile 不在版控 -> 離開碼 1 並說明不適用', r.status === 1 && r.out.includes('版控中 HEAD 無'), `${r.status} ${r.out}`)
        r = run('compare-closure.mjs', ['--before-from-git', 'NO_SUCH_REV', '--root', P('p3')])
        ok('D4 反例: rev 不存在 -> 離開碼 1', r.status === 1, `${r.status} ${r.out}`)
        r = run('compare-closure.mjs', ['--before-from-git', 'HEAD x', '--root', P('p3')])
        ok('D5 反例: rev 含不允許字元 -> 離開碼 2', r.status === 2, `${r.status}`)
    }

    //---- E. compare-closure.mjs(--old-dir 閉包比對) ----
    wj('p5/package.json', { name: 'p5', dependencies: { 'w-lib': '^2.0.0' } })
    pkg('p5', 'w-lib', { name: 'w-lib', version: '2.0.0', type: 'module', main: 'src/a.mjs' }, {
        'src/a.mjs': "import './b.mjs'\nimport './c.mjs'\nimport './d.mjs'\nimport './e.mjs'\nimport 'ext-new'\nexport default 1\n",
        'src/b.mjs': 'export let b = 2\n',
        'src/c.mjs': '/* 新註解 */\nexport let c = 1 // 行尾註解\n',
        'src/d.mjs': 'export let d = 1\n',
        'src/e.mjs': 'export let e = 1\n',
    })
    wj('old/package/package.json', { name: 'w-lib', version: '1.0.0', type: 'module', main: 'src/a.mjs' })
    w('old/package/src/a.mjs', "import './b.mjs'\nimport './c.mjs'\nimport './d.mjs'\nimport './f.mjs'\nexport default 1\n")
    w('old/package/src/b.mjs', 'export let b = 1\n')
    w('old/package/src/c.mjs', 'export let c = 1\n')
    w('old/package/src/d.mjs', 'export let d = 1\n')
    w('old/package/src/f.mjs', 'export let f = 1\n')
    wj('out/snap5.json', { installed: true, ownInstalled: { 'node_modules/w-lib': '1.0.0' }, topLevel: {} })
    r = run('compare-closure.mjs', ['--before', P('out/snap5.json'), '--root', P('p5'), '--old-dir', P('old'), '--pkg', 'w-lib', '--out', P('out/cmp5.json')])
    ok('E1 正例: 閉包比對離開碼 0', r.status === 0, r.out)
    let cd = r.status === 0 ? rj('out/cmp5.json').closureDiff : null
    let st = (rel) => (cd && cd.files[rel] ? cd.files[rel].status : null)
    ok('E2 逐檔分類: 相同、只改註解、有程式改動(含改 import 者)、新增、移除各被偵測', st('src/d.mjs') === 'same' && st('src/c.mjs') === 'comment-only' && st('src/b.mjs') === 'code-changed' && st('src/a.mjs') === 'code-changed' && st('src/e.mjs') === 'added' && st('src/f.mjs') === 'removed', JSON.stringify(cd && cd.files))
    ok('E3 有程式改動者附首個差異位置', !!(cd && cd.files['src/b.mjs'].first && cd.files['src/b.mjs'].first.oldLine === 1), JSON.stringify(cd && cd.files['src/b.mjs']))
    ok('E4 裸匯入(對外相依)之新增被列出', !!cd && sortedEq(cd.bareAdded, ['ext-new']) && cd.bareRemoved.length === 0, JSON.stringify(cd))
    ok('E5 末行統計', /CLOSURE-DIFF same=1 comment-only=1 code-changed=2 added=1 removed=1/.test(r.out), r.out)
    r = run('compare-closure.mjs', ['--before', P('out/snap5.json'), '--root', P('p5'), '--old-dir', P('old'), '--pkg', 'no-such-pkg'])
    ok('E6 反例: 指定套件不在 node_modules 頂層 -> 離開碼 1', r.status === 1, `${r.status} ${r.out}`)
    r = run('compare-closure.mjs', ['--before', P('out/snap5.json'), '--root', P('p5'), '--entry', 'src/a.mjs'])
    ok('E7 反例: --entry 缺 --old-dir -> 離開碼 2', r.status === 2, `${r.status}`)

    //---- F. check-imports.mjs ----
    let proj = 'p6'
    wj(`${proj}/package.json`, {
        name: 'p6',
        type: 'module',
        dependencies: { 'ok-pkg': '^1.0.0', 'w-ui': '^1.0.0', 'broken-pkg': '^1.0.0', 'cli-pkg': '^1.0.0', 'argv-pkg': '^1.0.0', 'bin-pkg': '^1.0.0', 'guard-pkg': '^1.0.0', 'bro-only': '^1.0.0', 'dom-pkg': '^1.0.0', 'req-pkg': '^1.0.0' },
    })
    let marker = "fs.writeFileSync(new URL('./ran.marker', import.meta.url), '1')"
    pkg(proj, 'ok-pkg', { name: 'ok-pkg', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { 'indirect-third': '^1.0.0' } }, { 'index.mjs': 'export default 1\n', 'data.json': '{"a":1}\n' })
    pkg(proj, 'indirect-third', { name: 'indirect-third', version: '1.0.0', main: 'index.js' }, { 'index.js': 'module.exports = 1\n' })
    pkg(proj, 'w-ui', { name: 'w-ui', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { 'via-own': '^1.0.0' } }, { 'index.mjs': "import './style.css'\nexport default 1\n", 'style.css': 'a { color: red }\n' })
    pkg(proj, 'via-own', { name: 'via-own', version: '1.0.0', main: 'index.js' }, { 'index.js': 'module.exports = 1\n' })
    pkg(proj, 'broken-pkg', { name: 'broken-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': "import 'inner-missing'\nexport default 1\n" })
    pkg(proj, 'cli-pkg', { name: 'cli-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': `#!/usr/bin/env node\nimport fs from 'node:fs'\n${marker}\n` })
    pkg(proj, 'argv-pkg', { name: 'argv-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': `import fs from 'node:fs'\nlet n = process.argv.length\n${marker}\n` })
    pkg(proj, 'bin-pkg', { name: 'bin-pkg', version: '1.0.0', type: 'module', main: 'cli.mjs', bin: { x: './cli.mjs' } }, { 'cli.mjs': `import fs from 'node:fs'\n${marker}\n` })
    pkg(proj, 'guard-pkg', { name: 'guard-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': `import fs from 'node:fs'\nlet isMain = (u) => u === 'never'\nif (isMain(import.meta.url)) { ${marker} }\nexport default 1\n` })
    pkg(proj, 'bro-only', { name: 'bro-only', version: '1.0.0', browser: './b.js' }, { 'b.js': 'export default 1\n' })
    pkg(proj, 'dom-pkg', { name: 'dom-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': 'export default window.innerWidth\n' })
    pkg(proj, 'req-pkg', { name: 'req-pkg', version: '1.0.0', exports: { require: './r.cjs' } }, { 'r.cjs': 'module.exports = 1\n' })
    w(`${proj}/src/main.mjs`, [
        "import okPkg from 'ok-pkg'",
        "import ui from 'w-ui'",
        "import via from 'via-own'",
        "import third from 'indirect-third'",
        "import broken from 'broken-pkg'",
        "import 'cli-pkg'",
        "import 'argv-pkg'",
        "import 'bin-pkg'",
        "import 'guard-pkg'",
        "import 'bro-only'",
        "import 'dom-pkg'",
        "import gone from 'gone-pkg'",
        "import data from 'ok-pkg/data.json' with { type: 'json' }",
        "let lazy = await import('ok-pkg')",
        '',
    ].join('\n'))
    w(`${proj}/src/legacy.cjs`, "const r = require('req-pkg')\n")
    w(`${proj}/src/decoy.mjs`, [
        "// import x from 'comment-pkg'",
        "/* require('block-pkg') */",
        'let s1 = "import(\'string-pkg\')"',
        "let re = /require\\('regex-pkg'\\)/",
        "let t = `import('tpl-pkg') ${ 'q' }`",
        '',
    ].join('\n'))
    pkg(proj, 'gone-pkg', { name: 'gone-pkg', version: '2.3.4' })
    r = run('snapshot.mjs', ['--out', P('out/snap6.json'), '--root', P(proj)])
    ok('F0 夾具: 安裝前快照含之後將消失之 gone-pkg', r.status === 0 && rj('out/snap6.json').topLevel['gone-pkg'] === '2.3.4', r.out)
    rmTree(P(`${proj}/node_modules/gone-pkg`))

    r = run('check-imports.mjs', ['--root', P(proj), '--list-only'])
    let listedOk = r.status === 0 && r.out.includes('ok-pkg/data.json') && r.out.includes('gone-pkg') && r.out.includes('req-pkg')
    ok('F1 --list-only 只列收得之 specifier(含深層匯入、require)並離開碼 0', listedOk, r.out)
    ok('F2 反例: 註解、字串、模板、正規式內之假套件名不得被收集', !['comment-pkg', 'block-pkg', 'string-pkg', 'regex-pkg', 'tpl-pkg'].some((s) => r.out.includes(s)), r.out)

    r = run('check-imports.mjs', ['--root', P(proj), '--before', P('out/snap6.json'), '--out', P('out/ci6.json')])
    ok('F3 有失敗項時離開碼為 1', r.status === 1, `${r.status} ${r.out}`)
    let ci = fs.existsSync(P('out/ci6.json')) ? rj('out/ci6.json') : { specs: [], indirectRisk: [] }
    let cat = (spec) => (ci.specs.find((x) => x.spec === spec) || {}).category
    ok('F4 一般套件匯入成功為 ok', cat('ok-pkg') === 'ok' && cat('via-own') === 'ok' && cat('indirect-third') === 'ok', JSON.stringify(ci.specs.map((x) => [x.spec, x.category])))
    ok('F5 命令列進入點(檔頭 #!、讀 process.argv、列於 bin、直接執行判定)皆排除而未被執行', ['cli-pkg', 'argv-pkg', 'bin-pkg', 'guard-pkg'].every((s) => cat(s) === 'excluded') && ['cli-pkg', 'argv-pkg', 'bin-pkg', 'guard-pkg'].every((s) => !fs.existsSync(P(`${proj}/node_modules/${s}/ran.marker`))), JSON.stringify(ci.specs.map((x) => [x.spec, x.category])))
    ok('F6 870-⑤ 匯入 CSS 之瀏覽器模組不計為消失,分類為 browser 並附靜態檢查', cat('w-ui') === 'browser' && /樣式檔/.test((ci.specs.find((x) => x.spec === 'w-ui') || {}).reason || '') && ((ci.specs.find((x) => x.spec === 'w-ui') || {}).static || {}).files === 2, JSON.stringify(ci.specs.find((x) => x.spec === 'w-ui')))
    ok('F7 載入時存取 window 之模組、僅 browser 入口之套件分類為 browser', cat('dom-pkg') === 'browser' && cat('bro-only') === 'browser', JSON.stringify(ci.specs.map((x) => [x.spec, x.category, x.reason])))
    ok('F8 .json 深層匯入分類為 file(只確認存在),僅 require 可載入者為 ok', cat('ok-pkg/data.json') === 'file' && cat('req-pkg') === 'ok' && /require/.test((ci.specs.find((x) => x.spec === 'req-pkg') || {}).reason || ''), JSON.stringify(ci.specs.map((x) => [x.spec, x.category, x.reason])))
    let broken = ci.specs.find((x) => x.spec === 'broken-pkg') || {}
    ok('F9 偵測到: 套件載入時其相依消失 -> fail 並指出缺哪個套件', broken.category === 'fail' && broken.missing === 'inner-missing', JSON.stringify(broken))
    let gone = ci.specs.find((x) => x.spec === 'gone-pkg') || {}
    ok('F10 偵測到: 只靠間接帶入而消失者(安裝前頂層有、現已消失、使用端未宣告)-> fail 且標出安裝前版本', gone.category === 'fail' && gone.goneFrom === '2.3.4' && gone.undeclared === true && /gone-pkg/.test(r.out) && r.out.includes('安裝前頂層有 gone-pkg@2.3.4'), JSON.stringify(gone))
    ok('F11 只靠間接帶入之風險: 列出 indirect-third,不列由自有套件帶入之 via-own', ci.indirectRisk.includes('indirect-third') && !ci.indirectRisk.includes('via-own'), JSON.stringify(ci.indirectRisk))
    ok('F12 末行統計', /CHECK-IMPORTS total=14 ok=4 excluded=4 browser=3 browser-missing=0 file=1 skipped=0 fail=2 /.test(r.out), r.out)

    r = run('check-imports.mjs', ['--root', P(proj), '--skip', 'broken-pkg', '--skip', 'gone-pkg', '--out', P('out/ci6b.json')])
    let ci2 = fs.existsSync(P('out/ci6b.json')) ? rj('out/ci6b.json') : { counts: {} }
    ok('F13 --skip 手動排除掃描誤收後無失敗 -> 離開碼 0', r.status === 0 && ci2.counts.skipped === 2 && ci2.counts.fail === 0, `${r.status} ${r.out}`)

    wj('p8/package.json', { name: 'p8', type: 'module', dependencies: { 'w-ui2': '^1.0.0' } })
    pkg('p8', 'w-ui2', { name: 'w-ui2', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': "import './style.css'\nlet lazy = () => import('not-installed-in-browser')\nexport default lazy\n", 'style.css': 'a { color: red }\n' })
    w('p8/src/main.mjs', "import 'w-ui2'\n")
    r = run('check-imports.mjs', ['--root', P('p8'), '--out', P('out/ci8.json')])
    let c8 = fs.existsSync(P('out/ci8.json')) ? rj('out/ci8.json') : { specs: [] }
    ok('F14 偵測到: 瀏覽器模組之靜態檢查發現缺套件 -> browser-missing 並離開碼 1', r.status === 1 && c8.specs[0] && c8.specs[0].category === 'browser-missing' && c8.specs[0].static.missingPkgs.includes('not-installed-in-browser'), `${r.status} ${r.out}`)

    wj('p7/package.json', { name: 'p7', type: 'module', dependencies: { 'ok-pkg': '^1.0.0', 'w-ui': '^1.0.0', 'cli-pkg': '^1.0.0' } })
    pkg('p7', 'ok-pkg', { name: 'ok-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': 'export default 1\n' })
    pkg('p7', 'w-ui', { name: 'w-ui', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': "import './style.css'\nexport default 1\n", 'style.css': 'a { color: red }\n' })
    pkg('p7', 'cli-pkg', { name: 'cli-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': `#!/usr/bin/env node\nimport fs from 'node:fs'\n${marker}\n` })
    w('p7/src/main.mjs', "import 'ok-pkg'\nimport 'w-ui'\nimport 'cli-pkg'\n")
    r = run('check-imports.mjs', ['--root', P('p7')])
    ok('F15 正例: 全部可解析(含瀏覽器模組與排除之進入點)-> 離開碼 0', r.status === 0 && /ok=1 excluded=1 browser=1 browser-missing=0 file=0 skipped=0 fail=0 /.test(r.out), `${r.status} ${r.out}`)

    wj('p9/package.json', { name: 'p9', type: 'module', dependencies: { 'hang-pkg': '^1.0.0' } })
    pkg('p9', 'hang-pkg', { name: 'hang-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': 'setInterval(() => {}, 1000)\nawait new Promise(() => {})\n' })
    w('p9/src/main.mjs', "import 'hang-pkg'\n")
    r = run('check-imports.mjs', ['--root', P('p9'), '--timeout-ms', '1500'])
    ok('F16 偵測到: 載入即懸置之套件 -> 逾時視為 fail,離開碼 1', r.status === 1 && r.out.includes('逾時'), `${r.status} ${r.out}`)

    //省略副檔名: 補得到檔者歸 browser(附靜態檢查)而不執行; 補不到者仍為 fail
    wj('p10/package.json', { name: 'p10', type: 'module', dependencies: { 'ext-pkg': '^1.0.0' } })
    pkg('p10', 'ext-pkg', { name: 'ext-pkg', version: '1.0.0', type: 'module', main: 'index.mjs' }, {
        'index.mjs': 'export default 1\n',
        'src/noext.mjs': `import fs from 'node:fs'\nimport './dep.mjs'\n${marker}\n`,
        'src/dep.mjs': 'export default 1\n',
        'src/lack.js': "import 'not-installed-in-browser'\n",
    })
    w('p10/src/main.mjs', "import 'ext-pkg/src/noext'\n")
    r = run('check-imports.mjs', ['--root', P('p10'), '--out', P('out/ci10.json')])
    let c10 = fs.existsSync(P('out/ci10.json')) ? rj('out/ci10.json') : { specs: [] }
    let s10 = c10.specs[0] || {}
    ok('F22 省略副檔名而補得到檔者歸 browser 並附靜態檢查,不執行、不計為失敗', r.status === 0 && s10.category === 'browser' && /省略副檔名/.test(s10.reason) && s10.reason.includes('src/noext.mjs') && (s10.static || {}).files === 2 && !fs.existsSync(P('p10/node_modules/ext-pkg/src/ran.marker')), `${r.status} ${r.out}`)
    w('p10/src/main.mjs', "import 'ext-pkg/src/none'\nimport 'ext-pkg/src/lack'\n")
    r = run('check-imports.mjs', ['--root', P('p10'), '--out', P('out/ci10b.json')])
    let c10b = fs.existsSync(P('out/ci10b.json')) ? rj('out/ci10b.json') : { specs: [] }
    let cat10 = (spec) => (c10b.specs.find((x) => x.spec === spec) || {}).category
    ok('F23 反例: 補副檔名仍找不到者為 fail; 補得到而缺相依者為 browser-missing', r.status === 1 && cat10('ext-pkg/src/none') === 'fail' && cat10('ext-pkg/src/lack') === 'browser-missing', `${r.status} ${r.out}`)

    r = run('check-imports.mjs', ['--bogus'])
    ok('F17 反例: 不認得之參數 -> 印用法、離開碼 2', r.status === 2 && hasUsage(r), `${r.status}`)
    r = run('check-imports.mjs', ['--help'])
    ok('F17 反例: --help 亦只印用法、離開碼 2', r.status === 2 && hasUsage(r), `${r.status}`)
    r = run('check-imports.mjs', ['some-specifier'])
    ok('F18 反例: 位置參數(把 specifier 放命令列)不被接受 -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('check-imports.mjs', ['--root', P('empty')])
    ok('F19 反例: 專案根無 package.json -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('check-imports.mjs', ['--root', P(proj), '--timeout-ms', '10'])
    ok('F20 反例: --timeout-ms 過小 -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('check-imports.mjs', ['--root', P(proj), '--before', P('p6/package.json')])
    ok('F21 反例: --before 非快照 JSON -> 離開碼 2', r.status === 2, `${r.status}`)

    //---- G. old-set-hook.mjs: 舊版以封閉集整組替換之解析掛鉤 ----
    //使用端(新版組): kutil 2(無 fnOld)、calc 2(用 fnNew)、kother; CJS 之 calc-cjs 2
    //舊夾(整組): calc 1 連同其當期之 kutil 1; calc 1 另匯入 kother(舊夾內無 -> 須自使用端之根解析)
    //舊夾之上層(他專案)另有 kother 9.9.9 與 kother-cjs 9.9.9: 向上找到即錯
    let gm = (dir, name, ver, file, text, cjs = false) => {
        wj(`${dir}/${name}/package.json`, cjs ? { name, version: ver, main: 'index.js' } : { name, version: ver, type: 'module', main: 'index.mjs' })
        w(`${dir}/${name}/${file}`, text)
    }
    let cn = 'g/consumer/node_modules'
    gm(cn, 'kutil', '2.0.0', 'index.mjs', "export function fnNew(x){ return x * 10 }\nexport let ver = 'u2'\n")
    gm(cn, 'calc', '2.0.0', 'index.mjs', "import { fnNew, ver } from 'kutil'\nexport function calc(x){ return fnNew(x) + 1 }\nexport let info = 'calc2+' + ver\n")
    gm(cn, 'kother', '1.0.0', 'index.mjs', "export let o = 'o-root'\n")
    gm(cn, 'calc-cjs', '2.0.0', 'index.js', "module.exports = { info: 'cjs2' }\n", true)
    gm(cn, 'kother-cjs', '1.0.0', 'index.js', "module.exports = { o: 'co-root' }\n", true)
    wj('g/consumer/package.json', { name: 'g-consumer', version: '1.0.0', type: 'module' })
    w('g/consumer/main.mjs', "import { calc, info } from 'calc'\nimport { createRequire } from 'node:module'\nlet require = createRequire(import.meta.url)\nconsole.log('OUT ' + JSON.stringify({ info, r: calc(3), cjs: require('calc-cjs').info }))\n")
    let on = 'g/old/node_modules'
    gm(on, 'kutil', '1.0.0', 'index.mjs', "export function fnOld(x){ return x * 100 }\nexport let ver = 'u1'\n")
    gm(on, 'calc', '1.0.0', 'index.mjs', "import { fnOld, ver } from 'kutil'\nimport { o } from 'kother'\nexport function calc(x){ return fnOld(x) + 1 }\nexport let info = 'calc1+' + ver + '+' + o\n")
    gm(on, 'calc-cjs', '1.0.0', 'index.js', "module.exports = { info: 'cjs1+' + require('kother-cjs').o }\n", true)
    gm('g/node_modules', 'kother', '9.9.9', 'index.mjs', "export let o = 'o-WRONG-upper'\n")
    gm('g/node_modules', 'kother-cjs', '9.9.9', 'index.js', "module.exports = { o: 'co-WRONG-upper' }\n", true)
    gm('g/mix/node_modules', 'calc', '1.0.0', 'index.mjs', fs.readFileSync(P(`${on}/calc/index.mjs`), 'utf8'))
    let hookUrl = pathToFileURL(path.join(here, 'old-set-hook.mjs')).href
    let runHook = (env, withHook = true, mainRel = 'g/consumer/main.mjs', cwdRel = 'g/consumer') => {
        let e = { ...process.env, ...env }
        let args = withHook ? ['--import', hookUrl, P(mainRel)] : [P(mainRel)]
        let rr = spawnSync(process.execPath, args, { cwd: P(cwdRel), encoding: 'utf8', windowsHide: true, timeout: 60000, env: e })
        let out = String(rr.stdout || '')
        let line = out.split('\n').find((l) => l.startsWith('OUT ')) || ''
        return { status: rr.status, res: line ? JSON.parse(line.slice(4)) : null, err: String(rr.stderr || '') }
    }
    let g0 = runHook({}, false)
    ok('G1 對照: 無掛鉤 -> 新版組(calc2+u2, 31, cjs2)', g0.status === 0 && g0.res && g0.res.info === 'calc2+u2' && g0.res.r === 31 && g0.res.cjs === 'cjs2', JSON.stringify(g0))
    let g1 = runHook({ UPKS_OLD_DIR: P('g/old'), UPKS_OLD_NAMES: 'calc,calc-cjs', UPKS_ROOT: P('g/consumer') })
    ok('G2 正例: 整組導向舊夾 -> import 與 require 皆為舊版且其相依取舊夾之當期版', g1.status === 0 && g1.res && g1.res.r === 301 && g1.res.info.startsWith('calc1+u1+') && g1.res.cjs.startsWith('cjs1+'), JSON.stringify(g1))
    ok('G3 正例: 舊夾內沒有之相依自使用端之根解析,不向上找到他專案之 node_modules', g1.res && g1.res.info === 'calc1+u1+o-root' && g1.res.cjs === 'cjs1+co-root', JSON.stringify(g1.res))
    ok('G4 正例: stderr 記實際載入之版本(讀解析後之 package.json)', /\[old-set-hook\] calc 1\.0\.0 /.test(g1.err) && /\[old-set-hook\] calc-cjs 1\.0\.0 /.test(g1.err), g1.err)
    let g5 = runHook({ UPKS_OLD_DIR: P('g/mix'), UPKS_OLD_NAMES: 'calc', UPKS_ROOT: P('g/consumer') })
    ok('G5 偵測到: 只換一個套件(舊 calc 配新 kutil)-> 載入即失敗', g5.status !== 0 && /does not provide an export named 'fnOld'/.test(g5.err), `${g5.status} ${g5.err}`)
    let g6 = runHook({ UPKS_OLD_DIR: '', UPKS_OLD_NAMES: '' })
    ok('G6 反例: 未給 UPKS_OLD_DIR/UPKS_OLD_NAMES -> 拒絕執行', g6.status !== 0 && g6.res === null && /UPKS_OLD_DIR/.test(g6.err), `${g6.status} ${g6.err}`)

    //驅動腳本不在使用端之樹下: 其自己之樹有同名套件(替身 9.0.0),未經掛鉤之新版組靜默載入替身
    w('g/driver/main.mjs', fs.readFileSync(P('g/consumer/main.mjs'), 'utf8'))
    gm('g/driver/node_modules', 'calc', '9.0.0', 'index.mjs', "export function calc(x){ return -1 }\nexport let info = 'calc-DECOY'\n")
    gm('g/driver/node_modules', 'calc-cjs', '9.0.0', 'index.js', "module.exports = { info: 'cjs-DECOY' }\n", true)
    let g7 = runHook({}, false, 'g/driver/main.mjs', 'g/driver')
    ok('G7 對照(修前之風險): 驅動腳本在使用端之樹外且新版組不經掛鉤 -> 靜默載入驅動腳本自己之樹內之同名替身,無任何報錯', g7.status === 0 && g7.res && g7.res.info === 'calc-DECOY' && g7.res.cjs === 'cjs-DECOY', JSON.stringify(g7))
    let g8 = runHook({ UPKS_OLD_DIR: P('g/consumer'), UPKS_OLD_NAMES: 'calc,calc-cjs', UPKS_ROOT: P('g/consumer') }, true, 'g/driver/main.mjs', 'g/driver')
    ok('G8 正例: 新版組亦經掛鉤(UPKS_OLD_DIR 指使用端之根)-> import 與 require 皆為使用端之版本,不載入替身', g8.status === 0 && g8.res && g8.res.info === 'calc2+u2' && g8.res.r === 31 && g8.res.cjs === 'cjs2', JSON.stringify(g8))
    let seen = (err, name) => (err.split('\n').find((l) => l.startsWith(`[old-set-hook] ${name} `)) || '').replace(/\\/g, '/')
    ok('G9 正例: stderr 之行載明實際載入之版本與路徑(在使用端之 node_modules 下,不在驅動腳本之樹)',
        /^\[old-set-hook\] calc 2\.0\.0 .*\/g\/consumer\/node_modules\/calc\/package\.json$/.test(seen(g8.err, 'calc')) && /^\[old-set-hook\] calc-cjs 2\.0\.0 .*\/g\/consumer\/node_modules\/calc-cjs\/package\.json$/.test(seen(g8.err, 'calc-cjs')) && !g8.err.includes('DECOY') && !/\/g\/driver\/node_modules\//.test(g8.err.replace(/\\/g, '/')), g8.err)
    let g10 = runHook({ UPKS_OLD_DIR: P('g/consumer'), UPKS_OLD_NAMES: 'calc,calc-cjs,kutil', UPKS_ROOT: P('g/consumer') }, true, 'g/driver/main.mjs', 'g/driver')
    ok('G10 只被其他套件匯入、列於 UPKS_OLD_NAMES 者(kutil 經 calc 匯入)亦於 stderr 記版本與路徑', /^\[old-set-hook\] kutil 2\.0\.0 .*\/g\/consumer\/node_modules\/kutil\/package\.json$/.test(seen(g10.err, 'kutil')), g10.err)
    let g11 = runHook({ UPKS_OLD_DIR: P('g/old'), UPKS_OLD_NAMES: 'calc,calc-cjs', UPKS_ROOT: P('g/consumer') }, true, 'g/driver/main.mjs', 'g/driver')
    ok('G11 同一驅動腳本(樹外)舊版組與新版組之 stderr 路徑相異: 舊版組之路徑在舊夾下,版本為舊版', g11.status === 0 && g11.res && g11.res.info === 'calc1+u1+o-root' && /^\[old-set-hook\] calc 1\.0\.0 .*\/g\/old\/node_modules\/calc\/package\.json$/.test(seen(g11.err, 'calc')), JSON.stringify(g11))

    //---- H. compare-closure.mjs(--graph-entry 載入圖: 打包器自專案入口深層匯入他套件 src) ----
    //w-ui 之進入點為打包檔(不匯入 wsemi),其 src/x.mjs 匯入 wsemi; 專案入口深層匯入 w-ui/src/x.mjs
    //預設判定(只看進入點閉包)標 w-ui 為「否」; 載入圖須標為「是」。修前(無此選項)之腳本對本組之 H2 起各案皆不成立。
    let dsRe = (code) => dynamicSites(tokenize(code)).map((d) => d.kind)
    ok('H0 單元: dynamicSites 抓非字面之 import()/require()/require.context/import.meta.glob,不抓字面者與註解字串內者',
        sortedEq(dsRe("let a = await import(name)\nlet b = require(p)\nlet c = require.context('.', true)\nlet d = import.meta.glob('./*.js')\n"), ['dynamic-import', 'dynamic-require', 'context', 'context'])
        && dsRe("import('./a.mjs')\nrequire('b')\nimport.meta.url\nobj.require(x)\n// import(zz)\nlet s = 'require(zz)'\n").length === 0,
        JSON.stringify(dsRe("let a = await import(name)\nlet b = require(p)\nlet c = require.context('.', true)\nlet d = import.meta.glob('./*.js')\n")))
    wj('h1/package.json', { name: 'h1', type: 'module', dependencies: { 'w-ui': '^1.0.0', 'w-direct': '^1.0.0', 'w-idle': '^1.0.0', 'w-cond': '^1.0.0', wsemi: '^2.0.0' } })
    pkg('h1', 'wsemi', { name: 'wsemi', version: '2.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': 'export let fn = 2\n' })
    pkg('h1', 'w-ui', { name: 'w-ui', version: '1.0.0', type: 'module', main: 'dist/w-ui.mjs', dependencies: { wsemi: '^2.0.0' } }, {
        'dist/w-ui.mjs': "export default 'bundled'\n",
        'src/x.mjs': "import { fn } from 'wsemi'\nexport let x = fn\n",
    })
    pkg('h1', 'w-direct', { name: 'w-direct', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { wsemi: '^2.0.0' } }, { 'index.mjs': "import { fn } from 'wsemi'\nexport default fn\n" })
    pkg('h1', 'w-idle', { name: 'w-idle', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { wsemi: '^2.0.0' } }, { 'index.mjs': "import { fn } from 'wsemi'\nexport default fn\n" })
    pkg('h1', 'w-cond', { name: 'w-cond', version: '1.0.0', exports: { '.': { import: './esm.mjs', require: './cjs.cjs' } }, dependencies: { wsemi: '^2.0.0' } }, {
        'esm.mjs': "export default 'esm-no-dep'\n",
        'cjs.cjs': "module.exports = require('wsemi')\n",
    })
    w('h1/src/main.mjs', "import ui from 'w-ui'\nimport { x } from 'w-ui/src/x.mjs'\nimport d from 'w-direct'\nimport c from 'w-cond'\nexport default [ui, x, d, c]\n")
    w('h1/src/lib/a.mjs', 'export default 1\n')
    w('h1/src/dyn.mjs', "import { x } from 'w-ui/src/x.mjs'\nimport a from '@/lib/a.mjs'\nlet n = 'w-' + 'idle'\nlet m = await import(n)\nexport default [x, a, m]\n")
    wj('out/snap-h1.json', { installed: true, ownInstalled: { 'node_modules/wsemi': '1.0.0', 'node_modules/w-ui': '1.0.0', 'node_modules/w-direct': '1.0.0', 'node_modules/w-idle': '1.0.0', 'node_modules/w-cond': '1.0.0' }, topLevel: {} })
    let hBase = ['--before', P('out/snap-h1.json'), '--root', P('h1')]
    let consumerLine = (out, name) => out.split('\n').find((l) => l.includes(`使用端: ${name}@`)) || ''
    r = run('compare-closure.mjs', hBase)
    ok('H1 對照(預設,不給 --graph-entry): w-ui 之進入點閉包判「否」,輸出載明此判定只就進入點',
        r.status === 0 && /進入點閉包匯入該相依: 否/.test(consumerLine(r.out, 'w-ui')) && /只就各套件之進入點展開相對 import/.test(r.out) && !/載入圖/.test(consumerLine(r.out, 'w-ui')), r.out)
    r = run('compare-closure.mjs', [...hBase, '--graph-entry', 'src/main.mjs', '--out', P('out/cmp-h1.json')])
    ok('H2 偵測到: 載入圖判 w-ui(深層匯入其 src 者)為「到達並匯入該相依」,且預設判定仍為否(兩者並列)',
        r.status === 0 && /載入圖: 到達並匯入該相依\(是\)/.test(consumerLine(r.out, 'w-ui')) && /進入點閉包匯入該相依: 否/.test(consumerLine(r.out, 'w-ui')), r.out)
    ok('H3 載入圖: 直接匯入者為是; 專案不載入者為「未到達」; 條件匯入取聯集(w-cond 僅 require 分支匯入 wsemi 仍為是)',
        /載入圖: 到達並匯入該相依\(是\)/.test(consumerLine(r.out, 'w-direct')) && /載入圖: 未到達該使用端/.test(consumerLine(r.out, 'w-idle')) && /載入圖: 到達並匯入該相依\(是\)/.test(consumerLine(r.out, 'w-cond')), r.out)
    ok('H4 變更套件列出載入圖內之檔數與自外部匯入者', /載入圖\(自 --graph-entry\): 是\(圖內 1 檔; 自外部匯入者 [^)]*node_modules\/w-ui\/src\/x\.mjs/.test(r.out) && /node_modules\/w-direct\/index\.mjs/.test(r.out) && /node_modules\/w-cond\/cjs\.cjs/.test(r.out), r.out)
    ok('H5 乾淨入口: 解析不了 0 筆,未截斷,末行 GRAPH 統計', /GRAPH files=\d+ unresolved=0 truncated=no/.test(r.out), r.out)
    let hj = r.status === 0 ? rj('out/cmp-h1.json') : { graph: null }
    ok('H6 --out 含 graph(entries、files、unresolved、ambiguous),條件匯入有多個候選者被記錄', !!hj.graph && hj.graph.entries[0] === 'src/main.mjs' && hj.graph.unresolved.length === 0 && hj.graph.ambiguous.some((x) => x.pkg === 'node_modules/w-cond' && x.targets.length === 2), JSON.stringify(hj.graph))
    r = run('compare-closure.mjs', [...hBase, '--graph-entry', 'src/dyn.mjs', '--out', P('out/cmp-h2.json')])
    let hj2 = r.status === 0 ? rj('out/cmp-h2.json') : { graph: { unresolved: [] } }
    let unr = hj2.graph.unresolved
    ok('H7 偵測到: 非字面 import() 與未知別名各被逐筆列出(stdout 與 --out 皆有),不靜默略過',
        r.status === 0 && /未解析\[dynamic-import\] import\(n\)/.test(r.out) && /未解析\[alias\] @\/lib\/a\.mjs/.test(r.out) && unr.some((u) => u.kind === 'dynamic-import' && u.from === 'src/dyn.mjs' && u.line === 4) && unr.some((u) => u.kind === 'alias' && u.spec === '@/lib/a.mjs'), r.out)
    ok('H8 有未解析時,「未到達」不得據以判定不載入: 改寫為「未見到達」並附未解析筆數之限定語,不再寫「此入口不載入它」', /載入圖: 未見到達該使用端\(但有 2 項未解析,不能據以判定不載入\)/.test(consumerLine(r.out, 'w-idle')) && !/此入口不載入它/.test(consumerLine(r.out, 'w-idle')), consumerLine(r.out, 'w-idle'))
    r = run('compare-closure.mjs', [...hBase, '--graph-entry', 'src/dyn.mjs', '--alias', '@=src', '--out', P('out/cmp-h3.json')])
    let unr3 = r.status === 0 ? rj('out/cmp-h3.json').graph.unresolved : []
    ok('H9 --alias 後,別名解析成功而只剩非字面 import() 一筆', r.status === 0 && unr3.length === 1 && unr3[0].kind === 'dynamic-import', r.out)
    r = run('compare-closure.mjs', [...hBase, '--graph-entry', 'src/main.mjs', '--max-files', '1'])
    ok('H10 偵測到: 載入圖達 --max-files 上限 -> 明示截斷,且「未到達」附截斷之限定語', r.status === 0 && /截斷 是\(達 --max-files 1\)/.test(r.out) && /載入圖被截斷/.test(consumerLine(r.out, 'w-ui')), r.out)
    r = run('compare-closure.mjs', [...hBase, '--graph-entry', 'src/nope.mjs'])
    ok('H11 反例: --graph-entry 入口檔不存在 -> 離開碼 1', r.status === 1, `${r.status} ${r.out}`)
    r = run('compare-closure.mjs', [...hBase, '--alias', '@=src'])
    ok('H12 反例: --alias 缺 --graph-entry -> 離開碼 2', r.status === 2 && hasUsage(r), `${r.status}`)
    r = run('compare-closure.mjs', [...hBase, '--graph-entry', 'src/main.mjs', '--alias', 'noequal'])
    ok('H13 反例: --alias 格式錯誤 -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('compare-closure.mjs', [...hBase, '--graph-entry', 'src/main.mjs', '--max-files', '0'])
    ok('H14 反例: --max-files 非正整數 -> 離開碼 2', r.status === 2, `${r.status}`)
    //閉包比對(--old-dir)與載入圖併用: wsemi 之 src/deep.mjs 只經他自有套件(w-mid)之深層匯入到達, 不在 wsemi 進入點、專案深層匯入之內
    //src/unused.mjs 未被載入, 不得併入; src/deep.mjs 匯入之巢狀 node_modules 內套件(knest)在載入圖內, 亦不得併入
    //w-gone 深層匯入三者: src/gone.mjs(舊版有、新版無)、src/noext(不帶副檔名; 舊版 src/noext.mjs 另相對匯入 noext-dep.mjs, 兩檔新版皆無)、src/never.mjs(新舊皆無)
    //w-nest 用自身之巢狀 wsemi, 其深層匯入 src/nest.mjs 只有頂層舊版有
    wj('h2/package.json', { name: 'h2', type: 'module', dependencies: { 'w-mid': '^1.0.0', 'w-gone': '^1.0.0', 'w-nest': '^1.0.0', wsemi: '^2.0.0' } })
    pkg('h2', 'wsemi', { name: 'wsemi', version: '2.0.0', type: 'module', main: 'index.mjs' }, {
        'index.mjs': 'export let fn = 2\n',
        'src/deep.mjs': "import k from 'knest'\nexport let deep = 2 + k\n",
        'src/unused.mjs': 'export let u = 2\n',
    })
    pkg('h2', 'wsemi/node_modules/knest', { name: 'knest', version: '1.0.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': 'export default 0\n' })
    pkg('h2', 'w-mid', { name: 'w-mid', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { wsemi: '^2.0.0' } }, { 'index.mjs': "import { deep } from 'wsemi/src/deep.mjs'\nexport default deep\n" })
    pkg('h2', 'w-gone', { name: 'w-gone', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { wsemi: '^2.0.0' } }, { 'index.mjs': "import { gone } from 'wsemi/src/gone.mjs'\nimport 'wsemi/src/never.mjs'\nimport 'wsemi/src/noext'\nexport default gone\n" })
    pkg('h2', 'w-nest', { name: 'w-nest', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { wsemi: '^1.0.0' } }, { 'index.mjs': "import 'wsemi/src/nest.mjs'\nexport default 1\n" })
    pkg('h2', 'w-nest/node_modules/wsemi', { name: 'wsemi', version: '1.5.0', type: 'module', main: 'index.mjs' }, { 'index.mjs': 'export let fn = 1\n' })
    w('h2/src/nest.mjs', "import n from 'w-nest'\nexport default n\n")
    w('h2/src/main.mjs', "import m from 'w-mid'\nimport { fn } from 'wsemi'\nexport default [m, fn]\n")
    w('h2/src/dyn.mjs', "import m from 'w-mid'\nlet n = 'x'\nlet z = await import(n)\nexport default [m, z]\n")
    w('h2/src/gone.mjs', "import g from 'w-gone'\nexport default g\n")
    wj('h2old/package/package.json', { name: 'wsemi', version: '1.0.0', type: 'module', main: 'index.mjs' })
    w('h2old/package/index.mjs', 'export let fn = 2\n')
    w('h2old/package/src/deep.mjs', 'export let deep = 1\n')
    w('h2old/package/src/unused.mjs', 'export let u = 1\n')
    w('h2old/package/src/gone.mjs', 'export let gone = 1\n')
    w('h2old/package/src/noext.mjs', "import './noext-dep.mjs'\nexport let n = 1\n")
    w('h2old/package/src/noext-dep.mjs', 'export let d = 1\n')
    w('h2old/package/src/nest.mjs', 'export let t = 1\n')
    wj('out/snap-h2.json', { installed: true, ownInstalled: { 'node_modules/wsemi': '1.0.0', 'node_modules/w-mid': '1.0.0', 'node_modules/w-gone': '1.0.0', 'node_modules/w-nest': '1.0.0' }, topLevel: {} })
    let h2Base = ['--before', P('out/snap-h2.json'), '--root', P('h2'), '--old-dir', P('h2old'), '--pkg', 'wsemi']
    let closureOut = (name, extra) => {
        let rr = run('compare-closure.mjs', [...h2Base, ...extra, '--out', P(`out/${name}.json`)])
        let cd = rr.status === 0 ? rj(`out/${name}.json`).closureDiff : { entries: [], files: {} }
        return { out: rr.out, cd, keys: Object.keys(cd.files) }
    }
    let h15 = closureOut('cmp-h15', [])
    ok('H15 對照(不給 --graph-entry): 閉包入口只有進入點, 經他套件深層匯入之 src/deep.mjs 不在比對內, 入口列之文字不變',
        sortedEq(h15.cd.entries, ['index.mjs']) && sortedEq(h15.keys, ['index.mjs']) && /入口 1 個: index\.mjs/.test(h15.out) && !/自載入圖併入/.test(h15.out), h15.out)
    let h16 = closureOut('cmp-h16', ['--graph-entry', 'src/main.mjs'])
    ok('H16 偵測到: 給 --graph-entry 時, 載入圖到達之 src/deep.mjs 併入入口並判為有程式改動; 未載入之 src/unused.mjs 與巢狀 node_modules 內之檔不併入',
        sortedEq(h16.cd.entries, ['index.mjs', 'src/deep.mjs']) && sortedEq(h16.keys, ['index.mjs', 'src/deep.mjs']) && h16.cd.files['src/deep.mjs'].status === 'code-changed'
        && /CLOSURE-DIFF same=1 comment-only=0 code-changed=1 added=0 removed=0/.test(h16.out), h16.out)
    let h17 = closureOut('cmp-h17', ['--graph-entry', 'src/dyn.mjs'])
    ok('H17 入口列寫明自載入圖併入之數; 載入圖有未解析時附「入口可能不全」(且仍併入已到達者), 無未解析者不附',
        /入口 2 個\(其中自載入圖併入 1 個\): /.test(h16.out) && /入口 2 個\(其中自載入圖併入 1 個,載入圖有未解析或截斷,入口可能不全\): /.test(h17.out) && /code-changed=1 /.test(h17.out), h17.out)
    let h18 = closureOut('cmp-h18', ['--graph-entry', 'src/main.mjs', '--entry', 'src/deep'])
    ok('H18 去重依實際檔: 既有入口之寫法不帶副檔名(--entry src/deep)時, 載入圖到達之同一檔不重複併入、不重複計數',
        sortedEq(h18.cd.entries, ['index.mjs', 'src/deep']) && /入口 2 個\(其中自載入圖併入 0 個\): /.test(h18.out) && /code-changed=1 /.test(h18.out), h18.out)
    let h19 = closureOut('cmp-h19', ['--graph-entry', 'src/gone.mjs'])
    let removed = (h, rel) => !!h.cd.files[rel] && h.cd.files[rel].status === 'removed'
    ok('H19 偵測到: 他套件深層匯入而新版已移除之檔併入入口並列為「移除」, 入口列另計併入數, 仍列於未解析',
        removed(h19, 'src/gone.mjs') && /入口 3 個\(其中自載入圖併入 0 個、併入新版已無之深層匯入 2 個,載入圖有未解析或截斷,入口可能不全\): /.test(h19.out)
        && /移除 \(3\):/.test(h19.out) && /removed=3\b/.test(h19.out) && /未解析\[bare\] wsemi\/src\/gone\.mjs/.test(h19.out), h19.out)
    ok('H20 併入者作入口展開舊版之相對 import: 不帶副檔名之深層匯入以舊版實際檔列入口, 其相依之已移除檔一併列為「移除」',
        sortedEq(h19.cd.entries, ['index.mjs', 'src/gone.mjs', 'src/noext.mjs']) && removed(h19, 'src/noext.mjs') && removed(h19, 'src/noext-dep.mjs'), h19.out)
    let h21 = closureOut('cmp-h21', ['--graph-entry', 'src/nest.mjs'])
    ok('H21 對照: 舊版亦無之深層匯入只列未解析; 指向巢狀副本者不併入(即使頂層舊版有同名檔)',
        !h19.cd.files['src/never.mjs'] && !h19.cd.entries.includes('src/never.mjs') && /未解析\[bare\] wsemi\/src\/never\.mjs/.test(h19.out)
        && sortedEq(h21.cd.entries, ['index.mjs']) && sortedEq(h21.keys, ['index.mjs']) && /未解析\[bare\] wsemi\/src\/nest\.mjs/.test(h21.out) && !/併入新版已無/.test(h21.out), h21.out)
    let h22 = closureOut('cmp-h22', ['--graph-entry', 'src/gone.mjs', '--entry', 'src/gone'])
    ok('H22 去重: 已由 --entry(不帶副檔名)列入之已移除檔不重複併入、不重複計數',
        sortedEq(h22.cd.entries, ['index.mjs', 'src/gone', 'src/noext.mjs']) && removed(h22, 'src/gone.mjs') && /併入新版已無之深層匯入 1 個/.test(h22.out), h22.out)
    //新版加 exports 而不匯出子路徑: 檔已不存在者列「移除」; 檔仍在者非移除, 列「無法對應檔案之深層匯入」
    //w-use 深層匯入: drop(舊有新無)、kept(新舊皆有)、added(僅新版有)、both(專案亦匯入)、never(新舊皆無)、moved(exports 有匯出而目標檔不存在)
    wj('h3/package.json', { name: 'h3', type: 'module', dependencies: { 'w-use': '^1.0.0', wsemi: '^2.0.0' } })
    pkg('h3', 'wsemi', { name: 'wsemi', version: '2.0.0', type: 'module', exports: { '.': './index.mjs', './src/moved.mjs': './dist/moved.mjs' } }, { 'index.mjs': 'export let fn = 2\n', 'src/kept.mjs': 'export let k = 2\n', 'src/added.mjs': 'export let a = 2\n', 'src/both.mjs': 'export let b = 2\n', 'src/moved.mjs': 'export let m = 2\n' })
    pkg('h3', 'w-use', { name: 'w-use', version: '1.0.0', type: 'module', main: 'index.mjs', dependencies: { wsemi: '^2.0.0' } }, { 'index.mjs': "import 'wsemi/src/drop.mjs'\nimport 'wsemi/src/kept.mjs'\nimport 'wsemi/src/added.mjs'\nimport 'wsemi/src/both.mjs'\nimport 'wsemi/src/never.mjs'\nimport 'wsemi/src/moved.mjs'\nexport default 1\n" })
    w('h3/src/main.mjs', "import u from 'w-use'\nimport 'wsemi/src/both.mjs'\nexport default u\n")
    w('h3old/package/src/both.mjs', 'export let b = 1\n')
    w('h3old/package/src/moved.mjs', 'export let m = 1\n')
    wj('h3old/package/package.json', { name: 'wsemi', version: '1.0.0', type: 'module', main: 'index.mjs' })
    w('h3old/package/index.mjs', 'export let fn = 2\n')
    w('h3old/package/src/drop.mjs', 'export let d = 1\n')
    w('h3old/package/src/kept.mjs', 'export let k = 1\n')
    wj('out/snap-h3.json', { installed: true, ownInstalled: { 'node_modules/wsemi': '1.0.0', 'node_modules/w-use': '1.0.0' }, topLevel: {} })
    let h23r = run('compare-closure.mjs', ['--before', P('out/snap-h3.json'), '--root', P('h3'), '--old-dir', P('h3old'), '--pkg', 'wsemi', '--graph-entry', 'src/main.mjs', '--out', P('out/cmp-h23.json')])
    let h23 = { out: h23r.out, cd: h23r.status === 0 ? rj('out/cmp-h23.json').closureDiff : { entries: [], files: {} } }
    ok('H23 新版 exports 不匯出子路徑: 檔已移除者列「移除」, 檔仍在者不列移除(仍列於未解析)',
        removed(h23, 'src/drop.mjs') && !h23.cd.files['src/kept.mjs'] && /未解析\[bare\] wsemi\/src\/kept\.mjs/.test(h23.out) && /併入新版已無之深層匯入 1 個/.test(h23.out), h23.out)
    ok('H24 他套件深層匯入之子路徑新版仍有檔而 exports 不匯出者, 列「無法對應檔案之深層匯入」(與專案之同類匯入併列、不重複); 已移除者、新舊皆無者、exports 有匯出而目標檔不存在者不列',
        sortedEq(h23.cd.unresolvedDeep || [], ['wsemi/src/added.mjs', 'wsemi/src/both.mjs', 'wsemi/src/kept.mjs'])
        && /無法對應檔案之深層匯入 \[[^\]]*wsemi\/src\/kept\.mjs/.test(h23.out), `${JSON.stringify(h23.cd.unresolvedDeep)} ${h23.out}`)

    //---- I. diff-outputs.mjs(新舊兩組輸出之兩階段比對; 以「只換一個套件」之混搭組驗鑑別力) ----
    //驅動腳本在使用端之樹外(其自己之樹有替身); 新版組、舊版組、混搭組皆經 old-set-hook,混搭組 = 只把 kround 換回舊版、kfmt 仍為新版
    //預期(8 個輸入 x 3 類鍵 = 24 鍵): 新 vs 混搭 相異 12(round 6、both 6; fmt 0); 新 vs 舊 相異 22; 舊 vs 混搭 相異 16
    gm('i/consumer/node_modules', 'kround', '2.0.0', 'index.mjs', 'export let round = (x) => Math.round(x * 10) / 10\n')
    gm('i/consumer/node_modules', 'kfmt', '2.0.0', 'index.mjs', "export let fmt = (n) => 'V' + n\n")
    gm('i/old/node_modules', 'kround', '1.0.0', 'index.mjs', 'export let round = (x) => Math.round(x)\n')
    gm('i/old/node_modules', 'kfmt', '1.0.0', 'index.mjs', "export let fmt = (n) => 'v' + n\n")
    gm('i/mix/node_modules', 'kround', '1.0.0', 'index.mjs', 'export let round = (x) => Math.round(x)\n')
    gm('i/mix/node_modules', 'kfmt', '2.0.0', 'index.mjs', "export let fmt = (n) => 'V' + n\n")
    gm('i/driver/node_modules', 'kround', '9.0.0', 'index.mjs', 'export let round = () => -999\n')
    gm('i/driver/node_modules', 'kfmt', '9.0.0', 'index.mjs', "export let fmt = (n) => 'DECOY' + n\n")
    wj('i/consumer/package.json', { name: 'i-consumer', version: '1.0.0', type: 'module' })
    w('i/driver/main.mjs', [
        "import { round } from 'kround'",
        "import { fmt } from 'kfmt'",
        'let xs = [0.04, 0.26, 1.5, 2.34, 3, 7.77, 10.07, 100.49]',
        'for (let x of xs) {',
        "    console.log('REC ' + JSON.stringify({ key: 'round:' + x, out: { r: round(x) } }))",
        "    console.log('REC ' + JSON.stringify({ key: 'fmt:' + x, out: { s: fmt(x) } }))",
        "    console.log('REC ' + JSON.stringify({ key: 'both:' + x, out: { s: fmt(round(x)), r: round(x) } }))",
        '}',
        '',
    ].join('\n'))
    let runDriver = (env, withHook = true) => {
        let args = withHook ? ['--import', hookUrl, P('i/driver/main.mjs')] : [P('i/driver/main.mjs')]
        let rr = spawnSync(process.execPath, args, { cwd: P('i/driver'), encoding: 'utf8', windowsHide: true, timeout: 60000, env: { ...process.env, ...env } })
        return { status: rr.status, recs: String(rr.stdout || '').split('\n').filter((l) => l.startsWith('REC ')).map((l) => l.slice(4)), err: String(rr.stderr || '') }
    }
    let setEnv = (dir) => ({ UPKS_OLD_DIR: P(dir), UPKS_OLD_NAMES: 'kround,kfmt', UPKS_ROOT: P('i/consumer') })
    let putRecs = (rel, d) => w(rel, d.recs.join('\n') + '\n')
    let sum = (out) => (/DIFF-OUTPUTS keys=(\d+) same=(\d+) differ=(\d+) float-noise=(\d+) onlyA=(\d+) onlyB=(\d+) detail=(\d+)/.exec(out) || []).slice(1).map(Number).join(',')
    let dNew = runDriver(setEnv('i/consumer'))
    let dNew2 = runDriver(setEnv('i/consumer'))
    let dOld = runDriver(setEnv('i/old'))
    let dMix = runDriver(setEnv('i/mix'))
    let dDecoy = runDriver({}, false)
    for (let [rel, d] of [['out/i-new.jsonl', dNew], ['out/i-new2.jsonl', dNew2], ['out/i-old.jsonl', dOld], ['out/i-mix.jsonl', dMix], ['out/i-decoy.jsonl', dDecoy]]) {
        putRecs(rel, d)
    }
    let lineOfErr = (d, name) => (d.err.split('\n').find((l) => l.startsWith(`[old-set-hook] ${name} `)) || '').replace(/\\/g, '/')
    ok('I0 夾具: 三組各 24 筆; 新版組載入使用端之 kround、kfmt 2.0.0(路徑在使用端下),混搭組為 kround 1.0.0 + kfmt 2.0.0,未載入替身',
        [dNew, dOld, dMix].every((d) => d.status === 0 && d.recs.length === 24) && !dNew.recs.join('').includes('DECOY') && !dMix.recs.join('').includes('DECOY')
        && /kround 2\.0\.0 .*\/i\/consumer\/node_modules\/kround\/package\.json$/.test(lineOfErr(dNew, 'kround')) && /kfmt 2\.0\.0 .*\/i\/consumer\/node_modules\/kfmt\/package\.json$/.test(lineOfErr(dNew, 'kfmt'))
        && /kround 1\.0\.0 .*\/i\/mix\/node_modules\/kround\/package\.json$/.test(lineOfErr(dMix, 'kround')) && /kfmt 2\.0\.0 .*\/i\/mix\/node_modules\/kfmt\/package\.json$/.test(lineOfErr(dMix, 'kfmt')),
        JSON.stringify([dNew.status, dNew.recs.length, dMix.err]))
    r = run('diff-outputs.mjs', ['--a', P('out/i-new.jsonl'), '--b', P('out/i-new2.jsonl')])
    ok('I1 對照: 同一組跑兩次 -> 無相異(不誤報),末行 differ=0', r.status === 0 && sum(r.out) === '24,24,0,0,0,0,0', r.out)
    r = run('diff-outputs.mjs', ['--a', P('out/i-new.jsonl'), '--b', P('out/i-mix.jsonl'), '--out', P('out/i-d1.json')])
    let dj = r.status === 0 ? rj('out/i-d1.json') : { differ: [], paths: [] }
    let dkeys = dj.differ.map((x) => x.key)
    ok('I2 偵測到: 只換一個套件(kround 換回舊版)之混搭組 vs 新版組 -> 相異 12 鍵,全在 round 與 both 兩類,fmt 類 0(未過度報告)',
        sum(r.out) === '24,12,12,0,0,0,12' && dkeys.every((k) => !k.startsWith('fmt:')) && dkeys.filter((k) => k.startsWith('round:')).length === 6 && dkeys.filter((k) => k.startsWith('both:')).length === 6, r.out)
    let pth = (p) => (dj.paths.find((x) => x.path === p) || {}).keys
    ok('I3 階段二: 相異欄位路徑彙總正確(r 在 12 鍵、s 在 6 鍵相異),並列出兩邊之值', pth('r') === 12 && pth('s') === 6 && /r: A=0\.3 B=0/.test(r.out) && r.out.includes('相異鍵 both:0.26'), r.out)
    r = run('diff-outputs.mjs', ['--a', P('out/i-new.jsonl'), '--b', P('out/i-old.jsonl')])
    ok('I4 偵測到: 新版組 vs 舊版組(兩個套件皆換)-> 相異 22,相同 2(round:0.04、round:3)', sum(r.out) === '24,2,22,0,0,0,22', r.out)
    r = run('diff-outputs.mjs', ['--a', P('out/i-old.jsonl'), '--b', P('out/i-mix.jsonl')])
    ok('I5 偵測到: 舊版組 vs 混搭組 -> 相異 16(只有 kfmt 之差異: fmt 8 與 both 8,round 類 0)', sum(r.out) === '24,8,16,0,0,0,16', r.out)
    r = run('diff-outputs.mjs', ['--a', P('out/i-new.jsonl'), '--b', P('out/i-decoy.jsonl')])
    ok('I6 偵測到: 新版組 vs 驅動腳本不經掛鉤所載入之替身組 -> 全部 24 鍵相異(驅動腳本在使用端之樹外之風險可被比對發現)', sum(r.out) === '24,0,24,0,0,0,24', r.out)
    //微小變異: 只改一個數字 / 少一筆 / 多一筆
    let nlines = dNew.recs.slice()
    let at = nlines.findIndex((l) => JSON.parse(l).key === 'round:0.26')
    let o1 = JSON.parse(nlines[at])
    o1.out.r = 7
    nlines[at] = JSON.stringify(o1)
    w('out/i-m1.jsonl', nlines.join('\n') + '\n')
    r = run('diff-outputs.mjs', ['--a', P('out/i-new.jsonl'), '--b', P('out/i-m1.jsonl')])
    ok('I7 變異: 只改一個鍵之一個數字 -> 恰 1 鍵相異,指出 round:0.26 之 r', sum(r.out) === '24,23,1,0,0,0,1' && r.out.includes('相異鍵 round:0.26') && /r: A=0\.3 B=7/.test(r.out), r.out)
    w('out/i-m2.jsonl', dNew.recs.slice(1).join('\n') + '\n' + JSON.stringify({ key: 'extra:1', out: 1 }) + '\n')
    r = run('diff-outputs.mjs', ['--a', P('out/i-new.jsonl'), '--b', P('out/i-m2.jsonl')])
    ok('I8 變異: B 少一鍵、多一鍵 -> 只在 A 1、只在 B 1,並列出鍵名', sum(r.out) === '25,23,0,0,1,1,0' && r.out.includes('只在 A(前 1): round:0.04') && r.out.includes('只在 B(前 1): extra:1'), r.out)
    //正規化與浮點末位
    w('out/i-k1.jsonl', '{"key":"k","out":{"a":1,"b":{"x":[1,2],"y":null}}}\n{"meta":{"note":"x"}}\n')
    w('out/i-k2.jsonl', '{"out":{"b":{"y":null,"x":[1,2]},"a":1},"key":"k"}\n')
    r = run('diff-outputs.mjs', ['--a', P('out/i-k1.jsonl'), '--b', P('out/i-k2.jsonl')])
    ok('I9 正規化: 物件鍵之先後不同、meta 行不比對 -> 相同', sum(r.out) === '1,1,0,0,0,0,0', r.out)
    w('out/i-f1.jsonl', '{"key":"n","out":{"v":0.30000000000000004,"w":5}}\n{"key":"m","out":{"v":0.1,"w":1}}\n')
    w('out/i-f2.jsonl', '{"key":"n","out":{"v":0.3,"w":5}}\n{"key":"m","out":{"v":0.1000000001,"w":2}}\n')
    r = run('diff-outputs.mjs', ['--a', P('out/i-f1.jsonl'), '--b', P('out/i-f2.jsonl')])
    ok('I10 浮點末位: 只差末位者標「僅浮點末位」,混有實質差異者不標(m 之 v 差 1e-10 超過容許,w 為整數差)', sum(r.out) === '2,0,2,1,0,0,2' && /相異鍵 n\(僅浮點末位\)/.test(r.out) && /相異鍵 m: 2 欄/.test(r.out), r.out)
    //失敗與用法
    w('out/i-dup.jsonl', '{"key":"a","out":1}\n{"key":"a","out":2}\n')
    r = run('diff-outputs.mjs', ['--a', P('out/i-dup.jsonl'), '--b', P('out/i-k2.jsonl')])
    ok('I11 反例: 同檔鍵重複(會使後者被靜默忽略)-> 離開碼 1 並列出重複之鍵', r.status === 1 && r.out.includes('重複之鍵') && r.out.includes('a(第 1、2 行)'), `${r.status} ${r.out}`)
    w('out/i-bad.jsonl', '{"key":"a","out":1}\nnot json\n')
    r = run('diff-outputs.mjs', ['--a', P('out/i-bad.jsonl'), '--b', P('out/i-k2.jsonl')])
    ok('I12 反例: 某行非 JSON -> 離開碼 1 並指出行號', r.status === 1 && r.out.includes('第 2 行不是 JSON'), `${r.status} ${r.out}`)
    w('out/i-noout.jsonl', '{"key":"a"}\n')
    r = run('diff-outputs.mjs', ['--a', P('out/i-noout.jsonl'), '--b', P('out/i-k2.jsonl')])
    ok('I13 反例: 缺 out 之行 -> 離開碼 1', r.status === 1, `${r.status} ${r.out}`)
    r = run('diff-outputs.mjs', ['--a', P('out/nope.jsonl'), '--b', P('out/i-k2.jsonl')])
    ok('I14 反例: 找不到檔 -> 離開碼 1', r.status === 1, `${r.status} ${r.out}`)
    r = run('diff-outputs.mjs', ['--bogus'])
    ok('I15 反例: 不認得之參數 -> 印用法、離開碼 2', r.status === 2 && hasUsage(r), `${r.status}`)
    r = run('diff-outputs.mjs', ['--a', P('out/i-k1.jsonl')])
    ok('I16 反例: 缺 --b -> 離開碼 2', r.status === 2, `${r.status}`)
    r = run('diff-outputs.mjs', ['--a', P('out/i-k1.jsonl'), '--b', P('out/i-k2.jsonl'), '--show', '0'])
    ok('I17 反例: --show 非正整數 -> 離開碼 2', r.status === 2, `${r.status}`)
}

//---- 執行與清理 ----
let thrown = null
try {
    rmTree(base)
    main()
}
catch (e) {
    thrown = e
}
try {
    rmTree(base)
}
catch (e) {
    console.log(`WARN 夾具清理失敗: ${e.message}`)
}
if (thrown) {
    cases++
    fails++
    console.log(`FAIL 自驗腳本拋出例外: ${thrown && thrown.stack ? thrown.stack.split('\n').slice(0, 4).join(' | ') : thrown}`)
}
ok('Z 夾具已刪除', !fs.existsSync(base))
console.log(`RESULT cases=${cases} fail=${fails}`)
process.exitCode = fails > 0 ? 1 : 0
