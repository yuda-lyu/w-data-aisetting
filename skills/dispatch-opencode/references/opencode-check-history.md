# dispatch-opencode：逐版沿革與歷次查核對照表（自 SKILL.md 移入）

本檔收 SKILL.md 開頭段之逐版括注與條目增刪沿革、〈安裝檢查〉2026-11-30 及更早之各次對照表與實測紀錄、〈條目表〉與〈OpenCode Go〉之條數逐版變遷句、〈轉接器契約〉等處給了無效值之改前括注（原文逐字自 SKILL.md 搬移，未刪改；其中「全表 N 條」「opencode N 條」「`oc:` N 條」「`WDispatchAi` N 個鍵」「`ocgo:` 9 條」等為查核當日之狀態，不代表現況）。SKILL.md 只留現行行為；各條目標題之括注為搬移來源與日期。

### 〈OpenCode Go〉`deepseek-v4.1-flash` 計價段之重複敘述（同一規則 Go 表該列已有；自 SKILL.md〈OpenCode Go〉搬移，2026-11-30）

**計價：平日 UTC 01–04、06–10 時（UTC+8 09–12、14–18 時）×2**——型錄實查只有 `deepseek-v4.1-flash` 與 `deepseek-v4-pro`（未收）帶此倍率，其餘 Go 模型無；長任務避開。

### 〈OpenCode Go〉`ocgo:` 條數變遷（自 SKILL.md〈OpenCode Go〉搬移，2026-11-30）

1.0.72 起套件收了 8 條 CLI 類 Go 條目、1.0.78 增為 9 條、1.0.85 減回 8 條（`ocgo:opencode-go/<id>`；`crouton-alpha-free` 於 2026-11-10 自官方 Go 型錄下架，依套件帳本 R-OCGO-1 自目錄移除——限時免費模型會下架之首例）、1.0.127 增為 10 條（新增免費期之 `hungerg-free` 與 `hy4-flash-free`，置於 `mimo-v2.6-flash` 之後、會訓練之 `iceman-contributor-free` 之前；2026-11-30 以已訂閱之金鑰對 Go 全數實測，見下表）。

### 〈條目表〉全表條數逐版變遷（自 SKILL.md〈條目表〉搬移，2026-11-30）

全表由 20 條（1.0.26）縮到 15 條（1.0.34，zen REST 系大量退場，見免費層閘門），其後 17 條（1.0.40）、22 條（1.0.50）、21 條（1.0.53）、24 條（1.0.54）、29 條（1.0.60；opencode 條目由 12 減為 10：移除 `minimax-m3.1-flash-free`、`longcat-2.5-preview-free`、`nemotron-3-ultra-free`〔已自型錄消失、呼叫回 `UnknownError`〕，新增 `flint-40b-free`）、37 條（1.0.72；新增 8 條 `ocgo:`，既有 29 條逐欄不變，opencode 條目由 10 增為 18）、38 條（1.0.78；新增 `ocgo:opencode-go/crouton-alpha-free` 1 條，`oc:`／`zen:` 與既有 8 條 `ocgo:` 之內容與順序不變，opencode 條目由 18 增為 19；1.0.79、1.0.80 條目未動）、37 條（1.0.85；移除 2026-11-10 自官方 Go 型錄下架之 `ocgo:opencode-go/crouton-alpha-free`，其餘條目之內容與順序不變，opencode 條目由 19 減為 18）、35 條（1.0.108；移除 Poolside 之 `oc:` 與 REST 各一條，其餘條目之內容與順序不變）、36 條（1.0.112；新增 `oc:opencode/hy4-flash-free` 1 條，其餘 opencode 條目之 id、內容與順序零改動；另 5 個 agy 條目各增 `readOnly: true`，見 dispatch-antigravity 技能）、43 條（1.0.127；比 1.0.112 多 `oc:opencode/iceman-free`、`oc:opencode/seaglass-alpha-free`、`ocgo:opencode-go/hungerg-free`、`ocgo:opencode-go/hy4-flash-free`，opencode 條目由 17 增為 21，另增 agy 2 條與 codex 1 條，既有條目之 id、欄位與相對次序零改動）。

### 開頭段之逐版括注與條目增刪沿革（自 SKILL.md 開頭段搬移，2026-11-30）

**本技能對照 1.0.127**（以下括號內各項所標版號為各項查核當時之版本；**1.0.127 之內建條目表為 43 條（1.0.112 為 36 條）：`oc:` 11 條、`ocgo:` 10 條、opencode 條目共 21 條**——`oc:opencode/*` 8 → 10（新增殿後之 `iceman-free`、`seaglass-alpha-free`，官方〈Privacy〉載明免費期間資料保留並用於改進模型，僅最小實測；`tidepool-alpha-free` 實跑回 `Model is unavailable` 而不收）、`ocgo:` 8 → 10（新增 `hungerg-free`、`hy4-flash-free`），其餘條目之 id、欄位與相對次序不變，另增 agy 2 條、codex 1 條，見「條目表」「OpenCode Go」與〈安裝檢查〉2026-11-30 對照；2026-11-30 以 opencode 1.19.6 經套件派工函數實跑；`dispatchOpencode()` 之固定參數與自用鍵之逐版核對止於 1.0.110，1.0.114 起有金鑰時輸出遮蔽〔見〈逾時分層〉〕；1.0.112 新增內建條目 `oc:opencode/hy4-flash-free`〔全表 35 → 36 條、`oc:` 8 → 9 條、`oc:opencode/*` 7 → 8 條；官方載明供應商零保留、不以資料訓練〕，並**當時未收** `tidepool-alpha-free` 與 `iceman-free`〔官方〈Privacy〉載明免費期間資料保留並用於改進模型；`pick` 指名者落入 `missing`；其後 `iceman-free` 已收錄、`tidepool-alpha-free` 仍不收，見上〕，`dispatchOpencode()` 本身自 1.0.110 起無改變、1.0.111 對本轉接器無使用端改變，見「條目表」與〈安裝檢查〉2026-11-24（1.0.112）對照；1.0.110 另再收嚴給了無效值之處置：影響計費之 `model`、`outputTokenMax`、`config` 與 `env` 各變數之值給了而無效即回 `params`（`attempts: 0`、不起子程序），條目展開之 `exes` 各值、`env` 值、`pick`、`patch`（含逐 id 之值）、`catalogue` 給了而無效即同步 throw，見〈展開後的後處理：`exes` 與 `patch`〉、〈轉接器契約〉與〈安裝檢查〉2026-11-23（1.0.110）對照；1.0.109 另改變給了無效值之處置〔`useStoredAuth`、`provider`、`exe`、`cwd`、`env`、`maxRetries` 等〕並新增 `ask` 被拒之專用判別 `errorType: 'denied'` 與選項 `continueLoopOnDeny`，見〈轉接器契約〉、〈`ask` 被自動拒絕…〉與〈安裝檢查〉2026-11-23 對照；opencode 條目表〔含 `ocgo:` Go 條目〕、`filterOpencodeFree`、`opencodeGoUsage` 與 Console 端點路徑／診斷對照 1.0.72；1.0.73 新增 spawn 前機器級守門 `spawnGate` 與 Go 用量略過 `quotaGate`，見〈逾時與等待〉選項表；1.0.77 新增放行最小間隔與 `database is locked` 重試，見〈逾時與等待〉；1.0.78 新增 `ocgo:opencode-go/crouton-alpha-free`〔條目 37 → 38、`ocgo:` 8 → 9；該模型 2026-11-10 自官方 Go 型錄下架，1.0.85 已移除，條目回到 37、`ocgo:` 8〕並把免費額度的說法更正為逐模型計，見「條目表」「OpenCode Go」與 429 診斷列；1.0.79 起 `quotaGate` 擴及訂閱類條目〔claude 無金鑰者、codex、antigravity〕，見〈逾時與等待〉選項表；1.0.80 只涉及 agy 的提示詞傳法，與本技能無關；1.0.102 移除 2026-11-18 自 opencode 下架之 `oc:opencode/glm-5.3-flash-free`（條目 38 → 37、`oc:` 10 → 9）；1.0.108 移除 Poolside 之 `oc:poolside/poolside/laguna-s-2.1` 與 REST `poolside:laguna-s-2.1`（2026-11-21 實測 `/models` 仍列而請求一律 HTTP 400「Model version … is deactivated」，至遲 11-01 起；條目 37 → 35、`oc:` 9 → 8；`POOLSIDE_KEYS` 已無內建條目使用）；其餘段落之實測多為 1.0.54 時所做。`dispatchOpencode()` 之固定參數自 1.0.17 起未變動；1.0.34 新增 `useStoredAuth` 選項，見「免費模型走匿名」；1.0.49 起 `validate` 改由套件自行判定，見〈轉接器契約〉）。但**條目會隨版本增刪改名，改動頻率遠高於轉接器本身**：1.0.40 到 1.0.54 之間，opencode 免費條目新增 `longcat-2.5-preview-free`、`beam-free`、`deepseek-v4.1-flash-free`、`glm-5.3-flash-free` 與三條 `nemotron-*`，`space-bunny-free` 恢復真名改為 `minimax-m3.1-flash-free`，移除 `muse-spark-1.2`／`1.3-contributor-free`（**1.3 曾是本技能的必要預設模型**）；1.0.60 再移除 `minimax-m3.1-flash-free`、`longcat-2.5-preview-free`、`nemotron-3-ultra-free`、新增 `flint-40b-free`，另有 `ling-3.1-flash-free`、`fledge-alpha-free`、`cat-jam-free`、`step-5-preview-free` 四條在 1.0.42 之後加入、幾週內又因自 CLI 型錄消失而移除。更早還有 1.0.25 把 `oc:agnes-ai/agnes-2.5-flash` 改名為 `oc:agnes-ai/agnes-3.0-flash`、1.0.34 把 opencode 自家條目全改為匿名取用；1.0.72 新增 8 條 `ocgo:` Go 條目（月費訂閱，**須金鑰、不匿名**）與 `opencodeGoUsage`，OpenCode Zen 並已改稱 Console（見「OpenCode Go」「Console 免費層閘門」）。**寫死 id 前先對安裝版核一次**，不要照抄本技能或別處的字面值；`pick` 打錯或用到已移除的 id 會靜默少一條（接法見「展開條目」）。實際安裝版一律讀 `<技能根>/node_modules/w-dispatch-ai/package.json` 的 `version`。

### 〈安裝檢查〉2026-12-13 對照（1.0.153；`seaglass-alpha-free` 之 `oc:` 條目因官方型錄下架而移除）

2026-12-13：`seaglass-alpha-free` 自 Console 型錄、官方 Go 型錄與 CLI 清單下架，`w-dispatch-ai` 1.0.153 移除（依條目呼叫即回 `UnknownError` 之第二條件未驗）；同日清單另列目錄未收之免費款：`flint-v1.1-free`、`muse-ember-1.1-free`、`subq-savant-1.4-free`、`tidepool-alpha-free`（僅 CLI 清單列出，2026-11-30 實跑不可用），本輪皆未實測、未收（`tinsel-alpha-free` 已不列）。

2026-12-13 對照（1.0.153）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 124 條、套件 1.0.153 之 `src/providers.mjs` 與 `src/resolveProviders.mjs`（本技能以 node 載入實計，並與 1.0.153 發布包〔`npm pack` 取得〕之同二檔逐位元組比對相同；未呼叫模型、未讀金鑰）與其 git 紀錄核對（1.0.152 至 1.0.153 間 `providers.mjs` 之實質變更只有本次移除，`resolveProviders.mjs` 只改 JSDoc 範例之條數）。**本技能本輪未重跑 opencode、未自行呼叫模型**；套件側以 opencode 1.19.6 查清單與型錄，**該輪亦未呼叫模型，未依條目呼叫**。`dispatchOpencode()` 之固定參數與自用鍵無改變，**變的是內建條目表**——呼叫端若以 `pick` 寫死 `oc:opencode/seaglass-alpha-free`，升版後該 id 落入 `missing`（`patch` 指名者靜默無作用；自備免費名單者須同步剔除）：

| 項目 | 2026-12-13 之結果 |
|---|---|
| 內建條目數 | 全表 38 → **37 條**（byKind：opencode 15、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1）；opencode 條目 16 → **15**；`oc:` 9 → **8 條**（`oc:opencode/*` 8 → 7＋`oc:agnes-ai/*` 1）、`ocgo:` 7 條不變；未設 `OPENCODE_GO_KEYS` 者 31 → **30 條**（其餘金鑰變數皆設時，以 `resolveProviders` 展開實計；全設者 37 條）；15 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }`，`ocgo:` 7 條皆開 `detectTruncation`、`oc:` 條目皆未開；明給 `outputTokenMax: 32000` 者仍 3 條（`oc:opencode/nemotron-3.5-lightning-free`、`oc:opencode/iceman-free`、`ocgo:opencode-go/iceman-contributor-free`，值不變）；以上皆以套件 `providers.mjs` 載入實計，`pick` 指名 `oc:opencode/seaglass-alpha-free` 實得 `missing` |
| 移除 | `oc:opencode/seaglass-alpha-free`（1.0.127 收錄）。依據（套件側，2026-12-13，opencode 1.19.6）：`opencode models opencode --refresh` 三次（直接查 1 次、經 `filterOpencodeFree(providers, { refresh: true })` 查 2 次；皆列 11 個免費款）皆無此 id，`filterOpencodeFree` 兩次之 `removed` 恰為此條；匿名 GET Console 型錄兩端點（`/zen/v1/models`、`/inference/v1/models`，各 118 個）與官方 Go 型錄（37 個模型）皆無任何 `seaglass` 字樣（id 不含 `sea`、`glass`，亦無名稱相近之款；套件側據此判**非改名**，名稱搜尋不能排除改成無關新名，故本技能不以名稱推測任何新款為其改名）；官方 Zen 文件頁之 Privacy 段與全文亦已不見此款。套件帳本 R-OCFREE-2① 原要求兩條件同時成立才下架：「已自 CLI 清單消失」成立；**「依條目呼叫約 2 秒即回 `UnknownError`」之第二條件未驗**（套件側該輪未呼叫模型，故本次係只憑第一條件與型錄查證而移除，並非兩條件皆成立；2026-12-02 之 beam-free 同樣如此，2026-12-10 之 flint-40b-free 則兩條件皆驗）。全取者遞補鏈少最後一條免費款：`iceman-free` 成為最後一條 `oc:opencode/*`，其後即接 `ocgo:opencode-go/deepseek-v4.1-flash` |
| 未收 | 同日清單另列目錄未收之免費款（皆未實測、未收；依套件帳本 R-OCFREE-2② 須各收錄實測項全數完成才收；官方 Zen〈Privacy〉為套件側 2026-12-13 讀取，本技能未自讀）：`flint-v1.1-free`（Console 與 CLI 有、Go 無；CLI 型錄 release 2026-12-02〔2026-12-10 對照記 2026-12-09，以套件側本次讀值為準〕、context 262,144、輸出 262,144、無檔位；Privacy：免費期間資料可能用於改進模型、保留 30 天）、`muse-ember-1.1-free`（Console、Go 與 CLI；2026-12-08、context 1,048,576、輸出 270,000、`minimal`～`max`；Privacy：不用於訓練、保留 30 天）、`subq-savant-1.4-free`（Console、Go 與 CLI；status beta、2026-12-04、context 4,194,304、輸出 4,194,304、`low`／`high`／`max`；Privacy：不用於訓練，但請求被保留且供應商可能審查以偵測濫用）、`tidepool-alpha-free`（僅 CLI、列而不可用，2026-11-30 實跑回 `Model is unavailable` 而不收，見下〈安裝檢查〉2026-11-30、2026-11-24、2026-11-23 對照表；Privacy：免費期間資料保留並用於改進模型）；`tinsel-alpha-free`（2026-12-10 對照所列，僅 CLI）本次 CLI 清單已不列。另 Console 型錄有 `jev-1.13-free`（目錄已以 `zen:` REST 條目收，CLI 清單無）；Go 型錄之免費款為 `iceman-contributor-free`（目錄已收）、`muse-ember-1.1-free`、`subq-savant-1.4-free`。需要者以 `extraProviders` 自帶 |
| 不受影響 | 其餘 37 條之 id、全部欄位與相對順序不變：本技能以 node 載入 1.0.152 與 1.0.153 之 `providers.mjs` 逐條比對（1.0.152 版去掉 `seaglass-alpha-free` 後與 1.0.153 版逐條序列化相同；比對工具先以「多一條」「少一條」「改一個欄位」三種變異驗過，三者皆判為不同） |
| `oc:opencode/*` 條數變遷 | 8（1.0.60）→ 7（1.0.102）→ 8（1.0.112）→ 10（1.0.127）→ 9（1.0.134）→ 8（1.0.152）→ 7（1.0.153）；全表 43（1.0.127）→ 41（1.0.130）→ 39（1.0.134）→ 38（1.0.152）→ 37（1.0.153） |

下架前（1.0.152 以前之條目）原記於 SKILL.md〈條目表〉之一列（原文自該檔搬移，2026-12-13；欄位同該表；僅將〈Privacy〉之「同上」改為「同 `iceman-free`」，以免指向落空）：

| 條目 id | 取用方式 | 自帶 variant | 備註（條目註解之實測紀錄） |
|---|---|---|---|
| `oc:opencode/seaglass-alpha-free` | **匿名** | `high` | **2026-11-30 收錄（1.0.127 之表內已有），殿後**。官方載明限時免費之 stealth 模型，〈Privacy〉同 `iceman-free`（資料保留並用於改進模型，**敏感內容勿走**）；CLI 型錄 release 2026-11-26、推理、context 1,048,576（1M）、輸出上限 131,072、僅文字輸入，檔位 `minimal`～`max`（有 `high` 故帶 `--variant high`），不另設 `outputTokenMax`。匿名 CLI 實測（variant high）簡答 6.1s 回 `OK`、推理題 9.4s 答對（47）、read 9.3s 正確、**寫檔金絲雀 13.1s 被擋下未落地，`errorType: 'denied'`（`deniedRule: bash (ls, printf 'OK')`）**；REST 對照與脈絡長度未測 |

SKILL.md〈必要預設值〉原記該模型之檔位名稱（`minimal`→`max`，2026-11-30 對 opencode 1.19.6 之 `opencode models opencode --verbose` 核對）；其餘提到 `seaglass-alpha-free` 者（本檔其餘各對照表、SKILL.md 之收錄與移除沿革），皆為下架前之歷史實測、收錄與移除沿革或「條目已移除」之標記，不代表現況。

### 〈安裝檢查〉2026-12-10 對照（1.0.152；`flint-40b-free` 之 `oc:` 條目因官方型錄下架而移除）

2026-12-10 對照（1.0.152）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 123 條、套件 1.0.152 之 `src/providers.mjs`（本技能以 node 載入實計，並與 1.0.152 發布包〔`npm pack` 取得〕之同檔逐位元組比對相同；未呼叫模型、未讀金鑰）與其 git 紀錄核對（1.0.134 至 1.0.152 間 `providers.mjs` 之實質變更只有本次移除，另一筆提交只改註解）。**本技能本輪未重跑 opencode、未自行呼叫模型**；套件側以 opencode 1.19.6 查清單與型錄，並依條目原樣呼叫 2 次（未用金鑰）。`dispatchOpencode()` 之固定參數與自用鍵無改變，**變的是內建條目表**——使用端若以 `pick` 寫死 `oc:opencode/flint-40b-free`，升版後該 id 落入 `missing`（`patch` 指名者靜默無作用）：

| 項目 | 2026-12-10 之結果 |
|---|---|
| 內建條目數 | 全表 39 → **38 條**（byKind：opencode 16、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1）；opencode 條目 17 → **16**；`oc:` 10 → **9 條**（`oc:opencode/*` 9 → 8＋`oc:agnes-ai/*` 1）、`ocgo:` 7 條不變；未設 `OPENCODE_GO_KEYS` 者 32 → **31 條**（其餘金鑰變數皆設時，以 `resolveProviders` 展開實計）；16 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }`，`ocgo:` 7 條皆開 `detectTruncation`、`oc:` 條目皆未開；明給 `outputTokenMax: 32000` 者 4 → **3 條**（`oc:opencode/nemotron-3.5-lightning-free`、`oc:opencode/iceman-free`、`ocgo:opencode-go/iceman-contributor-free`，值不變）；以上皆以套件 `providers.mjs` 載入實計 |
| 移除 | `oc:opencode/flint-40b-free`。依據（套件側，2026-12-10，opencode 1.19.6）：`opencode models opencode --refresh` 兩次（各 13 個）皆無此 id，`filterOpencodeFree(providers, { refresh: true })` 兩次之 `removed` 恰為此條；匿名 GET Console 型錄（116 個）與官方 Go 型錄（37 個）亦皆無；依條目原樣經 `dispatchOpencode` 呼叫 2 次，皆約 2 秒即以離開碼 1 回 `UnknownError`（錯誤日誌為 CLI 之 `ProviderModelNotFoundError: Model not found`，請求未送達模型）——套件帳本 R-OCFREE-2① 之「清單已不列」與「依條目呼叫即失敗」兩條件同時成立（較 2026-12-02 之 beam-free 只以清單為據者多驗後者）。全取者遞補鏈少一條：`hy4-flash-free` 之後即接 `nemotron-3.5-lightning-free` |
| 未收 | 同日 CLI 清單另列 5 個目錄未收之免費款：`flint-v1.1-free`（release 2026-12-09；Console 與 CLI 清單有、Go 無；名稱相近而 id 不同，**不以名稱推測為 `flint-40b-free` 之改名**）、`muse-ember-1.1-free`（Console、Go 與 CLI）、`subq-savant-1.4-free`（Console、Go 與 CLI；status beta）、`tinsel-alpha-free`（僅 CLI 清單）、`tidepool-alpha-free`（僅 CLI 清單；2026-11-30 實跑回 `Model is unavailable` 而不收，見下〈安裝檢查〉2026-11-30、2026-11-24、2026-11-23 對照表）；套件側皆未實測、未收（依套件帳本 R-OCFREE-2② 須各收錄實測項全數完成才收），需要者以 `extraProviders` 自帶 |
| 不受影響 | 其餘 38 條之 id、內容與相對順序不變（套件側逐條比對）；原以 `flint-40b-free` 為參照之 `outputTokenMax: 32000` 理由，套件條目註解改指 `providers.mjs` 檔頭【輸出上限與截斷診斷】，本技能改指 SKILL.md〈推理模型長提示詞回空字串或被截斷：單次輸出上限〉之代價 |
| `oc:opencode/*` 條數變遷 | 8（1.0.60）→ 7（1.0.102）→ 8（1.0.112）→ 10（1.0.127）→ 9（1.0.134）→ 8（1.0.152）；全表 43（1.0.127）→ 41（1.0.130）→ 39（1.0.134）→ 38（1.0.152） |

下架前（1.0.151 以前之條目）原記於 SKILL.md〈條目表〉與 opencode-flags.md〈`opencode` 供應商之免費模型〉之兩列（原文自兩檔搬移，2026-12-10；欄位同各該表）：

| 條目 id | 取用方式 | 自帶 variant | 備註（條目註解之實測紀錄） |
|---|---|---|---|
| `oc:opencode/flint-40b-free` | **匿名** | `high` | 2026-10-30 收錄（1.0.60）；context 262,144、輸出上限 65,536、僅文字輸入，檔位 `low`→`max`。匿名 CLI 實測簡答 5.1～6.2s、推理題 9.5s 答對、讀相對路徑 24.8s 正確、寫檔金絲雀 12.8s（被唯讀鎖擋下，回空字串而 `ok: true`）；high 與 low 之推理 token 皆 0，未見檔位差異。無 `zen:` REST 版 |

| 模型 ID | variants | 脈絡窗／最大輸出 | 實測 |
|---|---|---|---|
| `opencode/flint-40b-free` | low／medium／high／xhigh／max | 262,144／65,536 | 套件條目（1.0.60 起，條目帶 `--variant high`）；2026-10-30 實測簡答約 5～6 秒、讀檔 25 秒；high 與 low 之推理 token 皆 0，未見檔位差異；只收文字輸入 |

SKILL.md 與 opencode-flags.md 其餘提到 `flint-40b-free` 者，皆為下架前之歷史實測、收錄與移除沿革或「條目已移除」之標記，不代表現況。

### 〈安裝檢查〉2026-12-02 對照（1.0.134；`beam-free` 之 `oc:` 與 `ocgo:` 條目因官方型錄下架而移除）

2026-12-02 對照（1.0.134）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 110 條、套件 1.0.134 之 `src/providers.mjs`（本技能以 node 載入實計，未呼叫模型、未讀金鑰）與其 git 紀錄核對（1.0.130 至 1.0.134 間 `providers.mjs` 之實質變更只有本次移除，其餘提交為相依升版）。**本技能本輪未重跑 opencode、未自行呼叫模型**；套件側亦未呼叫模型、未使用金鑰，只匿名 GET 公開型錄與 `opencode models --refresh`。`dispatchOpencode()` 之固定參數與自用鍵無改變，**變的是內建條目表**——使用端若以 `pick` 寫死 `oc:opencode/beam-free` 或 `ocgo:opencode-go/beam-free`，升版後該 id 落入 `missing`（`patch` 指名者靜默無作用）：

| 項目 | 2026-12-02 之結果 |
|---|---|
| 內建條目數 | 全表 41 → **39 條**（byKind：opencode 17、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1）；opencode 條目 19 → **17**；`oc:` 11 → **10 條**（`oc:opencode/*` 10 → 9＋`oc:agnes-ai/*` 1）、`ocgo:` 8 → **7 條**；未設 `OPENCODE_GO_KEYS` 者 33 → **32 條**；17 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }`，`ocgo:` 7 條皆開 `detectTruncation`、`oc:` 條目皆未開（以套件 `providers.mjs` 載入實計） |
| 移除 | `oc:opencode/beam-free`、`ocgo:opencode-go/beam-free`。依據（套件側，2026-12-02）：匿名 GET 公開 Go 型錄（35 個）與 Console 型錄（108 個）皆無 `beam-free`，`opencode models opencode --refresh`（opencode 1.19.6）兩次亦無；依套件帳本 R-OCFREE-2、R-OCGO-1⑩（免費期模型會下架；`crouton-alpha-free` 為首例、`hungerg-free` 與 `hy4-flash-free` 為第二例，此為第三例）移除，不以名稱推測為改名。**未驗**：「依條目呼叫即失敗」之判準項（R-OCFREE-2① 之約 2 秒 `UnknownError`、R-OCGO-1⑩ 之 `ProviderModelNotFoundError`）因套件側本輪不呼叫模型而未驗，只以「清單已不列」為據 |
| 未收 | Go 型錄新增 `beam-contributor`（同家族、2026-12-01 release；型錄單價 0、`monthly_usage` 為 null、id 不帶 free、會訓練、限地區）：費用型態與可用性須以已訂閱之金鑰實測，依 R-OCGO-1⑩ 不收，需要者以 `extraProviders` 自帶；公開 Go 型錄 35 個＝已收 7＋未收 28（較 2026-12-01 之未收 27 個，新增 `beam-contributor`、消失 0） |
| 不受影響 | 其餘 39 條之內容與相對順序不變（套件側逐條比對）；Console 之 `oc:opencode/hy4-flash-free`、`oc:opencode/deepseek-v4.1-flash-free` 等仍在目錄 |
| `ocgo:` 條數變遷 | 8（1.0.72）→ 9（1.0.78）→ 8（1.0.85）→ 10（1.0.127）→ 8（1.0.130）→ 7（1.0.134）；全表 43 → 41 → 39 |

下架前（至 2026-12-01，1.0.130）原記於 SKILL.md〈條目表〉與〈OpenCode Go〉之兩列（原文自 SKILL.md 搬移，2026-12-02，僅把 Go 列內之「見下〈…〉」改為指向 SKILL.md；欄位同各該表）：

| 條目 id | 取用方式 | 自帶 variant | 備註（條目註解之實測紀錄） |
|---|---|---|---|
| `oc:opencode/beam-free` | **匿名** | `high` | 2026-10-18 收錄，context 1M、僅文字輸入。匿名 CLI 實測（variant high）簡答 4.9s、推理題 4.4s 答對、讀相對路徑 6.3s 正確、要求寫檔被唯讀鎖擋下（**回空字串而 `ok: true`**）。2026-10-18 至 10-19 曾是本技能的預設模型 |

| 條目 id（`ocgo:opencode-go/…`） | 自帶 variant | 資料政策（官方〈Privacy〉） | 實測狀態 |
|---|---|---|---|
| `beam-free` | `high` | 不訓練、保留 30 天、**限地區**（不可用地區含中國〔含港澳〕、俄羅斯、伊朗、北韓等，完整清單見套件檔頭） | **〔本機實測〕**：簡答 5.5s／6.1s、推理題 4.9s 答對、read 6.0s 正確、寫檔被唯讀鎖擋下；約 84.5 萬 token 針在乾草堆答對（未逼近型錄 1,048,576，故不寫「完整 1M」）；官方標 Free（限時）、Unlimited，用量三視窗前後不變；**2026-11-30 重驗**：簡答 7.0s 成交，另在月視窗已到頂之金鑰上以 `quotaGate: false` 呼叫 6.9s 成功（見 SKILL.md〈`quotaGate` 擋的是整把金鑰〉） |

SKILL.md 與 opencode-flags.md 其餘提到 `beam-free` 者，皆為下架前之歷史實測、換預設之沿革或「條目已移除」之標記，不代表現況。

### 〈安裝檢查〉2026-12-01 對照（1.0.130；兩條 `ocgo:` 免費期條目因官方 Go 型錄下架而移除）

2026-12-01 對照（1.0.130）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 109 條、套件之修正報告（第 799 項）與套件 `src/providers.mjs`（本技能以 node 載入實計）核對。**本技能本輪未重跑 opencode、未自行呼叫模型**；套件側亦未呼叫模型、未使用金鑰，只匿名 GET 公開型錄與 `opencode models --refresh`。`dispatchOpencode()` 之固定參數與自用鍵無改變，**變的是內建條目表**——使用端若以 `pick` 寫死 `ocgo:opencode-go/hungerg-free` 或 `ocgo:opencode-go/hy4-flash-free`，升版後該 id 落入 `missing`（`patch` 指名者靜默無作用）：

| 項目 | 2026-12-01 之結果 |
|---|---|
| 內建條目數 | 全表 43 → **41 條**（byKind：opencode 19、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1）；opencode 條目 21 → **19**；`oc:` **11 條不變**（`oc:opencode/*` 10＋`oc:agnes-ai/*` 1，含 `oc:opencode/hy4-flash-free`）、`ocgo:` **10 → 8 條**；未設 `OPENCODE_GO_KEYS` 者仍 **33 條**；19 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }`，`ocgo:` 8 條皆開 `detectTruncation`、`oc:` 條目皆未開（以套件 `providers.mjs` 實計） |
| 移除 | `ocgo:opencode-go/hungerg-free`、`ocgo:opencode-go/hy4-flash-free`。依據：官方型錄 `GET https://opencode.ai/inference/go/v1/models` 於 2026-12-01 之實查（35 個，已無此二 id，帶 free 者只剩 `beam-free`、`iceman-contributor-free`）與套件帳本 R-OCGO-1⑩（免費期模型會下架；`crouton-alpha-free` 於 2026-11-10 為首例，此為第二例）；models.dev 將 `hungerg-free` 標 deprecated、已不列 `hy4-flash-free`；無可判定之後繼者 |
| 未收 | 同日型錄新增之付費 `hy4-flash`（脈絡、輸出上限與檔位與 `hy4-flash-free` 同形，疑為其付費款）與 `step-5`：依 R-OCGO-1⑩ 不以名稱推測為改名、收付費款須以已訂閱之金鑰實測，套件本輪不用金鑰，故不收（現狀不收，需要者以 `extraProviders` 自帶）；公開型錄 35 個＝已收 8＋未收 27 |
| 不受影響 | Console 方案之 `oc:opencode/hy4-flash-free`（同模型、匿名免費池）：套件同日 `opencode models --refresh` 兩次與匿名 `/zen/v1/models` 皆仍列，零改動 |
| `ocgo:` 條數變遷 | 8（1.0.72）→ 9（1.0.78）→ 8（1.0.85）→ 10（1.0.127）→ 8（1.0.130）；全表 43 → 41 |

下架前（2026-11-30，1.0.127）原記於 SKILL.md〈OpenCode Go〉條目表之兩列（原文逐字自 SKILL.md 搬移，2026-12-01；欄位同該表：條目 id、自帶 variant、資料政策、實測狀態）：

| 條目 id（`ocgo:opencode-go/…`） | 自帶 variant | 資料政策（官方〈Privacy〉） | 實測狀態 |
|---|---|---|---|
| `hungerg-free`（1.0.127 新增） | 無檔位 | **不以資料訓練**（官方：No data training）；保留天數官方未列 | **〔本機實測，2026-11-30〕**簡答 5.0s、推理題 6.8s 答對、read 16.3s 正確、寫檔金絲雀被擋（`denied`）；官方標免費期（型錄 `monthly_usage` 為 null，**是否 Unlimited 未核實**）；脈絡長度未測 |
| `hy4-flash-free`（1.0.127 新增） | `high` | 不以資料訓練、保留 0 天 | **〔本機實測，2026-11-30〕**簡答 7.7s、推理題 5.3s 答對、read 11.4s 正確、寫檔金絲雀被擋（`denied`）；免費期（同上，是否 Unlimited 未核實）；脈絡長度未測。與 Console 方案之 `oc:opencode/hy4-flash-free` 同模型而路徑與額度池不同 |

### 〈安裝檢查〉2026-11-30、2026-11-24、2026-11-23 對照表（自 SKILL.md〈安裝檢查〉搬移，2026-11-30）

2026-11-30 對照（1.0.127）：以 `w-dispatch-ai` 套件 README 行為變更紀錄第 101～108 條、套件 `src/providers.mjs` 實計與 2026-11-30 之四家 CLI 更新調研結論核對（套件側以 opencode **1.19.6** 經其派工函數實跑；**本技能本輪未重跑 opencode、未自行呼叫模型**）。`dispatchOpencode()` 之固定參數與自用鍵無改變，**變的是內建條目表與實測紀錄**：

| 項目 | 2026-11-30 之結果 |
|---|---|
| 已驗證 CLI 版本 | opencode **1.19.6**（上次對照為 1.19.5）；`w-dispatch-ai` **1.0.127**；`run`、`--agent`、`-m`、`--variant`、`--format json`、`--print-logs`、`--log-level`、`--auto` 皆仍在；1.19.6 changelog：請求本體過大改為壓縮後重試、歷史圖片逾 25 MiB 以占位取代；`ask` 被自動拒絕之 stderr 簽章 `permission requested: … auto-rejecting` 與 `errorType: 'denied'` 照舊；OpenCode 2.0（v2.4.x）已發布，CLI 升 2.x 時須整批重驗（見〈指示檔與技能之自動載入〉） |
| 內建條目數 | 全表 **43 條**（byKind：opencode 21、antigravity 7、claude 5、codex 4、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1）；`oc:` **11 條**（`oc:opencode/*` 10＋`oc:agnes-ai/*` 1）、`ocgo:` **10 條**；21 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }`，`oc:` 條目皆未開 `detectTruncation`、`ocgo:` 10 條皆開（以套件 `providers.mjs` 實計） |
| 新增 `oc:` | `oc:opencode/iceman-free`、`oc:opencode/seaglass-alpha-free`，置於 `nemotron-3.5-super-vl-free` 之後殿後；官方〈Privacy〉資料保留並用於改進模型；各補測推理題、read、寫檔金絲雀皆過（寫檔金絲雀回 `denied`）；`tidepool-alpha-free` 實跑回 `Model is unavailable` 不收 |
| 新增 `ocgo:` | `ocgo:opencode-go/hungerg-free`（無檔位）、`ocgo:opencode-go/hy4-flash-free`（`--variant high`），置於 `mimo-v2.6-flash` 之後、`iceman-contributor-free` 之前；官方皆不以資料訓練；簡答、推理題、read、寫檔金絲雀皆過，脈絡未測 |
| Go 全數實測 | 以兩把已訂閱金鑰實跑 20 次：`beam-free`、`deepseek-v4.1-flash`、`glm-5.3-flash`、`iceman-contributor-free` 與兩新條成交；`minimax-m3.1-flash`、`qwen3.8-flash`、`mimo-v2.6-flash`、`muse-spark-1.3-contributor` 4～5 秒即失敗，`Model access is disabled`（第③種成因，條目保留）；換把與用量端點 `rate-limited` 皆已實見 |
| 計價與脈絡 | 公開 Go 型錄（37 個）：`deepseek-v4.1-flash` 脈絡 1,000,000、輸出 384,000（與條目註解相符，不帶 `outputTokenMax` 故實效 128,000）；**平日 UTC 01–04、06–10 時計價 ×2**，型錄實查只有 `deepseek-v4.1-flash` 與（未收之）`deepseek-v4-pro` 帶此倍率 |
| 未驗 | `iceman-free`／`seaglass-alpha-free`／兩新 Go 條目之脈絡長度；Go 付費條目除 `deepseek-v4.1-flash` 外之推理、read、寫檔金絲雀；官方 Go 頁（已改址）本技能未自讀 |

2026-11-24 對照（1.0.112）：以 `w-dispatch-ai` **1.0.112** 之原始碼（`src/providers.mjs`、`src/resolveProviders.mjs`、`src/dispatchOpencode.mjs`）與 README 行為變更紀錄第 89 條核對（**未重跑 opencode、未實際呼叫模型**；免費池盤點與 `hy4-flash-free` 之實測為套件側於 opencode 1.19.5 所做，本技能未重驗；1.0.111 對本轉接器無使用端改變）。`dispatchOpencode()` 之固定參數、自用鍵與選項自 1.0.110 起不變；**變的是內建條目表**——使用端若以 `pick` 寫死 id，或依賴全取鏈之長度與順序，須留意：

| 項目 | 1.0.112 之行為（修前） |
|---|---|
| 內建條目數 | 全表 **36 條**（修前 35 條；byKind：opencode 17、antigravity 5、claude 5、codex 3、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1）；`oc:` 9 條（`oc:opencode/*` 8 條＋`oc:agnes-ai/*` 1 條）、`ocgo:` 8 條；17 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }`，`oc:` 條目皆未開 `detectTruncation`、`ocgo:` 8 條開（以 1.0.112 `providers.mjs` 實計） |
| 新增 `oc:opencode/hy4-flash-free` | 置於 `deepseek-v4.1-flash-free` 之後、`flint-40b-free` 之前（全取鏈多一條）；匿名（`useStoredAuth: false`）、`OC_READONLY`、`--variant high`；型錄 context 1M；官方載明供應商零保留、不以資料訓練；其餘條目之 id、內容與順序零改動（agy 條目另增 `readOnly`，見 dispatch-antigravity 技能） |
| 未收 `tidepool-alpha-free`、`iceman-free` | 官方〈Privacy〉載明資料保留並用於改進模型；`pick` 指名者落入 `missing`（`hints` 僅字串最接近者，不保證同模型） |
| 寫檔金絲雀 | hy4 之金絲雀回 `ok: false`、`errorType: 'denied'`；條目註解先前所記「`ok: true` 空字串」為 1.0.109 判別 `ask` 被拒之前之歷史實測 |
| 免費池 | 2026-11-24 清單 10 個、單價皆 0；原有 7 個 `oc:opencode/*` 皆仍在；收錄免費模型前先讀官方〈Privacy〉，再決定可送之提示詞 |

2026-11-23 對照（1.0.110）：以 `w-dispatch-ai` **1.0.110** 之原始碼（`src/readSafeOpt.mjs`、`src/dispatchOpencode.mjs`、`src/outputTokenMax.mjs`、`src/runExecCli.mjs`、`src/filterOpencodeFree.mjs`、`src/resolveProviders.mjs`、`src/resolveCatalogue.mjs`、`src/createAiCaller.mjs`、`src/dispatchAiFallback.mjs`）與 README 行為變更紀錄第 87、88 條核對（**未重跑 opencode、未實際呼叫模型**）。固定參數與自用鍵不變；**變的是給了無效值之處置再收嚴到影響計費之 opt 與 `env` 各變數之值**——使用端若依賴「無效即退回預設」「`config` 為數字或布林而沿用既有設定」或「`env` 值為 `null`／數字會被轉成字串」須改為不給該欄或給有效值（要移除 `env` 變數就給 `undefined`）：

| 項目 | 1.0.110 之行為（修前） |
|---|---|
| `model` | 給了而非原始非空字串回 `params`、不起子程序（修前整段 `-m` 不出現、改用 CLI 預設模型）；未給與 `''` 照舊不帶旗標 |
| `outputTokenMax` | 給了而非正整數（數字或數字字串）回 `params`（修前悄悄改用呼叫端環境之值或預設 128000）；未給才走「呼叫端環境已設之有效值 ＞ 預設 128000」，**環境內之無效值仍視為未給**（不報錯） |
| `config` | 給了而非字串亦非一般物件回 `params`（修前被略過而沿用使用者既有設定檔）；未給、`''`、字串（含非 JSON，原樣注入）、一般物件照舊；不可序列化／不可讀者之訊息不變（`config is not JSON-serializable: …`）；`agent` 維持（無效退回 `build`） |
| `env` 各變數之值（含 `filterOpencodeFree`） | 須為字串：`null`、數字、布林、物件、陣列、包裝物件、函數、`Symbol`、`BigInt` 回 `params`、起子程序之前判（修前被 Node 轉成字面字串，`Symbol` 使 spawn 拋錯）；**`undefined`（移除該變數）與 `''` 合法** |
| `resolveProviders`／`resolveCatalogue`／`createAiCaller` | `exes` 各值須為非空字串、`env` 值須為字串（`undefined` 為缺值）、`pick` 須為陣列、`patch` 須為物件且逐 id 之值須為一般物件、`catalogue` 須為陣列，給了而無效同步 throw（修前分別為：略過、`String()` 轉成金鑰或停用條目、視同未給而全取含付費條目、略過、改用含付費條目之內建目錄）；未給與空陣列 `pick` 照舊 |
| 遞補層之條目層 `params` 失敗 | 另涵蓋上列 `model`／`outputTokenMax`／`config` 與 `env` 資料屬性之值，於發 `try` 之前判，不發 `try`、`onUsage` 不入帳（`SAFE_SPEC` 新增之列） |
| 仍維持現狀者 | `provider: ''` 而 `key` 有效（`key` 不注入，仍沿用既有登入）、`provider` 無效而未給 `key`；`agent`、`stopOnLimit`、`detectTruncation`、`continueLoopOnDeny`、`maxRetries`、`timeoutMs`、`extraArgs`、`spawnGate` 等不改變計費之 opt 給了無效仍視為未給 |

2026-11-23 對照：以 `w-dispatch-ai` **1.0.109** 之原始碼（`src/dispatchOpencode.mjs`、`src/opencodeDeny.mjs`、`src/parseOpencodeEvents.mjs`、`src/readSafeOpt.mjs`、`src/resolveProviders.mjs`、`src/resolveCatalogue.mjs`、`src/castTimerMs.mjs`、`src/castCountOr.mjs`、`src/gateHints.mjs`、`src/runExecCli.mjs`、`src/cliSpawnGate.mjs`、`src/providers.mjs`）與 README 行為變更紀錄第 79、81、82、83、85、86 條核對（**未重跑 opencode、未實際呼叫模型**；opencode 行為與條目實測仍依先前各次查核，未重驗）。自用鍵由 13 個增為 18 個（含 `continueLoopOnDeny`）；**變的是給了無效值之處置與 `ask` 被拒之判別**——使用端若依賴「無效即退回預設」或「被拒仍 `ok: true`」須改：

| 項目 | 1.0.109 之行為（修前） |
|---|---|
| `ask` 被自動拒絕而結束 | 回 `ok: false`、`errorType: 'denied'`（`PERMISSION_DENIED:`、`failureDetail`、`deniedTool`、`deniedRule`），遞補層整組跳過（修前多回 `ok: true` 或 `validation`）；選項 `continueLoopOnDeny: true` 併入 `experimental.continue_loop_on_deny`（預設不開、內建條目不帶）；預設格式已有文字才被拒、自給 `--format json` 而未開 `detectTruncation` 者不判，**被拒敏感之派工一律開 `detectTruncation`** |
| `useStoredAuth` | 給了非布林回 `params`（修前視為 `true`，沿用 `auth.json` 登入） |
| `key` 有效而 `provider` 無效 | 回 `params`（修前 `key` 被悄悄捨棄而改用既有登入）；`provider` 未給或 `''`、無 `key` 者維持現狀 |
| `exe`、`cwd` | 給了而非非空字串（含 `''`）回 `params`（修前退回 PATH 上之 `opencode`／目前目錄） |
| `env` | 給了而非一般物件回 `params`（修前視為未給、子程序繼承 `process.env`）；`resolveProviders`／`resolveCatalogue`／`createAiCaller` 之 `env`、`exes` 給了而非物件同步 throw（修前 `env` 改用 `process.env`／`envFile`、`exes` 略過） |
| `maxRetries` | 0～4294967295 之整數或十進位數字字串才採用，其餘視為未給＝0 |
| `timeoutMs` | 1.0.92 起：1～2147483647 之整數才採用，其餘用預設 300000，不夾上限 |
| 遞補層 `shouldStop`／`minAttemptMs`／守門期限 | 與呼叫端 `spawnGate` 物件之同名鍵以「或」／「取較大者」合併；有期限時探針與排鎖等候受期限約束 |
| 遞補層之條目層 `params` 失敗 | 於發 `try` 之前判，不發 `try`、`onUsage` 不入帳 |
| `providers.mjs` | 全表 **35 條**（byKind：opencode 16、claude 5、antigravity 5、codex 3、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 1）；`oc:` 8 條、`ocgo:` 8 條，16 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }`，`oc:opencode/*` 與 `oc:agnes-ai/*` 不開 `detectTruncation`、`ocgo:` 8 條開（以 1.0.109 `providers.mjs` 實計） |
| 匯出 | `WDispatchAi` 實計 39 個鍵（1.0.80 時為 34） |

2026-11-13 對照：本機 opencode **1.19.5**，技能根實裝 `w-dispatch-ai` **1.0.90**（讀原始碼庫 1.0.92 之 `dispatchOpencode.mjs`、`parseOpencodeEvents.mjs`、`failureDiag.mjs` 核對 `finish` 之來源）。只重查「權限被自動拒絕」之行為：實呼免費模型 `deepseek-v4.1-flash-free` 共 21 次（各設定之最小重現與補充探測，結果見〈`ask` 被自動拒絕＝整個工作階段結束〉），另以 `opencode agent list` 注入各 `config` 查生效規則、自執行檔內之程式字串核對 `continue_loop_on_deny` 之鍵名與位置；其餘段落未重驗。

2026-11-07 對照：以 `w-dispatch-ai` **1.0.80** 之原始碼與 README 行為變更紀錄第 66～68 條核對（讀 `src/providers.mjs` 檔頭與 `ocgo:` 條目、`src/filterOpencodeFree.mjs`、`src/subQuotaGate.mjs`、`src/goQuotaGate.mjs`、`src/dispatchAiFallback.mjs` 檔頭；條目數以唯讀腳本對 `providers` 實際計數；**未重跑 opencode、未實際呼叫模型**，條目註解所載之金絲雀與逐模型額度的實測皆為套件或提出端於 2026-11-07 的紀錄，本技能未重驗）：

| 項目 | 結果 |
|---|---|
| `providers.mjs` | 全表 **38 條**（byKind：opencode 19、claude 5、antigravity 4、codex 3、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 2）；`oc:` 10 條與 1.0.72 同 id、同順序；`ocgo:` 由 8 條增為 9 條（`beam-free` 之後新增 `crouton-alpha-free`，`detectTruncation: true`、`--variant high`）；19 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }` |
| 匯出 | `WDispatchAi` 仍 **34** 個鍵 |
| Go 型錄 | 2026-11-07 公開型錄 30 個＝已收 9＋未收 21（套件記載之漂移：新增 `hy4`〔未收〕與 `crouton-alpha-free`〔已收〕，公開型錄已無 `mimo-v2.5`／`mimo-v2.5-pro`）；官方月額表入套件檔頭（未實測） |
| 免費額度 | 診斷段改為**逐模型計**（提出端 2026-11-07 實測），原「整個免費層暫不可用」之說法已更正；免費池核對：`/zen/v1/models` 單價 0 者 11 個、目錄 `oc:opencode/*` 收 8 個皆仍在，另 3 個未收（`crouton-alpha-free`、`iceman-free`、`inkling-2-small-free`） |
| `quotaGate`（1.0.79） | 擴及訂閱類條目（claude 無金鑰者、codex、antigravity），預設開；Go 條目判定、快取、事件逐案不變，`quota-skip` 事件與 `tried` 項多 `source` 欄；`goQuotaGate.mjs` 檔頭新增「用量端點只回整把金鑰百分比」之限制（不改行為） |
| `filterOpencodeFree` | 讀 1.0.80 原始碼：只判 `kind` 為 `opencode` 且 `model` 以 `opencode/` 開頭者，其餘含 `free` 字樣者歸 `unchecked`；故 `ocgo:` 條目中含 `free` 字樣者現為三條（`beam-free`、`crouton-alpha-free`、`iceman-contributor-free`，此前兩條），皆歸 `unchecked`（讀碼所得，未實跑） |
| `dispatchOpencode()` | README 第 66～68 條未涉及此轉接器；1.0.80 僅改 `dispatchAntigravity` |

2026-11-04 對照：以已發布的 `w-dispatch-ai` **1.0.73** 原始碼核對（取自 `npm pack` 之實際程式，讀 `src/cliSpawnGate.mjs`、`src/goQuotaGate.mjs`、`src/runExecCli.mjs`、`src/dispatchAiFallback.mjs`、`src/dispatchOpencode.mjs`、`src/WDispatchAi.mjs`、`src/providers.mjs` 與 README 新段；**未重跑 opencode、未實際呼叫模型**，守門與 Go 用量之實測數字為套件於同日之紀錄，本技能未重驗）：

| 項目 | 結果 |
|---|---|
| `spawnGate` | 新增。預設啟用之 kind 只有 `opencode`（`KIND_DEFAULT_LIMITED`），claude／codex／antigravity 預設不限；預設值與行為已寫入〈逾時與等待〉選項表 |
| `quotaGate` | 新增。只作用於 `ocgo:` Go 條目且有金鑰者；門檻各 95、快取 60000 ms、查詢逾時 5000 ms；取代原「遞補層不接用量」之說法 |
| `providers.mjs` | 全表仍 **37 條**（`oc:` 10、`ocgo:` 8），條目未動 |
| 匯出 | `WDispatchAi` 仍 **34** 個鍵，不新增守門相關匯出 |
| `dispatchOpencode()` | 固定參數順序（`run` → `--agent <值>` → `-m` → `extraArgs`）未變；多一個自用鍵 `spawnGate`（與 `spawnGateKind` 同為 `runExecCli` 自用、不轉交 `execCli`） |

2026-11-03 對照：以已發布的 `w-dispatch-ai` **1.0.72** 原始碼核對（讀 `src/providers.mjs`、`src/WDispatchAi.mjs`、`src/opencodeGoUsage.mjs` 與兩份檔頭；**未重跑 opencode**，條目註解所載的實測皆為套件於 2026-11-03 以 opencode 1.19.5 所做）：

| 項目 | 結果 |
|---|---|
| `providers.mjs` | 全表 **37 條**（byKind：opencode 18、claude 5、antigravity 4、codex 3、api-anthropic 3、api-typesafe-systemone 2、api-openai-compat 2）；`oc:` 10 條與 1.0.60 同 id、同 variant；新增 `ocgo:` 8 條；18 條 opencode 條目權限皆為 `{ edit:'deny', bash:'ask' }` |
| 匯出 | `WDispatchAi` 共 **34** 個鍵，相對 1.0.71 新增 `opencodeGoUsage`（33 → 34） |
| `zen:jev-1.13-free` | `baseURL` 為 `https://opencode.ai/inference/systemone/v1`；檔頭改稱 OpenCode Console，並補 429 `FreeUsageLimitError`／`Policy budget exceeded`、400 `MissingSessionID` 診斷 |
| `dispatchOpencode()` | 自用鍵與預設（`exe: opencode`、`agent: build`）未變；Go 不需改轉接器 |

2026-10-19 查核：技能根實裝 `w-dispatch-ai` **1.0.54**，本機 opencode 為 **1.19.3**。

| 項目 | 結果 |
|---|---|
| **必要預設值更換（使用者指示）** | `opencode/beam-free` ＋ `max` 改為 **`opencode/deepseek-v4.1-flash-free` ＋ `--variant max` ＋ 匿名**；型錄確認 `status: active`、`toolcall: true`、variants `low`／`high`／`max`、脈絡窗 200,000、輸出 32,000；以 1.0.54 實跑讀中文檔＋寫檔兩次皆通過（21.8 秒、18.2 秒，檔案落地），`opencode export` 之工作階段紀錄兩次皆為 `deepseek-v4.1-flash-free`／variant `max` |
| 脈絡限制 | 套件條目註解（同日實測）：伺服器實收約 239K、本機約 168K 起自動壓縮且 stdout 混入摘要仍 `ok: true`；長提示詞控制在約 160K 以下（見〈必要預設值〉） |
| `providers.mjs` | 全表由 21 條增為 **24 條**；`kind: 'opencode'` 者由 9 條增為 **12 條**、自家條目由 7 條增為 **10 條**：新增 `nemotron-3-ultra-free`、`nemotron-3.5-lightning-free`、`nemotron-3.5-super-vl-free`（排在 opencode 免費條目之末），`space-bunny-free` 以原位改為 `minimax-m3.1-flash-free`（同一模型恢復真名，舊 id 呼叫回 `UnknownError`） |
| `dispatchOpencode()` | 固定參數與自用鍵不變（README 行為變更紀錄第 38、39 條只涉及條目） |

2026-10-18 查核：技能根實裝 `w-dispatch-ai` **1.0.53**，本機 opencode 為 **1.19.3**。以 `opencode models opencode --verbose` 重查型錄，並讀 1.0.53 原始碼核對（未重跑旗標表）：

| 項目 | 結果 |
|---|---|
| **必要預設值更換** | `opencode/muse-spark-1.3-contributor-free` ＋ `--variant xhigh` **已失效**（不在型錄、套件移除條目），改為 **`opencode/beam-free` ＋ `--variant max` ＋ 匿名**；型錄確認 `status: active`、`toolcall: true`、variants `low`／`medium`／`high`／`xhigh`／`max`；以 1.0.53 實跑讀中文檔＋寫檔兩次皆通過（8.3 秒、11.4 秒，檔案落地） |
| `dispatchOpencode()` 固定參數與自用鍵 | 不變（`run` → `--agent <值>` → `-m` → `extraArgs`），**呼叫方式不變** |
| `providers.mjs` | 全表 **21 條**；`kind: 'opencode'` 者由 7 條增為 **9 條**，自家條目由 5 條增為 **7 條**且仍全為匿名：新增 `longcat-2.5-preview-free`、`beam-free`、`deepseek-v4.1-flash-free`、`glm-5.3-flash-free`，移除 `muse-spark-1.2`／`1.3-contributor-free`；有檔位者仍帶 `--variant high`，唯讀鎖仍為 `{ edit:'deny', bash:'ask' }` |
| REST 側 | `zen:space-bunny-free` 已移除（免費層閘門之例外收回、REST 一律 403）；`zen:jev-1.13-free` 之 `baseURL` 改為 `https://opencode.ai/inference/v1` |
| 被擋下的回覆長相 | beam-free、deepseek-v4.1-flash-free 寫檔被唯讀鎖擋下時回空字串而 `ok: true`（套件金絲雀），須掛 `validate: 'nonempty'` |
| `validate` | 1.0.49 起由套件自行判定（`src/runExecCli.mjs`）：可回傳 Promise、與子進程共用 `timeoutMs`，拋錯與逾時回 `validation`；規則名打錯仍被靜默忽略 |
| 啟動失敗與參數 | 1.0.48 起子進程未能啟動一律回結果物件（`spawn`），不重試、遞補鏈整組跳過；`config` 不可序列化或 `env` 不可讀回 `params`（此前 reject） |
| 控制回調 | `coolDetect`／`shouldStop` 為同步契約（回傳 Promise 視同 `false`）；`coolDetect` 宜先排除 `validation`；`onEvent` 的 rejection 被承接 |

2026-09-08 於本機 `opencode-ai` 1.18.29 查核：`opencode run` 之旗標（`--agent`、`-m`、`--variant`、`--dir`、`--auto`、`--format`、`--file`）皆與本技能所載一致。

2026-09-30 查核：本機 opencode 為 **1.18.33**、`w-dispatch-ai` 最新為 **1.0.40**（技能根實裝 1.0.39）。以 `opencode models opencode --verbose` 重查預設模型之型錄，並讀 1.0.40 原始碼核對（未重跑旗標表）：

| 項目 | 結果 |
|---|---|
| 必要預設值 | `opencode/muse-spark-1.3-contributor-free` ＋ `--variant xhigh` 維持不變；型錄重查確認 `status: active`、`reasoning: true`、`toolcall: true`、variants 仍為 `minimal`／`low`／`medium`／`high`／`xhigh`（**最深是 `xhigh`，沒有 `max`**） |
| 以預設值實跑 | `opencode run --agent build -m opencode/muse-spark-1.3-contributor-free --variant xhigh` 回覆正確 |
| `providers.mjs` | 全表由 15 條增為 **17 條**；`kind: 'opencode'` 者由 6 條增為 **7 條**（新增 `oc:opencode/space-bunny-free`），自家條目由四條增為五條且仍全為匿名 |
| **條目新增自帶 variant** | 有檔位的三條（muse-spark 1.2／1.3、space-bunny）帶 `['--variant','high']`；`big-pickle`、`mimo` 與第三方兩條無檔位故不帶。**是 `high` 不是本技能的 `xhigh`** |
| REST 側 | 新增 `zen:space-bunny-free`（`api-openai-compat`），是對話型免費模型中少數 REST 可通者——免費層閘門對它未套用（匿名與帶金鑰皆 200），**但套件註解明寫此例外可能隨時收回**；其 `max_tokens` 刻意設 32768 而非慣例的 8192，因推理 token 計入該上限，8192 易截斷 |
| 唯讀鎖 | 仍為 `{ edit:'deny', bash:'ask' }`，未再變動 |

以下為 2026-09-23 於 opencode 1.18.31 ＋ 套件 1.0.34 之查核（部分項目已被上表取代，保留以對照沿革）：

| 項目 | 結果 |
|---|---|
| `dispatchOpencode()` 固定參數 | 與 1.0.17 起各版相同（`run` → `--agent <值>` → `-m` → `extraArgs`），**呼叫方式不變**；自用鍵多一個 `useStoredAuth` |
| 必要預設值 | `opencode/muse-spark-1.3-contributor-free` ＋ `--variant xhigh` 維持不變；型錄重查確認 `status: active`、`toolcall: true`、variants 仍為 `minimal`／`low`／`medium`／`high`／`xhigh`（**最深是 `xhigh`，沒有 `max`**）、脈絡窗 1,048,576、費用 0 |
| `providers.mjs` | 全表由 20 條縮為 **15 條**；`kind: 'opencode'` 者仍 6 條但內容換血（移除 deepseek 與 union-alpha，新增 big-pickle 與 mimo-v2.6-flash-free），四個自家條目改為匿名（`useStoredAuth: false`），全部不帶 `timeoutMs` |
| **唯讀鎖改法** | 由 `{ edit:'deny', write:'deny', bash:'deny' }` 改為 **`{ edit:'deny', bash:'ask' }`**——`deny` bash 會觸發免費層閘門而 403，`ask` 在非互動下等同拒絕仍是機械鎖（前提：呼叫端不可加 `--auto`） |
| `resolveProviders()` | 回傳為 `{ providers, table, skipped, missing, hints }`，另有 `exes`／`patch` 後處理選項 |
| `src/quota/` | 三支訂閱額度查詢函數，**不含 opencode** |
| `errorType` | CLI 類實際用得到的仍只有 `params`／`timeout`／`spawn`／`validation`／`exec` 五種 |
| 條目之版本漂移 | 1.0.25 把 Agnes 由 2.5 換成 3.0；1.0.26 新增 union-alpha；**1.0.34 移除 union-alpha 與 deepseek、新增 big-pickle 與 mimo-v2.6-flash-free、自家條目全改匿名**。**轉接器不動、條目一直動**，故 id 一律對安裝版核對 |

### 轉接器契約內給了無效值之改前行為括注（自 SKILL.md 移入，2026-11-30）

下表收 SKILL.md 各處「給了而無效即回 `params`／同步 throw」規則後所附、以「修前」標示之括注或子句，兼作危害說明（無效值被悄悄退回預設，致金鑰來源、計費路徑或權限設定改變）。「被移出之原文」欄**自「修前」起至該括注或子句結束，逐字**自 SKILL.md 移出；括注前之連接標點（「；」「，」「——」）隨之移除，SKILL.md 該列／該句之其餘文字（含「（1.0.109 起）」「（1.0.110 起）」等版本錨點與規則本身）一字未改。已逐字見於本檔他處者不重複搬，於該欄註明「已見〈…〉」。SKILL.md〈轉接器契約〉開頭另有一句合併之危害例，指向本節。

| 原位置（節或列名） | 被移出之原文（自「修前」起，逐字） |
|---|---|
| 〈認證與單次程序注入〉：`key` 有效而 `provider` 給了非空字串以外之定義值回 `params` 句之括注「（1.0.109 起）」 | 修前 `provider` 無效即不注入 `OPENCODE_AUTH_CONTENT`，`key` 被悄悄捨棄而改用 `auth.json` 既有登入，計費路徑與所指定之金鑰不同 |
| 〈免費模型走匿名：`useStoredAuth: false`〉：要點「`useStoredAuth` 只接受原始布林」（1.0.109 起）句中子句 | 修前非布林一律視為 `true`（沿用 `auth.json` 之登入），`'false'` 字串因而等於沒關 |
| 〈展開後的後處理：`exes` 與 `patch`〉：要點「`env`、`exes` 給了而非物件即同步 throw」（1.0.109 起）之 `env`、`exes` 非物件句 | 修前 `env` 非物件會改用 `process.env`（`resolveCatalogue` 另改讀 `envFile`，**金鑰來源被悄悄換掉**）、`exes` 非物件被略過（執行檔改用 PATH 上之預設） |
| 同要點「1.0.110 起再收嚴」之 `exes` 各 kind 之值 | 修前被略過而令條目之 `exe` 維持未給、子程序用 PATH 上之預設執行檔 |
| 同要點「1.0.110 起再收嚴」之 `env`（金鑰來源）資料屬性之值與被取用之變數值 | 修前數字被 `String()` 轉成金鑰、`null` 被當缺值而悄悄停用條目 |
| 同要點「1.0.110 起再收嚴」之 `pick` 給了而非陣列 | 修前視同未給而**全取、含付費條目**，`pick` 為字串即全取 |
| 同要點「1.0.110 起再收嚴」之 `patch` 給了而非物件、或其內逐 id 之值給了而非一般物件 | 修前整份或該 id 被略過，覆寫之欄位如 `model`、`config` 悄悄丟掉 |
| 同要點「1.0.110 起再收嚴」之 `resolveCatalogue`／`createAiCaller` 之 `catalogue` 給了而非陣列 | 修前改用含付費條目之內建目錄 |
| 〈額度查詢：免費池沒有，Go 有 `opencodeGoUsage`〉：要點「永不 reject」之 `baseURL` 給了而非 http(s) 網址句（1.0.109 起） | 修前視為未給而改用預設官方網址，金鑰因而改送官方 |
| 〈轉接器契約〉第二段「1.0.110 起再加三類」：①之 `model` | 修前整段 `-m` 旗標不出現而改用 CLI 預設模型 |
| 同段①之 `outputTokenMax` | 修前悄悄改用預設 128000 或呼叫端環境之值 |
| 同段①之 `config` | 修前被略過而沿用使用者既有設定檔（其內可載 model、provider 之預設，計費路徑隨之改變） |
| 同段②之 `env` 各變數之值 | 修前被 Node 轉成字面字串 `'null'`／`'123'` 交給子程序，`Symbol` 則使 spawn 拋錯 |
| 〈轉接器契約〉選項表 `exe` 列（1.0.109 起） | 已見〈安裝檢查〉2026-11-30、2026-11-24、2026-11-23 對照表之 2026-11-23 對照（1.0.109）表 `exe`、`cwd` 列，其括注已逐字含此句（該列「修前退回 PATH 上之…」），不重複搬 |
| 同表 `model` 列（1.0.110 起） | 修前整段旗標不出現而改用 CLI 預設模型 |
| 同表 `useStoredAuth` 列（1.0.109 起） | 已見〈安裝檢查〉2026-11-30、2026-11-24、2026-11-23 對照表之 2026-11-23 對照（1.0.109）表 `useStoredAuth` 列，其括注已逐字含此句（該列「修前視為…」），不重複搬 |
| 同表 `config` 列（1.0.110 起） | 修前被略過而沿用使用者既有設定檔，其內可載 model、provider 之預設 |
| 同表 `outputTokenMax` 列（1.0.110 起） | 已見〈安裝檢查〉2026-11-30、2026-11-24、2026-11-23 對照表之 2026-11-23 對照（1.0.110）表 `outputTokenMax` 列，其括注已逐字含此句（該列「修前悄悄改用呼叫端環境之值或預設…」），不重複搬 |
| 同表 `env` 列（1.0.109 起） | 修前非物件視為未給而令子程序繼承 `process.env` |
| 同表 `cwd` 列（1.0.109 起） | 修前退回目前目錄 |
| 〈推理模型長提示詞…單次輸出上限〉要點「根因」中 `opt.outputTokenMax` 須為正整數、1.0.110 起給了而無效回 `params` 之括注 | 修前悄悄改用呼叫端環境之值或預設 128000，輸出上限與計費隨之改變 |
