//check-skills.mjs 之離線測試: node tools/test-check-skills.mjs → 末行 RESULT cases=N fail=0
//涵蓋新增之兩項檢查([同步區塊]逐字比對、[工具]技能內指令用到本機沒有之工具)與既有行為之回歸;
//每案於暫存夾建假 repo(tools/check-skills.mjs 之副本＋最小合格之 skills/、CLAUDE_global.md、sync.bat、settings_global.json,並 git init),
//以子行程執行其 check-skills.mjs,解析首行 CHECK-SKILLS errors=N warnings=M 與各 ERROR／WARN 訊息;不動本機真實設定
//斷言標籤: [S1]~[S4]＝同步區塊之規則①~④(成員資料夾不存在;缺區塊／同名多組／標記不成對;內容不一致;非成員或未列於設定);
//          [T1]＝圍欄程式碼區塊內之指令位置; [T2]＝行內程式碼; [Ta]~[Tc]＝排除(a)同行或同段表明本機無或條件式、(b)同行含改用或替代、(c)路徑例外; [Tp]＝散文不算; [R]＝既有行為回歸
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
let MEMBERS = ['role-operator-docx', 'role-operator-pptx', 'role-operator-xlsx']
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
        'skills/role-plain/SKILL.md': plainMd('role-plain', L('一般說明.')),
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
    let txt = plainMd('role-plain', body)
    let r = run(mkRepo(name, { 'skills/role-plain/SKILL.md': txt }))
    return { r, txt, got: warnAt(r, 'skills/role-plain/SKILL.md') }
}

//====== 基準 ======
let base = run(mkRepo('base'))
check('[基準] 合格之假 repo: errors=0 warnings=0 離開碼 0, 且掃到 5 個技能', base.code === 0 && base.nErr === 0 && base.nWarn === 0 && /skills=5 /.test(base.first), base.out)

//====== 檢查一: 同步區塊 ======
//[S3] 某成員之區塊內容改一字 → error, 訊息含區塊名/技能名/相異行/兩邊內容/雜湊
let txtXlsx = memberMd('role-operator-xlsx', { install: INSTALL.replace('含中文與', '含英文與') })
let r = run(mkRepo('s3-oneword', { [fpMember('role-operator-xlsx')]: txtXlsx }))
let e = r.errors.find((s) => s.includes('officecli-install') && s.includes('role-operator-xlsx'))
check('[S3] 區塊內容改一字 → error(含區塊名、技能名、不一致), 只此一條', r.code === 1 && r.nErr === 1 && !!e && e.includes('不一致'), r.out)
check('[S3] 訊息指出相異行(區塊內第 2 行)與兩邊內容', !!e && e.includes('區塊內第 2 行') && e.includes('含英文與') && e.includes('含中文與'), e)
check('[S3] 訊息之 檔:行 指向 xlsx 之相異行', !!e && e.startsWith(`ERROR ${fpMember('role-operator-xlsx')}:${lineOf(txtXlsx, '含英文與')}:`), e)
let mh = e && /role-operator-docx=([0-9a-f]{8}) role-operator-pptx=([0-9a-f]{8}) role-operator-xlsx=([0-9a-f]{8})/.exec(e)
check('[S3] 訊息列各成員雜湊前 8 碼: docx=pptx 且 ≠ xlsx', !!mh && mh[1] === mh[2] && mh[1] !== mh[3], e)
check('[S3] 另一區塊(officecli-engine)不受影響', !has(r.errors, 'officecli-engine'), r.out)

//[S3] 基準為清單第一個成員: 改 docx → pptx 與 xlsx 皆與之不一致
r = run(mkRepo('s3-ref', { [fpMember('role-operator-docx')]: memberMd('role-operator-docx', { engine: ENGINE.replace('第 2 行', '第 2 列') }) }))
check('[S3] 以清單第一個成員(docx)為基準: 其餘兩成員各報一條', r.nErr === 2 && has(r.errors, 'role-operator-pptx', '基準 role-operator-docx', 'officecli-engine') && has(r.errors, 'role-operator-xlsx', '基準 role-operator-docx', 'officecli-engine'), r.out)

//[S3] 只差行尾空白、CRLF、區塊首尾空行 → 不報
let txtPptx = memberMd('role-operator-pptx', {
    install: '\n\n' + INSTALL.split('\n').map((s) => `${s}  \t`).join('\n') + '\n\n',
    engine: ENGINE.split('\n').map((s) => `${s} `).join('\n'),
}).replace(/\n/g, '\r\n')
let txtXlsx2 = memberMd('role-operator-xlsx', { install: '\n' + INSTALL.split('\n').map((s) => `${s}\t`).join('\n') })
r = run(mkRepo('s3-ws', { [fpMember('role-operator-pptx')]: txtPptx, [fpMember('role-operator-xlsx')]: txtXlsx2 }))
check('[S3] 只差行尾空白/CRLF/區塊首尾空行 → 不報(errors=0 warnings=0)', r.code === 0 && r.nErr === 0 && r.nWarn === 0 && /skills=5 /.test(r.first), r.out)
check('[S3] 前項之夾具確實含 CRLF 與行尾空白(非空轉)', txtPptx.includes('\r\n') && txtPptx.includes('  \t\r\n') && txtXlsx2.includes('code`.\t\n'), JSON.stringify(txtPptx.slice(0, 200)))

//[S3] 行中空白不同 → 報(只放行行尾空白, 不放行行內)
r = run(mkRepo('s3-inner', { [fpMember('role-operator-pptx')]: memberMd('role-operator-pptx', { engine: ENGINE.replace('第 1 行', '第  1 行') }) }))
check('[S3] 行內多一個空白 → error(officecli-engine、role-operator-pptx)', r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-pptx', '不一致', '區塊內第 1 行'), r.out)

//[S3] 相異處在長行之後段: 訊息之窗口須含相異處(不只前 60 字)
let longA = (c) => 'A'.repeat(70) + c + '尾'
let engLong = (c) => L(longA(c), '引擎共同段落第 2 行.').trimEnd()
r = run(mkRepo('s3-long', {
    [fpMember('role-operator-docx')]: memberMd('role-operator-docx', { engine: engLong('X') }),
    [fpMember('role-operator-pptx')]: memberMd('role-operator-pptx', { engine: engLong('X') }),
    [fpMember('role-operator-xlsx')]: memberMd('role-operator-xlsx', { engine: engLong('Y') }),
}))
e = r.errors.find((s) => s.includes('officecli-engine'))
check('[S3] 相異處在第 70 欄: 訊息窗口含兩邊之相異字元(Y vs X)', r.nErr === 1 && !!e && e.includes(`「…${'A'.repeat(20)}Y`) && e.includes(`「…${'A'.repeat(20)}X`), r.out)

//[S2] 某成員缺區塊
r = run(mkRepo('s2-missing', { [fpMember('role-operator-xlsx')]: memberMd('role-operator-xlsx', { engine: null }) }))
check('[S2] 成員缺區塊 → error(區塊名、技能名、缺此區塊), 只此一條', r.code === 1 && r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-xlsx', '缺此區塊'), r.out)

//[S2] 同名區塊出現兩組
r = run(mkRepo('s2-dup', { [fpMember('role-operator-docx')]: memberMd('role-operator-docx', { extra: blk('officecli-install', INSTALL) + '\n' }) }))
check('[S2] 同名區塊兩組 → error(出現 2 組、技能名、區塊名), 只此一條', r.nErr === 1 && has(r.errors, 'officecli-install', 'role-operator-docx', '出現 2 組'), r.out)

//[S2] 開始標記無結束標記
r = run(mkRepo('s2-noend', { [fpMember('role-operator-docx')]: memberMd('role-operator-docx').replace('<!-- /sync-block:officecli-install -->\n', '') }))
check('[S2] 開始標記無結束標記 → error(標記不成對), 且不另報缺區塊', r.nErr === 1 && has(r.errors, 'officecli-install', 'role-operator-docx', '標記不成對') && !has(r.errors, '缺此區塊'), r.out)

//[S2] 最後一組之結束標記缺漏(開始標記直到檔尾)
r = run(mkRepo('s2-eof', { [fpMember('role-operator-docx')]: memberMd('role-operator-docx').replace('<!-- /sync-block:officecli-engine -->\n', '') }))
check('[S2] 開始標記直到檔尾無結束標記 → error(直到檔尾、標記不成對), 且不另報缺區塊', r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-docx', '直到檔尾', '標記不成對') && !has(r.errors, '缺此區塊'), r.out)

//[S2] 結束標記無開始標記
r = run(mkRepo('s2-nobegin', { [fpMember('role-operator-docx')]: memberMd('role-operator-docx').replace('<!-- sync-block:officecli-engine -->\n', '') }))
check('[S2] 結束標記無開始標記 → error(標記不成對), 且不另報缺區塊', r.nErr === 1 && has(r.errors, 'officecli-engine', 'role-operator-docx', '沒有對應之開始標記') && !has(r.errors, '缺此區塊'), r.out)

//[S2][S4] 結束標記名稱與開始標記不符(其中一個名稱未列於設定)
r = run(mkRepo('s2-mismatch', { [fpMember('role-operator-docx')]: memberMd('role-operator-docx').replace('<!-- /sync-block:officecli-engine -->', '<!-- /sync-block:officecli-instal -->') }))
check('[S2][S4] 結束標記名稱不符 → error(名稱不符)＋未列於設定之名稱 error, 共 2 條', r.nErr === 2 && has(r.errors, 'officecli-engine', '名稱不符') && has(r.errors, 'officecli-instal', '未列於'), r.out)

//[S4] 未列於設定之區塊名(任何 SKILL.md)
r = run(mkRepo('s4-unlisted', { 'skills/role-plain/SKILL.md': plainMd('role-plain', L('一般說明.', '', blk('newname', '內容 A'))) }))
check('[S4] 非成員技能出現未列於設定之區塊名 → error(區塊名、未列於、技能名)', r.code === 1 && r.nErr === 1 && has(r.errors, 'newname', '未列於', 'role-plain'), r.out)
r = run(mkRepo('s4-unlisted-member', { [fpMember('role-operator-docx')]: memberMd('role-operator-docx', { extra: blk('another-name', 'x') + '\n' }) }))
check('[S4] 成員技能出現未列於設定之區塊名 → error(區塊名、未列於、技能名)', r.nErr === 1 && has(r.errors, 'another-name', '未列於', 'role-operator-docx'), r.out)

//[S4] 設定中之區塊名出現於非成員
r = run(mkRepo('s4-nonmember', { 'skills/role-plain/SKILL.md': plainMd('role-plain', L('一般說明.', '', blk('officecli-install', INSTALL))) }))
check('[S4] 設定中之區塊名出現於非成員 → error(非成員、區塊名、技能名), 只此一條', r.nErr === 1 && has(r.errors, 'officecli-install', '非成員', 'role-plain'), r.out)

//[S4] 圍欄程式碼區塊內與行內程式碼之標記字樣(說明文件)不算標記: 兩個對照
let doc = L('標記寫法如 `<!-- sync-block:newname -->` 與結束標記.', '', `${F}markdown`, '<!-- sync-block:newname -->', '內容', '<!-- /sync-block:newname -->', F)
let docMember = L('', `${F}markdown`, '<!-- sync-block:officecli-install -->', '範例', '<!-- /sync-block:officecli-install -->', F)
r = run(mkRepo('s4-fence', { 'skills/role-plain/SKILL.md': plainMd('role-plain', doc), [fpMember('role-operator-docx')]: memberMd('role-operator-docx', { extra: docMember }) }))
check('[S4] 圍欄內與行內程式碼之標記字樣不算: errors=0 warnings=0(成員檔內之範例亦不致變成第 2 組)', r.code === 0 && r.nErr === 0 && r.nWarn === 0, r.out)
r = run(mkRepo('s4-fence-ctl', { 'skills/role-plain/SKILL.md': plainMd('role-plain', L('標記寫法:', '', '<!-- sync-block:newname -->', '內容', '<!-- /sync-block:newname -->')) }))
check('[S4] 對照: 同樣之標記放在圍欄外 → error(證明上一案之不報來自圍欄判斷)', r.nErr === 1 && has(r.errors, 'newname', '未列於'), r.out)

//[S4] 四個反引號之圍欄內含三個反引號之範例: 圍欄不因內層之三個反引號而結束, 其內標記仍不算
let doc4 = L('````markdown', '<!-- sync-block:newname -->', `${F}bash`, 'x', F, '<!-- /sync-block:newname -->', '````')
r = run(mkRepo('s4-fence4', { 'skills/role-plain/SKILL.md': plainMd('role-plain', doc4) }))
check('[S4] 四個反引號之圍欄含內層三個反引號之範例: 其內標記不算(errors=0)', r.code === 0 && r.nErr === 0 && r.nWarn === 0, r.out)

//[S1] 成員資料夾不存在 / 缺 SKILL.md
r = run(mkRepo('s1-nodir', { [fpMember('role-operator-xlsx')]: null }))
check('[S1] 成員技能資料夾不存在 → 每個區塊各一條 error(資料夾不存在、區塊名、技能名)', r.code === 1 && r.nErr === 2 && has(r.errors, 'officecli-install', 'role-operator-xlsx', '資料夾不存在') && has(r.errors, 'officecli-engine', 'role-operator-xlsx', '資料夾不存在'), r.out)
r = run(mkRepo('s1-noskillmd', { [fpMember('role-operator-xlsx')]: null, 'skills/role-operator-xlsx/note.txt': 'x' }))
check('[S1] 成員資料夾在而缺 SKILL.md → 同步區塊亦報(缺 SKILL.md,無法含此區塊)', has(r.errors, 'officecli-install', 'role-operator-xlsx', '缺 SKILL.md,無法含此區塊') && has(r.errors, 'officecli-engine', 'role-operator-xlsx', '缺 SKILL.md,無法含此區塊'), r.out)

//====== 檢查二: 技能內指令用到本機沒有之工具 ======
//[T1] 圍欄程式碼區塊內之指令位置(行首、縮排、管線、&&、;、括號、$()、提示字元 $)
let t1 = plainWarn('t1-fence', L('一般說明.', '', `${F}bash`,
    'jq .c1', '  rg x.c2', 'cat f | jq .c3', 'a && rg x.c4', 'x; jq .c5', '(rg x.c6)', 'v=$(jq .c7)', '$ jq .c8', 'echo "$(rg x.c9)"',
    'echo jq .n1', '# rg -n .n2', "printf 'a|jq'", 'ls ./rg/x.n3', 'which jq .n4', 'cat f.jq .n5', F))
let t1Want = [['c1', 'jq'], ['c2', 'rg'], ['c3', 'jq'], ['c4', 'rg'], ['c5', 'jq'], ['c6', 'rg'], ['c7', 'jq'], ['c8', 'jq'], ['c9', 'rg']].map(([k, t]) => `${lineOf(t1.txt, `.${k}`)}:${t}`)
check('[T1] 圍欄內指令位置(行首/縮排/管線/&&/;/括號/$()/$ 提示)各報一條, 且非指令位置(echo、註解、引號內、路徑、which)不報', sameSet(t1.got, t1Want) && t1.r.code === 0, `${t1.got.join(' ')} <> ${t1Want.join(' ')}\n${t1.r.out}`)
let w1 = t1.r.warns.find((s) => s.includes(`:${lineOf(t1.txt, '.c3')}:`))
check('[T1] 訊息格式: WARN <檔>:<行>: 用到本機沒有之工具 jq(替代);確屬條件式者於同段寫明「若有／本機未必有 jq」', w1 === `WARN  skills/role-plain/SKILL.md:${lineOf(t1.txt, '.c3')}: 用到本機沒有之工具 jq(以 node 解析 JSON);確屬條件式者於同段寫明「若有／本機未必有 jq」`, w1)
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
r = run(mkRepo('tc-other', { 'skills/role-plain/SKILL.md': plainMd('role-plain', codexRg) }))
check('[Tc] 對照: 同樣內容放在他技能(role-plain) → 報(證明上上案之不報來自路徑例外)', warnAt(r, 'skills/role-plain/SKILL.md').length === 2 && r.nWarn === 2, r.out)

//[T1][T2] 掃描範圍: references 之 .md 與 CLAUDE_global.md 要掃, node_modules 內之 .md 不掃
let refTxt = L('# 參考', '', '用 `jq .r1` 解析.')
let glTxt = L('# 全域設定', '', '以 `rg x.g1` 搜尋.')
r = run(mkRepo('scope', {
    'skills/role-plain/references/r.md': refTxt,
    'CLAUDE_global.md': glTxt,
    'skills/node_modules/pkg/README.md': L('用 `jq .nm` 解析.', '', `${F}bash`, 'jq .nm2', F),
}))
check('[T1][T2] 掃描範圍: references/*.md 與 CLAUDE_global.md 各報一條, skills/node_modules 內不掃', sameSet(warnAt(r, 'skills/role-plain/references/r.md'), [`${lineOf(refTxt, '.r1')}:jq`]) && sameSet(warnAt(r, 'CLAUDE_global.md'), [`${lineOf(glTxt, '.g1')}:rg`]) && r.nWarn === 2, r.out)

//[T1] CRLF 檔之行號正確
let crlfTxt = L('一般說明.', '', `${F}bash`, 'curl x | jq .z1', F).replace(/\n/g, '\r\n')
r = run(mkRepo('crlf', { 'skills/role-plain/SKILL.md': plainMd('role-plain').replace(/\n/g, '\r\n') + crlfTxt }))
check('[T1] SKILL.md 為 CRLF 時行號仍正確', sameSet(warnAt(r, 'skills/role-plain/SKILL.md'), [`${lineOf(plainMd('role-plain') + crlfTxt, '.z1')}:jq`]), r.out)

//--quiet: 首行之 warnings 計數保留, 但不印 WARN 行
r = run(mkRepo('quiet', { 'skills/role-plain/SKILL.md': plainMd('role-plain', L('用 `jq .q1` 解析.')) }), ['--quiet'])
check('[T2] --quiet: 首行仍計 warnings=1, 不印 WARN 行', r.nWarn === 1 && r.warns.length === 0, r.out)

//====== 既有行為回歸 ======
r = run(mkRepo('reg-link', { 'skills/role-plain/SKILL.md': plainMd('role-plain', L('見 [說明](missing.md).')) }))
check('[R] 連結目標不存在仍為 error(連結目標不存在: missing.md), 離開碼 1', r.code === 1 && r.nErr === 1 && has(r.errors, 'role-plain', '連結目標不存在: missing.md'), r.out)
r = run(mkRepo('reg-ref', { 'skills/role-plain/SKILL.md': plainMd('role-plain', L('見 skill[no-such-skill].')) }))
check('[R] 引用之技能不存在仍為 error', r.code === 1 && r.nErr === 1 && has(r.errors, '引用之技能不存在: skill[no-such-skill]'), r.out)
r = run(mkRepo('reg-bat', { 'sync.bat': '@echo off\nrem lf\n' }))
check('[R] sync.bat 含 LF 仍為 error(須全為 CRLF)', r.code === 1 && has(r.errors, 'sync.bat', '須全為 CRLF'), r.out)

fs.rmSync(fdT, { recursive: true, force: true })
console.log(`RESULT cases=${n} fail=${bad}`)
process.exitCode = bad > 0 ? 1 : 0
