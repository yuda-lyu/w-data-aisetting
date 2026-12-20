//PreToolUse 鉤子(matcher: Bash): 擋「指令含行內程式碼旗標(node -e、python -c 等), 且有 bash 會做指令替換之反引號」
//由 tools/install-settings.mjs 複製到 ~/.claude/hooks/ 並依 settings_global.json 登錄
//為何: bash 於雙引號內與無引號處把反引號當指令替換; 行內程式碼含 `檔名` 時該檔名被當指令執行(md、html 檔被當 shell 腳本,
//      以 > 起首之行會建檔或截斷同名檔), 寫入之文字亦缺字而無任何訊息(全域設定 §8.1)
//擋下之條件(兩者皆成立):
//  1. 某一指令之詞中有直譯器(node、python、py、deno、bun; 帶版號、路徑、.exe 亦同), 其後之詞有行內程式碼旗標
//     (-e、-p、-pe、-c、--eval、--print; python、py 之合寫如 -Ic)
//  2. 整條指令內有一個 bash 會執行之反引號: 不在單引號、$'…'、引號定界符之 heredoc 本文、註解之內, 且未以反斜線跳脫
//其餘一律放行(離開碼 0、不輸出), 含讀不懂之輸入與本鉤子自身之任何例外: 鉤子壞掉不得擋下所有 Bash
//擋法: stdout 回 PreToolUse 之 permissionDecision=deny, 離開碼 0
//不擋(範圍外): bash -c "…"、eval、腳本檔、由 stdin 餵直譯器等間接執行; $( … ) 之指令替換

let reInterpreter = /^(node|python(\d+(\.\d+)*)?|py|deno|bun)(\.exe)?$/i
let reFlag = /^(-e|-p|-pe|-c|--eval|--print)(?![\w-])/
let reFlagPython = /^-[bBdEiIOPqRsSuvx]+c(?![\w-])/
let reDelim = /(?:'[^'\n]*'|"[^"\n]*"|\\.|[^\s;&|()<>'"\\])+/y //heredoc 之定界詞
let reParam = /[!#]?(?:[A-Za-z_]\w*|\d+|[@*#?$!-])(?:\[[^\]\n]*\])?(:?[-=+?])?/y //${ 之後之參數名與取值運算子

//scan, 依 bash 之引號規則走一遍指令
//回傳 { at: 第一個 bash 會執行之反引號位置(-1 為無), inline: 是否有某一指令含直譯器與行內程式碼旗標 }
let scan = (cmd) => {
    let n = cmd.length
    let at = -1
    let inline = false
    let hit = (i) => {
        if (at < 0) {
            at = i
        }
    }

    //newCmd, 指令脈絡(最外層與 $( ) 內): word 為目前之詞, interp 為本指令已出現之直譯器
    let newCmd = () => ({ type: 'cmd', parens: 0, word: null, interp: '', heredocs: [] })
    let stack = [newCmd()]
    let open = (ctx, i) => {
        if (!ctx.word) {
            ctx.word = { from: i, value: '' }
        }
        return ctx.word
    }
    let endWord = (ctx, i) => {
        let w = ctx.word
        if (!w) {
            return
        }
        ctx.word = null
        let raw = cmd.slice(w.from, i) //原文(含引號): -e"…" 之旗標緊接引號
        if (ctx.interp && (reFlag.test(raw) || reFlag.test(w.value) || (ctx.interp === 'python' && reFlagPython.test(raw)))) {
            inline = true
            return
        }
        let m = reInterpreter.exec(w.value.split(/[\\/]/).pop())
        if (m) {
            ctx.interp = /^py/i.test(m[1]) ? 'python' : 'js'
        }
    }
    let endCmd = (ctx, i) => {
        endWord(ctx, i)
        ctx.interp = ''
    }

    //openSubst, 於位置 i 之 $( 或 $(( 開新脈絡, 回傳開頭最後一字之位置
    let openSubst = (i) => {
        if (cmd[i + 2] === '(') {
            stack.push({ type: 'arith', depth: 0 })
            return i + 2
        }
        stack.push(newCmd())
        return i + 1
    }

    //openParam, 於位置 i 之 ${ 開新脈絡, 回傳開頭最後一字之位置
    //其內之 # 與 <<< 只是文字; 雙引號內以取值運算子(:-、=、+、? 等)展開者, 單引號不保護其內之反引號(模式運算子 #、%、/ 者仍保護)
    let openParam = (i, owner, inDq) => {
        reParam.lastIndex = i + 2
        let m = reParam.exec(cmd)
        stack.push({ type: 'param', owner, inDq, literalQuote: inDq && Boolean(m?.[1]) })
        return i + 1
    }

    //readHeredoc, 讀 << 之後之定界詞, 回傳其後之位置
    let readHeredoc = (ctx, i) => {
        let dash = cmd[i] === '-'
        if (dash) {
            i++
        }
        while (cmd[i] === ' ' || cmd[i] === '\t') {
            i++
        }
        reDelim.lastIndex = i
        let m = reDelim.exec(cmd)
        if (!m) {
            return i
        }
        ctx.heredocs.push({ delim: m[0].replace(/\\(.)/g, '$1').replace(/['"]/g, ''), quoted: /['"\\]/.test(m[0]), dash })
        return i + m[0].length
    }

    //skipHeredocs, 跳過自 pos 起之 heredoc 本文, 回傳其後之位置; 定界符無引號者本文內之反引號會被執行
    let skipHeredocs = (ctx, pos) => {
        for (let h of ctx.heredocs) {
            while (pos < n) {
                let j = cmd.indexOf('\n', pos)
                if (j < 0) {
                    j = n
                }
                let line = cmd.slice(pos, j)
                let body = h.dash ? line.replace(/^\t+/, '') : line
                if (body.replace(/\r$/, '') === h.delim) {
                    pos = j + 1
                    break
                }
                if (stack.length > 1 && body.startsWith(`${h.delim})`)) { //$( ) 內: 定界詞後直接接 )
                    pos += line.length - body.length + h.delim.length
                    break
                }
                if (!h.quoted) {
                    for (let k = pos; k < j; k++) {
                        if (cmd[k] === '\\') {
                            k++
                        }
                        else if (cmd[k] === '`') {
                            hit(k)
                        }
                    }
                }
                pos = j + 1
            }
        }
        ctx.heredocs = []
        return pos
    }

    for (let i = 0; i < n; i++) {
        let top = stack[stack.length - 1]
        let c = cmd[i]
        let d = cmd[i + 1]

        //雙引號內
        if (top.type === 'dq') {
            let w = top.owner.word
            if (c === '\\') {
                if (d !== undefined && d !== '\n') { //\＋換行為續行
                    w.value += '$`"\\'.includes(d) ? d : `\\${d}` //只有 $ ` " \ 與換行之前之反斜線是跳脫
                }
                i++
            }
            else if (c === '"') {
                stack.pop()
            }
            else if (c === '$' && d === '(') {
                i = openSubst(i)
            }
            else if (c === '$' && d === '{') {
                i = openParam(i, top.owner, true)
            }
            else {
                if (c === '`') {
                    hit(i)
                }
                w.value += c
            }
            continue
        }

        //${…} 內
        if (top.type === 'param') {
            if (c === '\\') {
                i++
            }
            else if (c === '}') {
                stack.pop()
            }
            else if (c === '\'') { //單引號一律成對(其內之 " } 不影響結構); literalQuote 者其內之反引號仍會執行
                let j = cmd.indexOf('\'', i + 1)
                if (j < 0) {
                    j = n
                }
                if (top.literalQuote) {
                    for (let k = i + 1; k < j; k++) {
                        if (cmd[k] === '\\') {
                            k++
                        }
                        else if (cmd[k] === '`') {
                            hit(k)
                        }
                    }
                }
                i = j
            }
            else if (c === '"') {
                stack.push({ type: 'dq', owner: top.owner })
            }
            else if (c === '$' && d === '(') {
                i = openSubst(i)
            }
            else if (c === '$' && d === '{') {
                i = openParam(i, top.owner, top.inDq)
            }
            else if (c === '`') {
                hit(i)
            }
            continue
        }

        //算術式內(<< 為移位, 非 heredoc)
        if (top.type === 'arith') {
            if (c === '\\') {
                i++
            }
            else if (c === '(') {
                top.depth++
            }
            else if (c === ')') {
                if (top.depth > 0) {
                    top.depth--
                }
                else {
                    stack.pop()
                    if (d === ')') {
                        i++
                    }
                }
            }
            else if (c === '$' && d === '(') {
                i = openSubst(i)
            }
            else if (c === '`') {
                hit(i)
            }
            continue
        }

        //指令脈絡
        if (c === ' ' || c === '\t' || c === '\r') {
            endWord(top, i)
        }
        else if (c === '\n') {
            endCmd(top, i)
            if (top.heredocs.length > 0) {
                i = skipHeredocs(top, i + 1) - 1
            }
        }
        else if (c === '#' && !top.word) { //註解
            let j = cmd.indexOf('\n', i)
            i = (j < 0 ? n : j) - 1
        }
        else if (c === '\\') {
            if (d !== '\n') { //\＋換行為續行
                open(top, i).value += d === undefined ? '' : d
            }
            i++
        }
        else if (c === '\'') {
            let j = cmd.indexOf('\'', i + 1)
            if (j < 0) {
                j = n
            }
            open(top, i).value += cmd.slice(i + 1, j)
            i = j
        }
        else if (c === '$' && d === '\'') { //$'…': 其內反斜線可跳脫單引號
            let w = open(top, i)
            let j = i + 2
            for (; j < n && cmd[j] !== '\''; j++) {
                if (cmd[j] === '\\') {
                    j++
                }
                w.value += cmd.slice(j, j + 1)
            }
            i = j
        }
        else if (c === '"') {
            open(top, i)
            stack.push({ type: 'dq', owner: top })
        }
        else if (c === '$' && d === '(') {
            open(top, i)
            i = openSubst(i)
        }
        else if (c === '$' && d === '{') {
            open(top, i)
            i = openParam(i, top, false)
        }
        else if (c === '<' || c === '>') {
            endWord(top, i)
            if (c === '<' && d === '<') { //<<< (here-string)之第三個 < 不合定界詞, 不登記, 下一圈當一般重導向
                i = readHeredoc(top, i + 2) - 1
            }
            else if (d === '&' || d === '|') { //2>&1、>| 之 & | 不是指令分隔
                i++
            }
        }
        else if (c === '&' && d === '>') { //&> 為重導向
            endWord(top, i)
            i++
        }
        else if (c === ';' || c === '|' || c === '&') {
            endCmd(top, i)
        }
        else if (c === '(') {
            let arith = d === '(' && !top.word
            endCmd(top, i)
            if (arith) {
                stack.push({ type: 'arith', depth: 0 })
                i++
            }
            else {
                top.parens++
            }
        }
        else if (c === ')') {
            endCmd(top, i)
            if (top.parens > 0) {
                top.parens--
            }
            else if (stack.length > 1) {
                stack.pop()
            }
        }
        else {
            if (c === '`') {
                hit(i)
            }
            open(top, i).value += c
        }
    }
    for (let ctx of stack) {
        if (ctx.type === 'cmd') {
            endWord(ctx, n)
        }
    }
    return { at, inline }
}

let main = (text) => {
    let input = JSON.parse(text)
    let cmd = input?.tool_input?.command
    if (input?.tool_name !== 'Bash' || typeof cmd !== 'string') {
        return
    }
    let { at, inline } = scan(cmd)
    if (!inline || at < 0) {
        return
    }
    let near = cmd.slice(Math.max(at - 30, 0), at + 30).replace(/\s+/g, ' ')
    process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
            hookEventName: 'PreToolUse',
            permissionDecision: 'deny',
            permissionDecisionReason: `已擋下: 行內程式碼(node -e、python -c 等)之指令內有 bash 會當指令替換之反引號, 其中之字串會被當指令執行、程式碼本身缺字(附近: …${near}…)。`
                + `改以 Write 工具寫成腳本檔再執行(全域設定 §8.1); 確需反引號之 JS 樣板字串時, 以單引號包住整段程式碼或寫成檔案。`,
        },
    }))
}

//任何例外(含事件回呼內與非同步者)一律放行: 離開碼 0、不輸出; 寫出後不呼叫 process.exit, 讓行程自然結束(免截斷輸出)
process.on('uncaughtException', () => process.exit(0))
let chunks = []
process.stdin.on('data', (c) => chunks.push(c))
process.stdin.on('end', () => main(Buffer.concat(chunks).toString('utf8')))
