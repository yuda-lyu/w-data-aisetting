//verify-move.mjs 之離線測試: node tools/test-verify-move.mjs → 末行 RESULT cases=N fail=0
//每案於 ./tmp/test-verify-move/ 下以純 fs 自建夾具(含 CRLF 與 LF 混用、中文檔名、清單符號變化), 以子行程執行 tools/verify-move.mjs, 斷言離開碼與輸出; 結束時清除夾具
//斷言標籤: [B]＝基準(改前＝改後); [M]＝純搬移(換檔、增減清單符號、CRLF 轉 LF);
//          [X1]~[X3]＝三種變異自驗(X1 刪一行、X2 改一個字、X3 註記過期)與其對照(中文檔名＋CRLF 之刪行、LF/CRLF 混用檔之刪行);
//          [N1]~[N8]＝註記(有效註記轉已註記、過期兩種、混合、格式錯誤各種皆離開碼 2 且不檢查);
//          [U1]~[U7]＝用法錯誤(離開碼 2、只印用法、無檢查輸出、夾具不變); [G1]~[G6]＝--base 模式(暫存 git 庫、中文檔名不亂碼、壞參照、與 --refs 併用); [G7][G8]＝改前 0 份 .md 不得通過;
//          [R0]~[R12]＝--refs 之正例(含各種不該報之情形)與負例(不存在之參考檔、懸空 §、壞相對連結、不存在之技能、表格欄、自我指向、裸檔名)
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let tool = path.join(root, 'tools', 'verify-move.mjs')
let fx = path.join(root, 'tmp', 'test-verify-move')
let n = 0
let bad = 0
let check = (name, ok, info = '') => {
    n++
    if (!ok) {
        bad++
    }
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` → ${String(info).slice(-700)}`}`)
}

let L = (...ls) => ls.join('\n') + '\n'
//w, 於 base 下寫檔(字串或 Buffer; 自動建資料夾)
let w = (base, rel, content) => {
    let fp = path.join(base, rel)
    fs.mkdirSync(path.dirname(fp), { recursive: true })
    fs.writeFileSync(fp, content)
}
let wAll = (base, files) => {
    for (let [rel, c] of Object.entries(files)) {
        w(base, rel, c)
    }
}
//snap, 資料夾樹之內容雜湊(路徑＋位元組; 含 .git 以外全部)
let snap = (dir) => {
    let h = crypto.createHash('sha256')
    let walk = (d) => {
        for (let e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
            let fp = path.join(d, e.name)
            if (e.name === '.git') {
                continue
            }
            if (e.isDirectory()) {
                walk(fp)
            }
            else {
                h.update(path.relative(dir, fp) + '\0')
                h.update(fs.readFileSync(fp))
            }
        }
    }
    walk(dir)
    return h.digest('hex')
}
let run = (args, cwd = root) => {
    let r = spawnSync(process.execPath, [tool, ...args], { cwd, encoding: 'utf8', windowsHide: true, timeout: 30000 })
    let out = (r.stdout || '') + (r.stderr || '')
    let first = (r.stdout || '').split(/\r?\n/)[0]
    let m = /^VERIFY-MOVE missing=(\d+) noted=(\d+) stale=(\d+) refs=(\d+|off)$/.exec(first) || []
    return { code: r.status, out, first, missing: Number(m[1]), noted: Number(m[2]), stale: Number(m[3]), refs: m[4], lines: out.split(/\r?\n/) }
}
let has = (r, ...subs) => r.lines.some((s) => subs.every((x) => s.includes(x)))
let noCheckOutput = (r) => !/VERIFY-MOVE|^MISSING|^NOTED|^STALE|^REFS|^INFO/m.test(r.out)

fs.rmSync(fx, { recursive: true, force: true })
fs.mkdirSync(fx, { recursive: true })

//====== 夾具內容 ======
//a.md: LF, 含各式清單符號、表格列、圍欄; 中文檔: CRLF; b.md: LF 與 CRLF 混用
let A = L('# 標題', '', '- 規則一:先查再寫', '* 規則二:逐項核對', '1. 步驟一', '2) 步驟二', '普通行', '| 表 | 列 |', '```js', 'let x = 1', '```')
let CN = '## 中文節\r\n- 中文規則\r\n尾行\r\n'
let B = '行B1\r\n行B2\nB3 行\r\n'
let BEFORE = { 'a.md': A, '子資料夾/中文檔.md': CN, 'b.md': B, 'node_modules/x.md': L('應被略過之行(只在 node_modules)') }
let AFTER = { 'a.md': A, '子資料夾/中文檔.md': CN, 'b.md': B }
//mk, 建一組改前／改後資料夾; after 為對基準 AFTER 之覆蓋(值為 null 表刪檔)
let mk = (name, after = {}, before = BEFORE) => {
    let d = path.join(fx, name)
    wAll(path.join(d, 'before'), before)
    let files = { ...AFTER, ...after }
    for (let [rel, c] of Object.entries(files)) {
        if (c !== null) {
            w(path.join(d, 'after'), rel, c)
        }
    }
    return { b: path.join(d, 'before'), a: path.join(d, 'after'), d }
}
let notesFile = (d, obj, name = 'notes.json') => {
    let fp = path.join(d, name)
    fs.writeFileSync(fp, typeof obj === 'string' ? obj : JSON.stringify(obj))
    return fp
}

//====== 基準與純搬移 ======
let p = mk('base')
let r = run([p.b, p.a])
check('[B] 改前＝改後(含 node_modules 內多出之檔、CRLF/LF 混用、中文檔名): 離開碼 0, 首行 missing=0 noted=0 stale=0 refs=off', r.code === 0 && r.first === 'VERIFY-MOVE missing=0 noted=0 stale=0 refs=off', r.out)
check('[B] 略過 node_modules(其內之行不算缺漏)', !has(r, '應被略過之行'), r.out)

p = mk('move', {
    'a.md': L('# 標題', '', '- 規則二:逐項核對', '2. 步驟一', '2) 步驟二', '| 表 | 列 |', '```js', 'let x = 1', '```'),
    'moved.md': L('規則一:先查再寫', '- 普通行', '', '   '),
    '子資料夾/中文檔.md': '## 中文節\n* 中文規則\n尾行\n',
})
r = run([p.b, p.a])
check('[M] 整行搬到另一 .md、清單符號增減(- → 無、無 → -、* → -、1. → 2.)、CRLF 轉 LF: 離開碼 0, missing=0', r.code === 0 && r.missing === 0, r.out)

//====== 三種變異自驗 ======
p = mk('v1', { 'a.md': A.replace('普通行\n', '') })
r = run([p.b, p.a])
check('[X1] 刪一行 → 離開碼 1, missing=1, 列出該行(檔:行號 與行文字)', r.code === 1 && r.missing === 1 && has(r, 'MISSING a.md:7: 普通行'), r.out)

p = mk('v2', { 'a.md': A.replace('逐項核對', '逐項覈對') })
r = run([p.b, p.a])
check('[X2] 改一個字(核→覈) → 離開碼 1, missing=1, 列出改前原行', r.code === 1 && r.missing === 1 && has(r, 'MISSING a.md:4: 規則二:逐項核對'), r.out)

p = mk('v1cn', { '子資料夾/中文檔.md': '## 中文節\r\n- 中文規則\r\n' })
r = run([p.b, p.a])
check('[X1] 中文檔名＋CRLF 檔刪一行 → 離開碼 1, 列出 子資料夾/中文檔.md:3', r.code === 1 && r.missing === 1 && has(r, 'MISSING 子資料夾/中文檔.md:3: 尾行'), r.out)

p = mk('v1mix', { 'b.md': '行B1\r\nB3 行\r\n' })
r = run([p.b, p.a])
check('[X1] LF/CRLF 混用檔刪第 2 行 → 離開碼 1, 列出 b.md:2', r.code === 1 && r.missing === 1 && has(r, 'MISSING b.md:2: 行B2'), r.out)

p = mk('v3')
let nf = notesFile(p.d, { allow: [{ line: '普通行', reason: '以為已刪除' }] })
r = run([p.b, p.a, '--notes', nf])
check('[X3] 註記過期(註記之行在改後仍逐字存在) → 列於 STALE, stale=1, 離開碼不因此為 1', r.code === 0 && r.stale === 1 && r.missing === 0 && has(r, 'STALE 註記過期', '普通行'), r.out)

//====== 註記 ======
p = mk('n1', { 'a.md': A.replace('普通行\n', '') })
nf = notesFile(p.d, { allow: [{ line: '- 普通行', reason: '刻意刪除(測試)' }] })
r = run([p.b, p.a, '--notes', nf])
check('[N1] 有效註記(註記行帶清單符號亦以正規化比對)使缺漏轉為已註記 → 離開碼 0, missing=0 noted=1, 列 NOTED 與理由', r.code === 0 && r.missing === 0 && r.noted === 1 && r.stale === 0 && has(r, 'NOTED a.md:7: 普通行', '刻意刪除(測試)'), r.out)

p = mk('n2')
nf = notesFile(p.d, { allow: [{ line: '改前根本沒有之行', reason: '誤寫' }] })
r = run([p.b, p.a, '--notes', nf])
check('[N2] 註記之行於改前不存在 → STALE 註記無對應, 離開碼 0', r.code === 0 && r.stale === 1 && has(r, 'STALE 註記無對應', '改前根本沒有之行'), r.out)

p = mk('n3', { 'a.md': A.replace('普通行\n', '').replace('逐項核對', '逐項覈對'), 'b.md': L('B3 行') })
nf = notesFile(p.d, { allow: [{ line: '普通行', reason: '刪除' }, { line: '行B1', reason: '刻意刪除' }, { line: '改前沒有', reason: 'x' }] })
r = run([p.b, p.a, '--notes', nf])
check('[N3] 混合: 3 條缺漏(普通行、規則二、行B1/行B2 …)中有註記者轉已註記,其餘仍為缺漏 → 離開碼 1', r.code === 1 && r.noted === 2 && r.missing === 2 && r.stale === 1 && has(r, 'MISSING a.md:4: 規則二:逐項核對') && has(r, 'MISSING b.md:2: 行B2'), r.out)

let badNotes = [
    ['缺 reason 欄', { allow: [{ line: '普通行' }] }],
    ['reason 為空白', { allow: [{ line: '普通行', reason: '  ' }] }],
    ['缺 line 欄', { allow: [{ reason: 'x' }] }],
    ['line 為空', { allow: [{ line: '', reason: 'x' }] }],
    ['缺 allow', { notAllow: [] }],
    ['allow 非陣列', { allow: 'x' }],
    ['非合法 JSON', '{ bad'],
]
badNotes.forEach(([why, body], i) => {
    let q = mk(`nbad${i}`, { 'a.md': A.replace('普通行\n', '') })
    let f = notesFile(q.d, body)
    let rr = run([q.b, q.a, '--notes', f])
    check(`[N4] 註記檔格式錯誤(${why}) → 離開碼 2, 不執行檢查(無 VERIFY-MOVE/MISSING 輸出)`, rr.code === 2 && noCheckOutput(rr) && /註記檔/.test(rr.out), rr.out)
})
p = mk('nmiss')
r = run([p.b, p.a, '--notes', path.join(p.d, '不存在.json')])
check('[N8] 註記檔不存在 → 離開碼 2, 不執行檢查', r.code === 2 && noCheckOutput(r), r.out)

//====== 用法錯誤 ======
p = mk('usage', { 'a.md': A.replace('普通行\n', '') })
let s0 = snap(fx)
r = run([p.b, p.a, '--bogus'])
check('[U1] 不認得之參數(其餘參數皆合法且改後有缺漏) → 離開碼 2, 只印用法, 無任何檢查輸出', r.code === 2 && noCheckOutput(r) && /用法:/.test(r.out) && /--bogus/.test(r.out), r.out)
check('[U1] 不認得之參數: 夾具樹不被改動(雜湊相同)', snap(fx) === s0)
r = run([p.b])
check('[U2] 只給一個資料夾(缺改後資料夾) → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r) && /用法:/.test(r.out), r.out)
r = run([p.b, path.join(p.d, '不存在之夾')])
check('[U3] 改後資料夾不存在 → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r), r.out)
r = run([path.join(p.d, '不存在之夾'), p.a])
check('[U4] 改前資料夾不存在 → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r), r.out)
r = run([p.b, p.a, '--notes'])
check('[U5] --notes 缺值 → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r), r.out)
r = run(['--base', 'HEAD', p.b, p.a])
check('[U6] --base 模式給了兩個資料夾 → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r), r.out)
r = run([p.b, p.a, '-x'])
check('[U7] 單橫線之不明參數 → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r), r.out)

//====== --base 模式(暫存 git 庫) ======
let repo = path.join(fx, 'repo')
let git = (...args) => spawnSync('git', ['-c', 'core.quotepath=off', '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.autocrlf=false', ...args], { cwd: repo, encoding: 'utf8', windowsHide: true, timeout: 30000 })
fs.mkdirSync(repo, { recursive: true })
git('init', '-q')
wAll(repo, {
    'docs/中文檔.md': '## 節\r\n- 規則甲:先查再寫\r\n- 規則乙:逐項核對\r\n',
    'docs/a.md': L('行A1', '行A2'),
    'skills/role-x-for-a/SKILL.md': L('# a', '見 skill[role-x-for-b] §9'),
    'skills/role-x-for-b/SKILL.md': L('# b', '## 1. 第一'),
})
git('add', '-A')
let cm = git('commit', '-q', '-m', 'init')
check('[G0] 暫存 git 庫建立與提交成功(測試前提)', cm.status === 0, cm.stderr)
w(repo, 'docs/中文檔.md', '## 節\r\n- 規則甲:先查再寫\r\n')
w(repo, 'docs/a.md', L('行A1'))
w(repo, 'docs/moved.md', L('行A2'))
r = run(['--base', 'HEAD', path.join(repo, 'docs')])
check('[G1] --base HEAD: 刪一行(中文檔名檔)、另一行搬到新檔 → 離開碼 1, missing=1', r.code === 1 && r.missing === 1, r.out)
check('[G1] 檔名為中文原樣(core.quotepath=off 下不被轉成八進位跳脫)且行號正確', has(r, 'MISSING 中文檔.md:3: 規則乙:逐項核對') && !/\\\d{3}/.test(r.out), r.out)
w(repo, 'docs/中文檔.md', '## 節\r\n- 規則甲:先查再寫\r\n- 規則乙:逐項核對\r\n')
r = run(['--base', 'HEAD', path.join(repo, 'docs')])
check('[G2] --base HEAD: 還原刪除之行後(搬移之行仍在) → 離開碼 0, missing=0', r.code === 0 && r.missing === 0, r.out)
r = run(['--base', 'no-such-ref-xyz', path.join(repo, 'docs')])
check('[G3] --base 給了不存在之參照 → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r) && /git ls-tree 失敗/.test(r.out), r.out)
//[G7][G8] 改前選到 0 份 .md 不得以 missing=0 通過(參照內無此資料夾、資料夾內無 .md)
w(repo, 'newdir/x.md', L('新行'))
r = run(['--base', 'HEAD', path.join(repo, 'newdir')])
check('[G7] --base 之參照內無此資料夾(改前 0 份 .md) → 離開碼 2, 無檢查輸出, 說明改前無 .md', r.code === 2 && noCheckOutput(r) && /改前.*沒有任何 \.md/.test(r.out), r.out)
fs.rmSync(path.join(repo, 'newdir'), { recursive: true, force: true })
w(fx, 'nomd/readme.txt', '非 md')
r = run([path.join(fx, 'nomd'), p.a])
check('[G8] 改前資料夾存在而無 .md → 離開碼 2, 無檢查輸出, 說明改前無 .md', r.code === 2 && noCheckOutput(r) && /改前.*沒有任何 \.md/.test(r.out), r.out)
r = run(['--base', 'HEAD', path.join(repo, 'docs'), '--refs'])
check('[G4] --base ＋ --refs(root 預設為改後資料夾之 git 頂層): 抓到 skills/ 下之懸空 §9 → 離開碼 1, missing=0, refs=1', r.code === 1 && r.missing === 0 && r.refs === '1' && has(r, 'REFS skills/role-x-for-a/SKILL.md:2', '§9'), r.out)
let sn = snap(repo)
run(['--base', 'HEAD', path.join(repo, 'docs'), '--refs'])
check('[G5] 唯讀: 執行後 git 庫工作樹不變', snap(repo) === sn)
r = run(['--base', 'HEAD', repo])
check('[G6] --base HEAD 以 git 頂層為改後資料夾(相對路徑為空) → 離開碼 0(含 .md 之新增檔不影響)', r.code === 0 && r.missing === 0, r.out)

//====== --refs ======
//refSkills, 建一份引用齊全之假 repo(root/skills/、root/CLAUDE_global.md); extra 為附加於技能 a 之 SKILL.md 之行, tableExtra 為附加於其表格之列
let refRoot = (name, { extra = [], tableExtra = [], files = {} } = {}) => {
    let rt = path.join(fx, name)
    let F = '```'
    wAll(rt, {
        'skills/role-x-for-a/SKILL.md': L(
            '---', 'name: role-x-for-a', '---', '# a', '## 依任務找章節與參考檔',
            '| 情境 | 節 | 必讀之參考檔 |', '|---|---|---|',
            '| 某情境 | §1 | `foo.md` |', '| 另一情境 | §2 | `foo.md`、`foo2.md` |', '| 產出物 | `validate-plan.md` | — |',
            ...tableExtra,
            '',
            '連結 [內](references/foo.md) 與 [外](https://example.com/x.md) 與 [錨](#a) 與 [帶錨](references/foo.md#x) 與 `[行內](nothing.md)`',
            '見 skill[role-x-for-b] §2.1、§1 與 references/bar.md。本檔 §99 與 §98 為自我引用。',
            '見 skill[role-x-for-b] 之 references/bar.md 與 skill[role-x-for-b] 之 `bar.md`、`SKILL.md`',
            '見 skill[role-x-for-b] §2 與全域設定 §14 與 README 之 `references/ghost-after-mention.md`',
            '見 skill[role-x-for-b] §1;不適用 §77.',
            '見 [說明](../role-x-for-b/references/bar.md) 另見 skill[role-x-for-b] §2。',
            '本技能之 `references/foo.md` 與 `references/*-history.md` 與 `references/<名>.md`',
            F, 'skill[role-x-for-ghost] §99 references/none.md [x](none.md)', '`references/gone-in-fence.md`', F,
            ...extra,
        ),
        'skills/role-x-for-a/references/foo.md': L('# foo'),
        'skills/role-x-for-a/references/foo2.md': L('# foo2'),
        'skills/role-x-for-b/SKILL.md': L('# b', '## 1. 第一', '## 2. 第二', '### 2.1 小節', F, '## 9. 圍欄內之標題不算', F),
        'skills/role-x-for-b/references/bar.md': L('# bar'),
        'CLAUDE_global.md': L('# g', '說明 skill[role-x-for-b] §1 與全域 §6.1.'),
        ...files,
    })
    return rt
}
let refRun = (rt) => run([path.join(rt, 'skills'), path.join(rt, 'skills'), '--refs', '--root', rt])
let rt = refRoot('r0')
r = refRun(rt)
check('[R0] 引用齊全之假 repo(含不該報之情形: 外部連結/錨/行內程式碼/圍欄內/他欄之 .md/glob/全域字樣之後/句末之後/連結目標) → 離開碼 0, refs=0', r.code === 0 && r.refs === '0', r.out)
let negs = [
    ['R1', '不存在之參考檔(skill[名] 之 references/nope.md)', { extra: ['見 skill[role-x-for-b] 之 references/nope.md'] }, 'references/nope.md 不存在'],
    ['R2', '懸空 §(圍欄內之 ## 9. 標題不算)', { extra: ['見 skill[role-x-for-b] §9'] }, '§9'],
    ['R3', '壞相對連結', { extra: ['見 [壞](references/none.md)'] }, '連結目標不存在: references/none.md'],
    ['R4', '不存在之技能', { extra: ['見 skill[role-x-for-ghost] §1'] }, '技能資料夾不存在'],
    ['R5', '表格「參考檔」欄內不存在之檔', { tableExtra: ['| 第三情境 | §3 | `ghost.md` |'] }, 'ghost.md'],
    ['R6', '技能內自我指向 `references/gone.md`', { extra: ['見 `references/gone.md` 之說明'] }, 'references/gone.md 不存在於本技能'],
    ['R7', 'skill[名] 之 `裸檔名.md` 不存在', { extra: ['見 skill[role-x-for-b] 之 `ghost2.md`'] }, 'ghost2.md'],
    ['R8', '懸空 §N.M(標題有 2.1 而無 2.9)', { extra: ['見 skill[role-x-for-b] §2.9'] }, '§2.9'],
]
for (let [tag, why, opt, want] of negs) {
    let rt2 = refRoot(`r-${tag}`, opt)
    r = refRun(rt2)
    check(`[${tag}] ${why} → 離開碼 1, refs=1, 列 REFS 檔:行 與原因`, r.code === 1 && r.refs === '1' && r.missing === 0 && has(r, 'REFS skills/role-x-for-a/SKILL.md:', want), r.out)
}
let rt3 = refRoot('r-global', { files: { 'CLAUDE_global.md': L('# g', '見 skill[role-x-for-b] §7 與 [壞](none.md)') } })
r = refRun(rt3)
check('[R9] CLAUDE_global.md 亦掃: 懸空 § 與壞連結各一 → refs=2, 離開碼 1', r.code === 1 && r.refs === '2' && has(r, 'REFS CLAUDE_global.md:2', '§7') && has(r, 'REFS CLAUDE_global.md:2', '連結目標不存在'), r.out)
let rt4 = refRoot('r-skip', { files: { 'skills/node_modules/x/README.md': L('見 skill[ghost] §9'), 'skills/role-x-for-b/references/in-b.md': L('見 `references/self-gone.md`') } })
r = refRun(rt4)
check('[R10] 他技能(b)內自我指向之不存在檔亦報其所在技能; node_modules 略過 → refs=1, 指向 role-x-for-b', r.code === 1 && r.refs === '1' && has(r, 'REFS skills/role-x-for-b/references/in-b.md:1', 'references/self-gone.md'), r.out)
r = run([path.join(rt, 'skills'), path.join(rt, 'skills'), '--refs', '--root', path.join(fx, '不存在之root')])
check('[R11] --root 不存在 → 離開碼 2, 無檢查輸出', r.code === 2 && noCheckOutput(r), r.out)
let rtOff = refRoot('r-off', { extra: ['見 skill[role-x-for-b] §9'] })
r = run([path.join(rtOff, 'skills'), path.join(rtOff, 'skills')])
check('[R12] 未給 --refs: refs=off 且不掃引用(即使有懸空引用亦離開碼 0)', r.code === 0 && r.refs === 'off', r.out)

fs.rmSync(fx, { recursive: true, force: true })
console.log(`RESULT cases=${n} fail=${bad}`)
process.exitCode = bad > 0 ? 1 : 0
