---
name: manage-claude
description: 管理本機 Claude Code 之多個訂閱帳號(基於 w-manage-ai):列出已登入而可切換之帳號(含各帳號 5 小時、7 天額度之精確百分比)、切換到指定帳號、偵測並自動切換(每 1 分鐘查使用中帳號之額度,達門檻〔預設 99.5%〕即換到清單中下一個有額度之帳號,換完即停;一台只容許一個監看者)、開機自動監看(工作排程,常駐不停;由使用者於各機自決是否註冊)。換帳號是整台生效;Claude Code 2.1.339 起 session 記其開始時之帳號,未設 CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG=1 時切換後已開啟之 session(含起切換者自己)會停在帳號選單而不能接續(本設定庫之全域設定已設),故切換或起監看前先確認該變數已生效並告知使用者;外掛內手動切換前先 claudeCapture,免槽位憑證過期。每個功能執行前先確認本機已登入至少 2 個帳號。背景接收通知(本機事件中樞)已移至 role-handler-for-ai-event。觸發條件:使用者要求換 Claude 帳號、列出或比較各帳號額度、額度快用盡時要自動換帳號、設定或移除開機自動換帳號,或問本機登入了哪些 Claude 帳號——先調用本技能。不自行決定換帳號:只在使用者要求時切換或起監看。
---

# manage-claude — 本機 Claude 多帳號之列出、切換與自動輪換

## 0. 一分鐘看懂

| 功能 | 指令(`<技能根>` 見 §1) | 結果 |
|---|---|---|
| 確認本機帳號、列出可切換者 | `node <技能根>/node_modules/w-manage-ai/claudeList.mjs --quota` | 每個帳號一列:是否使用中、可否切換、登入期限、5 小時與 7 天之精確百分比與重置時刻 |
| 切換到指定帳號 | `node <技能根>/node_modules/w-manage-ai/claudeSwitch.mjs <email>` | 整台改用該帳號 |
| 立即檢查一次 | `claudeRotate.mjs`(不帶 `--interval`) | 查一次使用中帳號;達門檻即換下一個,未達即不動;查完即結束 |
| 偵測並自動切換(一次性監看) | `claudeRotate.mjs --interval 1 --until-switched --log <檔>`(以 detached 執行,§5) | 每 1 分鐘查一次;使用中帳號達門檻即換下一個,換到已確認有額度者即結束 |
| 開機自動監看(常駐) | `claudeAutostart.mjs --xml <檔>` 產排程檔,使用者於管理員終端機註冊(§6) | 開機即起,每 1 分鐘查一次,換完繼續監看 |
| 查/停監看者 | `claudeRotate.mjs --status`、`claudeRotate.mjs --stop` | 印目前之監看者(pid、模式、起始時刻、log);請求其停止並等結果 |
| 背景接收通知(不必自己輪詢) | 見 skill[role-handler-for-ai-event] | 程式定時查外部狀態並發事件到本機中樞,session 只在有事件時被叫醒 |

**整台生效**:帳號存在 Claude Code 之設定夾(`~/.claude`),一台只有一個使用中帳號.切換後,新開之 session 與新起之 `claude -p` 即用新帳號.

**切換後已開啟之 session 能否接續,取決於 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG`**:session 紀錄檔記其開始時之帳號(`session-owner`,不反映之後實際用哪個帳號).

- **本設定庫已設 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG=1`**(`settings_global.json` 之 `env`,各機執行 `sync.bat` 並重開 Claude Code 後生效):切換後不詢問,於新帳號接續.2026-12-18 實測(命令列 2.1.352,只對受測行程加此變數):互動 session 切去、切回皆接續.代價:接續即把對話紀錄(含已讀之檔案)送至新帳號.
- **未生效時**:命令列互動 session 切換後下一句不送出,跳「This session belongs to another account」(選項:Exit Claude Code／Change login／Copy to <新帳號> and continue／Continue, and don't ask again for <舊> → <新>),須有人選;預設項為 Exit,自動化打字送出即結束 session(2026-12-18 實測 2.1.352).2026-12-17 另見「Nothing was sent: this session can't continue on your current sign-in…」,外掛內改登「目前帳號」亦被拒(2.1.348).「don't ask again」逐方向存於 `~/.claude.json` 之 `approvedAccountMoves`(鍵名取自程式本體;未實測).
- **起切換之 session 也在其內**:未生效時,監看於背景換帳號後,起監看之 session 與其背景監看(Monitor)可能停在選單,其後之通知與派工結果無人接收,直到使用者發現.
- 官方 changelog(原文):2.1.339 終端機於帳號不同時先詢問,並加「don't ask again」與 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG=1`;2.1.341 `claude -p` 續接他帳號開始之 session 前停下(rolling out),`--allow-account-switch` 或該變數可續;2.1.347 VS Code 與背景 session 同樣先詢問.2026-12-18 實測:`claude -p --resume`(2.1.351)不帶旗標亦續接成功、VS Code 外掛(2.1.348)經手動與工具切換皆續用、未詢問——屬逐步開放,不可據以省略該變數.
- 新 session 或於新帳號接續之第一個請求須重建提示快取(大 session 一次約 20 餘萬 token),故不要來回切.

**不自行決定換帳號**:切換、起監看、註冊開機監看,皆只在使用者要求時做.額度高不是自行切換之理由——使用者可能刻意留在某帳號.

## 1. 套件在哪、版本

- 程式全在自有套件 `w-manage-ai`,裝在**技能根**(本技能目錄之上一層,一般是 `~/.claude/skills`)之 `node_modules`,由技能根之 `package.json` 管理;使用者在技能根執行 `npm i`(各機之 `sync.bat` 會做)即完成安裝.**不要在專案內安裝**.
- 版本以技能根之實裝為準(不要在專案目錄 `npm ls`,那是從專案解析):

```bash
node -p "require(require('os').homedir() + '/.claude/skills/node_modules/w-manage-ai/package.json').version"
```

- 須 **1.0.4 以上**(門檻預設 99.5、`--until-switched`、`--status`、`--stop`、`--quota`、`claudeAutostart.mjs` 皆自 1.0.4 起).切換日誌與切換後之提示(§4)自 **1.0.8** 起;外部切換之「可能過期」偵測與依實測改寫之切換後提示自 **1.0.13** 起;背景接收通知(skill[role-handler-for-ai-event])自 **1.0.10** 起.找不到或版本較舊即回報使用者到技能根執行 `npm i`,不要自行另找地方安裝.
- 以下指令之 `<技能根>` 在 Git Bash 寫 `~/.claude/skills`;命令列只認得檔頭所列之參數,不要傳 `--help` 等未列之參數.

## 2. 前置:本機須已登入至少 2 個帳號

每個功能執行前先跑 `claudeList.mjs`.帳號少於 2 個時,`claudeList.mjs` 照列並附補登說明(離開碼 0);`claudeSwitch.mjs` 與 `claudeRotate.mjs` 一律不動作、印同一說明,離開碼 **4**.計數之差:列出與切換數槽位;輪換數「憑證完整之槽位」(給 `--emails` 時數清單),故槽位有 2 個而其一憑證損壞時,列出看似足夠、輪換仍回帳號不足——以輪換之輸出為準.此時告訴使用者如何補登,**登入須使用者本人操作**(會開瀏覽器走 Anthropic 官方登入,agent 代勞不了):

| 情形 | 使用者要做 |
|---|---|
| 目前 Claude Code 已登入之帳號尚未存成槽位 | `node <技能根>/node_modules/w-manage-ai/claudeCapture.mjs`(把使用中帳號存成槽位,不需重登) |
| 要加入另一個帳號 | 在終端機執行 `node <技能根>/node_modules/w-manage-ai/claudeLogin.mjs <該帳號 email>`,於開出之瀏覽器登入;以暫存設定夾登入,**不動目前使用中之帳號** |

槽位存於 `~/.w-manage-ai/claude/<email>/`,內含該帳號之憑證原文:不讀、不印、不複製、不同步或上傳(§7).

## 3. 列出可切換之帳號

```bash
node <技能根>/node_modules/w-manage-ai/claudeList.mjs --quota
```

- 標出使用中帳號與可切換者(非使用中、憑證有效、登入未過期).
- `--quota` 以 Anthropic 之額度端點唯讀查詢各帳號之 5 小時與 7 天視窗(不送推論請求、不耗額度);百分比為端點之精確值(小數一位).
- 非使用中帳號之 access token 已過期者,額度顯示為未知(本套件不刷新權杖;切換過去後由 Claude Code 自行刷新).
- 回報時帳號照列 email 即可(使用者本機之資訊);**不要把 email 送進任何外部服務**.

## 4. 切換到指定帳號

```bash
node <技能根>/node_modules/w-manage-ai/claudeSwitch.mjs <email>
```

- 先以 §3 確認目標是可切換者,並向使用者確認目標;**同時確認 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG` 已於本機生效**(`node -p "process.env.CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG"` 於本 session 之 Bash 回 `1`):未生效者告知本機已開啟之 session(含本 session)切換後可能停在帳號選單(§0),使用者確認後才切換,回報與交接寫在切換之前.
- **槽位之憑證會過期**:外掛內或 `/login` 之手動切換不經本套件,前一帳號之最新憑證不寫回槽位;Claude Code 使用中會換發權杖,舊槽位之 refresh token 隨之失效(依錯誤字樣之推論).其後以 `claudeSwitch` 換回該帳號,本機每個 Claude Code 行程於下一請求報「OAuth session expired and could not be refreshed」(2026-12-18 實測).手動切換前先執行 `claudeCapture.mjs`(存使用中帳號之最新憑證);已發生者請使用者重登該帳號後再 `claudeCapture`.**1.0.13 起自動偵測**:本套件每次切換後記下使用中帳號(槽位根之 `_active.json`,只含 email、帳號識別與時間);`claudeList`、`claudeSwitch`、`claudeRotate`、`claudeCapture` 執行時若使用中帳號與記錄不同(外部切換),把被切離之帳號槽位標為「可能過期」:`claudeList` 該列標 `[可能過期]` 並印處置;`claudeSwitch` 拒切(`SLOT_STALE`,不設強制旗標);`claudeRotate` 略過之;該帳號使用中時 `claudeCapture` 或重新 `claudeLogin` 即清除標記.
- 切換時持 Claude Code 自身之資料夾鎖,先把使用中帳號之最新憑證寫回其槽位,再換;只替換全域設定之 `oauthAccount`,其餘設定原樣.
- 切換後以 `claudeList.mjs` 回驗使用中帳號已是目標(由新 session 或終端機執行).
- **切換日誌**(1.0.8 起):每次經切換函數之切換(手動、輪換之單次與監看、程式庫呼叫)皆追加於 `~/.w-manage-ai/claude/_switch.log`:觸發來源、from -> to、本機 Claude Code 版本、取鎖與各步驟之成敗、警告、未切換之原因(已是該帳號、目標不存在、憑證無效等);不含權杖.事後查「換了沒、哪一步失敗」先讀此檔,再讀監看之 `_watch.log`.
- 與 w-dispatch-ai 之訂閱額度閘門並用時,其額度帳於換帳號後最長 30 分鐘內自動作廢;要立即生效,呼叫 w-dispatch-ai 之 `forgetQuota(store, 'claude')`.

## 5. 偵測並自動切換(一次性監看;由 session 之 agent 於額度快用盡時起)

適用:使用者說「額度快用完了,幫我盯著、到了就換」.不設開機監看者用這條,換完即結束,不留常駐行程.只要「現在查一次、到了就換」者,前景執行 `claudeRotate.mjs`(不帶 `--interval`)即可,不必起監看.

```bash
nohup node <技能根>/node_modules/w-manage-ai/claudeRotate.mjs --interval 1 --until-switched --log ~/.w-manage-ai/claude/_watch.log > /dev/null 2>&1 &
node <技能根>/node_modules/w-manage-ai/claudeRotate.mjs --status
```

- **代價先講**:`CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG` 已生效者,監看切換後各 session 於新帳號接續(對話紀錄送至新帳號、首個請求重建快取);未生效者,本機已開啟之 session 可能停在帳號選單,起監看之 session 亦然(§0).起之前向使用者說明屬哪一種.
- **以 detached 執行**:監看可能持續數小時,掛在工具呼叫上會被時限砍掉(全域設定 §8.5).起後立即以 `--status` 確認已登錄,把 pid 與 log 路徑寫進回覆之〈執行狀態〉.
- **一台一個監看者**:已有監看者(本 session 或他 session 起的、或開機監看)時,新起者印出既有者之資訊即結束,不另起;此時回報既有者,不要重試.
- **每次檢查**:讀使用中帳號之 5 小時與 7 天視窗(單一模型之視窗不計),任一 ≥ 門檻即換;候選依清單順序自使用中帳號之下一個起算,先取額度已知未達門檻者,皆無時取額度未知者;已達門檻者記至其重置時刻,期間不再換回.清單預設為全部槽位(`--emails a,b` 可指定順序與範圍).
- **何時結束**:換到額度已知未達門檻之帳號即結束;換到額度未知者,續查至確認其未達門檻才結束.全部帳號都達門檻時,留在原帳號、不來回切,繼續監看至有帳號重置.
- **查進度、停止**:`--status` 看監看者;`tail` 其 log;要提前停止用 `--stop`(請監看者自行結束,不要殺行程——殺在切換中途會使憑證與帳號資訊不一致).
- **門檻與間隔**:門檻預設 99.5,`--threshold N` 可改(大於 0、不超過 100);`--interval N` 為 1～1440 之整數分鐘;`--until-switched` 須配 `--interval`;`--status`、`--stop` 不可與其他參數並用.
- **離開碼**:

| 碼 | 意思 |
|---|---|
| 0 | 完成(未達門檻續用、已切換、監看正常結束、`--status`／`--stop` 完成) |
| 1 | 失敗:查不到使用中帳號之額度、`--stop` 逾時、監看被他方接手 |
| 2 | 參數錯誤 |
| 3 | 立即檢查一次時,使用中帳號已達門檻而清單內已無可用帳號 |
| 4 | 帳號不足 2 個(§2) |

## 6. 開機自動監看(常駐;使用者於各機自決)

適用:使用者要每次開機就自動盯著.代價是常駐一個 node 行程(每 1 分鐘查一次額度端點,不耗額度).

```bash
node <技能根>/node_modules/w-manage-ai/claudeAutostart.mjs --xml ~/.w-manage-ai/claude/watch-task.xml
```

- 產出 Windows 工作排程之 XML(常駐型:開機觸發加每 10 分鐘之心跳、`IgnoreNew`、不限時;`S4U` 於 session 0 執行,不彈視窗),並印出註冊指令.**註冊須「以系統管理員身分執行」之終端機,由使用者本人執行**;agent 不代為註冊、不提權.
- 開機監看換完帳號後繼續監看(不帶 `--until-switched`);心跳使其當掉後 10 分鐘內被重新拉起;與 §5 之一次性監看共用「一台一個」之登錄,不會重複.
- `--threshold`、`--interval` 只能搭配 `--xml`(預設 99.5、1 分鐘);log 固定寫 `~/.w-manage-ai/claude/_watch.log`.XML 內含本機 node 與技能根內 `claudeRotate.mjs` 之絕對路徑:node 換了安裝位置時須重產並以 `/f` 覆寫註冊.
- 查註冊狀態:`claudeAutostart.mjs --status`;移除:`claudeAutostart.mjs --remove` 印出刪除指令,同樣由使用者於管理員終端機執行.
- 只支援 Windows;設計依據見 skill[role-handler-for-schedule-windows].

## 7. 安全

- 不讀、不印、不複製 `~/.claude/.credentials.json` 與槽位內之任何檔;本套件之輸出不含權杖,回報時也不要另行加上.
- email 為使用者之個人資訊:可在回覆中列出,不送進任何外部服務(網址、標頭、提示詞外送之派工).
- 槽位資料夾不得放進雲端同步、版控或打包.

## 8. 典型錯誤形狀

1. 看到額度高就自行換帳號,使用者原本刻意留在該帳號.
2. 在工具呼叫內前景執行 `--interval 1`,被工具時限砍掉而以為監看在跑.
3. 監看已在(他 session 起的),又再起一個;或以殺行程代替 `--stop`.
4. 槽位只有 1 個卻起自動切換,誤以為之後會自動換.
5. 為了「確認額度」而開啟憑證檔閱讀.
6. 替使用者在本機註冊開機排程(須管理員權限,且屬使用者之機器層設定).
7. 在專案目錄 `npm i w-manage-ai` 或以 `npm ls` 查版本,看到的不是技能根之實裝.
8. 未確認 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG` 已生效,即於工作中之 session 起自動切換:切換後本 session 與其背景監看停在帳號選單,其間完成之派工無人收件、通知無人接收,至使用者發現已過數小時.
9. 切換後送出被拒,於外掛內改登「目前帳號」想救回舊 session:該路徑亦被拒(2026-12-17);正解為設該變數,或於選單選 Continue／Copy、`/fork`、新 session.
10. 續接 `claude -p` 派工(`--resume`)未加 `--allow-account-switch`,換帳號後續接即停(今日未擋係逐步開放,不可省).
11. 等 issue 結案、等某時刻,由 agent 自己 sleep 或每幾分鐘查一次:改用 skill[role-handler-for-ai-event].
12. 於外掛內手動切換而未先 `claudeCapture`,事後以工具換回該帳號:槽位之 refresh token 已失效,本機每個 Claude Code 行程報「OAuth session expired and could not be refreshed」,須使用者重登(§4).
13. 以自動化在帳號選單上打字送出:預設項為 Exit,session 隨即結束.

## 9. 完成前勾選

```
完成前勾選
- [ ] 已確認技能根之 w-manage-ai ≥ 1.0.4
- [ ] 已以 claudeList 確認本機至少 2 個帳號(不足時已告知使用者補登之指令,未代為登入)
- [ ] 切換或起監看係使用者要求;切換前已向使用者確認目標,並確認 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG` 已生效(未生效者已告知已開啟之 session 可能停在帳號選單)
- [ ] 切換後已回驗使用中帳號;起監看後已以 --status 確認並於〈執行狀態〉寫 pid 與 log 路徑
- [ ] 未讀、未印任何權杖或憑證檔;email 未送外部服務
```

## 10. 背景接收通知(已移至 skill[role-handler-for-ai-event])

本機事件中樞之起用、發事件、訂閱、被動監聽與等 Gitea issue 之監看程式(`scripts/watch-gitea-issue.mjs`),2026-12-18 起移至 skill[role-handler-for-ai-event];本技能只管帳號.中樞與帳號切換互不相干(不讀寫憑證、槽位),換帳號期間之送達見該技能 §10.
