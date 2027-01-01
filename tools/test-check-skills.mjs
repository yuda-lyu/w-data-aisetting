//check-skills.mjs 之離線測試: node tools/test-check-skills.mjs → 末行 RESULT cases=N fail=0
//涵蓋新增之檢查([同步區塊]逐字比對、[工具]技能內指令用到本機沒有之工具〔含 pwsh、wmic〕、[連結]略過行內程式碼、[節號]「§N.M」自我引用之存在性)與既有行為之回歸;
//每案於暫存夾建假 repo(tools/check-skills.mjs 之副本＋最小合格之 skills/、CLAUDE_global.md、sync.bat、settings_global.json,並 git init),
//以子行程執行其 check-skills.mjs,解析首行 CHECK-SKILLS errors=N warnings=M 與各 ERROR／WARN 訊息;不動本機真實設定
//斷言標籤: [S1]~[S4]＝同步區塊之規則①~④(成員資料夾不存在;缺區塊／同名多組／標記不成對;內容不一致;非成員或未列於設定);
//          [T1]＝圍欄程式碼區塊內之指令位置; [T2]＝行內程式碼; [Ta]~[Tc]＝排除(a)同行或同段表明本機無或條件式、(b)同行含改用或替代、(c)路徑例外; [Tp]＝散文不算;
//          [Tw1]~[Tw4]＝清單加入 pwsh、wmic(指令位置、行內、已移除／須另裝／未內建之排除與其對照、散文不算); [L1]~[L5]＝連結檢查略過行內程式碼與其對照;
//          [N1]~[N10]＝節號(對得到、對不到、圍欄、跨文件前綴、最近之指向、本技能名、緊鄰檔名、聯集、路徑例外、CRLF); [R]＝既有行為回歸;
//          [Z1]~[Z4]＝[中立](dispatch-* 技能之現行敘述含代使用端取捨之禁詞:各報一條、中性對照組、歷程紀錄與非 dispatch 技能之例外與其負對照、逐字引官方原文之例外與其負對照);
//          [H1]~[H3]＝[隱形](罕見空白與不可見字元逐種各報、技能以外之檔、檔首 BOM 等負對照);
//          [D1]~[D2]＝[技能] 說明字數上限(200 可、201 不可,以 code point 計); [G1]~[G4]＝[全域](行數、位元組、情境表之技能名與其負對照)
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let fdT = fs.mkdtempSync(path.join(os.tmpdir(), 'test-check-skills-'))
let n = 0
let bad = 0
let check = (name, ok, info = '') => {
    n++
    if (!ok) {
        bad++
    }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` → ${String(info).slice(-600)}`}`)
}

let F = '```'
let L = (...ls) => ls.join('\n') + '\n'
let escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
let lineOf = (txt, token) => txt.split(/\r?\n/).findIndex((s) => s.includes(token)) + 1
let has = (list, ...subs) => list.some((s) => subs.every((x) => s.includes(x)))

//假技能之內容
let MEMBERS = ['role-operator-for-docx', 'role-operator-for-pptx', 'role-operator-for-xlsx']
let INSTALL = L('安裝 officecli 之共同段落第 1 行.', '第 2 行含中文與 `code`.', '', `${F}bash`, 'officecli --version', F, '最後一行.').trimEnd()
let ENGINE = L('引擎共同段落第 1 行.', '引擎共同段落第 2 行.').trimEnd()
let blk = (name, body) => `<!-- sync-block:${name} -->\n${body}\n<!-- /sync-block:${name} -->`
//memberMd, 成員技能(含兩組同步區塊); install／engine 為 null 時省略該區塊; extra 接在檔尾
let memberMd = (name, { install = INSTALL, engine = ENGINE, extra = '' } = {}) => {
    let parts = ['---', `name: ${name}`, `description: 測試用假技能 ${name}`, '---', '', `# ${name}`, '', `${name} 專屬前言.`, '']
    if (install !== null) {
        parts.push(blk('officecli-install', install), '', `${name} 專屬中段.`, '')
    }
    if (engine !== null) {
        parts.push(blk('officecli-engine', engine), '')
    }
    parts.push(`${name} 專屬結尾.`)
    return parts.join('\n') + '\n' + extra
}
let plainMd = (name, body = '') => L('---', `name: ${name}`, `description: 測試用假技能 ${name}`, '---', '', `# ${name}`, '') + body
let fpMember = (m) => `skills/${m}/SKILL.md`

//mkRepo, 建假 repo; files 以相對路徑覆蓋或新增檔案, 值為 null 表不建該檔
let mkRepo = (name, files = {}) => {
    let r = path.join(fdT, name)
    let all = {
        'skills/.npmrc': 'registry=https://registry.example.com/\n',
        'skills/package.json': JSON.stringify({ name: 'fake-skills', private: true, dependencies: {} }, null, 2) + '\n',
        'CLAUDE_global.md': L('# 全域設定', '', '純文字說明.'),
        'sync.bat': '@echo off\r\nrem test\r\n',
        'settings_global.json': '{ "a": 1 }\n',
        'skills/dispatch-codex/SKILL.md': plainMd('dispatch-codex', L('Codex 假技能.')),
        'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L('一般說明.')),
    }
    for (let m of MEMBERS) {
        all[fpMember(m)] = memberMd(m)
    }
    Object.assign(all, files)
    for (let [rp, content] of Object.entries(all)) {
        if (content === null) {
            continue
        }
        let fp = path.join(r, rp)
        fs.mkdirSync(path.dirname(fp), { recursive: true })
        fs.writeFileSync(fp, content)
    }
    fs.mkdirSync(path.join(r, 'tools'), { recursive: true })
    fs.copyFileSync(path.join(root, 'tools', 'check-skills.mjs'), path.join(r, 'tools', 'check-skills.mjs'))
    spawnSync('git', ['init', '-q'], { cwd: r })
    return r
}
let run = (repo, args = []) => {
    let r = spawnSync(process.execPath, [path.join(repo, 'tools', 'check-skills.mjs'), ...args], { encoding: 'utf8' })
    let out = (r.stdout || '') + (r.stderr || '')
    let ls = out.split(/\r?\n/)
    let m = /^CHECK-SKILLS errors=(\d+) warnings=(\d+)/.exec(ls[0]) || []
    return { code: r.status, out, first: ls[0], nErr: Number(m[1]), nWarn: Number(m[2]), errors: ls.filter((s) => s.startsWith('ERROR ')), warns: ls.filter((s) => s.startsWith('WARN  ')) }
}
//warnAt, 取某檔之工具提示 → ['行:工具', ...](排序)
let warnAt = (r, rp) => {
    let re = new RegExp(`^WARN  ${escRe(rp)}:(\\d+): 用到本機沒有之工具 (\\w+)\\(`)
    return r.warns.map((s) => re.exec(s)).filter(Boolean).map((m) => `${m[1]}:${m[2]}`).sort()
}
let sameSet = (got, want) => JSON.stringify([...got].sort()) === JSON.stringify([...want].sort())
let plainWarn = (name, body) => {
    let txt = plainMd('role-tester-for-plain', body)
    let r = run(mkRepo(name, { 'skills/role-tester-for-plain/SKILL.md': txt }))
    return { r, txt, got: warnAt(r, 'skills/role-tester-for-plain/SKILL.md') }
}

//====== 基準 ======
let base = run(mkRepo('base'))
check('[基準] 合格之假 repo: errors=0 warnings=0 離開碼 0, 且掃到 5 個技能', base.code === 0 && base.nErr === 0 && base.nWarn === 0 && /skills=5 /.test(base.first), base.out)

//====== 檢查一: 同步區塊 ======
//[S3] 某成員之區塊內容改一字 → error, 訊息含區塊名/技能名/相異行/兩邊內容/雜湊
let txtXlsx = memberMd('role-operator-for-xlsx', { install: INSTALL.replace('含中文與', '含英文與') })
let r = run(mkRepo('s3-oneword', { [fpMember('role-operator-for-xlsx')]: txtXlsx }))
let e = r.errors.find((s) => s.includes('officecli-install') && s.includes('role-operator-for-xlsx'))
check('[S3] 區塊內容改一字 → error(含區塊名、技能名、不一致), 只此一條', r.code === 1 && r.nErr === 1 && !!e && e.includes('不一致'), r.out)
check('[S3] 訊息指出相異行(區塊內第 2 行)與兩邊內容', !!e && e.includes('區塊內第 2 行') && e.includes('含英文與') && e.includes('含中文與'), e)
check('[S3] 訊息之 檔:行 指向 xlsx 之相異行', !!e && e.startsWith(`ERROR ${fpMember('role-operator-for-xlsx')}:${lineOf(txtXlsx, '含英文與')}:`), e)
let mh = e && /role-operator-for-docx=([0-9a-f]{8}) role-operator-for-pptx=([0-9a-f]{8}) role-operator-for-xlsx=([0-9a-f]{8})/.exec(e)
check('[S3] 訊息列各成員雜湊前 8 碼: docx=pptx 且 ≠ xlsx', !!mh && mh[1] === mh[2] && mh[1] !== mh[3], e)
check('[S3] 另一區塊(officecli-engine)不受影響', !has(r.errors, 'officecli-engine'), r.out)

//[S3] 基準為清單第一個成員: 改 docx → pptx 與 xlsx 皆與之不一致
r = run(mkRepo('s3-ref', { [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx', { engine: ENGINE.replace('第 2 行', '第 2 列') }) }))
check('[S3] 以清單第一個成員(docx)為基準: 其餘兩成員各報一條', r.nErr === 2 && has(r.errors, 'role-operator-for-pptx', '基準 role-operator-for-docx', 'officecli-engine') && has(r.errors, 'role-operator-for-xlsx', '基準 role-operator-for-docx', 'officecli-engine'), r.out)

//[S3] 只差行尾空白、CRLF、區塊首尾空行 → 不報
let txtPptx = memberMd('role-operator-for-pptx', {
    install: '\n\n' + INSTALL.split('\n').map((s) => `${s}  \t`).join('\n') + '\n\n',
    engine: ENGINE.split('\n').map((s) => `${s} `).join('\n'),
}).replace(/\n/g, '\r\n')
let txtXlsx2 = memberMd('role-operator-for-xlsx', { install: '\n' + INSTALL.split('\n').map((s) => `${s}\t`).join('\n') })
r = run(mkRepo('s3-ws', { [fpMember('role-operator-for-pptx')]: txtPptx, [fpMember('role-operator-for-xlsx')]: txtXlsx2 }))
check('[S3] 只差行尾空白/CRLF/區塊首尾空行 → 不報(errors=0 warnings=0)', r.code === 0 && r.nErr === 0 && r.nWarn === 0 && /skills=5 /.test(r.first), r.out)
check('[S3] 前項之夾具確實含 CRLF 與行尾空白(非空轉)', txtPptx.includes('\r\n') && txtPptx.includes('  \t\r\n') && txtXlsx2.includes('code`.\t\n'), JSON.stringify(txtPptx.slice(0, 200)))

//[S3] 行中空白不同 → 報(只放行行尾空白, 不放行行內)
r = run(mkRepo('s3-inner', { [fpMember('role-operator-for-pptx')]: memberMd('role-operator-for-pptx', { engine: ENGINE.replace('第 1 行', '第  1 行') }) }))
check('[S3] 行內多一個空白 → error(officecli-engine、role-operator-for-pptx)', r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-for-pptx', '不一致', '區塊內第 1 行'), r.out)

//[S3] 相異處在長行之後段: 訊息之窗口須含相異處(不只前 60 字)
let longA = (c) => 'A'.repeat(70) + c + '尾'
let engLong = (c) => L(longA(c), '引擎共同段落第 2 行.').trimEnd()
r = run(mkRepo('s3-long', {
    [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx', { engine: engLong('X') }),
    [fpMember('role-operator-for-pptx')]: memberMd('role-operator-for-pptx', { engine: engLong('X') }),
    [fpMember('role-operator-for-xlsx')]: memberMd('role-operator-for-xlsx', { engine: engLong('Y') }),
}))
e = r.errors.find((s) => s.includes('officecli-engine'))
check('[S3] 相異處在第 70 欄: 訊息窗口含兩邊之相異字元(Y vs X)', r.nErr === 1 && !!e && e.includes(`「…${'A'.repeat(20)}Y`) && e.includes(`「…${'A'.repeat(20)}X`), r.out)

//[S2] 某成員缺區塊
r = run(mkRepo('s2-missing', { [fpMember('role-operator-for-xlsx')]: memberMd('role-operator-for-xlsx', { engine: null }) }))
check('[S2] 成員缺區塊 → error(區塊名、技能名、缺此區塊), 只此一條', r.code === 1 && r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-for-xlsx', '缺此區塊'), r.out)

//[S2] 同名區塊出現兩組
r = run(mkRepo('s2-dup', { [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx', { extra: blk('officecli-install', INSTALL) + '\n' }) }))
check('[S2] 同名區塊兩組 → error(出現 2 組、技能名、區塊名), 只此一條', r.nErr === 1 && has(r.errors, 'officecli-install', 'role-operator-for-docx', '出現 2 組'), r.out)

//[S2] 開始標記無結束標記
r = run(mkRepo('s2-noend', { [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx').replace('<!-- /sync-block:officecli-install -->\n', '') }))
check('[S2] 開始標記無結束標記 → error(標記不成對), 且不另報缺區塊', r.nErr === 1 && has(r.errors, 'officecli-install', 'role-operator-for-docx', '標記不成對') && !has(r.errors, '缺此區塊'), r.out)

//[S2] 最後一組之結束標記缺漏(開始標記直到檔尾)
r = run(mkRepo('s2-eof', { [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx').replace('<!-- /sync-block:officecli-engine -->\n', '') }))
check('[S2] 開始標記直到檔尾無結束標記 → error(直到檔尾、標記不成對), 且不另報缺區塊', r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-for-docx', '直到檔尾', '標記不成對') && !has(r.errors, '缺此區塊'), r.out)

//[S2] 結束標記無開始標記
r = run(mkRepo('s2-nobegin', { [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx').replace('<!-- sync-block:officecli-engine -->\n', '') }))
check('[S2] 結束標記無開始標記 → error(標記不成對), 且不另報缺區塊', r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-for-docx', '沒有對應之開始標記') && !has(r.errors, '缺此區塊'), r.out)

//[S2][S4] 結束標記名稱與開始標記不符(其中一個名稱未列於設定)
r = run(mkRepo('s2-mismatch', { [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx').replace('<!-- /sync-block:officecli-engine -->', '<!-- /sync-block:officecli-instal -->') }))
check('[S2][S4] 結束標記名稱不符 → error(名稱不符)＋未列於設定之名稱 error, 共 2 條', r.nErr === 2 && has(r.errors, 'officecli-engine', '名稱不符') && has(r.errors, 'officecli-instal', '未列於'), r.out)

//[S4] 未列於設定之區塊名(任何 SKILL.md)
r = run(mkRepo('s4-unlisted', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L('一般說明.', '', blk('newname', '內容 A'))) }))
check('[S4] 非成員技能出現未列於設定之區塊名 → error(區塊名、未列於、技能名)', r.code === 1 && r.nErr === 1 && has(r.errors, 'newname', '未列於', 'role-tester-for-plain'), r.out)
r = run(mkRepo('s4-unlisted-member', { [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx', { extra: blk('another-name', 'x') + '\n' }) }))
check('[S4] 成員技能出現未列於設定之區塊名 → error(區塊名、未列於、技能名)', r.nErr === 1 && has(r.errors, 'another-name', '未列於', 'role-operator-for-docx'), r.out)

//[S4] 設定中之區塊名出現於非成員
r = run(mkRepo('s4-nonmember', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L('一般說明.', '', blk('officecli-install', INSTALL))) }))
check('[S4] 設定中之區塊名出現於非成員 → error(非成員、區塊名、技能名), 只此一條', r.nErr === 1 && has(r.errors, 'officecli-install', '非成員', 'role-tester-for-plain'), r.out)

//[S4] 圍欄程式碼區塊內與行內程式碼之標記字樣(說明文件)不算標記: 兩個對照
let doc = L('標記寫法如 `<!-- sync-block:newname -->` 與結束標記.', '', `${F}markdown`, '<!-- sync-block:newname -->', '內容', '<!-- /sync-block:newname -->', F)
let docMember = L('', `${F}markdown`, '<!-- sync-block:officecli-install -->', '範例', '<!-- /sync-block:officecli-install -->', F)
r = run(mkRepo('s4-fence', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', doc), [fpMember('role-operator-for-docx')]: memberMd('role-operator-for-docx', { extra: docMember }) }))
check('[S4] 圍欄內與行內程式碼之標記字樣不算: errors=0 warnings=0(成員檔內之範例亦不致變成第 2 組)', r.code === 0 && r.nErr === 0 && r.nWarn === 0, r.out)
r = run(mkRepo('s4-fence-ctl', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L('標記寫法:', '', '<!-- sync-block:newname -->', '內容', '<!-- /sync-block:newname -->')) }))
check('[S4] 對照: 同樣之標記放在圍欄外 → error(證明上一案之不報來自圍欄判斷)', r.nErr === 1 && has(r.errors, 'newname', '未列於'), r.out)

//[S4] 四個反引號之圍欄內含三個反引號之範例: 圍欄不因內層之三個反引號而結束, 其內標記仍不算
let doc4 = L('````markdown', '<!-- sync-block:newname -->', `${F}bash`, 'x', F, '<!-- /sync-block:newname -->', '````')
r = run(mkRepo('s4-fence4', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', doc4) }))
check('[S4] 四個反引號之圍欄含內層三個反引號之範例: 其內標記不算(errors=0)', r.code === 0 && r.nErr === 0 && r.nWarn === 0, r.out)

//[S1] 成員資料夾不存在 / 缺 SKILL.md
r = run(mkRepo('s1-nodir', { [fpMember('role-operator-for-xlsx')]: null }))
check('[S1] 成員技能資料夾不存在 → 每個區塊各一條 error(資料夾不存在、區塊名、技能名)', r.code === 1 && r.nErr === 2 && has(r.errors, 'officecli-install', 'role-operator-for-xlsx', '資料夾不存在') && has(r.errors, 'officecli-engine', 'role-operator-for-xlsx', '資料夾不存在'), r.out)
r = run(mkRepo('s1-noskillmd', { [fpMember('role-operator-for-xlsx')]: null, 'skills/role-operator-for-xlsx/note.txt': 'x' }))
check('[S1] 成員資料夾在而缺 SKILL.md → 同步區塊亦報(缺 SKILL.md,無法含此區塊)', has(r.errors, 'officecli-install', 'role-operator-for-xlsx', '缺 SKILL.md,無法含此區塊') && has(r.errors, 'officecli-engine', 'role-operator-for-xlsx', '缺 SKILL.md,無法含此區塊'), r.out)

//====== 檢查二: 技能內指令用到本機沒有之工具 ======
//[T1] 圍欄程式碼區塊內之指令位置(行首、縮排、管線、&&、;、括號、$()、提示字元 $)
let t1 = plainWarn('t1-fence', L('一般說明.', '', `${F}bash`,
    'jq .c1', '  rg x.c2', 'cat f | jq .c3', 'a && rg x.c4', 'x; jq .c5', '(rg x.c6)', 'v=$(jq .c7)', '$ jq .c8', 'echo "$(rg x.c9)"',
    'echo jq .n1', '# rg -n .n2', "printf 'a|jq'", 'ls ./rg/x.n3', 'which jq .n4', 'cat f.jq .n5', F))
let t1Want = [['c1', 'jq'], ['c2', 'rg'], ['c3', 'jq'], ['c4', 'rg'], ['c5', 'jq'], ['c6', 'rg'], ['c7', 'jq'], ['c8', 'jq'], ['c9', 'rg']].map(([k, t]) => `${lineOf(t1.txt, `.${k}`)}:${t}`)
check('[T1] 圍欄內指令位置(行首/縮排/管線/&&/;/括號/$()/$ 提示)各報一條, 且非指令位置(echo、註解、引號內、路徑、which)不報', sameSet(t1.got, t1Want) && t1.r.code === 0, `${t1.got.join(' ')} <> ${t1Want.join(' ')}\n${t1.r.out}`)
let w1 = t1.r.warns.find((s) => s.includes(`:${lineOf(t1.txt, '.c3')}:`))
check('[T1] 訊息格式: WARN <檔>:<行>: 用到本機沒有之工具 jq(替代);確屬條件式者於同段寫明「若有／本機未必有 jq」', w1 === `WARN  skills/role-tester-for-plain/SKILL.md:${lineOf(t1.txt, '.c3')}: 用到本機沒有之工具 jq(以 node 解析 JSON);確屬條件式者於同段寫明「若有／本機未必有 jq」`, w1)
check('[T1] 提示不計入錯誤(離開碼 0、errors=0)', t1.r.code === 0 && t1.r.nErr === 0 && t1.r.nWarn === 9, t1.r.first)

//[T1] 單一指令之基本案: curl ... | jq -r .x
let t1b = plainWarn('t1-basic', L('一般說明.', '', `${F}bash`, 'curl -s https://example.com/x | jq -r .x', F))
check('[T1] 圍欄內 curl ... | jq -r .x → warning 含 jq 與其行號, errors=0 warnings=1', t1b.r.nErr === 0 && t1b.r.nWarn === 1 && sameSet(t1b.got, [`${lineOf(t1b.txt, 'jq -r')}:jq`]), t1b.r.out)

//[T1] 說明段落緊接圍欄(中間無空行): 圍欄內之指令仍須以指令位置判定(不得被併入段落而漏掃)
let t1c = plainWarn('t1-adjacent', L('說明文字(無空行緊接圍欄):', `${F}bash`, 'jq .adj', F))
check('[T1] 段落緊接圍欄(無空行)時, 圍欄內之 jq 仍報', sameSet(t1c.got, [`${lineOf(t1c.txt, '.adj')}:jq`]), t1c.r.out)

//[T2] 行內程式碼之指令位置(含只有工具名者)
let t2 = plainWarn('t2-inline', L('用 `rg -n foo.i1` 搜尋.', '', '只有工具名 `jq` 亦算.', '', '管線 `curl x | jq -r .i3` 亦算.', '',
    '非指令位置: `jq-lint`、`.jq`、`myjq x`、`echo jq`、`a/rg/b`.'))
check('[T2] 行內程式碼: `rg -n ...`、僅工具名 `jq`、管線內 jq 各報一條, 非指令位置不報', sameSet(t2.got, [`${lineOf(t2.txt, '.i1')}:rg`, `${lineOf(t2.txt, '只有工具名')}:jq`, `${lineOf(t2.txt, '.i3')}:jq`]), `${t2.got.join(' ')}\n${t2.r.out}`)
check('[T2] 行內 rg 之訊息含替代說明(Grep 工具或 git grep)', has(t2.r.warns, `:${lineOf(t2.txt, '.i1')}:`, 'rg(Grep 工具或 git grep)'), t2.r.out)

//[Tp] 散文中未加反引號之 jq/rg 字樣不算(含表格)
let tp = plainWarn('tp-prose', L('資料用 jq 處理, ripgrep(rg)很快; jq 與 rg 於本機之狀態另述.', '', '| 工具 | 說明 |', '| --- | --- |', '| jq | JSON 處理 |', '| rg | 搜尋 |'))
check('[Tp] 散文與表格中無反引號之 jq/rg 字樣 → 不報(warnings=0)', tp.r.code === 0 && tp.r.nErr === 0 && tp.r.nWarn === 0 && /skills=5 /.test(tp.r.first), tp.r.out)

//[Ta] 排除(a): 同一行或同一段落表明本機無或條件式, 且指名該工具
let ta1 = plainWarn('ta1', L('本機未必有 `jq`,有才用:', '', `${F}bash`, 'curl x | jq .a1', F))
check('[Ta] 前一段寫「本機未必有 `jq`」(圍欄與其間隔一空行) → 不報', ta1.r.nWarn === 0 && ta1.r.nErr === 0, ta1.r.out)
let ta2 = plainWarn('ta2', L('本機沒有 jq 時改以 node 解析:', `${F}bash`, 'curl x | jq .a2', F))
check('[Ta] 前一段緊貼圍欄(無空行)寫「本機沒有 jq」 → 不報', ta2.r.nWarn === 0, ta2.r.out)
let ta3 = plainWarn('ta3', L(`${F}bash`, '# 本機無 jq 時此行不可用', 'curl x | jq .a3', F))
check('[Ta] 同一圍欄內之註解行寫「本機無 jq」 → 不報', ta3.r.nWarn === 0, ta3.r.out)
let ta4 = plainWarn('ta4', L('本機未必有 `rg`:', '', `${F}bash`, 'curl x | jq .a4', F))
check('[Ta] 條件式字樣指名之工具須與命中之工具相同(寫 rg 而用 jq → 仍報 jq)', sameSet(ta4.got, [`${lineOf(ta4.txt, '.a4')}:jq`]), ta4.r.out)
let ta5 = plainWarn('ta5', L('一般說明.', '', `${F}bash`, 'curl x | jq .a5', F, '', '(本機未必有 jq)'))
check('[Ta] 條件式字樣在圍欄「之後」之段落 → 不採計(仍報), 只採前一個非空段落', sameSet(ta5.got, [`${lineOf(ta5.txt, '.a5')}:jq`]), ta5.r.out)
let ta6 = plainWarn('ta6', L('本機未必有 jq.', '', '中間隔了一段無關說明.', '', `${F}bash`, 'jq .a6', F))
check('[Ta] 條件式字樣在更前面之段落(中間隔一段) → 不採計(仍報)', sameSet(ta6.got, [`${lineOf(ta6.txt, '.a6')}:jq`]), ta6.r.out)
let ta7 = plainWarn('ta7', L('`jq` 不存在時改以 node 解析.', '', '若有 `jq .a7b` 可直接用.'))
check('[Ta] 「<名> 不存在」與「若有 <名>」二式皆不報', ta7.r.nWarn === 0, ta7.r.out)
let ta8 = plainWarn('ta8', L('- 本機未必有 `jq`', '- 範例: `jq .a8`'))
check('[Ta] 同一段落(連續非空行之清單)內別行寫條件式 → 不報', ta8.r.nWarn === 0, ta8.r.out)

//[Tb] 排除(b): 同一行含「改用」或「替代」
let tb = plainWarn('tb', L('`jq .b1` 改用 node 取代.', '', '`rg x.b2` 之替代寫法見下.', '', '請 `jq .b3` 處理.', '本行說明改用 node.'))
check('[Tb] 同一行含「改用」或「替代」 → 不報; 僅同段另一行含「改用」 → 仍報(以行為界)', sameSet(tb.got, [`${lineOf(tb.txt, '.b3')}:jq`]), `${tb.got.join(' ')}\n${tb.r.out}`)

//[Tc] 排除(c): 路徑例外(dispatch-codex 之 rg), 且只放行 rg
let codexRg = L('Codex 假技能.', '', '讀檔用 `rg -n \'^\' -- f`.', '', `${F}powershell`, 'rg -n foo.k1', F)
r = run(mkRepo('tc-allow', { 'skills/dispatch-codex/SKILL.md': plainMd('dispatch-codex', codexRg), 'skills/dispatch-codex/references/x.md': codexRg }))
check('[Tc] dispatch-codex 之 SKILL.md 與 references 內之 rg(行內與圍欄) → 不報', r.nErr === 0 && r.nWarn === 0 && /skills=5 /.test(r.first), r.out)
let tcTxt = plainMd('dispatch-codex', L('Codex 假技能.', '', `${F}bash`, 'curl x | jq .k2', F))
r = run(mkRepo('tc-jq', { 'skills/dispatch-codex/SKILL.md': tcTxt }))
check('[Tc] 例外只放行 rg: dispatch-codex 內之 jq 仍報', sameSet(warnAt(r, 'skills/dispatch-codex/SKILL.md'), [`${lineOf(tcTxt, '.k2')}:jq`]), r.out)
r = run(mkRepo('tc-other', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', codexRg) }))
check('[Tc] 對照: 同樣內容放在他技能(role-tester-for-plain) → 報(證明上上案之不報來自路徑例外)', warnAt(r, 'skills/role-tester-for-plain/SKILL.md').length === 2 && r.nWarn === 2, r.out)

//[T1][T2] 掃描範圍: references 之 .md 與 CLAUDE_global.md 要掃, node_modules 內之 .md 不掃
let refTxt = L('# 參考', '', '用 `jq .r1` 解析.')
let glTxt = L('# 全域設定', '', '以 `rg x.g1` 搜尋.')
r = run(mkRepo('scope', {
    'skills/role-tester-for-plain/references/r.md': refTxt,
    'CLAUDE_global.md': glTxt,
    'skills/node_modules/pkg/README.md': L('用 `jq .nm` 解析.', '', `${F}bash`, 'jq .nm2', F),
}))
check('[T1][T2] 掃描範圍: references/*.md 與 CLAUDE_global.md 各報一條, skills/node_modules 內不掃', sameSet(warnAt(r, 'skills/role-tester-for-plain/references/r.md'), [`${lineOf(refTxt, '.r1')}:jq`]) && sameSet(warnAt(r, 'CLAUDE_global.md'), [`${lineOf(glTxt, '.g1')}:rg`]) && r.nWarn === 2, r.out)

//[T1] CRLF 檔之行號正確
let crlfTxt = L('一般說明.', '', `${F}bash`, 'curl x | jq .z1', F).replace(/\n/g, '\r\n')
r = run(mkRepo('crlf', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain').replace(/\n/g, '\r\n') + crlfTxt }))
check('[T1] SKILL.md 為 CRLF 時行號仍正確', sameSet(warnAt(r, 'skills/role-tester-for-plain/SKILL.md'), [`${lineOf(plainMd('role-tester-for-plain') + crlfTxt, '.z1')}:jq`]), r.out)

//--quiet: 首行之 warnings 計數保留, 但不印 WARN 行
r = run(mkRepo('quiet', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L('用 `jq .q1` 解析.')) }), ['--quiet'])
check('[T2] --quiet: 首行仍計 warnings=1, 不印 WARN 行', r.nWarn === 1 && r.warns.length === 0, r.out)

//====== 檢查三: [工具] 清單加入 pwsh、wmic ======
//[Tw1] 圍欄內指令位置
let tw1 = plainWarn('tw1-fence', L('一般說明.', '', `${F}bash`, 'pwsh -File a.ps1 # w1', 'wmic process get name # w2', 'cat x | pwsh -c y # w3', 'echo pwsh # n1', 'ls ./wmic/x # n2', 'mypwsh x # n3', F))
check('[Tw1] 圍欄內 pwsh、wmic 之指令位置(行首、管線後)各報一條, 非指令位置(echo、路徑、字尾相連)不報', sameSet(tw1.got, [`${lineOf(tw1.txt, '# w1')}:pwsh`, `${lineOf(tw1.txt, '# w2')}:wmic`, `${lineOf(tw1.txt, '# w3')}:pwsh`]), `${tw1.got.join(' ')}\n${tw1.r.out}`)
check('[Tw1] 訊息含替代說明(pwsh: powershell.exe 5.1; wmic: tasklist)', has(tw1.r.warns, `:${lineOf(tw1.txt, '# w1')}:`, 'pwsh(Windows 內建為 powershell.exe(5.1)') && has(tw1.r.warns, `:${lineOf(tw1.txt, '# w2')}:`, 'wmic(Windows 11 已移除;取 PID 用 tasklist'), tw1.r.out)
//[Tw2] 行內程式碼
let tw2 = plainWarn('tw2-inline', L('用 `pwsh -c x` 執行 w1.', '', '只有工具名 `wmic` 亦算 w2.', '', '非指令位置: `pwsh-lint`、`.wmic`.'))
check('[Tw2] 行內程式碼: `pwsh -c x`、僅工具名 `wmic` 各報一條, 非指令位置不報', sameSet(tw2.got, [`${lineOf(tw2.txt, 'w1.')}:pwsh`, `${lineOf(tw2.txt, 'w2.')}:wmic`]), `${tw2.got.join(' ')}\n${tw2.r.out}`)
//[Tw3] 寫明已移除、未內建、須另裝者不報(名稱之後 24 字內); 對照: 無此字樣仍報; 字樣離名稱太遠仍報
let tw3 = plainWarn('tw3-removed', L('取 PID 勿用 `wmic`(Windows 11 已移除).', '', 'PowerShell 7〔`pwsh`〕須另裝.', '', '本機未內建 `pwsh`.', '', '`wmic` 查程序(Windows 11 已移除,查詢回空不報錯).'))
check('[Tw3] 「已移除」「須另裝」「未內建」寫在名稱前後 24 字內 → 不報(warnings=0)', tw3.r.nWarn === 0 && tw3.r.nErr === 0, tw3.r.out)
let tw3b = plainWarn('tw3-control', L('可用 `pwsh` 執行 c1.', '', '`wmic` ' + '，說明'.repeat(10) + ' 已移除 c2.'))
check('[Tw3] 對照: 無條件字樣之 `pwsh`、字樣離名稱逾 24 字之 `wmic` 仍報', sameSet(tw3b.got, [`${lineOf(tw3b.txt, 'c1.')}:pwsh`, `${lineOf(tw3b.txt, 'c2.')}:wmic`]), `${tw3b.got.join(' ')}\n${tw3b.r.out}`)
//[Tw3] 字樣前之名稱須為獨立字(rg 不因 targets 之 rg 而被放行)
let tw3c = plainWarn('tw3-boundary', L('搜尋用 `rg -n foo` c3, 詳見下列說明文字與 org 及 rgx 已移除.'))
check('[Tw3] 條件字樣前之名稱須為獨立字: 詞尾之 rg(org)、詞首之 rg(rgx)不使行內 `rg` 被放行', sameSet(tw3c.got, [`${lineOf(tw3c.txt, 'c3')}:rg`]), `${tw3c.got.join(' ')}\n${tw3c.r.out}`)
//[Tw4] 散文不算
let tw4 = plainWarn('tw4-prose', L('Windows 內建為 PowerShell 5.1, pwsh 須另裝; wmic 於 Windows 11 已移除.', '', '| 工具 | 說明 |', '| --- | --- |', '| pwsh | PowerShell 7 |'))
check('[Tw4] 散文與表格中無反引號之 pwsh/wmic 字樣 → 不報', tw4.r.nWarn === 0 && tw4.r.nErr === 0, tw4.r.out)

//====== 檢查四: [連結] 略過行內程式碼 ======
let linkRun = (name, body) => {
    let txt = plainMd('role-tester-for-plain', body)
    let r = run(mkRepo(name, { 'skills/role-tester-for-plain/SKILL.md': txt }))
    return { r, txt, gone: r.errors.filter((s) => s.includes('連結目標不存在')).map((s) => /連結目標不存在: (\S+)/.exec(s)[1]).sort() }
}
let l1 = linkRun('l1-inline', L('正規式寫成行內程式碼: `[x](missing.md)` 與 `a](b.md`, 不是連結.'))
check('[L1] 行內程式碼內之 [x](missing.md) 與 a](b.md) 不算連結 → errors=0 warnings=0', l1.r.code === 0 && l1.r.nErr === 0 && l1.r.nWarn === 0, l1.r.out)
let l2 = linkRun('l2-mixed', L('`](in-code.md)` 並見 [y](missing2.md).'))
check('[L2] 同一行行內程式碼內之 ](in-code.md) 不報, 其外之 [y](missing2.md) 仍報(只此一條)', l2.r.nErr === 1 && sameSet(l2.gone, ['missing2.md']), l2.r.out)
let l3 = linkRun('l3-linktext', L('見 [`code`](missing3.md).'))
check('[L3] 連結文字內含行內程式碼, 其目標 missing3.md 在程式碼之外 → 仍報', l3.r.nErr === 1 && sameSet(l3.gone, ['missing3.md']), l3.r.out)
let l4 = linkRun('l4-double', L('雙反引號之行內程式碼: ``](dbl.md)``.'))
check('[L4] 雙反引號之行內程式碼內之 ](dbl.md) 不算連結', l4.r.nErr === 0 && l4.r.nWarn === 0, l4.r.out)
let l5 = linkRun('l5-control', L('對照: [z](missing5.md) 不在行內程式碼內.'))
check('[L5] 對照: 同樣之連結語法放在行內程式碼之外 → 報(證明 L1 之不報來自行內程式碼判斷)', l5.r.nErr === 1 && sameSet(l5.gone, ['missing5.md']), l5.r.out)

//====== 檢查五: [節號] 技能內「§N.M」自我引用之存在性 ======
let sectWarnAt = (r, rp) => {
    let re = new RegExp(`^WARN  ${escRe(rp)}:(\\d+): 「§([\\d.]+)」在(.+?)內找不到`)
    return r.warns.map((s) => re.exec(s)).filter(Boolean).map((m) => `${m[1]}:${m[2]}`).sort()
}
let plainSect = (name, body, extra = {}) => {
    let txt = plainMd('role-tester-for-plain', body)
    let r = run(mkRepo(name, { 'skills/role-tester-for-plain/SKILL.md': txt, ...extra }))
    return { r, txt, got: sectWarnAt(r, 'skills/role-tester-for-plain/SKILL.md') }
}
//[N1] 引用對得到標題(含上層由子標題滿足、`## §N` 與 `## N` 寫法)
let n1 = plainSect('n1-ok', L('## 1. 甲', '見 §1.1、§2 與 §3(上層由 3.1 滿足)、§4、§5.', '### 1.1 乙', '## 2. 丙', '### 3.1 丁', '## §4 戊', '## 5 己'))
check('[N1] 引用對得到標題(N.M、N、上層由子標題滿足、`## §4`、`## 5`) → 不報(warnings=0)', n1.got.length === 0 && n1.r.nWarn === 0 && n1.r.nErr === 0, n1.r.out)
//[N2] 對不到: N.M 與頂層 N
let n2 = plainSect('n2-missing', L('## 1. 甲', '### 1.1 乙', '見 §1.2 與 §9.', '另見 §1.1.'))
check('[N2] 引用之 §1.2(無此標題)與 §9(無此節)各報一條, 存在之 §1.1 不報; 訊息含 檔:行、「本技能內找不到」', sameSet(n2.got, [`${lineOf(n2.txt, '§1.2')}:1.2`, `${lineOf(n2.txt, '§1.2')}:9`]) && has(n2.r.warns, `skills/role-tester-for-plain/SKILL.md:${lineOf(n2.txt, '§1.2')}:`, '「§1.2」在本技能內找不到對應之編號標題'), `${n2.got.join(' ')}\n${n2.r.out}`)
check('[N2] 提示不計入錯誤(離開碼 0)', n2.r.code === 0 && n2.r.nErr === 0 && n2.r.nWarn === 2, n2.r.first)
//[N3] 圍欄內之 § 與標題不算
let n3 = plainSect('n3-fence', L('## 1. 甲', `${F}text`, '見 §9.9(圍欄內)', '## 7. 假標題(圍欄內)', F, '見 §7 與 §8.'))
check('[N3] 圍欄內之 §9.9 不查; 圍欄內之「## 7.」不算標題(§7 仍報), §8 無標題亦報', sameSet(n3.got, [`${lineOf(n3.txt, '見 §7')}:7`, `${lineOf(n3.txt, '見 §7')}:8`]), `${n3.got.join(' ')}\n${n3.r.out}`)
//[N4] 跨文件引用不查: 他技能名(skill[名]、裸名)、全域設定、全域、README、CLAUDE.md、該技能、年份(文獻)、清單後項
let n4 = plainSect('n4-cross', L('## 1. 甲',
    '見 skill[dispatch-codex] §9.1.',
    '見 dispatch-codex §9.2.',
    '見全域設定 §99.1.',
    '見全域 §98.2.',
    '見 README §97.3 與 CLAUDE.md §96.4.',
    '見 skill[role-operator-for-docx] 之 `references/x.md`（§95.5、§94.6、§93.7）.',
    '作法見該技能 §92.8.',
    '依 Liang & Hale 2010，§2.2.',
    '原全域 §14 與 §12.2.'))
check('[N4] 前綴為他技能(skill[名]/裸名)、全域設定、全域、README、CLAUDE.md、該技能、文獻年份,及其後之清單項 → 皆不查(warnings=0)', n4.got.length === 0 && n4.r.nWarn === 0, `${n4.got.join(' ')}\n${n4.r.out}`)
//[N5] 最近之指向為準: 本技能字樣在他技能名之後 → 自我(要查); 全域設定在本技能字樣之後 → 跨文件
let n5 = plainSect('n5-nearest', L('## 1. 甲', '見 skill[dispatch-codex] 之作法;本技能 §77.1 另述.', '本技能與之不符時以套件為準(全域設定 §13.2).'))
check('[N5] 最近之指向為準: 「skill[他技能] … 本技能 §77.1」要查(報), 「本技能 … 全域設定 §13.2」不查', sameSet(n5.got, [`${lineOf(n5.txt, '§77.1')}:77.1`]), `${n5.got.join(' ')}\n${n5.r.out}`)
//[N6] 自己之技能名為自我引用(skill[role-tester-for-plain]、裸名)
let n6 = plainSect('n6-ownname', L('## 1. 甲', '見 skill[role-tester-for-plain] §66.1.', '見 role-tester-for-plain §66.2.', '見 skill[role-tester-for-plain] §1.'))
check('[N6] 前綴為本技能名者仍屬自我引用: 無此標題之 §66.1、§66.2 報, 存在之 §1 不報', sameSet(n6.got, [`${lineOf(n6.txt, '§66.1')}:66.1`, `${lineOf(n6.txt, '§66.2')}:66.2`]), `${n6.got.join(' ')}\n${n6.r.out}`)
//[N7] 緊鄰 <檔名>.md 者查該檔(而非聯集); 本技能內無此檔名者為他技能之檔, 不查
let n7 = plainSect('n7-file', L('## 3. 甲(SKILL.md 有 3)', '見 `references/b.md` §3 與 `references/a.md` §3.', '見 `references/other.md` §55.'), {
    'skills/role-tester-for-plain/references/a.md': L('# a', '', '## 3. 有第 3 節'),
    'skills/role-tester-for-plain/references/b.md': L('# b', '', '## 1. 只有第 1 節'),
})
check('[N7] 緊鄰 .md 檔名者查該檔: b.md 無 §3 → 報(即使 SKILL.md 有 §3); a.md 有 §3 → 不報; 本技能內無 other.md → 不查', sameSet(n7.got, [`${lineOf(n7.txt, 'b.md')}:3`]) && n7.r.nWarn === 1 && has(n7.r.warns, '「§3」在b.md內找不到'), `${n7.got.join(' ')}\n${n7.r.out}`)
//[N8] references 內之 § 以本技能全部 .md 之標題聯集查(SKILL.md 之節亦算)
let n8 = plainSect('n8-union', L('## 2. 主檔第 2 節'), { 'skills/role-tester-for-plain/references/r.md': L('# r', '', '見 §2 與 §88.') })
check('[N8] references/r.md 內之 §2 對得到 SKILL.md 之標題(不報), §88 哪裡都沒有(報)', sameSet(sectWarnAt(n8.r, 'skills/role-tester-for-plain/references/r.md'), [`3:88`]) && n8.r.nWarn === 1, n8.r.out)
//[N11] 標題編號須整段相符: §1 不被 10.1 滿足、§1.1 不被 1.10 滿足、「## 3rd 方」之 3 不算編號
let n11 = plainSect('n11-prefix', L('## 10. 甲', '### 10.1 乙', '## 2. 丙', '### 2.10 丁', '## 3rd 方', '見 §1、§2.1、§3.'))
check('[N11] 標題編號整段相符: §1(只有 10.1)、§2.1(只有 2.10)、§3(只有「3rd 方」)皆報', sameSet(n11.got, [`${lineOf(n11.txt, '見 §1')}:1`, `${lineOf(n11.txt, '見 §1')}:2.1`, `${lineOf(n11.txt, '見 §1')}:3`]), `${n11.got.join(' ')}\n${n11.r.out}`)
//[N10] CRLF 檔之行號正確; --quiet 保留計數
let n10txt = plainMd('role-tester-for-plain', L('## 1. 甲', '見 §31.2.')).replace(/\n/g, '\r\n')
r = run(mkRepo('n10-crlf', { 'skills/role-tester-for-plain/SKILL.md': n10txt }), ['--quiet'])
check('[N10] CRLF 檔: 行號正確(§31.2 在第 ' + lineOf(n10txt, '§31.2') + ' 行); --quiet 首行仍計 warnings=1 而不印 WARN 行', r.nWarn === 1 && r.warns.length === 0 && /warnings=1 /.test(r.first), r.out)
r = run(mkRepo('n10-crlf2', { 'skills/role-tester-for-plain/SKILL.md': n10txt }))
check('[N10] CRLF 檔: WARN 訊息之行號正確', sameSet(sectWarnAt(r, 'skills/role-tester-for-plain/SKILL.md'), [`${lineOf(n10txt, '§31.2')}:31.2`]), r.out)

//====== 既有行為回歸 ======
r = run(mkRepo('reg-link', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L('見 [說明](missing.md).')) }))
check('[R] 連結目標不存在仍為 error(連結目標不存在: missing.md), 離開碼 1', r.code === 1 && r.nErr === 1 && has(r.errors, 'role-tester-for-plain', '連結目標不存在: missing.md'), r.out)
r = run(mkRepo('reg-ref', { 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L('見 skill[no-such-skill].')) }))
check('[R] 引用之技能不存在仍為 error', r.code === 1 && r.nErr === 1 && has(r.errors, '引用之技能不存在: skill[no-such-skill]'), r.out)
r = run(mkRepo('reg-bat', { 'sync.bat': '@echo off\nrem lf\n' }))
check('[R] sync.bat 含 LF 仍為 error(須全為 CRLF)', r.code === 1 && has(r.errors, 'sync.bat', '須全為 CRLF'), r.out)

//====== [命名] 技能名之規則 ======
//合規與例外者不報;違規者各報一條(訊息含資料夾名與「不合命名規則」);第 2 字 er 或 or 結尾皆合規(使用者 2026-12-05 裁示 role-operator-for-*)
let skillFiles = (...names) => Object.fromEntries(names.map((nm) => [`skills/${nm}/SKILL.md`, plainMd(nm)]))
r = run(mkRepo('m-ok', skillFiles('role-maker-for-a-b', 'role-reviewer-for-a1', 'role-editor-for-x', 'dispatch-foo-bar', 'fetch-web', 'manage-claude', 'update-pks')))
check('[M1] 合規(role-<er 或 or>-for-<用途>,含夾具之 role-operator-for-*)與例外(dispatch-*、fetch-*、manage-*、update-pks)皆不報', r.code === 0 && r.nErr === 0, r.out)
let mBad = ['role-make-for-x', 'role-er-for-x', 'role-or-for-x', 'role-operat-for-x', 'role-maker-x', 'role-maker-for', 'maker-for-x', 'convert-x', 'update-pks-x', 'dispatch', 'manage', 'role-operator-doc']
r = run(mkRepo('m-bad', skillFiles(...mBad)))
check('[M2] 違規者各報一條: 第 2 字非 er／or 結尾或只有 er／or、缺 for(含 role-operator-doc 舊式)、for 後無用途、非 role 開頭、update-pks 加字尾、dispatch 與 manage 無用途', r.code === 1 && r.nErr === mBad.length && mBad.every((s) => has(r.errors, `skills/${s}:`, `技能名「${s}」不合命名規則`)), r.out)

//====== [舊名] tools/renamed-skills.json ======
let RN = JSON.stringify({ renamed: { 'old-skill': 'role-maker-for-new' }, retiredPrefixes: { 'old-fam-': 'role-maker-for-fam-' } })
let o1txt = L('見 skill[role-maker-for-new].', '舊稱 old-skill 已廢.', 'my-old-skill 與 old-skill_x 與 xold-skill 不算.', '改名紀錄: old-skill → role-maker-for-new.', '家族 old-fam-abc 已退役.')
r = run(mkRepo('o-hit', {
    ...skillFiles('role-maker-for-new'),
    'tools/renamed-skills.json': RN,
    'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', o1txt),
    'CLAUDE_global.md': L('# 全域設定', '', '用 old-skill.'),
    'sgud/state/state.md': L('# 狀態', 'old-skill-ext 亦算.'),
    'skillsOld/x/SKILL.md': L('old-skill'),
    'skillsTemp/y.md': L('old-skill'),
    'CLAUDE_temp1.md': L('old-skill'),
    'g_note.md': L('old-skill'),
    'sgud/exp/experience_20261205.md': L('old-skill'),
}))
let pl = 'skills/role-tester-for-plain/SKILL.md'
let o1at = (rp, txt, tok) => `${rp}:${lineOf(txt, tok)}:`
check('[O1] 舊名出現於技能、全域設定、sgud 各報一條(含檔:行與新名); 舊名之後接連字號者亦報', r.code === 1 &&
    has(r.errors, o1at(pl, plainMd('role-tester-for-plain', o1txt), '舊稱 old-skill'), '舊技能名 old-skill', '已改名為 role-maker-for-new') &&
    has(r.errors, 'CLAUDE_global.md:3:', '舊技能名 old-skill') && has(r.errors, 'sgud/state/state.md:2:', '舊技能名 old-skill'), r.out)
check('[O2] 已退役之前綴(old-fam-*)報一條', has(r.errors, o1at(pl, plainMd('role-tester-for-plain', o1txt), 'old-fam-abc'), '舊技能名 old-fam-*', 'role-maker-for-fam-*'), r.out)
check('[O3] 不報: 前接連字號／後接底線／前接英數者、同行寫出新名之改名紀錄、skillsOld/、skillsTemp/、使用者草稿、日期歸檔、renamed-skills.json 本身', r.nErr === 4 &&
    !has(r.errors, 'skillsOld/') && !has(r.errors, 'skillsTemp/') && !has(r.errors, 'CLAUDE_temp1.md') && !has(r.errors, 'g_note.md') && !has(r.errors, 'experience_20261205.md') &&
    !has(r.errors, 'ERROR tools/renamed-skills.json') && !has(r.errors, o1at(pl, plainMd('role-tester-for-plain', o1txt), 'my-old-skill')) && !has(r.errors, o1at(pl, plainMd('role-tester-for-plain', o1txt), '改名紀錄')), r.out)
r = run(mkRepo('o-none', { ...skillFiles('role-maker-for-new'), 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', o1txt) }))
check('[O4] 無 tools/renamed-skills.json 時不查舊名(對照組: 同一內容 errors=0)', r.code === 0 && r.nErr === 0, r.out)
r = run(mkRepo('o-cfg', { 'tools/renamed-skills.json': JSON.stringify({ renamed: { 'role-tester-for-plain': 'role-maker-for-gone' } }) }))
check('[O5] 設定自檢: 舊名仍為技能資料夾、新名不是技能,各報一條(該技能自身 SKILL.md 之舊名亦報)', r.code === 1 && has(r.errors, '舊名 role-tester-for-plain 仍為 skills/ 下之技能資料夾') && has(r.errors, '新名 role-maker-for-gone 不是 skills/ 下之技能'), r.out)
r = run(mkRepo('o-badjson', { 'tools/renamed-skills.json': '{ bad' }))
check('[O6] renamed-skills.json 非合法 JSON 為 error', r.code === 1 && has(r.errors, 'tools/renamed-skills.json', '不是合法 JSON'), r.out)

//====== [中立] dispatch-* 技能之現行敘述不得代使用端取捨 ======
let zFiles = (extra = {}) => ({ ...extra })
let zBan = ['勿走', '勿送', '殿後', '只送無害']
let zTxt = plainMd('dispatch-codex', L('Codex 假技能.', `敏感內容${zBan[0]}此條.`, `含個人資料者${zBan[1]}.`, `置於清單${zBan[2]}.`, `${zBan[3]}短提示.`))
let zRef = L('# 共同敘述', '', `參考檔內之${zBan[0]}亦報.`)
r = run(mkRepo('z-hit', zFiles({ 'skills/dispatch-codex/SKILL.md': zTxt, 'skills/dispatch-codex/references/common.md': zRef })))
check('[Z1] dispatch-* 之 SKILL.md 與 references 含禁詞各報一條(4+1 條),訊息含禁詞與 檔:行', r.code === 1 && r.nErr === 5 &&
    zBan.every((w) => has(r.errors, `skills/dispatch-codex/SKILL.md:${lineOf(zTxt, w)}:`, `「${w}」`)) && has(r.errors, `skills/dispatch-codex/references/common.md:3:`, `「${zBan[0]}」`), r.out)
check('[Z1] 訊息指引改寫方向(標示資料政策、由使用端自行決定)', has(r.errors, '標示該模型之資料政策', '由使用端依其專案自行決定'), r.out)

let zCleanTxt = plainMd('dispatch-codex', L('Codex 假技能.', '敏感內容之資料政策見官方〈Privacy〉,是否使用由使用端依其專案自行決定.'))
r = run(mkRepo('z-clean', zFiles({ 'skills/dispatch-codex/SKILL.md': zCleanTxt })))
check('[Z2] 對照組: 同結構之中性敘述 → errors=0 warnings=0', r.code === 0 && r.nErr === 0 && r.nWarn === 0, r.out)

let zHist = L('# 查核歷程', '', `當時之措詞: 敏感內容${zBan[0]}、${zBan[2]}、${zBan[3]}、${zBan[1]}個人資料.`)
r = run(mkRepo('z-hist', zFiles({ 'skills/dispatch-codex/references/codex-check-history.md': zHist, 'skills/role-tester-for-plain/SKILL.md': plainMd('role-tester-for-plain', L(`非 dispatch 技能之${zBan[0]}不查.`)) })))
check('[Z3] 例外: references/*-check-history.md 之歷程紀錄、非 dispatch-* 技能 → 不報', r.code === 0 && r.nErr === 0, r.out)
let zHist2 = L('# 其他參考檔', '', `名為 check-history 但不符檔名規則之檔: ${zBan[0]}.`)
r = run(mkRepo('z-hist2', zFiles({ 'skills/dispatch-codex/references/check-history-notes.md': zHist2 })))
check('[Z3] 負對照: 檔名非 *-check-history.md 者仍報', r.code === 1 && r.nErr === 1 && has(r.errors, 'check-history-notes.md:3:'), r.out)

let zQuote = L('Codex 假技能.',
    `官方原文載明「該模型${zBan[0]}個人資料」,為逐字引用.`,
    `官方原文載明「資料可能用於訓練」後,本文仍寫${zBan[0]}.`,
    `官方載明「請${zBan[1]}機密」與「請${zBan[3]}」二句.`,
    `本行不含該二字,但「${zBan[2]}」在引號內.`)
r = run(mkRepo('z-quote', zFiles({ 'skills/dispatch-codex/SKILL.md': plainMd('dispatch-codex', zQuote) })))
let zQt = plainMd('dispatch-codex', zQuote)
check('[Z4] 例外: 同一行含「官方」且禁詞位於「」內之逐字引用 → 不報(第 1、3 行)', !has(r.errors, `SKILL.md:${lineOf(zQt, '該模型')}:`) && !has(r.errors, `SKILL.md:${lineOf(zQt, '請勿送機密')}:`), r.out)
check('[Z4] 負對照: 「」已關閉後同行再出現之禁詞、同行無「官方」者仍報(各一條,共 2 條)', r.code === 1 && r.nErr === 2 &&
    has(r.errors, `SKILL.md:${lineOf(zQt, '本文仍寫')}:`, `「${zBan[0]}」`) && has(r.errors, `SKILL.md:${lineOf(zQt, '本行不含該二字')}:`, `「${zBan[2]}」`), r.out)

//====== [隱形] 罕見空白與不可見字元 ======
let cps = [0xa0, 0xad, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0x2028, 0x2029, 0x2060, 0xfeff]
let uName = (c) => 'U+' + c.toString(16).toUpperCase().padStart(4, '0')
let hTxt = plainMd('role-tester-for-plain', L(...cps.map((c) => `記號${uName(c)}此${String.fromCodePoint(c)}處.`)))
r = run(mkRepo('h-md', { 'skills/role-tester-for-plain/SKILL.md': hTxt }))
check('[H1] 技能 .md 內每一種字元各報一條 WARN(檔:行、U+ 碼), 不算 error', r.code === 0 && r.nErr === 0 && r.nWarn === cps.length &&
    cps.every((c) => has(r.warns, `skills/role-tester-for-plain/SKILL.md:${lineOf(hTxt, `記號${uName(c)}此`)}:`, uName(c))), r.out)
let hZw = String.fromCodePoint(0x200b)
r = run(mkRepo('h-tool', { 'tools/x.mjs': `//工具${hZw}檔${hZw}內\nlet a = 1\n`, 'sgud/a.md': `經驗${String.fromCodePoint(0xa0)}檔\n` }))
check('[H2] 技能以外之入版控文字檔(工具、sgud)亦查; 同一行同一字元合併為一條並附次數', r.nErr === 0 && r.nWarn === 2 && has(r.warns, 'tools/x.mjs:1:', 'U+200B', '2 處') && has(r.warns, 'sgud/a.md:1:', 'U+00A0', '1 處'), r.out)
r = run(mkRepo('h-bom', { 'tools/y.mjs': String.fromCodePoint(0xfeff) + 'let a = 1\n', 'sgud/b.md': `全形空格　與一般空格 及 U+00A0 字樣\n` }))
check('[H3] 負對照: 檔首 BOM、全形空格(U+3000)、以可見文字寫之 U+00A0 → 不報', r.code === 0 && r.nErr === 0 && r.nWarn === 0, r.out)

//====== [引數] SKILL.md 之 $ 緊接數字 ======
let aMd = L('---', 'name: role-tester-for-plain', 'description: 說明.', '---', '', '# x', '', '單價 $4.', '', "awk '{print $(1)}' 與 \$B 與 \\u00241.")
r = run(mkRepo('a-1', { 'skills/role-tester-for-plain/SKILL.md': aMd }))
check('[A1] SKILL.md 之 $4 → error(檔:行); $(1)、$B、\\u00241 不報', r.code === 1 && r.nErr === 1 && has(r.errors, `SKILL.md:${lineOf(aMd, '單價')}`, '$ 緊接數字'), r.out)
r = run(mkRepo('a-2', { 'skills/role-tester-for-plain/references/x.md': L('# x', '', '單價 $4.'), 'README.md': L('# r', '', '$4') }))
check('[A2] references/ 與技能以外之檔 → 不報', r.code === 0 && r.nErr === 0, r.out)

//====== [技能] 說明字數上限、[全域] 大小與情境表 ======
let dMd = (desc) => L('---', 'name: role-tester-for-plain', `description: ${desc}`, '---', '', '# x', '', '一般說明.')
//以 BMP 外之字(每字 2 個 UTF-16 單位)驗上限依 code point 計,不依 .length
let dBig = String.fromCodePoint(0x20000)
r = run(mkRepo('d-200', { 'skills/role-tester-for-plain/SKILL.md': dMd(dBig.repeat(200)) }))
check('[D1] 說明 200 字(400 個 UTF-16 單位) → 不報', r.code === 0 && r.nErr === 0 && r.nWarn === 0, r.out)
r = run(mkRepo('d-201', { 'skills/role-tester-for-plain/SKILL.md': dMd('說'.repeat(201)) }))
check('[D2] 說明 201 字 → error, 訊息含字數', r.code === 1 && r.nErr === 1 && has(r.errors, 'role-tester-for-plain/SKILL.md', 'description 201 字'), r.out)

let gLines = (k) => L('# 全域設定', ...Array.from({ length: k - 1 }, () => '字.'))
r = run(mkRepo('g-160', { 'CLAUDE_global.md': gLines(160) }))
check('[G1] 全域設定 160 行 → 不報', r.code === 0 && r.nErr === 0, r.out)
r = run(mkRepo('g-161', { 'CLAUDE_global.md': gLines(161) }))
check('[G2] 全域設定 161 行 → error', r.code === 1 && r.nErr === 1 && has(r.errors, 'CLAUDE_global.md', '161 行'), r.out)
let gBytes = (k) => '# 全域設定\n' + 'a'.repeat(k - Buffer.byteLength('# 全域設定\n') - 1) + '\n'
r = run(mkRepo('g-b13000', { 'CLAUDE_global.md': gBytes(13000) }))
let r2 = run(mkRepo('g-b13001', { 'CLAUDE_global.md': gBytes(13001) }))
check('[G3] 全域設定 13,000 位元組不報、13,001 報', r.code === 0 && r2.code === 1 && r2.nErr === 1 && has(r2.errors, '13001 位元組'), r.out + r2.out)
let gTable = L('# 全域設定', '', '## 0. 情境與技能', '', '| 情境 | 技能 |', '|---|---|', '| 檔名含 no-such-left | role-tester-for-plain;檔名含 `e2e-` 者另加 dispatch-codex |', '| 乙 | role-tester-for-gone |', '', '## 1. 其他', '', '| 甲 | no-such-table |')
r = run(mkRepo('g-table', { 'CLAUDE_global.md': gTable }))
check('[G4] 情境表右欄之不存在技能報一條(檔:行); 左欄、既有技能、`e2e-`、他節之表不報', r.code === 1 && r.nErr === 1 && has(r.errors, `CLAUDE_global.md:${lineOf(gTable, 'role-tester-for-gone')}:`, 'role-tester-for-gone'), r.out)

fs.rmSync(fdT, { recursive: true, force: true })
console.log(`RESULT cases=${n} fail=${bad}`)
process.exitCode = bad > 0 ? 1 : 0
