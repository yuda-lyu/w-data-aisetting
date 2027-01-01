---
name: manage-claude
description: "管理本機 Claude Code 之多個訂閱帳號(w-manage-ai):列出帳號與 5 小時、7 天額度,切換帳號,額度達門檻自動換下一個,不切換而以另一帳號派工用盡其額度,維持各帳號之登入,記錄每月贈送之 API 額度,開機自動監看.使用者要換 Claude 帳號、比較或用完各帳號額度、額度快用盡要自動換、問本機登入哪些帳號、帳號顯示須重新登入或可能過期時使用;只在使用者要求時切換或起監看."
---

# manage-claude — 本機 Claude 多帳號之列出、切換、自動輪換與維持登入

## 0. 規則與指令

1. **不自行決定換帳號**:切換、起監看、註冊開機監看只在使用者要求時做.額度高不是理由,使用者可能刻意留在該帳號.
2. **切換是整台生效**(帳號存於 `~/.claude`,一台只有一個使用中帳號).切換或起監看前,先查下述環境變數是否生效,並告知使用者已開啟之 session 會怎樣.
3. 不讀、不印、不複製 `~/.claude/.credentials.json` 與槽位(`~/.w-manage-ai/claude/<email>/`,內含憑證原文)之任何檔;槽位不進雲端同步、版控或打包.email 可在回覆中列出,不送外部服務.
4. 登入(開瀏覽器)與開機排程之註冊(系統管理員終端機)由使用者本人做,agent 只給指令.
5. **切換、收錄、維持所列之警告或錯誤未處置完,不請使用者於 Claude Code 執行 `/login`**:它會蓋掉使用中之登入,而該登入可能尚未存回槽位.處置以訊息指名之指令為準.

`<M>` 為 `~/.claude/skills/node_modules/w-manage-ai`:

| 要做什麼 | 指令 |
|---|---|
| 列出帳號、可否切換、登入期限與額度 | `node <M>/claudeList.mjs --quota` |
| 切換到指定帳號(§4) | `node <M>/claudeSwitch.mjs <email>` |
| 只檢查一次,達門檻才換 | `node <M>/claudeRotate.mjs` |
| 盯著,達門檻就換,換完即結束(§5) | `node <M>/claudeRotate.mjs --interval 1 --until-switched --log <檔>`,以 detached 執行 |
| 查、停監看者 | `node <M>/claudeRotate.mjs --status`、`--stop` |
| 不切換,只讓單次派工用另一帳號(§11) | 見 [references/other-account.md](references/other-account.md) |
| 維持各帳號之登入(§7):一次、常駐 | `node <M>/claudeKeep.mjs`、`node <M>/claudeKeep.mjs --interval 10` |
| 每月贈送之 API 額度(§8):記錄、列出 | `node <M>/claudeCredit.mjs` |
| 開機自動監看(§6) | `node <M>/claudeAutostart.mjs --xml <檔>` |

**已開啟之 session(含起切換者自己)切換後能否接續,看 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG`**.查法:本 session 之 Bash 執行 `node -p "process.env.CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG"`.

- 回 `1`(本設定庫之 `settings_global.json` 已設,`sync.bat` 並重開 Claude Code 後生效):於新帳號接續,對話紀錄(含已讀之檔案)隨之送至新帳號.
- 其他值:互動 session 於下一句停在帳號選單,須有人選;其背景監看之通知與派工結果在那之前無人接收.預設項是 Exit,以自動化打字送出會結束該 session.已停住者由使用者選 Continue 或 Copy,或 `/fork`、開新 session;於外掛內重登原帳號救不回.
- `claude -p --resume` 續接他帳號開始之 session,加 `--allow-account-switch`.這些限制是逐步開放的,試一次沒被擋不代表可省略變數或旗標.
- 不要來回切:每個 session 在新帳號之第一個請求都要重建提示快取(大 session 一次 20 餘萬 token).

## 1. 套件與版本

- 程式在自有套件 `w-manage-ai`,裝於技能根(`~/.claude/skills`),不在專案內安裝.須 **1.0.25 以上**;查法:`node -p "require(require('os').homedir() + '/.claude/skills/node_modules/w-manage-ai/package.json').version"`.找不到或較舊,請使用者於該台執行 `sync.bat`;有監看者在跑時,先以 `--stop` 停止再升版,之後重新啟動.
- 命令列只認已載明之參數,其餘(含 `--help`)視為參數錯誤;完整參數見套件 README〈命令列〉.

## 2. 前置:本機須已登入至少 2 個帳號

先跑 `claudeList.mjs`.可用帳號(使用中者,或憑證完整、登入未過期且未標 `[可能過期]` 之槽位)不足 2 個時,切換與輪換都不動作(離開碼 4,說明寫明槽位數與可用數;前一次切換未完成者例外,`claudeSwitch.mjs` 照常執行),請使用者補登:

- 使用中帳號尚未存成槽位:`node <M>/claudeCapture.mjs`(不需重登).
- 加入另一個帳號:`node <M>/claudeLogin.mjs <該帳號 email>`,於開出之瀏覽器登入;不影響使用中之帳號.訊息為 `…email of this account can not be used as an account name` 者,本套件不能管理該帳號,不重試.

槽位夠而可用不足時,`claudeList.mjs` 於列表後附說明(離開碼仍為 0):處置見 §3.

## 3. 列出帳號與額度

所列名稱為槽位夾名;帳號之 email 其後改過者仍列原名,指令照此名給.`--quota` 為唯讀查詢,不耗額度.沒在使用之帳號 access token 過期時額度顯示未知,不是帳號失效:執行一次 `claudeKeep.mjs`(§7)即換新.

| 標記 | 意義 | 處置 |
|---|---|---|
| `[須重新登入]` | 登入已到期(約 30 天,換新不延長)或已作廢,重試無用 | 請使用者操作:使用中者於 Claude Code 執行 `/login`,其餘執行 `claudeLogin.mjs <email>` |
| `[使用中之登入已失效]` | 使用中那份不可用,同一帳號之槽位仍可用 | `claudeSwitch.mjs <同一 email>` 即恢復,不必重新登入 |
| `[可能過期]` | 切離該帳號時,最新憑證沒寫回槽位 | 急用者請使用者執行 `claudeLogin.mjs <email>`,不以 `claudeCapture.mjs` 代替;不急者留給 §7,到期後自動試換一次,仍有效即清除標記 |
| `[名稱不合規則]` | 槽位夾名含看不出之字元、以點結尾或為 Windows 保留名(1.0.28 起不收),不能切換也不維持登入 | 該帳號之 email 合規則者,請使用者執行 `claudeLogin.mjs <email>` 另建槽位;不代為改名或刪除原夾 |
| `[讀不到 <檔名>]` | 槽位毀損,或換新中途被結束 | 該列寫明 `claudeKeep.mjs` 者執行一次即復原;其餘請使用者執行 `claudeLogin.mjs <email>` |

## 4. 切換到指定帳號

1. 以 §3 確認目標為 `[可切換]`,向使用者確認目標與 §0 之影響;回報與交接寫在切換之前.
2. 執行 `claudeSwitch.mjs <email>`,再以 `claudeList.mjs` 回驗使用中帳號.輸出「注意: …未能確認…切換已完成」(離開碼 0)者已經換好,只回驗,不重切.
3. 事後查「換了沒、哪一步失敗」讀 `~/.w-manage-ai/claude/_switch.log`(凡經本套件之切換皆有記錄,不含權杖);監看之過程讀 `_watch.log`.

**槽位憑證會過期**:在外掛內或以 `/login` 手動切換不經本套件,切離之帳號最新憑證沒寫回槽位,而 Claude Code 使用中會換發權杖,舊槽位即失效.之後換回該帳號,本機每個 Claude Code 行程都報「OAuth session expired and could not be refreshed」.

- 手動切換前先執行 `claudeCapture.mjs`(印「槽位所存者較新, 未覆寫」者不是失敗).有 §7 之維持登入者,每 10 分鐘已自動存回.
- 套件偵測到外部切換時把該槽位標為 `[可能過期]`,`claudeSwitch` 拒切(`SLOT_STALE`)、`claudeRotate` 略過;處置見 §3.切走又切回(A→B→A)偵測不到.

**切換失敗(離開碼 1)時,依訊息內之代碼處置**,不反覆重試,不自行刪改槽位根目錄之檔:

| 代碼或情形 | 處置 |
|---|---|
| `SWITCH_INCOMPLETE`、`LOCK_LOST` | 對同一目標再切換一次 |
| 切換途中行程被強制結束 | 等約 1 分鐘後對同一目標再切換一次;立即重試會得 `lock busy` |
| `SWITCH_UNVERIFIED`、`verify failed` | 先以 `claudeList.mjs` 看使用中帳號,前者通常已換好 |
| `SWITCH_MARKER_UNREADABLE` | 照套件 README〈切換失敗與重試〉該列之順序做,第一步是請使用者重新登入;次序錯會存進錯的槽位 |
| `SLOTS_BUSY` | 另一行程正在換新槽位,什麼都沒動;等幾分鐘再執行.`claudeLogin.mjs` 遇此者登入已完成而沒存進槽位:請使用者稍後重做一次;訊息所指之暫存夾含憑證原文,只報路徑 |
| `OWNER_MISMATCH`(收錄) | 使用中之登入已存回它實際所屬之帳號;處置同 §7〈使用中之登入屬於另一帳號〉 |
| 訊息寫 `claudeLogin <帳號>`(沒有槽位、憑證無效、登入過期、槽位讀不到、認不出使用中帳號) | 請使用者執行 `claudeLogin.mjs <帳號>`,再重試原指令 |
| 其他(兩份檔皆未動或已還原) | 依訊息排除原因後再切換 |

- 成功或失敗後列出之「注意: …」當次就處置並告知使用者,重試時不一定再出現.其中所指之備份檔(槽位根之 `_backup/`)含憑證原文,只報路徑,不讀不印.
- 監看或輪換回報 `switch-incomplete`(日誌為「輪換暫停」):前一次切換未完成,它不查額度也不切換,須先手動切換一次.

與 w-dispatch-ai 之訂閱額度閘門並用時,其額度帳於換帳號後最長 30 分鐘才作廢;要立即生效呼叫其 `forgetQuota(store, 'claude')`.

## 5. 偵測並自動切換(一次性監看)

適用「額度快用完了,幫我盯著、到了就換」.

```bash
nohup node <M>/claudeRotate.mjs --interval 1 --until-switched --log ~/.w-manage-ai/claude/_watch.log > /dev/null 2>&1 &
node <M>/claudeRotate.mjs --status
```

- 起之前依 §0 告知使用者切換後各 session 會怎樣.
- 須 detached:監看可能數小時,掛在工具呼叫上會被時限砍掉.起後以 `--status` 確認,把 pid 與 log 路徑寫進〈執行狀態〉.
- 一台只容一個監看者(含他 session 與開機監看所起者).已有時新起者印其資訊即結束,回報既有者,不重試.
- 判準:使用中帳號之 5 小時或 7 天視窗(不計單一模型之視窗)達門檻即換.門檻預設 99.5,`--threshold N` 可改;候選預設為全部槽位,`--emails a,b` 指定順序與範圍.
- 換到已確認未達門檻之帳號即結束;全部帳號都達門檻時留在原帳號,續等至有帳號重置.
- 剛換下之帳號通常還剩約 0.5%(門檻 99.5);要用盡者依 §11,於監看者結束後以它派一件工作.
- 提前停止用 `--stop`,不要殺行程:殺在切換中途會使憑證與帳號資訊不一致.

離開碼(`claudeRotate`):0 完成(含未達門檻、已有監看者);1 查不到額度、前一次切換未完成、`--stop` 逾時或執行失敗;2 參數錯誤;3 使用中帳號已達門檻而無可用帳號;4 可用帳號不足 2 個.

## 6. 開機自動監看(常駐;使用者於各機自決)

`node <M>/claudeAutostart.mjs --xml ~/.w-manage-ai/claude/watch-task.xml` 產出 Windows 工作排程之 XML 並印註冊指令,由使用者於「以系統管理員身分執行」之終端機註冊.

- 開機即起、每 10 分鐘心跳(當掉會被重新拉起)、換完帳號繼續監看;代價是常駐一個 node 行程.
- `--threshold`、`--interval` 可搭配 `--xml`.XML 內為本機 node 與套件之絕對路徑,node 換位置後須重產並以 `/f` 覆寫註冊.
- 查註冊狀態 `--status`;移除 `--remove`(只印刪除指令,同樣由使用者執行).只支援 Windows.

## 7. 維持各帳號之登入

access token 約 8 小時到期,沒在使用之帳號無人換新就查不到額度.`claudeKeep.mjs` 把使用中之登入存回槽位,並換新其餘已到期者;不送訊息、不耗額度.

- 已有 `claudeRotate.mjs --interval N` 常駐者每 10 分鐘已順帶執行,不另起.沒有者以排程每 10 分鐘執行一次,或 `--interval 10` 常駐(一台一個;`--status` 查、`--stop` 停).常駐依 §0 第 1 條由使用者要求才起.
- **不得強制結束執行中者**(`taskkill`、過短之時限):恰在新權杖已核發而未寫檔時,該帳號須重新登入.自設時限者給[帳號數 × 110 秒]以上;停止常駐者一律 `--stop`,最多約 120 秒.
- 不自行以腳本換新槽位之權杖,也不複製憑證檔至他處使用:同一份登入換新後,舊者立即作廢.
- 離開碼:0 正常(含略過);1 有帳號未成或整次不動作,原憑證不變,下次再試;2 參數錯誤;5 有帳號須重新登入(§3).

| 結果 | 處置 |
|---|---|
| `settling`、`unconfirmed`、`busy`、`in-use`,輪換之 `owner-unconfirmed` | 不必處置,下次再試;`settling` 為可能正在登入,此時不要收錄 |
| `no-slot` | 使用中之帳號尚未存成槽位(憑證已備份):執行 `claudeCapture.mjs` |
| `unknown` | 認不出使用中之登入屬於誰(已備份):先請使用者執行 `claudeLogin.mjs <要使用之帳號>`,之後才於 Claude Code 登入.其餘帳號標「可能即此帳號, 不換新」者不必另處置 |
| 警告寫已備份於 `_backup` | 只說明存於何處,不是失敗 |

**使用中之登入屬於另一帳號**(警告 `the live credentials belong to B while the global config names A`):Claude Code 顯示 A 而實際用 B,B 之登入已保住.不執行 `/login`,一律以切換處置:繼續用 B 執行 `claudeSwitch.mjs <B>`,改用 A 執行 `claudeSwitch.mjs <A>`.警告寫該帳號沒有槽位、讀不到、登入不可用或可能過期者,切換必遭拒絕,先請使用者執行 `claudeLogin.mjs <該帳號>`.

## 8. 每月贈送之 API 額度

訂閱方案每付款週期贈送一筆只供 API 使用之額度(Max 100、Ultra 200 美元),到重置時刻作廢.官方沒有查詢介面,只能記帳推算;所列剩餘為上限.

1. 請使用者以[該帳號]登入 Console(platform.claude.com),於 Billing 頁〈促銷額度〉看總額、剩餘、重置時刻.每個方案只連結一個組織,有數個組織者逐一查看.
2. 記下(時刻依本機時區):`node <M>/claudeCredit.mjs --set <email> --amount 200 --remaining <剩餘> --reset "YYYY-MM-DD HH:mm"`.
3. 其後以該組織之 API 金鑰派工者,每筆記一次:`node <M>/claudeCredit.mjs --add <email> --usd <金額>`.程式內用 `addClaudeCreditUsage`:查不到金額給 `usd: null`,官方回餘額不足給 `empty: true`.
4. 查看:`node <M>/claudeCredit.mjs`,或 `claudeList.mjs --quota`(額度列之後多一列);移除:`--remove <email>`.

- 回報時寫明[推算,為上限]與所依之餘額為何時所見;要校正就重看 Billing 頁再 `--set`.
- 互動使用之 Claude Code 不適用這筆額度,不得據以決定是否切換帳號.
- 印「讀不到」者依所印之處置修正,不要當成沒有設定.

## 9. 完成前勾選

- [ ] 切換或起監看是使用者要求的;已確認目標、查過 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG` 並告知影響
- [ ] 切換後已回驗使用中帳號;起監看後已以 `--status` 確認並於〈執行狀態〉寫 pid 與 log 路徑
- [ ] 訊息所列之警告已處置,未處置完前沒有請使用者執行 `/login`

## 10. 背景接收通知

等 issue 結案、等某時刻等,用本機事件中樞,不自己輪詢:見 skill[role-handler-for-ai-event].中樞與帳號切換互不相干,換帳號期間之事件不會遺失.

## 11. 不切換而讓單次派工用另一帳號

換帳號後把剛換下、快用完之帳號用盡,或另一帳號額度尚多而即將重置時,不必換回去:以 `openClaudeIdle`(`w-manage-ai` 1.0.29 以上)借該帳號供單次 `claude -p` 使用,只影響該行程;額度用盡(`errorType` 為 `quota`)時,以使用中帳號續接同一對話.

- 只在使用者或專案規範要求時用;條件、可直接取用之範例與限制見 [references/other-account.md](references/other-account.md).不自行以槽位夾組 `CLAUDE_CONFIG_DIR`:沒有登記借用者,切換與換新登入不會避開它.
- 執行期間不以 `/login` 登入該帳號;切換、輪換、維持登入由套件避開借用中之帳號.
