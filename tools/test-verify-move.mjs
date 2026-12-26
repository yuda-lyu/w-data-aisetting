//verify-move.mjs 之離線測試: node tools/test-verify-move.mjs → 末行 RESULT cases=N fail=0
//每案於 ./tmp/test-verify-move/ 下以純 fs 自建夾具(含 CRLF 與 LF 混用、中文檔名、清單符號變化), 以子行程執行 tools/verify-move.mjs, 斷言離開碼與輸出; 結束時清除夾具
//斷言標籤: [B]＝基準(改前＝改後); [M]＝純搬移(換檔、增減清單符號、CRLF 轉 LF);
//          [X1]~[X3]＝三種變異自驗(X1 刪一行、X2 改一個字、X3 註記過期)與其對照(中文檔名＋CRLF 之刪行、LF/CRLF 混用檔之刪行);
//          [N1]~[N8]＝註記(有效註記轉已註記、過期兩種、混合、格式錯誤各種皆離開碼 2 且不檢查);
//          [U1]~[U7]＝用法錯誤(離開碼 2、只印用法、無檢查輸出、夾具不變); [G1]~[G6]＝--base 模式(暫存 git 庫、中文檔名不亂碼、壞參照、與 --refs 併用); [G7][G8]＝改前 0 份 .md 不得通過;
//          [S0]~[S22]＝--strict(次數、連續段、行尾、cut、索引改指新分冊、跨冊之表頭、與註記及 --base 併用);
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
    let m = /^VERIFY-MOVE missing=(\d+) noted=(\d+) stale=(\d+) refs=(\d+|off)(?: strict=(\d+))?$/.exec(first) || []
    return { code: r.status, out, first, missing: Number(m[1]), noted: Number(m[2]), stale: Number(m[3]), refs: m[4], strict: m[5], lines: out.split(/\r?\n/) }
}
let has = (r, ...subs) => r.lines.some((s) => subs.every((x) => s.includes(x)))
let noCheckOutput = (r) => !/VERIFY-MOVE|^MISSING|^NOTED|^STALE|^REFS|^COUNT|^BREAK|^EOL|^ADDED|^REPOINT|^INFO/m.test(r.out)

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

//====== --strict(拆檔) ======
//改前為一檔: 檔頭、三節, 節二與節三各有相同之一行(重複行), 含縮排之子項與圍欄內之 # 行
let SB = { 'book.md': L('# 帳本', '說明行', '', '## R1 甲', '- 規則甲', '    - 子項', '- 共同行', '', '## R2 乙', '- 規則乙', '- 共同行', '```', '# 圍欄內之註解', '- 圍欄後', '```', '', '## R3 丙', '- 規則丙一', '- 規則丙二') }
let SA = {
    'book.md': L('# 帳本', '說明行', '', '## 索引', '| 檔 | 條 |', '', '## R1 甲', '- 規則甲', '    - 子項', '- 共同行'),
    'book_b.md': L('# 帳本:乙類', '', '## R3 丙', '- 規則丙一', '- 規則丙二', '', '## R2 乙', '- 規則乙', '- 共同行', '```', '# 圍欄內之註解', '- 圍欄後', '```'),
}
//mkS, 建拆檔夾具; ch 為 { 檔: 內容 } 之覆蓋; notes 為註記檔內容
let runS = (name, ch = {}, { notes = null, before = SB, strict = true, more = [] } = {}) => {
    let d = path.join(fx, name)
    wAll(path.join(d, 'before'), before)
    wAll(path.join(d, 'after'), { ...SA, ...ch })
    let args = [path.join(d, 'before'), path.join(d, 'after'), ...(strict ? ['--strict'] : []), ...more]
    if (notes) {
        args.push('--notes', notesFile(d, notes))
    }
    return run(args)
}
//run2, 以兩組檔案各建一夾而執行 --strict
let run2 = (name, before, after, more = ['--strict']) => {
    let d = path.join(fx, name)
    wAll(path.join(d, 'before'), before)
    wAll(path.join(d, 'after'), after)
    return run([path.join(d, 'before'), path.join(d, 'after'), ...more])
}
r = runS('s0')
check('[S0] 只搬移之拆檔(兩節對調位置、加索引與檔頭、有重複行) → 離開碼 0, strict=0, 多出之三行列 ADDED', r.code === 0 && r.first === 'VERIFY-MOVE missing=0 noted=0 stale=0 refs=off strict=0' && has(r, 'ADDED book.md:4: ## 索引') && has(r, 'ADDED book.md:5: | 檔 | 條 |') && has(r, 'ADDED book_b.md:1: # 帳本:乙類') && r.lines.filter((s) => s.startsWith('ADDED')).length === 3, r.out)
let drop = { 'book.md': SA['book.md'].replace('- 共同行\n', '') }
r = runS('s1', drop, { strict: false })
check('[S1] 重複行少一次: 未給 --strict 者看不出(離開碼 0, 首行無 strict)', r.code === 0 && r.first === 'VERIFY-MOVE missing=0 noted=0 stale=0 refs=off', r.out)
r = runS('s2', drop)
check('[S2] 重複行少一次: --strict → 離開碼 1, 只列一筆 COUNT(改前 2 次, 改後 1 次)', r.code === 1 && r.missing === 0 && r.strict === '1' && has(r, 'COUNT book.md:7: 改前 2 次, 改後 1 次', '- 共同行'), r.out)
r = runS('s3', { 'book_b.md': SA['book_b.md'] + '- 規則丙二\n' })
check('[S3] 同一行多出一次(兩檔各留一份) → 離開碼 1, COUNT 改前 1 次, 改後 2 次', r.code === 1 && r.strict === '1' && has(r, 'COUNT book.md:19: 改前 1 次, 改後 2 次', '- 規則丙二'), r.out)
r = runS('s4', { 'book.md': SA['book.md'].replace('    - 子項', '- 子項') })
check('[S4] 縮排改變 → 離開碼 1(missing 仍為 0), COUNT 列出含縮排之原行', r.code === 1 && r.missing === 0 && has(r, 'COUNT book.md:6: 改前 1 次, 改後 0 次:     - 子項'), r.out)
r = runS('s5', { 'book_b.md': SA['book_b.md'].replace('- 規則丙一\n- 規則丙二', '- 規則丙二\n- 規則丙一') })
check('[S5] 節內兩行對調 → 離開碼 1, 只有 BREAK 而無 COUNT', r.code === 1 && r.missing === 0 && r.strict === '1' && has(r, 'BREAK book_b.md:5', '- 規則丙一') && !has(r, 'COUNT'), r.out)
r = runS('s6item', { 'book_b.md': SA['book_b.md'].replace('- 規則丙一\n- 規則丙二', '- 規則丙一'), 'book_c.md': L('# 帳本:丙類', '- 規則丙二') })
check('[S6] 逐條分檔(後一條移至另一檔, 起於不縮排之條目) → 離開碼 0, strict=0', r.code === 0 && r.strict === '0', r.out)
let split = { 'book.md': SA['book.md'].replace('    - 子項\n- 共同行', '- 共同行'), 'book_c.md': L('# 帳本:丙類', '    - 子項') }
r = runS('s6', split)
check('[S6] 子項離開其父項而至另一檔 → 離開碼 1, BREAK 指出改後與改前之位置', r.code === 1 && r.strict === '1' && has(r, 'BREAK book_c.md:2: 區段不起於標題或條目', '(改前 book.md:6):     - 子項'), r.out)
r = run2('s6para', { 'x.md': L('# 檔', '## 甲', '第一段', '第二段') }, { 'x.md': L('# 檔', '## 甲', '第一段'), 'y.md': L('# 新', '第二段') })
check('[S6] 一般段落離開其節 → 離開碼 1, BREAK', r.code === 1 && r.strict === '1' && has(r, 'BREAK y.md:2', '第二段'), r.out)
r = runS('s7', split, { notes: { allow: [], cut: [{ line: '    - 子項', reason: '該子項自成一條' }] } })
check('[S7] 同上而註記檔 cut 列出該行 → 離開碼 0, strict=0', r.code === 0 && r.strict === '0', r.out)
r = runS('s8', { 'book_b.md': SA['book_b.md'].replace('- 規則丙一\n', '') }, { notes: { allow: [{ line: '- 規則丙一', reason: '已被取代' }] } })
check('[S8] 節中一行刪去並註記 → 離開碼 0: 不計次數, 也不把其後之行判為切開', r.code === 0 && r.missing === 0 && r.noted === 1 && r.strict === '0', r.out)
r = runS('s9', drop, { notes: { allow: [{ line: '- 共同行', reason: '重複者併為一處' }] } })
check('[S9] 重複行少一次並註記 → 離開碼 0, 該註記不列為過期, 留下者不列為多出', r.code === 0 && r.strict === '0' && r.stale === 0 && !has(r, 'ADDED', '共同行'), r.out)
r = runS('s10', {}, { notes: { allow: [{ line: '- 規則甲', reason: '以為已刪除' }] } })
check('[S10] 註記之行次數未變 → 仍列 STALE', r.stale === 1 && has(r, 'STALE 註記過期', '規則甲'), r.out)
r = runS('s11', { 'book_b.md': SA['book_b.md'].replace(/\n/g, '\r\n') })
check('[S11] 新檔改成 CRLF 而改前皆為 LF → 離開碼 1, 只列 EOL', r.code === 1 && r.strict === '1' && has(r, 'EOL book_b.md', '改前皆為 LF'), r.out)
let toCrlf = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.replace(/\n/g, '\r\n')]))
r = runS('s12', toCrlf(SA), { before: toCrlf(SB) })
check('[S12] 兩邊皆 CRLF → 離開碼 0, strict=0', r.code === 0 && r.strict === '0', r.out)
r = runS('s13', { ...toCrlf(SA), 'book_b.md': SA['book_b.md'] }, { before: toCrlf(SB) })
check('[S13] 改前皆 CRLF 而新檔為 LF → 離開碼 1, EOL 改前皆為 CRLF', r.code === 1 && r.strict === '1' && has(r, 'EOL book_b.md', '改前皆為 CRLF'), r.out)
r = runS('s14', { 'book_b.md': SA['book_b.md'].replace('- 共同行\n```\n# 圍欄內之註解\n- 圍欄後\n```\n', '- 共同行\n```\n'), 'book_c.md': L('# 圍欄內之註解', '- 圍欄後', '```') })
check('[S14] 自圍欄內切開, 新段以圍欄內之 # 行起始 → 不當成標題, 離開碼 1, BREAK', r.code === 1 && has(r, 'BREAK book_c.md:1', '# 圍欄內之註解'), r.out)
let twin = { 'x.md': L('# 檔', '## 甲', '- 同', '- 同二', '## 乙', '- 同', '- 同二', '- 乙尾') }
r = (() => {
    let d = path.join(fx, 's15')
    wAll(path.join(d, 'before'), twin)
    wAll(path.join(d, 'after'), { 'x.md': L('# 檔', '## 乙', '- 同', '- 同二', '- 乙尾'), 'y.md': L('## 甲', '- 同', '- 同二') })
    return run([path.join(d, 'before'), path.join(d, 'after'), '--strict'])
})()
check('[S15] 兩節內文相同而分到兩檔 → 離開碼 0(同一行不重複對到同一處)', r.code === 0 && r.strict === '0', r.out)
r = run2('s18', { 'x.md': L('# 檔', '## 甲', '### 說明', '- 甲一', '## 乙', '### 說明', '- 乙一') }, { 'x.md': L('# 檔', '## 甲', '### 說明', '- 甲一', '## 乙'), 'a.md': L('# 新', '### 說明', '- 乙一') })
check('[S18] 兩節有同名之小標題而搬走後一個 → 離開碼 0(取相同最長之處, 不取第一處)', r.code === 0 && r.strict === '0', r.out)
r = run2('s18used', { 'x.md': L('# 檔', '- 甲', '說明', '- 乙', '說明', '- 甲', '- 丁') }, { 'x.md': L('# 檔', '- 甲', '說明', '- 乙'), 'y.md': L('# 新', '- 甲', '說明', '- 丁') })
check('[S18] 同文之段落改掛到另一條目(各行次數不變) → 離開碼 1, BREAK(改前同一處不重複對應)', r.code === 1 && r.strict === '1' && has(r, 'BREAK y.md:3', '說明') && !has(r, 'COUNT'), r.out)
//跨冊之表格: 表頭列與分隔列於新分冊重複; 其後另有一表, 分隔列相同; 新分冊之檔名排在主檔之前(先比對)
let TB = { 'rule.md': L('# 帳本', '## 甲表', '| 編號 | 規則 |', '|---|---|', '| R1 | 一 |', '| R2 | 二 |', '| R3 | 三 |', '## 乙表', '| 名 | 值 |', '|---|---|', '| a | 1 |') }
let TA = { 'rule.md': TB['rule.md'].replace('| R3 | 三 |\n', ''), 'a_b.md': L('# 帳本:乙', '| 編號 | 規則 |', '|---|---|', '| R3 | 三 |') }
r = run2('s22', TB, TA)
check('[S22] 一表拆成兩冊而重複表頭與分隔列 → 離開碼 0, strict=0', r.code === 0 && r.strict === '0', r.out)
r = run2('s22lost', TB, { ...TA, 'rule.md': TA['rule.md'].replace('| 名 | 值 |\n|---|---|\n', '| 名 | 值 |\n'), 'a_b.md': L('# 帳本:乙', '| 編號 | 規則 |', '| R3 | 三 |') })
check('[S22] 分隔列減少 → 離開碼 1, 列 COUNT', r.code === 1 && has(r, 'COUNT rule.md:4: 改前 2 次, 改後 1 次: |---|---|'), r.out)
r = run2('s22dup', TB, { ...TA, 'rule.md': TB['rule.md'] })
check('[S22] 資料列兩冊各留一份 → 仍列 COUNT', r.code === 1 && r.strict === '1' && has(r, 'COUNT rule.md:7: 改前 1 次, 改後 2 次: | R3 | 三 |'), r.out)
let TI = L('## 甲', '- 條', '  | 名 | 值 |', '  |---|---|', '  | a | 1 |')
r = run2('s22indent', { 'x.md': L('# 檔') + TI }, { 'x.md': L('# 檔'), 'y.md': L('# 新') + TI })
check('[S22] 條目內縮排之表格隨整節搬移 → 離開碼 0, strict=0', r.code === 0 && r.strict === '0', r.out)
r = run2('s22new', { 'x.md': L('# 檔') }, { 'x.md': L('# 檔', '| 檔 | 條 |', '|---|---|') })
check('[S22] 新加之索引表, 其表頭列與分隔列皆列 ADDED', r.code === 0 && has(r, 'ADDED x.md:2: | 檔 | 條 |') && has(r, 'ADDED x.md:3: |---|---|'), r.out)
r = run2('s22fence', { 'x.md': L('# 檔', '```', '| 檔 | 條 |', '|---|---|', '```') }, { 'x.md': L('# 檔', '```', '| 檔 | 條 |', '|---|---|', '|---|---|', '```') })
check('[S22] 圍欄內之表格寫法多出一列 → 不當成表頭, 離開碼 1, 列 COUNT', r.code === 1 && has(r, 'COUNT x.md:4: 改前 1 次, 改後 2 次: |---|---|'), r.out)
//索引列改指: 主檔之索引原指 b.md, 續拆後「丙」移至新檔 c.md
let IB = { 'rule.md': L('# 帳本', '| 檔 | 條 |', '|---|---|', '| `b.md` | 乙 |', '| `b.md` | 丙 |'), 'b.md': L('# 帳本:乙', '## 乙', '- 乙一', '## 丙', '- 丙一') }
let IA = { 'rule.md': IB['rule.md'].replace('| `b.md` | 丙 |', '| `c.md` | 丙 |'), 'b.md': L('# 帳本:乙', '## 乙', '- 乙一'), 'c.md': L('# 帳本:丙', '## 丙', '- 丙一') }
r = run2('s19', IB, IA)
check('[S19] 續拆時索引列改指新分冊 → 離開碼 0, missing=0 strict=0, 列 REPOINT(含原指之檔)而不列 ADDED', r.code === 0 && r.missing === 0 && r.strict === '0' && has(r, 'REPOINT rule.md:5: | `c.md` | 丙 |', '改前 rule.md:5 指向 b.md') && !has(r, 'ADDED rule.md'), r.out)
r = run2('s19crlf', toCrlf(IB), toCrlf(IA))
check('[S19] 同上而皆為 CRLF → 離開碼 0', r.code === 0 && r.strict === '0' && has(r, 'REPOINT rule.md:5'), r.out)
r = run2('s20', IB, IA, [])
check('[S20] 同上而未給 --strict → 該索引列仍列 MISSING, 離開碼 1', r.code === 1 && r.missing === 1 && has(r, 'MISSING rule.md:5: | `b.md` | 丙 |') && !has(r, 'REPOINT'), r.out)
r = run2('s19two', IB, { ...IA, 'rule.md': IA['rule.md'] + '| `d.md` | 丙 |\n', 'd.md': L('# 帳本:丙續') })
check('[S19] 一列拆成兩列 → 第一列為 REPOINT, 第二列為 ADDED, 離開碼 0', r.code === 0 && r.strict === '0' && has(r, 'REPOINT rule.md:5') && has(r, 'ADDED rule.md:6: | `d.md` | 丙 |'), r.out)
let IN = (s) => ({ ...IB, 'rule.md': IB['rule.md'].replace('| 乙 |', s) })
r = run2('s19note', IN('| 乙〔一次續拆〕 |'), { ...IA, 'rule.md': IA['rule.md'].replace('| 乙 |', '| 乙〔一次續拆〕〔二次續拆:現留乙〕 |') })
check('[S19] 索引列加註〔…續拆…〕(原已有一處) → 離開碼 0, 列 REPOINT', r.code === 0 && r.strict === '0' && has(r, 'REPOINT rule.md:4: ', '〔二次續拆'), r.out)
r = run2('s21note', IB, { ...IA, 'rule.md': IA['rule.md'].replace('| 乙 |', '| 乙〔已改寫〕 |') })
check('[S21] 索引列加註之〔…〕不含「續拆」 → 仍列 MISSING, 離開碼 1', r.code === 1 && r.missing === 1 && has(r, 'MISSING rule.md:4'), r.out)
r = run2('s19list', { ...IB, 'rule.md': IB['rule.md'] + '- `R3` → `b.md`: 丙\n' }, { ...IA, 'rule.md': IA['rule.md'] + '- `R3` → `c.md`: 丙\n' })
check('[S19] 清單形式之索引改指新分冊 → 離開碼 0, 列 REPOINT', r.code === 0 && r.strict === '0' && has(r, 'REPOINT rule.md:6: - `R3`'), r.out)
for (let [why, to] of [['改指之檔不存在', '| `d.md` | 丙 |'], ['改指之檔為原有者', '| `rule.md` | 丙 |'], ['列之其他文字亦改', '| `c.md` | 丙類 |']]) {
    r = run2(`s21-${why}`, IB, { ...IA, 'rule.md': IA['rule.md'].replace('| `c.md` | 丙 |', to) })
    check(`[S21] 索引列${why} → 仍列 MISSING, 離開碼 1`, r.code === 1 && r.missing === 1 && has(r, 'MISSING rule.md:5') && !has(r, 'REPOINT'), r.out)
}
for (let [why, cut] of [['cut 非陣列', 'x'], ['cut 缺 reason', [{ line: '- 規則丙二' }]], ['cut 缺 line', [{ reason: 'x' }]]]) {
    r = runS(`s16-${why}`, split, { notes: { allow: [], cut } })
    check(`[S16] 註記檔 ${why} → 離開碼 2, 不執行檢查`, r.code === 2 && noCheckOutput(r) && /註記檔/.test(r.out), r.out)
}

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
    'eol/x.md': L('# 檔', '行X1'),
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
r = run(['--base', 'HEAD', path.join(repo, 'docs'), '--strict'])
check('[S17] --base ＋ --strict: 整行搬到新檔而前無標題 → 離開碼 1, 只列該行之 BREAK, 不查行尾', r.code === 1 && r.missing === 0 && r.strict === '1' && has(r, 'BREAK moved.md:1', '行A2') && !has(r, 'EOL'), r.out)
w(repo, 'eol/x.md', '# 檔\r\n行X1\r\n')
r = run(['--base', 'HEAD', path.join(repo, 'eol'), '--strict'])
check('[S17] --base ＋ --strict: 庫內為 LF 而工作樹為 CRLF(git 取出時之轉換) → 離開碼 0, 不列 EOL', r.code === 0 && r.strict === '0' && !has(r, 'EOL'), r.out)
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
