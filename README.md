# w-data-aisetting

自有AI全域技能與設定庫. 針對 Claude Code 之**全域技能與全域設定的原稿**進行備份同步. 各執行端電腦將以 `sync.bat` 把原稿同步到使用者家目錄之 `~/.claude/`, Claude Code 再從那裡載入.

- GitHub:https://github.com/yuda-lyu/w-data-aisetting(公開,讀取免登入;branch **`master`**)

## 結構

| 路徑 | 內容 | 同步到 |
|---|---|---|
| `CLAUDE_global.md` | 全域設定原稿 | `~/.claude/CLAUDE.md`(改名) |
| `skills/` | 全域技能原稿(每個技能一個資料夾,含 `SKILL.md`)與其 `package.json`(自有套件 `wsemi`、`w-*` 寫 `^x.y.z`,外部套件釘確切版本——外部套件經供應鏈檢查後才升版,`^` 會讓各台 `npm update` 未經檢查即升) | `~/.claude/skills/`(其後 `npm i` 與 `npm update`) |
| `skills/.npmrc` | 技能根之 registry(內網 Verdaccio:自有套件發布於此,並代理 npmjs 之外部套件;匿名讀取,不含權杖,也不得放權杖)。於技能根執行之任何 npm 指令都以它為準,不受各台 npm 設定影響 | `~/.claude/skills/.npmrc` |
| `hooks/` | `settings_global.json` 之 hook 所執行之腳本:`transcript-size-warn.mjs`(對話紀錄達 800 MB 提醒一次、達 1,500 MB 每則提醒;背景工作通知不算)、`bash-inline-backtick-guard.mjs`(PreToolUse,只對 Bash:指令含行內程式碼旗標〔`node`、`python`、`py`、`deno`、`bun` 之 `-e`、`-p`、`-c`、`--eval`、`--print`〕且有 bash 會做指令替換之反引號者擋下,其餘與鉤子自身出錯時放行;測試 `tools/test-bash-inline-backtick-guard.mjs`) | `~/.claude/hooks/` |
| `settings_global.json` | 全域 Claude Code 設定原稿(環境變數、權限、沙箱、模型設定、hook 等;`env.CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG=1` 使換帳號後已開啟之 session 於新帳號接續,見技能 manage-claude §0);hook 指令之路徑寫成 `{{HOME}}/.claude/hooks/<檔>`,**不寫死使用者**;不得放金鑰(公開庫) | `~/.claude/settings.json`(整份取代;`{{HOME}}` 由 `tools/install-settings.mjs` 填入該台之使用者目錄,原檔備份為 `settings.json.bak`) |
| `tools/report-skill-deps.mjs` | 列出技能根之自有套件已安裝版與 registry 最新版(`node tools/report-skill-deps.mjs <技能根>`;於技能根執行 npm,故依其 `.npmrc`;只報告) | 不同步(由 `sync.bat` 執行) |
| `tools/set-officecli.mjs` | 關閉該台 officecli 之自動升版(`officecli config autoUpdate false`,寫入 `~/.officecli/config.json`)並讀回確認,再核對執行檔版本與 npm 套件版本是否一致(`node tools/set-officecli.mjs <技能根>`;失敗只印 `WARN`,不中止同步);測試 `tools/test-set-officecli.mjs` | 不同步(由 `sync.bat` 執行) |
| `tools/install-settings.mjs` | 安裝 hook 腳本、刪除已改名技能之舊名資料夾(見〈技能命名規則〉),並以 `settings_global.json` 產生 `settings.json`(`--dry` 預覽;其他參數〔含 `--help`〕只印用法、離開碼 2、不執行);測試 `tools/test-install-settings.mjs` | 不同步(由 `sync.bat` 自暫存 clone 執行) |
| `tools/renamed-skills.json` | 已改名技能之對照(`renamed`:舊名 → 新名;`retiredPrefixes`:已退役之名稱前綴).`install-settings.mjs` 依此刪各台之舊名資料夾,`check-skills.mjs` 依此擋舊名之殘留引用 | 不同步 |
| `sync.bat` | 同步腳本 | — |
| `supd.bat` | 更新本機之 AI CLI:`claude update`、`codex update`、`agy update`、`npm install -g opencode-ai@latest`(各步失敗不中斷,末尾列出失敗者) | — |
| `script.txt` | 原稿修改後推上 GitHub 之指令 | — |
| `tools/check-skills.mjs` | 原稿自檢:技能 frontmatter、連結與 `skill[名]` 引用、`sync.bat` 編碼與換行、`settings_global.json`(合法 JSON、不寫死使用者路徑、只用 `{{HOME}}`、引用之 hook 存在)、`skills/.npmrc`(只准 `registry=` 一行)與 `skills/package.json` 之版本寫法、公開庫衛生、同步區塊(三份 officecli 技能之 `<!-- sync-block:名 -->` 共同段落須逐字相同,不一致為錯誤)、技能內指令用到本機沒有之工具(jq、rg、pwsh、wmic;只提示)、技能內「§N.M」自我引用須對得到本技能之編號標題(只提示;連結檢查不計行內程式碼內之 `](…)`)、技能名須合〈技能命名規則〉、`tools/renamed-skills.json` 之舊名不得再出現(同一行寫出新名之改名紀錄除外)(`node tools/check-skills.mjs`,有錯誤離開碼 1;自身測試 `node tools/test-check-skills.mjs`) | 不同步 |
| `.gitattributes` | `.bat` 以 CRLF 原樣入庫(cmd.exe 對 LF 批次檔之 `goto` 標籤不可靠) | — |
| `skillsOld/`、`skillsTemp/`、`CLAUDE_temp*.md`、`g_*.md` | 舊版、暫存、草稿與筆記 | 不同步 |

全域設定原稿刻意不叫 `CLAUDE.md`:Claude Code 會把工作目錄下之 `CLAUDE.md` 自動當成該專案之規範載入, 在本 repo 工作時會把「全域設定稿件」誤當成「本 repo 之專案規範」.

## 同步(各電腦)

取得 `sync.bat`(https://raw.githubusercontent.com/yuda-lyu/w-data-aisetting/master/sync.bat 或 clone 本 repo)後執行:

1. 自 GitHub clone 本 repo 之 `master` 最新版到暫存資料夾;
2. 把 `skills\*` 複製到 `%USERPROFILE%\.claude\skills`(覆蓋同名,不刪除;已廢棄之技能資料夾須手動刪,已改名者由第 4 步刪);
3. 把 `CLAUDE_global.md` 複製為 `%USERPROFILE%\.claude\CLAUDE.md`;
4. 執行 `tools\install-settings.mjs`:把 `hooks\*.mjs` 複製到 `%USERPROFILE%\.claude\hooks`;依 `tools\renamed-skills.json` 刪除 `%USERPROFILE%\.claude\skills` 內已改名技能之舊名資料夾(只在新名資料夾已有 `SKILL.md` 時;舊名為目錄連結者只拆連結,資料夾內含連結者不刪而提示手動處理,刪除失敗只提示、不中止);並以 `settings_global.json` 產生 `%USERPROFILE%\.claude\settings.json`——**整份取代**(各台以 `/config` 等於本機改過之設定會被蓋回;原檔備份為 `settings.json.bak`),其中 `{{HOME}}` 填入該台之使用者目錄(如 `C:/Users/<使用者>`),故各台使用者名稱不同亦可直接同步;範本非合法 JSON 或有未知佔位字時中止且不寫入;
5. 於 `~/.claude/skills` 先刪本機 `package-lock.json`, 再執行 `npm i`(補裝缺少者)與 `npm update`(把自有套件升到範圍內最新版;外部套件為確切版本,不變)——**registry 依第 2 步複製過去之 `skills/.npmrc`(內網 Verdaccio)**,不受該台 npm 設定影響、不需權杖;先 `npm ping`,連不到即中止並提示連上內網後重跑(自有套件所需之版本只在 Verdaccio).裝完以 `tools/report-skill-deps.mjs` 列出各自有套件之已安裝版與最新版,落後者標 `STALE`;再以 `tools/set-officecli.mjs` 關閉該台 officecli 之自動升版——npm 套件只是啟動殼,其原生執行檔預設會自行換成新版,不受 `package.json` 釘住之版本約束(使用者 2026-12-22 裁示各台關閉);
6. 刪除暫存資料夾.

hook 門檻可於各機以 `~/.claude/hooks/transcript-size-warn.json`(`{ "warnMB": 800, "alertMB": 1500 }`)調整,此檔不由同步覆蓋.

同步後**新啟動之 agent** 才讀得到新版.`~/.claude/skills`、`~/.claude/CLAUDE.md`、`~/.claude/hooks/` 之腳本與 `~/.claude/settings.json` 是同步產物, 直接修改會在下次同步被覆蓋; 需修改時改本 repo 之原稿(依全域設定 §13).

## 技能命名規則

使用者 2026-12-05 定.技能名即資料夾名(與 `SKILL.md` 之 `name` 相同),全為小寫英文,各字以 `-` 分隔:

1. 第 1 字為 `role`;
2. 第 2 字為角色(人、者),為英文 `er` 或 `or` 結尾之名詞(如 `coder`、`writer`、`designer`、`handler`、`researcher`、`operator`;`or` 為同日裁示 `role-operator-for-*` 時放寬);
3. 第 3 字為 `for`;
4. 第 4 字之後為技能之用途、領域或類別(如 `role-coder-for-test-e2e`、`role-handler-for-command-windows`).

例外:`dispatch-*`(派工給外部 AI CLI)、`fetch-*`(抓取網頁或字幕)、`manage-*`(管理本機 AI CLI 之登入帳號;使用者 2026-12-13 指名 `manage-claude`)與 `update-pks`.`check-skills.mjs` 之〔命名〕檢查不合者報錯.

**改名之作法**:①資料夾、`SKILL.md` 之 `name`、全部引用(全域設定、技能內 `skill[名]`、連結路徑、`check-skills.mjs` 之設定)一次改齊;②於 `tools/renamed-skills.json` 之 `renamed` 加「舊名 → 新名」(家族萬用字之舊前綴加入 `retiredPrefixes`);③`check-skills.mjs` 錯誤 0;④各台執行 `sync.bat` 後,舊名資料夾由 `install-settings.mjs` 刪除.專案與套件之文件引用舊名者,由各自之主責依此對照改寫(日期歸檔之舊紀錄不改).

2026-12-05 依此規則改名 21 個技能(先 17 個;同日再改 officecli 系 4 個,如 `role-operator-docx` → `role-operator-for-docx`;對照見 `tools/renamed-skills.json`).

## 更新 AI CLI(各電腦)

取得 `supd.bat`(https://raw.githubusercontent.com/yuda-lyu/w-data-aisetting/master/supd.bat 或 clone 本 repo)後執行,依序更新 Claude Code(`claude update`)、Codex(`codex update`)、Antigravity(`agy update`)與 OpenCode(`npm install -g --allow-scripts=opencode-ai opencode-ai@latest`).各步失敗不中斷,結束時列出失敗者.首次安裝之指令寫在檔內註解.**更新前先確認本機沒有正在跑之派工 agent**(更新中之 CLI 被替換可能使進行中之派工失敗).
