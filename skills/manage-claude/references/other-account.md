# 不切換而讓單次派工用另一帳號

SKILL.md §11 之作法.只影響該次 `claude -p` 之行程,使用中帳號與已開啟之 session 都不變.用途:換帳號後把剛換下、快用完之帳號用盡,或另一帳號額度尚多而即將重置.

## 1. 何時可用

下列全部成立才派,否則照一般訂閱派工:

- 使用者或專案規範要求如此使用;派的是新 session(續接一律用使用中帳號).
- 另一帳號為 `[可切換]` 而未用盡(5 小時與 7 天視窗皆未達 100%).
- 使用中帳號已用未達 90%,且沒有監看者在跑(`claudeRotate.mjs --status`):執行期間若自動切換到該帳號,同一份登入分在兩處,一處換新即使另一處作廢,該帳號須重新登入.
- 該專案之程式不讀 `CLAUDE_CONFIG_DIR`、不操作 Claude 登入(如 `w-manage-ai`、`w-dispatch-ai` 本身不可):其測試會把該槽位當成使用中之設定夾.

剩餘 1% 以下者同時只派 1 件:多件一起用盡時,每件都要在使用中帳號重建一次提示快取.

## 2. 範例

以 detached 執行(見 skill[dispatch-claude]〈執行步驟〉);權限、模型、強度照該技能給在 `opt`.

```javascript
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'

const home = os.homedir()
const need = createRequire(path.join(home, '.claude/skills/noop.js'))
const wda = need('w-dispatch-ai')
const wma = (await import('file:///' + path.join(home, '.claude/skills/node_modules/w-manage-ai/src/WManageAi.mjs').replaceAll('\\', '/'))).default

//已用百分比: 單一模型之視窗(scope)不計; 查不到為 null
const usedOf = (a) => {
    const v = (a?.quota?.ok ? a.quota.windows : []).filter((w) => !w.scope && Number.isFinite(w.usedPercent)).map((w) => w.usedPercent)
    return v.length ? Math.max(...v) : null
}

//dispatchOther: 可用時以另一帳號派工, 用盡即以使用中帳號續接; 不可用時照一般訂閱. min 為另一帳號至少已用多少(額度尚多而即將重置者給 0)
const dispatchOther = async (prompt, opt, { fdOut, min = 95 }) => {
    const id = randomUUID()
    const args = opt.extraArgs ?? []
    const plain = () => wda.dispatchClaude(prompt, { ...opt, extraArgs: [...args, '--session-id', id] })
    const rows = await wma.listClaude({ withQuota: true })
    const act = usedOf(rows.find((a) => a.active))
    const other = rows.find((a) => !a.active && a.switchable && usedOf(a) !== null && usedOf(a) >= min && usedOf(a) < 100)
    if (!other || act === null || act >= 90 || await wma.getWatchClaude()) return plain()

    const dir = path.join(wma.getClaudePaths({}).slotsRoot, other.email)
    //全域設定之掛鉤不會自動載入, 只取 hooks 另存交給 --settings; 全域 CLAUDE.md 與技能由 --add-dir 家目錄載入
    const fpSettings = path.join(fdOut, 'settings.other.json')
    const { hooks = {} } = JSON.parse(fs.readFileSync(path.join(home, '.claude/settings.json'), 'utf8'))
    fs.writeFileSync(fpSettings, JSON.stringify({ hooks }))
    //繼承之 CLAUDE*、ANTHROPIC* 會使子行程沿用本工作階段之登入, 一律移除(值給 undefined)
    const drop = Object.keys(process.env).filter((k) => /^(CLAUDE|ANTHROPIC)/i.test(k) && k !== 'CLAUDE_CODE_GIT_BASH_PATH')
    const env = { ...Object.fromEntries(drop.map((k) => [k, undefined])), CLAUDE_CONFIG_DIR: dir, CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: '1', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', ...opt.env }
    let r = await wda.dispatchClaude(prompt, { ...opt, env, extraArgs: [...args, '--session-id', id, '--settings', fpSettings, '--add-dir', home] })

    //對話紀錄寫在該槽位內, 複製回使用中之設定夾才能續接
    const from = path.join(dir, 'projects')
    for (const d of fs.existsSync(from) ? fs.readdirSync(from) : []) {
        for (const f of [`${id}.jsonl`, id]) {
            if (fs.existsSync(path.join(from, d, f))) fs.cpSync(path.join(from, d, f), path.join(home, '.claude/projects', d, f), { recursive: true, force: false })
        }
    }
    if (!r.ok && r.errorType === 'quota') {
        r = await wda.dispatchClaude('額度用盡而中斷,已換另一帳號:接續原任務做完.', { ...opt, extraArgs: [...args, '--resume', id, '--allow-account-switch'] })
    }
    return r
}
```

## 3. 執行中與結束後

- 執行期間不切換帳號、不起監看;槽位內之登入由該行程自己換新並寫回同一處,不另複製憑證.
- `opt.extraArgs` 已有 `--settings` 者,把兩份設定之 `hooks` 併成一檔,只給一個 `--settings`.
- `opt.env` 不放 `CLAUDE_CONFIG_DIR`、`ANTHROPIC_*`.
- 帳號名稱會出現在路徑與部分輸出中,寫入紀錄檔前遮去.
- 用到與否:另一帳號之已用百分比上升,或失敗結果之額度事件所載重置時刻與該帳號相同.
