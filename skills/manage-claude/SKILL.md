---
name: manage-claude
description: "管理本機 Claude Code 之多個訂閱帳號(w-manage-ai):列出帳號與各自 5 小時、7 天額度,切換到指定帳號,額度達門檻時自動換下一個,設定或移除開機自動監看.使用者要換 Claude 帳號、比較各帳號額度、額度快用盡要自動換、問本機登入哪些 Claude 帳號時使用;只在使用者要求時切換或起監看."
---

# manage-claude — 本機 Claude 多帳號之列出、切換與自動輪換

## 0. 規則與指令

1. **不自行決定換帳號**:切換、起監看、註冊開機監看只在使用者要求時做.額度高不是理由,使用者可能刻意留在該帳號.
2. **切換是整台生效**(帳號存於 `~/.claude`,一台只有一個使用中帳號).切換或起監看前,先查下述環境變數是否生效,並告知使用者已開啟之 session 會怎樣.
3. 不讀、不印、不複製 `~/.claude/.credentials.json` 與槽位(`~/.w-manage-ai/claude/<email>/`,內含憑證原文)之任何檔;槽位不進雲端同步、版控或打包.email 可在回覆中列出,不送外部服務.
4. 登入(開瀏覽器)與開機排程之註冊(系統管理員終端機)由使用者本人做,agent 只給指令.

`<M>` 為 `~/.claude/skills/node_modules/w-manage-ai`:

| 要做什麼 | 指令 |
|---|---|
| 列出帳號、可否切換、登入期限與額度 | `node <M>/claudeList.mjs --quota` |
| 切換到指定帳號(§4) | `node <M>/claudeSwitch.mjs <email>` |
| 只檢查一次,達門檻才換 | `node <M>/claudeRotate.mjs` |
| 盯著,達門檻就換,換完即結束(§5) | `node <M>/claudeRotate.mjs --interval 1 --until-switched --log <檔>`,以 detached 執行 |
| 查、停監看者 | `node <M>/claudeRotate.mjs --status`、`--stop` |
| 開機自動監看(§6) | `node <M>/claudeAutostart.mjs --xml <檔>` |

**已開啟之 session(含起切換者自己)切換後能否接續,看 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG`**.查法:本 session 之 Bash 執行 `node -p "process.env.CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG"`.

- 回 `1`(本設定庫之 `settings_global.json` 已設,`sync.bat` 並重開 Claude Code 後生效):於新帳號接續,對話紀錄(含已讀之檔案)隨之送至新帳號.
- 其他值:互動 session 於下一句停在帳號選單,須有人選;其背景監看之通知與派工結果在那之前無人接收.預設項是 Exit,以自動化打字送出會結束該 session.已停住者由使用者選 Continue 或 Copy,或 `/fork`、開新 session;於外掛內重登原帳號救不回.
- `claude -p --resume` 續接他帳號開始之 session,加 `--allow-account-switch`.這些限制是逐步開放的,試一次沒被擋不代表可省略變數或旗標.
- 不要來回切:每個 session 在新帳號之第一個請求都要重建提示快取(大 session 一次 20 餘萬 token).

## 1. 套件與版本

- 程式在自有套件 `w-manage-ai`,裝於技能根(`~/.claude/skills`),不在專案內安裝.須 **1.0.24 以上**;查法:`node -p "require(require('os').homedir() + '/.claude/skills/node_modules/w-manage-ai/package.json').version"`.找不到或較舊,請使用者於該台執行 `sync.bat`.
- 命令列只認已載明之參數,其餘(含 `--help`)視為參數錯誤;完整參數見套件 README〈命令列〉.

## 2. 前置:本機須已登入至少 2 個帳號

先跑 `claudeList.mjs`.可用帳號(使用中者,或憑證完整、登入未過期且未標 `[可能過期]` 之槽位)不足 2 個時,切換與輪換都不動作(離開碼 4,說明寫明槽位數與可用數;前一次切換未完成者例外,`claudeSwitch.mjs` 照常執行),請使用者補登:

- 使用中帳號尚未存成槽位:`node <M>/claudeCapture.mjs`(不需重登).
- 加入另一個帳號:`node <M>/claudeLogin.mjs <該帳號 email>`,於開出之瀏覽器登入;不影響使用中之帳號.

槽位夠而可用不足時,`claudeList.mjs` 於列表後附說明(離開碼仍為 0):標 `[可能過期]` 或登入過期者以 `claudeLogin.mjs` 重登.

## 3. 列出帳號與額度

`--quota` 為唯讀查詢,不耗額度.非使用中帳號之 access token 過期時額度顯示未知,屬正常(切過去後由 Claude Code 自行刷新),不是帳號失效.標 `[可能過期]` 者見 §4.標 `[讀不到 <檔名>]` 者:該帳號使用中即執行 `claudeCapture.mjs` 重建,否則請使用者以 `claudeLogin.mjs` 重登.

## 4. 切換到指定帳號

1. 以 §3 確認目標為 `[可切換]`,向使用者確認目標與 §0 之影響;回報與交接寫在切換之前.
2. 執行 `claudeSwitch.mjs <email>`,再以 `claudeList.mjs` 回驗使用中帳號.輸出「注意: …未能確認…切換已完成」(離開碼 0)者已經換好,只回驗,不重切.
3. 事後查「換了沒、哪一步失敗」讀 `~/.w-manage-ai/claude/_switch.log`(凡經本套件之切換皆有記錄,不含權杖);監看之過程讀 `_watch.log`.

**槽位憑證會過期**:在外掛內或以 `/login` 手動切換不經本套件,切離之帳號最新憑證沒寫回槽位,而 Claude Code 使用中會換發權杖,舊槽位即失效.之後換回該帳號,本機每個 Claude Code 行程都報「OAuth session expired and could not be refreshed」.

- 手動切換前先執行 `claudeCapture.mjs`.
- 套件偵測到外部切換時把該槽位標為 `[可能過期]`,`claudeSwitch` 拒切、`claudeRotate` 略過.處置:請使用者以 `claudeLogin.mjs` 重登該帳號,或於它使用中時 `claudeCapture.mjs`.切走又切回(A→B→A)偵測不到.

**切換失敗(離開碼 1)時,依訊息內之代碼處置**,不反覆重試,不自行刪改槽位根目錄之檔:

| 代碼或情形 | 處置 |
|---|---|
| `SWITCH_INCOMPLETE`、`LOCK_LOST` | 對同一目標再切換一次 |
| 切換途中行程被強制結束 | 等約 1 分鐘後對同一目標再切換一次;立即重試會得 `lock busy` |
| `SWITCH_UNVERIFIED`、`verify failed` | 先以 `claudeList.mjs` 看使用中帳號,前者通常已換好 |
| `SWITCH_MARKER_UNREADABLE` | 照套件 README〈切換失敗與重試〉該列之順序做,第一步是請使用者重新登入;次序錯會存進錯的槽位 |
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
- 提前停止用 `--stop`,不要殺行程:殺在切換中途會使憑證與帳號資訊不一致.

離開碼(`claudeRotate`):0 完成(含未達門檻、已有監看者);1 查不到額度、前一次切換未完成、`--stop` 逾時或執行失敗;2 參數錯誤;3 使用中帳號已達門檻而無可用帳號;4 可用帳號不足 2 個.

## 6. 開機自動監看(常駐;使用者於各機自決)

`node <M>/claudeAutostart.mjs --xml ~/.w-manage-ai/claude/watch-task.xml` 產出 Windows 工作排程之 XML 並印註冊指令,由使用者於「以系統管理員身分執行」之終端機註冊.

- 開機即起、每 10 分鐘心跳(當掉會被重新拉起)、換完帳號繼續監看;代價是常駐一個 node 行程.
- `--threshold`、`--interval` 可搭配 `--xml`.XML 內為本機 node 與套件之絕對路徑,node 換位置後須重產並以 `/f` 覆寫註冊.
- 查註冊狀態 `--status`;移除 `--remove`(只印刪除指令,同樣由使用者執行).只支援 Windows.

## 7. 完成前勾選

- [ ] 切換或起監看是使用者要求的;已確認目標、查過 `CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG` 並告知影響
- [ ] 切換後已回驗使用中帳號;起監看後已以 `--status` 確認並於〈執行狀態〉寫 pid 與 log 路徑

## 10. 背景接收通知

等 issue 結案、等某時刻等,用本機事件中樞,不自己輪詢:見 skill[role-handler-for-ai-event].中樞與帳號切換互不相干,換帳號期間之事件不會遺失.
