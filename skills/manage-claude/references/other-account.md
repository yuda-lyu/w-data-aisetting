# 不切換而讓單次派工用另一帳號

SKILL.md §11 之作法,須 `w-manage-ai` 1.0.29 以上.只影響該次 `claude -p` 之行程,使用中帳號與已開啟之 session 都不變.用途:換帳號後把剛換下、快用完之帳號用盡,或另一帳號額度尚多而即將重置.

## 1. 何時可用

- 使用者或專案規範要求如此使用;派的是新 session(續接一律用使用中帳號).
- 該專案之程式不讀 `CLAUDE_CONFIG_DIR`、不操作 Claude 登入(如 `w-manage-ai`、`w-dispatch-ai` 本身不可):其測試會把該槽位當成使用中之設定夾.
- 其餘條件(帳號可切換、未用盡、使用中帳號未達 90%、沒有監看者、同時借用數)由 `openClaudeIdle` 判定;借不到回 `{ ok: false, reason }`,照一般訂閱派工即可,不算錯誤.`reason` 之意義見套件 README〈借用另一帳號執行一次〉.

## 2. 範例

以 detached 執行(見 skill[dispatch-claude]〈執行步驟〉);權限、模型、強度照該技能給在 `opt`.

```javascript
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'

const need = createRequire(path.join(os.homedir(), '.claude/skills/noop.js'))
const wda = need('w-dispatch-ai')
const wma = need('w-manage-ai')

//dispatchOther: 借得到就以另一帳號派工, 用盡即以使用中帳號續接; 借不到照一般訂閱
//  idle.minUsed: 另一帳號至少已用之百分比, 只用快用盡者給 95, 額度尚多而即將重置者給 0
//  idle.settings: 另要併入 hooks 之設定物件陣列(原本以 --settings 給者改放這裡)
const dispatchOther = async (prompt, opt = {}, idle = { minUsed: 95 }) => {
    const args = opt.extraArgs ?? []
    const b = await wma.openClaudeIdle(idle)
    if (!b.ok) return wda.dispatchClaude(prompt, opt)
    const id = randomUUID()
    let r = null
    let c = null
    try {
        r = await wda.dispatchClaude(prompt, { ...opt, env: { ...b.env, ...opt.env }, extraArgs: [...args, ...b.args, '--session-id', id] })
    }
    finally {
        c = await b.close({ sessionId: id }) //移回對話紀錄並釋放借用
    }
    if (r.ok || r.errorType !== 'quota') return r
    //有紀錄移回才續接; 尚未開始即用盡者重新執行
    return c.moved > 0
        ? wda.dispatchClaude('額度用盡而中斷,已換另一帳號:接續原任務做完.', { ...opt, extraArgs: [...args, '--resume', id, '--allow-account-switch'] })
        : wda.dispatchClaude(prompt, opt)
}
```

- `opt.extraArgs` 不放 `--settings`;`opt.env` 不放 `CLAUDE_CONFIG_DIR`、`ANTHROPIC_*`.

## 3. 執行中與結束後

- **呼叫 `openClaudeIdle` 之行程須活到該次 Claude Code 結束**:它一結束,借用即失效.`close` 只在該次執行結束後呼叫.
- 借用中之帳號不可切換過去(`ACCOUNT_BORROWED`),自動輪換與維持登入也會避開;其間不以 `/login` 登入該帳號,也不另複製憑證.
- 派工行程被強制結束而沒有呼叫 `close` 者,於該次 Claude Code 結束後以 `wma.restoreClaudeSession(id)` 移回對話紀錄,才能續接.
- `b.env`、`b.args` 之路徑含帳號名稱,寫入紀錄檔前遮去.
- 用到與否:另一帳號之已用百分比上升,或失敗結果之額度事件所載重置時刻與該帳號相同.
