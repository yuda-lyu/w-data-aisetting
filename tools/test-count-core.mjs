//count-core.mjs 之離線測試: node tools/test-count-core.mjs → 末行 RESULT cases=N fail=0
//每案於 ./tmp/test-count-core/ 下以純 fs 自建夾具(各技能之 SKILL.md 與 references/ 以指定字數之填充文字組成), 以子行程執行 tools/count-core.mjs, 斷言輸出與離開碼
//斷言標籤: [B]＝基準(三個核心皆在上限內); [E]＝邊界(恰等於上限為 OK、多一字為 OVER); [C]＝計數方式(以 code point 計: 星界字元、中文、CRLF);
//          [M]＝技能缺檔; [R]＝--refs(逾 12,000 才標 REF-OVER、恰 12,000 不標、不影響離開碼、未給 --refs 時為 off); [U]＝用法錯誤(離開碼 2、無檢查輸出)
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let tool = path.join(root, 'tools', 'count-core.mjs')
let fx = path.join(root, 'tmp', 'test-count-core')
let n = 0
let bad = 0
let check = (name, ok, info = '') => {
    n++
    if (!ok) {
        bad++
    }
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` → ${String(info).slice(-700)}`}`)
}

const NAMES = ['role-coder-for-test', 'role-coder-for-validate', 'role-coder-for-test-e2e']
let w = (base, rel, content) => {
    let fp = path.join(base, rel)
    fs.mkdirSync(path.dirname(fp), { recursive: true })
    fs.writeFileSync(fp, content)
}
//mk, 建夾具: cores 為 {技能名: 核心內容字串}; refs 為 {技能名: {檔名: 內容字串}}
let mk = (id, cores, refs = {}) => {
    let base = path.join(fx, id)
    fs.mkdirSync(path.join(base, 'skills'), { recursive: true })
    for (let [name, c] of Object.entries(cores)) {
        w(base, `skills/${name}/SKILL.md`, c)
    }
    for (let [name, fs2] of Object.entries(refs)) {
        for (let [f, c] of Object.entries(fs2)) {
            w(base, `skills/${name}/references/${f}`, c)
        }
    }
    return base
}
let run = (args) => {
    let r = spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' })
    let out = (r.stdout || '') + (r.stderr || '')
    return { code: r.status, out, first: (r.stdout || '').split('\n')[0], stdout: r.stdout || '' }
}
let rep = (ch, k) => ch.repeat(k)
let ok3 = () => ({ [NAMES[0]]: rep('a', 100), [NAMES[1]]: rep('b', 200), [NAMES[2]]: rep('c', 300) })

fs.rmSync(fx, { recursive: true, force: true })

let r
let b1 = mk('b1', ok3())
r = run(['--root', b1])
check('[B1] 三個核心皆在上限內 → 離開碼 0, over=0, refsOver=off', r.code === 0 && r.first === 'COUNT-CORE over=0 refsOver=off', r.out)
check('[B2] 每技能一行列字數與上限且標 OK', /role-coder-for-test core=100 cap=14000 OK/.test(r.out) && /role-coder-for-validate core=200 cap=18300 OK/.test(r.out) && /role-coder-for-test-e2e core=300 cap=23700 OK/.test(r.out), r.out)

//[E] 邊界: 恰等於上限為 OK, 多一字為 OVER(各技能之上限不同, 逐一驗)
let caps = [14000, 18300, 23700]
for (let i = 0; i < 3; i++) {
    let cores = ok3()
    cores[NAMES[i]] = rep('x', caps[i])
    let e1 = mk(`e-eq-${i}`, cores)
    r = run(['--root', e1])
    check(`[E${i + 1}a] ${NAMES[i]} 恰 ${caps[i]} 字 → OK, 離開碼 0`, r.code === 0 && r.first === 'COUNT-CORE over=0 refsOver=off' && r.out.includes(`${NAMES[i]} core=${caps[i]} cap=${caps[i]} OK`), r.out)
    cores[NAMES[i]] = rep('x', caps[i] + 1)
    let e2 = mk(`e-gt-${i}`, cores)
    r = run(['--root', e2])
    check(`[E${i + 1}b] ${NAMES[i]} ${caps[i] + 1} 字 → OVER, 離開碼 1, over=1`, r.code === 1 && r.first === 'COUNT-CORE over=1 refsOver=off' && r.out.includes(`${NAMES[i]} core=${caps[i] + 1} cap=${caps[i]} OVER`), r.out)
}
{
    //兩個核心同時逾上限 → over=2, 且未逾者仍標 OK(不因他技能逾上限而連帶誤報)
    let cores = ok3()
    cores[NAMES[0]] = rep('x', 14001)
    cores[NAMES[2]] = rep('x', 23701)
    r = run(['--root', mk('e-two', cores)])
    check('[E4] 兩個核心逾上限 → over=2, 中間未逾者仍 OK', r.code === 1 && r.first === 'COUNT-CORE over=2 refsOver=off' && r.out.includes(`${NAMES[1]} core=200 cap=18300 OK`), r.out)
}

//[C] 計數方式: code point(星界字元一個算一, 不算兩個 UTF-16 單元)、中文、CRLF 之 \r 亦計
{
    let cores = ok3()
    cores[NAMES[0]] = '😀'.repeat(10)
    cores[NAMES[1]] = '中文字'.repeat(10)
    cores[NAMES[2]] = 'a\r\nb\r\n'
    r = run(['--root', mk('c1', cores)])
    check('[C1] 星界字元以 code point 計(10 個 😀 → 10, 非 20)', r.out.includes(`${NAMES[0]} core=10 cap=`), r.out)
    check('[C2] 中文以 code point 計(30 字 → 30)', r.out.includes(`${NAMES[1]} core=30 cap=`), r.out)
    check('[C3] CRLF 之 \\r 亦計(6 → 6)', r.out.includes(`${NAMES[2]} core=6 cap=`), r.out)
}

//[M] 缺檔
{
    let cores = ok3()
    delete cores[NAMES[1]]
    r = run(['--root', mk('m1', cores)])
    check('[M1] 缺一個技能 → MISSING, over 計入, 離開碼 1', r.code === 1 && r.first === 'COUNT-CORE over=1 refsOver=off' && r.out.includes(`${NAMES[1]} core=- cap=18300 MISSING`), r.out)
}

//[R] --refs
{
    let refs = {
        [NAMES[0]]: { 'eq.md': rep('x', 12000), 'gt.md': rep('x', 12001), 'small.md': rep('x', 5), 'note.txt': rep('x', 20000) },
        [NAMES[2]]: { 'big.md': rep('y', 30000) },
    }
    let r1 = mk('r1', ok3(), refs)
    r = run(['--root', r1, '--refs'])
    check('[R1] --refs: 逾 12,000 者標 REF-OVER 且計入 refsOver(gt.md 與 big.md 共 2), 離開碼仍 0', r.code === 0 && r.first === 'COUNT-CORE over=0 refsOver=2', r.out)
    check('[R2] 恰 12,000 不標 REF-OVER; 12,001 標', /references\/eq\.md 12000(?! REF-OVER)/.test(r.out) && r.out.includes('references/gt.md 12001 REF-OVER'), r.out)
    check('[R3] 非 .md 檔不列; 小檔列字數不標', !r.out.includes('note.txt') && r.out.includes('references/small.md 5\n'), r.out)
    r = run(['--root', r1])
    check('[R4] 未給 --refs: refsOver=off 且不列參考檔', r.first === 'COUNT-CORE over=0 refsOver=off' && !r.out.includes('references/'), r.out)
    r = run(['--root', mk('r2', Object.fromEntries([[NAMES[0], rep('x', 14001)], [NAMES[1], 'b'], [NAMES[2], 'c']]), refs), '--refs'])
    check('[R5] 核心逾上限與參考檔逾量並存 → over=1, refsOver=2, 離開碼 1', r.code === 1 && r.first === 'COUNT-CORE over=1 refsOver=2', r.out)
}

//[U] 用法錯誤: 離開碼 2, 無 COUNT-CORE 輸出
{
    let noCheck = (x) => !x.stdout.includes('COUNT-CORE')
    r = run(['--root', b1, '--nope'])
    check('[U1] 不認得之參數 → 離開碼 2, 印用法, 無檢查輸出', r.code === 2 && r.out.includes('不認得之參數: --nope') && r.out.includes('用法:') && noCheck(r), r.out)
    r = run(['--root'])
    check('[U2] --root 缺值 → 離開碼 2', r.code === 2 && r.out.includes('--root 缺值') && noCheck(r), r.out)
    r = run(['--root', path.join(fx, '不存在之root')])
    check('[U3] --root 下沒有 skills/ → 離開碼 2', r.code === 2 && noCheck(r), r.out)
    r = run(['extra'])
    check('[U4] 位置引數 → 離開碼 2', r.code === 2 && noCheck(r), r.out)
}

//[S] 對本庫實跑: 退出碼與第一行格式(不斷言當下字數, 只驗工具可在本庫執行且輸出格式正確)
r = run([])
check('[S1] 對本庫實跑: 第一行格式正確, 三技能各一行', /^COUNT-CORE over=\d+ refsOver=off$/.test(r.first) && NAMES.every(x => r.out.includes(`${x} core=`)), r.out)

fs.rmSync(fx, { recursive: true, force: true })
console.log(`RESULT cases=${n} fail=${bad}`)
process.exitCode = bad > 0 ? 1 : 0
