//hooks/bash-inline-backtick-guard.mjs 之離線測試: node tools/test-bash-inline-backtick-guard.mjs → 末行 RESULT cases=N fail=0
//以子行程餵 PreToolUse 之 JSON 實跑鉤子, 驗 stdout 之 JSON 與離開碼(擋 = 離開碼 0＋deny 之 JSON;放 = 離開碼 0、stdout 與 stderr 皆空)
//末段以本機 bash 實跑同一批指令(被呼叫之指令全為無作用之 shell 函式), 對照「bash 是否真的做了指令替換」; 找不到 bash 時印 skip 略過該段
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let fpHook = path.join(root, 'hooks', 'bash-inline-backtick-guard.mjs')
let n = 0
let bad = 0
let check = (name, ok, info = '') => {
    n++
    if (!ok) {
        bad++
    }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` → ${String(info).slice(0, 300)}`}`)
}

//runRaw, 以 input 為 stdin 實跑鉤子; 時限同 settings_global.json 之登錄(10 秒)
let runRaw = (input, nodeArgs = []) => {
    let r = spawnSync(process.execPath, [...nodeArgs, fpHook], { input, encoding: 'utf8', timeout: 10000, windowsHide: true, maxBuffer: 1 << 24 })
    return { code: r.status, out: r.stdout || '', err: r.stderr || '' }
}
let toInput = (command, toolName = 'Bash') => JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: { command } })
let run = (command) => runRaw(toInput(command))
let denyOf = (r) => {
    try {
        let o = JSON.parse(r.out).hookSpecificOutput
        return r.code === 0 && r.err === '' && o.hookEventName === 'PreToolUse' && o.permissionDecision === 'deny' ? o.permissionDecisionReason : null
    }
    catch (err) {
        return null
    }
}
let isAllow = (r) => r.code === 0 && r.out === '' && r.err === ''
let info = (r) => `code=${r.code} out=${r.out.slice(0, 160)} err=${r.err.slice(0, 160)}`
let block = (name, command) => {
    let r = run(command)
    check(`擋: ${name}`, denyOf(r) !== null, info(r))
}
let allow = (name, command) => {
    let r = run(command)
    check(`放: ${name}`, isAllow(r), info(r))
}

//1. 提案之 17 案: 擋 7
block('狀態檔寫入之形狀(node -e 之雙引號內含以反引號標示之檔名與函數名)', 'node -e "require(\'fs\').appendFileSync(\'sgud/state/state.md\', \'- `tools/x.mjs` 之 `check()`\\n\')"')
block('回饋檔寫入之形狀(表格列含反引號路徑)', 'node -e "require(\'fs\').appendFileSync(\'sgud/feedback/feedback.md\', \'| 2026 | `sgud/exp/experience.md` | 說明 |\\n\')"')
block('含 HTML 檔名與 <button> 之寫入', 'node -e "require(\'fs\').writeFileSync(\'a.md\', \'`demo.html` 之 <button> 元件\')"')
block('node --input-type=module -e', 'node --input-type=module -e "import fs from \'fs\'; console.log(`x`)"')
block('python -c', 'python -c "print(\'`x`\')"')
block('雙引號內之單引號不保護反引號', 'node -e "x=\'`a`\'"')
block('迴圈內之 node -e', 'for f in a b; do node -e "console.log(\'`$f`\')"; done')

//1. 提案之 17 案: 放 10
allow('行內程式碼無反引號', 'node -e "console.log(1)"')
allow('單引號包住之程式碼(JS 樣板字串)', 'node -e \'console.log(`x`)\'')
allow('反斜線跳脫之反引號', 'node -e "console.log(\\`x\\`)"')
allow('git commit 之 heredoc(引號定界符)', 'git commit -m "$(cat <<\'EOF\'\nadd `hooks/x.mjs`\n\nbody with `code`\nEOF\n)"')
allow('一般指令之反引號', 'echo "today `date`"')
allow('執行腳本檔', 'node tools/check-skills.mjs && echo "`date`"')
allow('node -p 無反引號', 'node -p "1+1"')
allow('$f 插值', 'for f in a b; do node -e "console.log(\'$f\')"; done')
allow('mocha --grep 之反引號(無行內程式碼旗標)', 'npx mocha --grep "`x`" test/a.test.mjs')
{
    let r = runRaw('not json {')
    check('放: 非 JSON 輸入', isAllow(r), info(r))
}

//2. 擋下時之理由: 改用法、§8.1、單引號、反引號附近之片段; 片段之換行併為空白
{
    let reason = denyOf(run('node -e "let a = 1\n\n   console.log(`MARK-NEAR`)"'))
    check('理由含 Write 工具、§8.1、單引號之改用法', reason !== null && reason.includes('Write 工具') && reason.includes('§8.1') && reason.includes('單引號'), reason)
    check('理由含反引號附近之片段且換行併為空白', reason !== null && reason.includes('a = 1 console.log(`MARK-NEAR`)'), reason)
    let far = 'node -e "' + 'A'.repeat(100) + 'LEFT`RIGHT' + 'B'.repeat(100) + '"'
    let reasonFar = denyOf(run(far))
    check('片段只取反引號前後各 30 字', reasonFar !== null && reasonFar.includes(`…${'A'.repeat(26)}LEFT\`RIGHT${'B'.repeat(24)}…`) && !reasonFar.includes('A'.repeat(27)), reasonFar)
}

//3. 非 Bash 工具、缺欄、型別不符之輸入一律放行
{
    let cmd = 'node -e "`x`"'
    check('對照: 同一指令由 Bash 工具送出即擋', denyOf(run(cmd)) !== null)
    let others = [
        ['Write 工具', toInput(cmd, 'Write')],
        ['PowerShell 工具', toInput(cmd, 'PowerShell')],
        ['無 tool_name', JSON.stringify({ tool_input: { command: cmd } })],
        ['無 tool_input', JSON.stringify({ tool_name: 'Bash' })],
        ['command 非字串', JSON.stringify({ tool_name: 'Bash', tool_input: { command: ['node -e', '`x`'] } })],
        ['JSON 為 null', 'null'],
        ['JSON 為字串', JSON.stringify(cmd)],
        ['stdin 為空', ''],
    ]
    for (let [name, input] of others) {
        let r = runRaw(input)
        check(`放: ${name}`, isAllow(r), info(r))
    }
}

//4. 鉤子自身例外一律放行: 以預載模組令內建函數拋錯(同一輸入未注入時為擋, 故注入未生效即本案失敗)
{
    let preload = (code) => ['--import', `data:text/javascript,${encodeURIComponent(code)}`]
    let cases = [
        ['判定中拋錯', 'RegExp.prototype.test = () => { throw new Error("boom") }'],
        ['讀取輸入欄位時拋錯', 'JSON.parse = () => ({ tool_name: "Bash", get tool_input() { throw new Error("boom") } })'],
        ['輸出時拋錯', 'process.stdout.write = () => { throw new Error("boom") }'],
        ['非同步之未捕捉例外', 'JSON.parse = () => { queueMicrotask(() => { throw new Error("boom") }); return null }'],
    ]
    for (let [name, code] of cases) {
        let r = runRaw(toInput('node -e "`x`"'), preload(code))
        check(`放: 鉤子例外(${name})`, isAllow(r), info(r))
    }
}

//5. 超長指令(時限內得出判定)
block('2 MB 之行內程式碼,反引號在末尾', 'node -e "' + 'a'.repeat(2000000) + '`x`"')
allow('大量直譯器字樣而無反引號', 'node '.repeat(200000) + '-e 1')
block('大量一般詞後接行內程式碼', 'echo ' + 'x '.repeat(200000) + '; node -e "`x`"')

//6. Windows 路徑之反斜線(依 bash 之跳脫規則)
allow('雙引號內之 Windows 路徑而無反引號', 'node -e "console.log(require(\'fs\').existsSync(\'C:\\data\\sub\\a.txt\'))"')
block('成對反斜線後之反引號(反斜線跳脫的是反斜線)', 'node -e "p=\'C:\\\\dir\\\\`n`\'"')
allow('單一反斜線後之反引號(跳脫反引號)', 'node -e "p=\'C:\\dir\\`n\\`\'"')
block('尾端反斜線跳脫了收尾引號,其後仍在雙引號內', 'node -e "p=\'C:\\dir\\" + \'`x`\'"')

//7. 與其他指令串接: 整條指令判定(提案已知限制②之現行行為: 反引號不在行內程式碼內亦擋)
block('node -e 之後以 && 串接之他指令含反引號(誤擋,現行行為)', 'node -e \'a\' && echo "`date`"')
block('反引號在前、node -e 在後之串接(誤擋,現行行為)', 'echo "`date`"; node -e \'a\'')
allow('以反引號包住整個 node -e 指令做指令替換', 'x=`node -e \'console.log(1)\'`')

//8. 直譯器與旗標之其他寫法
for (let [name, cmd] of [
    ['node -pe', 'node -pe "`x`"'],
    ['node -p', 'node -p "`x`"'],
    ['node --eval=', 'node --eval="`x`"'],
    ['node --print', 'node --print "`x`"'],
    ['旗標緊接引號', 'node -e"`x`"'],
    ['旗標自身加引號', 'node "-e" "`x`"'],
    ['前有其他選項與值', 'node -r ./preload.js -e "`x`"'],
    ['python3 -c', 'python3 -c "`x`"'],
    ['python3.12 -c', 'python3.12 -c "`x`"'],
    ['py -3 -c', 'py -3 -c "`x`"'],
    ['python -Ic(合寫旗標)', 'python -Ic "`x`"'],
    ['deno -e', 'deno -e "`x`"'],
    ['bun -e', 'bun -e "`x`"'],
    ['帶路徑之直譯器', '/usr/bin/node -e "`x`"'],
    ['加引號之 node.exe 完整路徑', '"C:/Program Files/nodejs/node.exe" -e "`x`"'],
    ['加引號之反斜線路徑', '"C:\\Program Files\\nodejs\\node.exe" -e "`x`"'],
    ['nohup 之後', 'nohup node -e "`x`" &'],
    ['重導向 2>&1 之後之旗標', 'node 2>&1 -e "`x`"'],
    ['續行', 'node \\\n  -e "`x`"'],
    ['管線之後', 'echo a | node -e "`x`"'],
    ['子 shell 內', '(node -e "`x`")'],
    ['$( ) 內', 'v="$(node -e "console.log(`x`)")"'],
    ['$( ) 內 heredoc 定界詞後直接接 )', 'v="$(cat <<\'EOF\'\nit\'s\nEOF)"\nnode -e "`x`"'],
]) {
    block(name, cmd)
}
allow('其他程式之 -e(grep)', 'grep -e "`x`" a.txt')
allow('直譯器名只是他詞之一部分(nodemon)', 'nodemon -e js && echo "`date`"')
allow('旗標只是他選項之前段(--eval-x、-p2)', 'node x.mjs --eval-mode -p2 "`date`"')
allow('旗標在直譯器之前', 'grep -c node a.txt && echo "`date`"')
allow('直譯器與旗標分屬兩個指令', 'node x.mjs; grep -e "`date`" a.txt')

//9. 反引號受保護、或行內程式碼只是他指令之文字
allow('commit 訊息(引號定界符之 heredoc)提及 node -e', 'git commit -m "$(cat <<\'EOF\'\n擋下 node -e 之 `x`\nEOF\n)"')
allow('git commit -F - 之 heredoc 提及 python -c', 'git commit -F - <<\'EOF\'\nguard python -c with `x`\nit\'s fine\nEOF')
allow('雙引號內之文字提及 node -e,另有反引號', 'echo "node -e" && echo "`date`"')
allow('註解內之反引號', 'node -e \'a\' # 見 `x`')
allow('指令檔以 $(cat …) 傳入', 'node -e "$(cat tools/x.js)"')
allow('間接執行 bash -c(提案已知限制①,現行行為)', 'bash -c "node -e \\"`x`\\""')
allow('heredoc 由 stdin 餵直譯器(無行內程式碼旗標)', 'node <<EOF\nconsole.log(`x`)\nEOF')

//10. 與真 bash 對照: BT 被 bash 執行(指令替換)者擋, 未被執行者放
//    欄: [名稱, 指令, bash 是否做指令替換]
let diff = [
    ['雙引號內', 'node -e "console.log(\'`BT`\')"', true],
    ['單引號內', 'node -e \'console.log(`BT`)\'', false],
    ['跳脫', 'node -e "console.log(\\`BT\\`)"', false],
    ['成對反斜線', 'node -e "a\\\\`BT`"', true],
    ['前一行註解含單引號', '# it\'s a check\nnode -e "`BT`"', true],
    ['行尾註解內', 'node -e \'a\' # `BT`', false],
    ['$\'…\' 內', 'node -e $\'it\\\'s `BT`\'', false],
    ['$\'…\' 之後', 'node -e $\'it\\\'s\' "`BT`"', true],
    ['引號定界符 heredoc 內', 'cat <<\'EOF\'\nit\'s `BT`\nEOF\nnode -e \'a\'', false],
    ['無引號定界符 heredoc 內', 'cat <<EOF\nit\'s `BT`\nEOF\nnode -e \'a\'', true],
    ['heredoc 內跳脫', 'cat <<EOF\n\\`BT\\`\nEOF\nnode -e \'a\'', false],
    ['反斜線定界符 heredoc 內', 'cat <<\\EOF\n`BT`\nEOF\nnode -e \'a\'', false],
    ['<<- 之 heredoc 結束後', 'cat <<-\'EOF\'\n\tit\'s\n\tEOF\nnode -e "`BT`"', true],
    ['兩個 heredoc 依序', 'cat <<\'A\' <<B\n`BT`\nA\n`BT`\nB\nnode -e \'a\'', true],
    ['heredoc 本文含單引號,其後之 node -e', 'cat <<\'EOF\'\nit\'s\nEOF\nnode -e "`BT`"', true],
    ['$( ) 內之引號 heredoc', 'v="$(cat <<\'EOF\'\n`BT` node -e\nEOF\n)"; node -e \'a\'', false],
    ['雙引號之 $( ) 內單引號', 'v="$(node -e \'`BT`\')"', false],
    ['雙引號之 $( ) 內雙引號', 'v="$(node -e "`BT`")"', true],
    ['算術移位後', 'x=$((1<<4)); node -e "`BT`"', true],
    ['(( )) 移位後', '((x=1<<4))\nnode -e "`BT`"', true],
    ['here-string', 'node -e \'a\' <<<"`BT`"', true],
    ['引號相接-雙引號段', 'node -e \'a\'"`BT`"', true],
    ['引號相接-單引號段', 'node -e "a"\'`BT`\'', false],
    ['雙引號內含單引號', 'node -e "it\'s `BT`"', true],
    ['跳脫之單引號後', 'echo \\\'; node -e "`BT`"', true],
    ['參數展開內', 'node -e "${x:-`BT`}"', true],
    ['詞中之 # 非註解', 'node -e \'a\'; echo a#\'`BT`\'', false],
    ['${#x} 之後', 'node -e \'a\'; echo ${#x} "`BT`"', true],
    ['無引號處', 'node -e `BT`', true],
    ['${…} 內之 <<< 與 # 只是文字', 'node -e "x"${x:- <<<#} `BT`', true],
    ['${…} 無引號,單引號保護', 'node -e ${x:-\'`BT`\'}', false],
    ['雙引號內 ${x:-…} 之單引號不保護', 'node -e "${x:-\'`BT`\'}"', true],
    ['雙引號內 ${x#…} 之單引號保護', 'x=ab; node -e "${x#\'`BT`\'}"', false],
    ['雙引號內 ${x/…} 之單引號保護', 'x=ab; node -e "${x/\'`BT`\'/y}"', false],
    ['${…} 內巢狀雙引號', 'node -e ${x:-"\'`BT`\'"}', true],
    ['${…} 內單引號中之 } 不收尾', 'node -e "${x:-\'}\'}" \'`BT`\'', false],
    ['${…} 內單引號中之 " 不開雙引號', 'node -e "${x-\'"\'}" #`BT`', false],
    ['詞中之 # 之後仍受檢', 'node -e \'a\'; echo a#`BT`', true],
    ['旗標前緊接續行', 'node \\\n-e "`BT`"', true],
    ['換行後之 $((…)) 移位非 heredoc', 'x=$((1<<4))\nnode -e "`BT`"', true],
    ['$( ) 內之子 shell 括號不提前收尾', 'v="$( (:); node -e "`BT`" )"', true],
    ['&> 重導向後之旗標', 'node &>/dev/null -e "`BT`"', true],
    ['跨行之 $((…)) 移位非 heredoc', 'x=$((1<<4\n))\nnode -e "`BT`"', true],
]
for (let [name, cmd, subst] of diff) {
    let r = run(cmd)
    check(`對照-鉤子: ${name}`, subst ? denyOf(r) !== null : isAllow(r), info(r))
}
let findBash = () => {
    if (process.platform !== 'win32') {
        return 'bash'
    }
    //Windows: 取 Git 所附之 bash(PATH 上之 bash 可能是 WSL)
    let r = spawnSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true })
    if (r.status !== 0) {
        return null
    }
    let fp = path.resolve(r.stdout.trim(), '..', '..', '..', 'bin', 'bash.exe')
    return fs.existsSync(fp) ? fp : null
}
let bash = findBash()
if (bash) {
    //被呼叫者全以 shell 函式取代(不起任何外部程式); BT 只在被指令替換時執行
    //指令經 stdin 交給 bash: 走命令列引數時, Windows 上反斜線與引號於傳遞途中會被改寫
    let pre = 'node(){ :; }; cat(){ :; }; BT(){ printf HIT >&2; }\n'
    for (let [name, cmd, subst] of diff) {
        let r = spawnSync(bash, ['-s'], { encoding: 'utf8', input: `${pre}${cmd}\n`, timeout: 20000, windowsHide: true })
        let err = r.stderr || ''
        check(`對照-bash: ${name}`, r.status === 0 && (subst ? /^(HIT)+$/.test(err) : err === ''), `status=${r.status} stderr=${err}`)
    }
}
else {
    console.log('skip 與真 bash 對照(找不到 bash)')
}

console.log(`RESULT cases=${n} fail=${bad}`)
process.exit(bad === 0 ? 0 : 1)
