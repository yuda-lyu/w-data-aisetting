//三個大型編碼技能之核心字數守門(取代每輪自寫之一次性計數腳本)
//用法: node tools/count-core.mjs [--refs] [--root <repo 根>]
//  預設印 role-coder-for-test、role-coder-for-validate、role-coder-for-test-e2e 之核心 SKILL.md 字數(code point)與上限;
//  --refs 另列各技能 references/*.md 之字數,逾 12,000 者標 REF-OVER(須依情境拆為兩檔,或於報告說明不拆之理由; 不影響離開碼);
//  --root 指定 repo 根(預設由本檔位置推得,tools/ 之上一層)
//字數: 檔案以 utf8 讀入後取 Array.from(全文).length(含 frontmatter、連結與換行,CRLF 之 \r 亦計)
//上限(2026-12-22 精簡後): 核心 test 9,500、validate 11,000、test-e2e 14,000(每個技能壓縮後只保留開頭約 5,000 token); 核心每加一段,所有派工之每一回合都多付一次,
//  故淨增核心須先把等量之情境內容逐字搬到參考檔(以 tools/verify-move.mjs 驗只搬移)
//結果: 第一行 COUNT-CORE over=<核心逾上限數> refsOver=<參考檔逾 12,000 數|off>; 其後每技能一行 <技能> core=<字數> cap=<上限> OK|OVER|MISSING
//離開碼: 0=三個核心皆未逾上限; 1=有核心逾上限或技能缺檔; 2=用法錯誤(只印用法,不執行)
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const CAPS = {
    'role-coder-for-test': 9500,
    'role-coder-for-validate': 11000,
    'role-coder-for-test-e2e': 14000,
}
const REF_LIMIT = 12000
const USAGE = [
    '用法: node tools/count-core.mjs [--refs] [--root <repo 根>]',
    '離開碼: 0=三個核心皆未逾上限; 1=有核心逾上限或技能缺檔; 2=用法錯誤',
].join('\n')

let usageError = (msg) => {
    if (msg) {
        console.error(msg)
    }
    console.error(USAGE)
    process.exit(2)
}

let args = process.argv.slice(2)
let withRefs = false
let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
for (let i = 0; i < args.length; i++) {
    if (args[i] === '--refs') {
        withRefs = true
    }
    else if (args[i] === '--root') {
        if (i + 1 >= args.length) {
            usageError('--root 缺值')
        }
        root = path.resolve(args[++i])
    }
    else {
        usageError(`不認得之參數: ${args[i]}`)
    }
}
if (!fs.existsSync(path.join(root, 'skills'))) {
    usageError(`${root} 下沒有 skills/`)
}

let cp = (fp) => Array.from(fs.readFileSync(fp, 'utf8')).length

let over = 0
let refsOver = 0
let lines = []
for (let [name, cap] of Object.entries(CAPS)) {
    let core = path.join(root, 'skills', name, 'SKILL.md')
    if (!fs.existsSync(core)) {
        over++
        lines.push(`${name} core=- cap=${cap} MISSING`)
        continue
    }
    let n = cp(core)
    let isOver = n > cap
    if (isOver) {
        over++
    }
    lines.push(`${name} core=${n} cap=${cap} ${isOver ? 'OVER' : 'OK'}`)
    let rd = path.join(root, 'skills', name, 'references')
    if (withRefs && fs.existsSync(rd)) {
        for (let f of fs.readdirSync(rd).filter(x => x.endsWith('.md')).sort()) {
            let fp = path.join(rd, f)
            if (!fs.statSync(fp).isFile()) {
                continue
            }
            let rn = cp(fp)
            if (rn > REF_LIMIT) {
                refsOver++
            }
            lines.push(`  references/${f} ${rn}${rn > REF_LIMIT ? ' REF-OVER' : ''}`)
        }
    }
}
console.log(`COUNT-CORE over=${over} refsOver=${withRefs ? refsOver : 'off'}`)
console.log(lines.join('\n'))
process.exitCode = over > 0 ? 1 : 0
