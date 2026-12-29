---
name: role-handler-for-ai-cli-logs
description: "盤查與清理 Claude Code、Codex、OpenCode、Antigravity(agy)之本機對話紀錄:各家位置、保留機制、刪除指令與代價;刪除一律先列清單經使用者確認.使用者要清 AI 紀錄、釋放硬碟、查四家 CLI 佔用空間,懷疑紀錄拖慢 CLI,或要決定派工呼叫是否加不落紀錄旗標(--no-session-persistence、--ephemeral)時使用."
---

# role-handler-for-ai-cli-logs — AI CLI 本機對話紀錄之盤查與清理

## 1. 規則

1. **刪除一律先列清單與大小,經使用者確認**.使用者只問佔多少時,交付到清單為止;說「幫我清」也要先列清單.定期維護(建議每月一次)只是提醒,不排程自動刪除.
2. **`~/.claude/projects` 預設不動**:其中有他 session 續接(`--resume`)之依據與各專案之自動記憶(`memory/`).只憑資料夾名分不出是派工還是主代理之 session,分不清者一律當作他 session.要省空間優先調保留天數.
3. **不讀紀錄內容**:紀錄是明文,含工具輸出、`.env` 內容與金鑰.只看路徑、大小、時間,不 `cat`、不 Read、不 Grep.
4. **會續接或要事後查核之派工,不加不落紀錄旗標**(§5).
5. 執行中之 CLI 不刪其紀錄:行程續持舊檔,看似刪了而空間沒釋放.本 session 正在寫之 `.jsonl` 也不可動.
6. 任何情況都不刪:各家之登入憑證與設定檔(`.credentials.json`、`~/.claude.json`、`settings.json`、`auth.json`、`config.toml` 等)、`~/.claude/plugins/`、`agent-memory/`、`projects/<專案>/memory/`;`~/.gemini` 是共用家目錄,只動 `antigravity-cli/` 之下.

## 2. 各家位置、保留與刪除

指令與旗標隨版本變,動手前先以各家 `--help` 核對(下表核對於 Claude Code 2.1.354、Codex 0.177.4、OpenCode 1.19.6、agy 1.6.1).`CLAUDE_CONFIG_DIR`、`CODEX_HOME` 有設時位置隨之改變.

| CLI | 紀錄位置 | 自動清理 | 刪除 | 單次不落紀錄 |
|---|---|---|---|---|
| Claude Code | `~/.claude/projects/<專案>/`;另 `file-history/` | `cleanupPeriodDays`,預設 30 天(本設定庫設 14)、最小 1(`0` 為錯誤值);`-p --bare` 不執行清理 | `claude purge <專案路徑> --dry-run` 看清單,確認後去掉 `--dry-run` | `claude -p --no-session-persistence`(只對 `-p` 有效) |
| Codex | `~/.codex/sessions/<年>/<月>/<日>/`、`~/.codex/*.sqlite` | 查無 | `codex delete <id>`(逐筆);`codex archive` 只隱藏,不釋放空間 | `codex exec --ephemeral` |
| OpenCode | 單一 sqlite,位置以 `opencode db path` 為準;另 `log/`、`snapshot/` | 查無 | `opencode session delete <id>`;刪列後檔案不縮,須再 `opencode db "VACUUM"` | 無 |
| agy | `~/.gemini/antigravity-cli/conversations/`、`brain/`、`log/` | 無(1.5.15 起不再只留最近 500 筆,會持續增長) | `agy conversations list --limit 0`;`agy conversations clean --older-than 30d --dry-run`,確認後去掉 `--dry-run` | 無 |

- `claude purge`(舊名 `claude project purge`)連該專案之自動記憶一起刪;不加 `--all`、`-y`,除非使用者明說.
- 查 `cleanupPeriodDays` 只 Grep 該鍵,不讀整份設定(`env` 可能有金鑰);要長期生效,改設定庫之 `settings_global.json`(依全域設定 §13 通報),不改 `~/.claude/settings.json`(同步時整檔覆蓋).
- `agy conversations compact` 保留原檔作備份,要 `--delete-backups` 才真的釋放空間.
- `opencode session list` 只列目前目錄所屬專案之 session;要全部以 `opencode db "select id, directory, time_updated from session"` 取得.
- OpenCode 之 `session delete` 一次一筆、各起一次行程,每筆約 1.3～1.8 秒(實測 922 筆約 20 分鐘):多筆者背景執行,逐筆看離開碼.
- OpenCode 之 VACUUM 須先關閉全部 opencode 行程;它只寫出剩餘之內容,所需暫存空間約等於刪除後剩下之量(實測 3.70 GB 之庫清空 session 後,1 秒縮為 0.3 MB,其後 `opencode session list` 正常),內容多半還在者仍須留足與資料庫同量之空間.不要以換新資料庫代替,會丟掉全部 session.
- 手刪 Codex 之 `sessions/` 或 agy 之 `conversations/` 可能留下指向不存在紀錄之索引,優先用官方指令.

**刪了會失去什麼**(寫進清單):`projects/` 失去續接、回溯與自動記憶;`file-history/` 失去過去 session 之檢查點還原;`history.jsonl` 失去輸入歷史;`debug/`、`plans/`、`shell-snapshots/` 無可見損失;他家失去該對話之續接與查核依據.

## 3. 步驟

1. 查版本、旗標與位置;查不到者寫「未查證」,不憑舊筆記.
2. 量大小.Windows 上紀錄夾常有數萬小檔,`du` 會逾時,依 skill[role-handler-for-command-windows] 量目錄大小之作法.
3. 確認有無執行中之行程:`tasklist | grep -i -E "claude|codex|opencode|agy"`.
4. 列清單請使用者確認:路徑、大小、最後修改時間、類別(本 session／他 session／派工／快取與日誌)、刪了會失去什麼、建議.沒點頭之列不執行.

## 4. 經確認後之執行與回驗

依序採用:調保留天數 → 官方刪除指令 → 手動刪檔(最後手段;大量檔案與目錄連結之刪法見 skill[role-handler-for-command-windows]).完成後回驗大小確實下降,且該 CLI 以一次最短呼叫可啟動.

## 5. 派工呼叫是否不落紀錄

確定一次性、不需事後查核者可加旗標;會接續、有修正輪或要查核「它當時做了什麼」者不加,改靠定期清理.不確定就不加.

## 6. 判讀:清理與效能

- 紀錄大不等於慢,清理只保證釋放硬碟.呼叫卡住先查額度與限流:OpenCode 看 `log/opencode.log` 之 `level=ERROR`(帶 `--print-logs` 時改印在 stderr,不寫此檔;經 `w-dispatch-ai` 派工者即是如此);Claude 用 `--debug-file <檔>` 或 `claude doctor`;Codex 用 `codex doctor`;agy 看 `log/`.只看錯誤與狀態行.
- 單一 session 之紀錄檔過大(VS Code 開不了)時開新 session,不是刪檔;設定庫之 `transcript-size-warn` hook 即為此提醒.
