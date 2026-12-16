//update-pks 內附腳本之自驗: 於 ./tmp/update-pks-selftest/(相對 process.cwd())建合成夾具,
//驗 snapshot.mjs、check-imports.mjs、compare-closure.mjs、old-set-hook.mjs 與 _lib.mjs 之正例與反例,結束刪除夾具。
//用法: node self-test.mjs (不接受任何參數); 末行 RESULT cases=N fail=M, fail>0 時離開碼 1。
//只用 node 內建模組; 不連網; 不執行安裝; 版控案例(--before-from-git)需本機有 git,無則略過並註明。
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tokenize, extractSpecs, cliReasons, classifySpec } from './_lib.mjs'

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
    let runHook = (env, withHook = true) => {
        let e = { ...process.env, ...env }
        let args = withHook ? ['--import', hookUrl, P('g/consumer/main.mjs')] : [P('g/consumer/main.mjs')]
        let rr = spawnSync(process.execPath, args, { cwd: P('g/consumer'), encoding: 'utf8', windowsHide: true, timeout: 60000, env: e })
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
