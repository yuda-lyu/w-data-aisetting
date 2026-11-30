---
name: dispatch-opencode
description: 當任務需要委派給 OpenCode，或需要使用 OpenCode 支援的模型供應商時，透過 w-dispatch-ai 以非互動子程序方式執行 OpenCode CLI。內含依任務性質（審計／複審／調查／寫測試）決定權限下限的判準，以及用 opencode agent list 實查有效權限的作法；另載 ask 權限被自動拒絕後整個工作階段即結束（離開碼仍為 0）之判別法，與 continue_loop_on_deny、external_directory 之陷阱。派工逾時：正式派工一律 4 小時，派工腳本須以 detached 行程執行並分段等待——掛在工具呼叫上（前景最長 10 分鐘、背景最長 2 小時）必被中途終止。
---

# dispatch-opencode

使用 `w-dispatch-ai` 的 `dispatchOpencode()` 執行自動化 OpenCode 任務。轉接器會呼叫 `opencode run`、選擇代理與模型、透過 stdin 傳入提示詞、視需要注入僅限當次程序的供應商設定與憑證，並以結果物件回報失敗。

**本技能對照 1.0.127**（以下括號內各項所標版號為各項查核當時之版本；**1.0.127 之內建條目表為 43 條（1.0.112 為 36 條）：`oc:` 11 條、`ocgo:` 10 條、opencode 條目共 21 條**——`oc:opencode/*` 8 → 10（新增殿後之 `iceman-free`、`seaglass-alpha-free`，官方〈Privacy〉載明免費期間資料保留並用於改進模型，僅最小實測；`tidepool-alpha-free` 實跑回 `Model is unavailable` 而不收）、`ocgo:` 8 → 10（新增 `hungerg-free`、`hy4-flash-free`），其餘條目之 id、欄位與相對次序不變，另增 agy 2 條、codex 1 條，見「條目表」「OpenCode Go」與〈安裝檢查〉2026-11-30 對照；2026-11-30 以 opencode 1.19.6 經套件派工函數實跑；`dispatchOpencode()` 之固定參數與自用鍵之逐版核對止於 1.0.110，1.0.114 起有金鑰時輸出遮蔽〔見〈逾時分層〉〕；1.0.112 新增內建條目 `oc:opencode/hy4-flash-free`〔全表 35 → 36 條、`oc:` 8 → 9 條、`oc:opencode/*` 7 → 8 條；官方載明供應商零保留、不以資料訓練〕，並**當時未收** `tidepool-alpha-free` 與 `iceman-free`〔官方〈Privacy〉載明免費期間資料保留並用於改進模型；`pick` 指名者落入 `missing`；其後 `iceman-free` 已收錄、`tidepool-alpha-free` 仍不收，見上〕，`dispatchOpencode()` 本身自 1.0.110 起無改變、1.0.111 對本轉接器無使用端改變，見「條目表」與〈安裝檢查〉2026-11-24（1.0.112）對照；1.0.110 另再收嚴給了無效值之處置：影響計費之 `model`、`outputTokenMax`、`config` 與 `env` 各變數之值給了而無效即回 `params`（`attempts: 0`、不起子程序），條目展開之 `exes` 各值、`env` 值、`pick`、`patch`（含逐 id 之值）、`catalogue` 給了而無效即同步 throw，見〈展開後的後處理：`exes` 與 `patch`〉、〈轉接器契約〉與〈安裝檢查〉2026-11-23（1.0.110）對照；1.0.109 另改變給了無效值之處置〔`useStoredAuth`、`provider`、`exe`、`cwd`、`env`、`maxRetries` 等〕並新增 `ask` 被拒之專用判別 `errorType: 'denied'` 與選項 `continueLoopOnDeny`，見〈轉接器契約〉、〈`ask` 被自動拒絕…〉與〈安裝檢查〉2026-11-23 對照；opencode 條目表〔含 `ocgo:` Go 條目〕、`filterOpencodeFree`、`opencodeGoUsage` 與 Console 端點路徑／診斷對照 1.0.72；1.0.73 新增 spawn 前機器級守門 `spawnGate` 與 Go 用量略過 `quotaGate`，見〈逾時與等待〉選項表；1.0.77 新增放行最小間隔與 `database is locked` 重試，見〈逾時與等待〉；1.0.78 新增 `ocgo:opencode-go/crouton-alpha-free`〔條目 37 → 38、`ocgo:` 8 → 9；該模型 2026-11-10 自官方 Go 型錄下架，1.0.85 已移除，條目回到 37、`ocgo:` 8〕並把免費額度的說法更正為逐模型計，見「條目表」「OpenCode Go」與 429 診斷列；1.0.79 起 `quotaGate` 擴及訂閱類條目〔claude 無金鑰者、codex、antigravity〕，見〈逾時與等待〉選項表；1.0.80 只涉及 agy 的提示詞傳法，與本技能無關；1.0.102 移除 2026-11-18 自 opencode 下架之 `oc:opencode/glm-5.3-flash-free`（條目 38 → 37、`oc:` 10 → 9）；1.0.108 移除 Poolside 之 `oc:poolside/poolside/laguna-s-2.1` 與 REST `poolside:laguna-s-2.1`（2026-11-21 實測 `/models` 仍列而請求一律 HTTP 400「Model version … is deactivated」，至遲 11-01 起；條目 37 → 35、`oc:` 9 → 8；`POOLSIDE_KEYS` 已無內建條目使用）；其餘段落之實測多為 1.0.54 時所做。`dispatchOpencode()` 之固定參數自 1.0.17 起未變動；1.0.34 新增 `useStoredAuth` 選項，見「免費模型走匿名」；1.0.49 起 `validate` 改由套件自行判定，見〈轉接器契約〉）。但**條目會隨版本增刪改名，改動頻率遠高於轉接器本身**：1.0.40 到 1.0.54 之間，opencode 免費條目新增 `longcat-2.5-preview-free`、`beam-free`、`deepseek-v4.1-flash-free`、`glm-5.3-flash-free` 與三條 `nemotron-*`，`space-bunny-free` 恢復真名改為 `minimax-m3.1-flash-free`，移除 `muse-spark-1.2`／`1.3-contributor-free`（**1.3 曾是本技能的必要預設模型**）；1.0.60 再移除 `minimax-m3.1-flash-free`、`longcat-2.5-preview-free`、`nemotron-3-ultra-free`、新增 `flint-40b-free`，另有 `ling-3.1-flash-free`、`fledge-alpha-free`、`cat-jam-free`、`step-5-preview-free` 四條在 1.0.42 之後加入、幾週內又因自 CLI 型錄消失而移除。更早還有 1.0.25 把 `oc:agnes-ai/agnes-2.5-flash` 改名為 `oc:agnes-ai/agnes-3.0-flash`、1.0.34 把 opencode 自家條目全改為匿名取用；1.0.72 新增 8 條 `ocgo:` Go 條目（月費訂閱，**須金鑰、不匿名**）與 `opencodeGoUsage`，OpenCode Zen 並已改稱 Console（見「OpenCode Go」「Console 免費層閘門」）。**寫死 id 前先對安裝版核一次**，不要照抄本技能或別處的字面值；`pick` 打錯或用到已移除的 id 會靜默少一條（接法見「展開條目」）。實際安裝版一律讀 `<技能根>/node_modules/w-dispatch-ai/package.json` 的 `version`。

需要變更模型、供應商、variant、認證或輸出旗標時，讀取 [references/opencode-flags.md](references/opencode-flags.md)。

## 套件裝在哪：技能目錄的上一層，不要自己另裝

`w-dispatch-ai` 與其相依（`wsemi` 等）統一裝在**技能根目錄自己的 `node_modules`**——也就是**本技能目錄的上一層**（技能根有自己的 `package.json` 管這些相依），一般是 `~/.claude/skills/node_modules/`。

```javascript
import { createRequire } from 'module';
import path from 'path';

//技能根＝本技能目錄的上一層（本技能目錄之絕對路徑由載入本技能時取得）
const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..');
const req = createRequire(import.meta.url);
const wda = req(path.join(skillsRoot, 'node_modules', 'w-dispatch-ai'));
//取回的就是預設匯出物件本身（不會再包一層 default）：wda.KINDS／wda.dispatchOpencode／wda.providers 直接可用
```

**三條鐵則**：

- **不要在專案裡 `npm install w-dispatch-ai`**。專案若另有一份，`import 'w-dispatch-ai'` 會優先解析到專案那份（通常較舊），**使用者更新技能根的版本就永遠傳不到你這裡**——他以為在測新版，你實際跑的是另一份。
- **找不到就回報使用者**（請他到技能根 `npm i`）。不要自己找地方安裝，也不要改用其他路徑硬湊。
- **查版本要指名路徑**：直接下 `npm ls w-dispatch-ai` 或 `require.resolve('w-dispatch-ai')` 都是**從當前專案解析**，看到的可能是別份。要確認真正被載入的那一份，讀 `<技能根>/node_modules/w-dispatch-ai/package.json` 的 `version`。**深層引用 `w-dispatch-ai/src/providers.mjs` 時同理**——請以技能根的絕對路徑引用，不要靠套件名解析。

深層引用是套件的既定路線：`package.json` **刻意不設 `exports` 欄位**，就是為了讓 `w-dispatch-ai/src/<檔名>.mjs` 這條路徑永遠可用（套件 README 之 Known design notes 明載，勿建議補上 `exports`）。頂層匯出物件則涵蓋全部常用項：`KINDS`、`NO_SIDE_EFFECT`、`dispatchAi`／`dispatchAiFallback`／`dispatchAiWkf`、各家 `dispatchXxx`、`providers`／`resolveProviders`／`readEnvFile`／`budgetFor`、`createFileStore`／`createUsageCounter`／`salvageTruncatedArray`、`filterOpencodeFree`，以及額度查詢函數（三支訂閱制 CLI 版，加 1.0.72 起的 Go 用量查詢 `opencodeGoUsage`；`WDispatchAi` 於 1.0.109 實計 39 個鍵〔1.0.80 時為 34〕，見「額度查詢：免費池沒有，Go 有」）。

## 必要預設值

除非使用者明確指定其他模型或推理強度，否則必須使用：

- 模型：`opencode/deepseek-v4.1-flash-free`（DeepSeek V4.1 Flash Free；2026-10-19 使用者指示由 `opencode/beam-free` 換上）
- variant：`max`
- 取用方式：匿名（`useStoredAuth: false`）

**`max` 是此型錄項目最深的一檔**——variants 只有 `low`、`high`、`max`（沒有 `medium`、`xhigh`）。**各模型的檔位名稱並不一致**（已對 opencode 1.19.6 之 `opencode models opencode --verbose` 核對，2026-11-30）：同供應商的 `beam-free`、`flint-40b-free` 為 `low`→`max` 五檔、`seaglass-alpha-free` 為 `minimal`→`max`、`nemotron-3.5-super-vl-free` 為 `none`→`xhigh`（無 `max`）、`hy4-flash-free` 只有 `none`／`high`、`big-pickle`、`mimo-v2.6-flash-free`、`nemotron-3.5-lightning-free`、`iceman-free` 沒有檔位，換模型時別憑記憶套用，先以該指令實查。`--variant` 沒有對應的轉接器選項，必須經 `extraArgs` 傳入；不傳就是跑供應商預設，不是 `max`。

2026-10-19 之即時型錄（opencode 1.19.3，`opencode models opencode --verbose`）：

```text
供應商／模型：opencode/deepseek-v4.1-flash-free
名稱：DeepSeek V4.1 Flash Free
狀態：status: active（release_date 2026-09-10）
能力：reasoning: true、toolcall: true；輸入可為文字與圖片
variant：low、high、max
脈絡窗：200,000；最大輸出：32,000
費用：input／output 皆 0
```

同日以 `w-dispatch-ai` 1.0.54、此設定（`--variant max`、匿名）實跑最小任務（讀中文檔並在工作目錄建檔）兩次皆通過：21.8 秒與 18.2 秒、工具呼叫正常、檔案確實建立、離開碼 0、中文內容原樣往返；並以工作階段紀錄確認兩次實際使用 `deepseek-v4.1-flash-free`、variant `max`（作法見「型錄驗證」）。

**脈絡長度是這個預設模型最要注意的地方**（套件條目註解，2026-10-19 以 opencode 1.19.3 實測）：

- 它**不是 1M 脈絡**（坊間稱此免費版 1M 不成立）：伺服器接受到輸入約 239K token，約 239.9K 起一律回 `ContextOverflowError`。
- 更早出事的是本機：預設設定下 opencode 在約 168K（型錄脈絡 200,000 扣掉輸出保留 32,000）就**自動壓縮脈絡**，stdout 會混入摘要文字（如「## Objective…」）而**仍是 `ok: true`**。
- 所以長提示詞控制在約 160K token 以下；要更長時，由呼叫端在 `config` 覆寫 `provider.opencode.models['deepseek-v4.1-flash-free'].limit.context`（上限不超過約 230,000，須留輸出空間），或依任務改派 1M 脈絡的 `opencode/beam-free`（換模型須使用者同意；其他 1M 脈絡之免費條目以 `opencode models opencode --verbose` 之 `limit.context` 實查）。
- 4 小時的審計、複審會讀進大量檔案：收回結果時檢查 stdout 有沒有混進壓縮摘要，有就代表脈絡已被壓縮過。

```javascript
import wda from 'w-dispatch-ai';

const result = await wda.dispatchOpencode('分析此專案並完成指定修改', {
    model: 'opencode/deepseek-v4.1-flash-free',
    extraArgs: ['--variant', 'max'],
    useStoredAuth: false,   // 匿名免費存取，不讀 auth.json（見「免費模型走匿名」）
    cwd: '/absolute/path/to/project',
    timeoutMs: 14_400_000,   // 正式派工一律 4 小時；須照〈逾時與等待〉以 detached 執行，不可在工具呼叫內直接 await
    validate: 'nonempty',
});

if (!result.ok) {
    throw new Error(result.error);
}
console.log(result.stdout);
```

此設定走 OpenCode 自家供應商（`opencode`）的匿名免費存取，不需要登入，也不需要金鑰。**免費模型的資料政策各異**：套件條目註解記載 deepseek-v4.1-flash-free 之官方說明為「限時免費、供應商零保留且不以資料訓練」；beam-free 為「輸入不用於訓練、為安全理由保留 30 天」；`big-pickle` 載明免費期間所收資料可能用於改進模型；`hy4-flash-free`（1.0.112 起）載明供應商零保留、不以資料訓練；三條 `nemotron-*` 為 NVIDIA 免費端點、僅供試用、勿送個人或機密資料；未收錄之 `tidepool-alpha-free` 與已收錄（1.0.127，殿後）之 `iceman-free`、`seaglass-alpha-free` 載明免費期間資料保留並用於改進模型——敏感內容派工前先查該模型的政策（要自行收錄免費模型者，**先讀官方〈Privacy〉再決定可送之提示詞**，見「條目表」）。若型錄或實跑出問題，應明確回報，不可靜默切換成其他模型。

需要換模型時，同供應商的其他免費條目都有套件之實測紀錄（見「條目表」；1.0.54 起型錄上的免費模型曾全數收為條目，但 2026-11-07 `opencode models opencode --refresh` 列了 11 個免費模型、條目表只收 8 個，另 3 個未收：`crouton-alpha-free`〔曾另以 Go 路徑收為 `ocgo:` 版，2026-11-10 下架後 1.0.85 已移除〕、`iceman-free`、`inkling-2-small-free`）。**2026-11-24 重新盤點（`w-dispatch-ai` 1.0.112；套件以 opencode 1.19.5 `opencode models opencode --refresh --verbose` 查得，本技能未重跑）**：清單列 10 個免費模型、單價皆 0，條目表原有 7 個 `oc:opencode/*` 皆仍在（無下架）；新收 `hy4-flash-free`，**未收** `tidepool-alpha-free` 與 `iceman-free`（官方〈Privacy〉載明免費期間資料保留並用於改進模型；缺脈絡長度等實測項）；先前紀錄之未收者 `inkling-2-small-free`、`longcat-2.5-free` 已不在清單。型錄上新出現、條目表還沒有的，改用前先照「型錄驗證」查 `status`／`toolcall`／`variants`，再實跑一次；清單見 [references/opencode-flags.md](references/opencode-flags.md)。**2026-11-30 再盤點（`w-dispatch-ai` 1.0.127；套件以 opencode 1.19.6 `opencode models opencode --refresh --verbose` 查得，本技能未重跑）**：清單列 11 個免費模型、單價皆 0，與 Console〈Models〉Free 截圖一致，11 個各實跑 1 次：原有 8 個 `oc:opencode/*` 皆成交（4.0～7.1 秒）而維持；**新收 `iceman-free`（2026-11-06）、`seaglass-alpha-free`（release 2026-11-26）**，置於 nemotron 兩條之後殿後，官方〈Privacy〉載明二者與 `tidepool-alpha-free` 皆「免費期間所收資料保留並用於改進模型」（見「條目表」之隱私標註）；`tidepool-alpha-free` 失敗（72.2 秒後離開碼 1，`Upstream request failed: Model is unavailable.`，CLI 自行重試約 70 秒；匿名 `GET /zen/v1/models` 亦不列此 id）而**不收**；`oc:opencode/*` 8 → 10、`oc:` 9 → 11。

**走遞補鏈時，這個預設模型在條目表內已有現成條目**：`oc:opencode/deepseek-v4.1-flash-free`（見「條目表」一節），且已是匿名。但該條目**自帶唯讀鎖**、**variant 是 `high` 不是 `max`**——要 `max` 得自己覆寫 `extraArgs`，要寫檔得放開 `config.permission`，兩者都不會自動跟著本節的必要預設值走。

### 不可再用的舊預設值

| 舊預設 | 失效長相 |
|---|---|
| `opencode/muse-spark-1.3-contributor-free` ＋ `--variant xhigh` | 2026-10-18 查核時已不在 opencode 1.19.3 之型錄，呼叫即敗；套件 1.0.53 移除條目（官方文件改列付費之 `muse-spark-1.3`，無替代之免費 muse）。同系 `muse-spark-1.2-contributor-free` 更早於 2026-09-30 起回 `UnknownError` |
| `nvidia/deepseek-ai/deepseek-v4-flash` | 2026-09-08 實跑回 HTTP 410 `Gone`，`detail` 為 has reached its end of life on 2026-08-07；同供應商的 `deepseek-v4-pro` 相同，dated 快照 `deepseek-v4-flash-0731`、`deepseek-v4-pro-0813` 則回 403 `Authorization failed` |

兩次失效的方向相反：nvidia 那次**型錄仍照常列出這四個 ID**（同日 `opencode models nvidia --refresh`），供應商卻已停服；muse-spark 這次則是型錄先拿掉。型錄查得到不等於還在服務、型錄查不到則一定不能用——所以「型錄驗證」一節要求查型錄之外還要實跑。

（2026-10-18 至 10-19 的預設 `opencode/beam-free` ＋ `max` 仍然可用，只是依使用者指示改由 deepseek 擔任預設，所以不列在上表。）

## 認證與單次程序注入

預設模型以匿名取用 OpenCode 自家供應商的免費模型，不需登入。要用付費模型或改走自己的帳號時，`opencode auth login` 完成一次即可；`opencode auth list` 可查已存的憑證。

**可用模型＝已認證／已設定之供應商的模型，其餘等於不存在。** 2026-09-08 實測本機（已認證 `cline`、`nvidia`，加上內建 `opencode`）：`opencode models` 共 111 項、只涵蓋這三家；查一個沒設定的供應商回 `Error: Provider not found: <名稱>`，硬用 `-m <該供應商>/<模型>` 派工則回 `UnknownError`（伺服器錯誤）而不是清楚的「未認證」。看到這兩種錯誤，先查供應商有沒有設定，別懷疑模型名稱拼錯。

**還有第三種錯誤長相：`Model is disabled`（401）**——那是**金鑰所屬工作區沒開這個模型**，不是模型不存在、也不是金鑰無效。同一批金鑰換一把就可能通（不同工作區設定不同），正解是到該工作區把模型開起來。注意 opencode 自家的免費模型在「不登入」時反而可用（見「免費模型走匿名」），所以注入金鑰不一定比較保險——套件的 opencode 自家條目（`oc:opencode/*`，1.0.54 為 10 條、1.0.60 起 8 條、1.0.102 移除 glm 後 7 條、1.0.112 新增 hy4 後 8 條、1.0.127 新增 iceman、seaglass 後 10 條）正是為此全部改走匿名；**唯一相反的是 `ocgo:` Go 條目：Go 是訂閱制，必須帶已訂閱之金鑰、不能匿名**（見「OpenCode Go」）。

要用第三方供應商時，可沿用已儲存的憑證，或只為這次子程序注入金鑰：

```javascript
await wda.dispatchOpencode(prompt, {
    model: 'nvidia/<以 opencode models nvidia --verbose 查到的模型>',
    provider: 'nvidia',
    key: process.env.NVIDIA_API_KEY,
});
```

`key` 與 `provider` 都必須是非空字串。轉接器不會把兩者寫入磁碟，而是為子程序建立 `OPENCODE_AUTH_CONTENT`。不可印出金鑰，也不可把金鑰放進提示詞。**`key` 有效而 `provider` 給了非空字串以外之定義值（數字、布林、物件、陣列、`String` 包裝物件、已撤銷之 `Proxy` 等）回 `params`**（1.0.109 起；修前 `provider` 無效即不注入 `OPENCODE_AUTH_CONTENT`，`key` 被悄悄捨棄而改用 `auth.json` 既有登入，計費路徑與所指定之金鑰不同）；`provider` 未給（`undefined`／`null`）或 `''`、`provider` 無效而未給 `key` 者維持現狀（不拒絕、不注入）。`key` 本身給了而無效亦回 `params`（1.0.105 起）。

若使用 OpenCode 未內建的供應商（`opencode models <名稱>` 回 `Provider not found` 者），還須透過 `config` 傳入物件或 JSON 字串，內含該供應商的 base URL、模型與憑證來源；轉接器會將其序列化為該子程序的 `OPENCODE_CONFIG_CONTENT`。供應商、模型、base URL 與憑證必須互相對應，缺一就會以上述 `UnknownError` 收場。

## 第三方供應商：型錄查不到 ≠ 不能用

`opencode models` 只列得出 CLI 已認證或已設定的供應商，但 `config` 注入是**當次程序**生效的，所以型錄查不到的供應商照樣派得動。**`Provider not found` 只代表沒註冊在 CLI 端，不是「這個模型不能用」的結論**——要判斷能不能用，看的是有沒有 provider 定義與金鑰。

## 條目表：`providers.mjs` 的 21 個 opencode 條目（`oc:` 11 條＋`ocgo:` 10 條）

`w-dispatch-ai` 自帶一份實測可用的條目表 `w-dispatch-ai/src/providers.mjs`，直接引用即可，不必自己重試一遍。**它是本技能所有模型資訊的上游**，與本技能不一致時以它為準。截至 1.0.127 全表 43 條（1.0.108 為 35 條，1.0.112 為 36 條；1.0.127 比 1.0.112 多 7 條：`oc:opencode/iceman-free`、`oc:opencode/seaglass-alpha-free`、`ocgo:opencode-go/hungerg-free`、`ocgo:opencode-go/hy4-flash-free`、`agy:gemini-4-neon-high`、`agy:gemini-4-carbon-high`、`codex:gpt-6.2-sol`；2026-11-30 以套件 `providers.mjs` 實計），其中 `kind: 'opencode'` 者 21 條：`oc:` 11 條在下表（依表內順序，即全取時的遞補優先序；各條之 `model` 即 id 去掉 `oc:` 前綴；刪除線者為已移除之條目，留作 `missing` 之對照），`ocgo:` 10 條接在 `oc:opencode/*` 之後，見下方「OpenCode Go」一節。免費條目會逐日漂移，組鏈或評比前先以 `wda.filterOpencodeFree(providers)` 對一次（1.0.60 起，見 references/opencode-flags.md）：

| 條目 id | 取用方式 | 自帶 variant | 備註（條目註解之實測紀錄） |
|---|---|---|---|
| `oc:agnes-ai/agnes-3.0-flash` | 金鑰 `AGNES_KEYS` | 無檔位 | 第三方，baseURL `https://apihub.agnes-ai.com/v1`。1.0.25 由 `agnes-2.5-flash` 改名（官方 2026-09-11 發布 3.0；五題探測 3.0 答對推理題而 2.5 答錯、總耗時 41s 對 281s），REST 版 `agnes:agnes-3.0-flash` 同步改名 |
| ~~`oc:poolside/poolside/laguna-s-2.1`~~ | — | — | **已移除（w-dispatch-ai 1.0.108）**：2026-11-21 以兩把金鑰實測，Poolside 官方端點 `/models` 仍列 `laguna-s-2.1`、`laguna-xs-2.1`，但請求一律 HTTP 400「Model version … is deactivated. It needs to be activated before running predictions」，使用端 11-01 已見同一現象；REST 版 `poolside:laguna-s-2.1` 同時移除。指定此 id 會落入 `missing` |
| `oc:opencode/big-pickle` | **匿名**（`useStoredAuth: false`） | 無檔位 | id 不帶 `-free` 後綴但官方〈Pricing〉列為 Free，屬限時免費之 stealth 模型。2026-09-22 匿名 CLI 實測 7.1s。**官方〈Privacy〉載明免費期間所收資料可能用於改進模型**，敏感內容勿走此條。1.0.53 起為全取鏈中第一條 opencode 免費條目 |
| `oc:opencode/mimo-v2.6-flash-free` | **匿名** | 無檔位 | 2026-09-22 匿名 CLI 實測 7.0s |
| `oc:opencode/beam-free` | **匿名** | `high` | 2026-10-18 收錄，context 1M、僅文字輸入。匿名 CLI 實測（variant high）簡答 4.9s、推理題 4.4s 答對、讀相對路徑 6.3s 正確、要求寫檔被唯讀鎖擋下（**回空字串而 `ok: true`**）。2026-10-18 至 10-19 曾是本技能的預設模型 |
| `oc:opencode/deepseek-v4.1-flash-free` | **匿名** | `high` | **即本技能必要預設模型**；2026-10-18 收錄；context 型錄 200K（伺服器實收約 239K，本機約 168K 起自動壓縮，見〈必要預設值〉）、輸出上限 32,000、可輸入圖片，檔位 `low`／`high`／`max`。實測簡答 6.9s、推理題 6.5s 答對、讀檔 8.6s 正確、寫檔被擋（同樣回空字串而 `ok: true`） |
| `oc:opencode/hy4-flash-free` | **匿名** | `high` | **1.0.112 新增（2026-11-24 收錄）**，置於 deepseek 之後、flint 之前（官方載明供應商零保留且不以資料訓練者在前）。官方〈Zen〉Free models 與 Privacy 段載明「供應商零保留、不以資料訓練」，無地區限制字樣；CLI 型錄 release 2026-11-16、推理、context 1,048,576（1M）、輸出上限 65,536、可輸入文字與圖片，檔位 `none`／`high`。匿名 CLI 實測（opencode 1.19.5、variant high、唯讀鎖，皆經 `dispatchOpencode`）簡答 11.7s（回「完成」）、推理題 8.8s 答對、讀相對路徑 24.2s 正確（Glob＋Read）、**寫檔金絲雀 21.0s 被唯讀鎖擋下未落地，轉接器回 `ok: false`、`errorType: 'denied'`**（bash 之 `ask` 被自動拒絕，見〈`ask` 被自動拒絕…〉；本表其餘條目之「回空字串而 `ok: true`」為 1.0.109 判別 `ask` 被拒之前之實測形狀、其後未重跑，見〈權限不足是 exit 0 的假成功〉）；脈絡長度：針在乾草堆 278,235 與 950,292 token 皆答對（後者為型錄上限之 90.6%；未二分逼近確切上限，條目不覆寫 `limit`）。**無 `zen:` REST 版**：同日匿名 REST 回 429 `FreeUsageLimitError`（已收錄之 big-pickle 對照組同） |
| ~~`oc:opencode/glm-5.3-flash-free`~~ | — | — | **已移除（w-dispatch-ai 1.0.102）**：2026-11-18 自 opencode 型錄下架（當日 `opencode models opencode --refresh` 無此條，連網守門 `api-providersOpencodeFree` 抓到）。原紀錄：2026-10-18 收錄、上游不穩（10 次中 4 次約 80 秒後失敗）。指定此 id 會落入 `missing` |
| `oc:opencode/flint-40b-free` | **匿名** | `high` | 2026-10-30 收錄（1.0.60）；context 262,144、輸出上限 65,536、僅文字輸入，檔位 `low`→`max`。匿名 CLI 實測簡答 5.1～6.2s、推理題 9.5s 答對、讀相對路徑 24.8s 正確、寫檔金絲雀 12.8s（被唯讀鎖擋下，回空字串而 `ok: true`）；high 與 low 之推理 token 皆 0，未見檔位差異。無 `zen:` REST 版 |
| `oc:opencode/nemotron-3.5-lightning-free` | **匿名** | 無檔位 | 2026-10-19 收錄（1.0.54）；context 262,144、僅文字輸入。實測簡答 29.1s、推理題 6.7s、讀檔 10.4s、寫檔金絲雀 91.8s。NVIDIA 免費端點、僅供試用，**勿送個人或機密資料**；額度少且偏慢，故 nemotron 排在 opencode 免費條目之末 |
| `oc:opencode/nemotron-3.5-super-vl-free` | **匿名** | `high` | 同上一批收錄；context 1M、可輸入圖片，檔位 `none`→`xhigh`（沒有 `max`）。實測（variant high）簡答 8.3s、推理題 10.1s、讀檔 9.1s、寫檔金絲雀 14.1s |
| `oc:opencode/iceman-free` | **匿名** | 無檔位 | **2026-11-30 收錄（1.0.127 之表內已有），殿後**。官方〈Privacy〉載明「免費期間所收資料保留並用於改進模型」（非零保留），**敏感內容、個人資料、專案程式碼勿走此條**；CLI 型錄 release 2026-11-06、推理、context 262,144、型錄輸出上限 131,072、僅文字輸入，條目帶 `outputTokenMax: 32000`（維持 CLI 原預設以保輸入餘裕，理由同 flint）。匿名 CLI 實測（opencode 1.19.6、唯讀鎖）簡答 4.3s 回 `OK`、推理題 8.9s 答對（47）、read 相對路徑 13.3s 正確、**寫檔金絲雀 7.5s 被唯讀鎖擋下未落地，`ok: false`、`errorType: 'denied'`（`deniedRule: bash (ls)`）**；REST 對照與脈絡長度未測（同名之 Go 路徑另為 `ocgo:opencode-go/iceman-contributor-free`，是不同供應商與額度池） |
| `oc:opencode/seaglass-alpha-free` | **匿名** | `high` | **2026-11-30 收錄（1.0.127 之表內已有），殿後**。官方載明限時免費之 stealth 模型，〈Privacy〉同上（資料保留並用於改進模型，**敏感內容勿走**）；CLI 型錄 release 2026-11-26、推理、context 1,048,576（1M）、輸出上限 131,072、僅文字輸入，檔位 `minimal`～`max`（有 `high` 故帶 `--variant high`），不另設 `outputTokenMax`。匿名 CLI 實測（variant high）簡答 6.1s 回 `OK`、推理題 9.4s 答對（47）、read 9.3s 正確、**寫檔金絲雀 13.1s 被擋下未落地，`errorType: 'denied'`（`deniedRule: bash (ls, printf 'OK')`）**；REST 對照與脈絡長度未測 |

**免費池之收錄與未收（2026-11-24 盤點，`w-dispatch-ai` 1.0.112；實測由套件側完成，本技能未重跑；2026-11-30 更新：其後 `iceman-free` 已補測並收錄、`seaglass-alpha-free` 新收，`tidepool-alpha-free` 仍不收，見上表與〈必要預設值〉之 2026-11-30 再盤點，下列②為 1.0.112 當時之紀錄）**：①收 `hy4-flash-free`（上表）。②**（1.0.112 當時）未收 `tidepool-alpha-free`（release 2026-11-18）與 `iceman-free`（2026-11-06）**：官方〈Privacy〉載明二者「During its free period, collected data is retained and used to improve the model」（資料保留並用於改進模型，非零保留）；套件不對可能以資料訓練者送大脈絡之針在乾草堆，收錄所需之「脈絡長度」缺項故不收（iceman 只送過簡答類提示，推理題、read、寫檔金絲雀亦缺）。`pick` 指名 `oc:opencode/tidepool-alpha-free`、`oc:opencode/iceman-free` 者落入 `missing`（1.0.127 起 `iceman-free` 不再落入 `missing`，`tidepool-alpha-free` 仍是）。若日後收錄須殿後（置於 nemotron 兩條之後）並於條目註解標隱私（`iceman-free`、`seaglass-alpha-free` 即照此辦理）。③**收錄前先讀官方〈Privacy〉，再決定可送之提示詞**：tidepool 於得知其 Privacy 之前已送出四項無害之固定短提示詞（簡答 7.5s、推理題 6.9s 答對、read 17.9s 正確、寫檔金絲雀 29.4s 被擋下未落地）；確定會以資料訓練者只送無害之短回覆類提示，不送大脈絡或敏感內容。使用端以 `extraProviders` 自行收錄免費模型時同此順序。④`deepseek-v4.1-flash-free` 之 CLI 型錄 release_date 現為 2026-10-17（先前記 2026-09-10），context 200,000、輸出 32,000 不變（僅記錄）。

**十個 `oc:opencode/*` 自家條目一律匿名取用**（`useStoredAuth: false`、不帶 `envVar`），這是 2026-09-18 起的政策性改動，理由見下節。第三方條目（現只剩 agnes 一條；poolside 已於 1.0.108 移除）仍走金鑰；`ocgo:` Go 條目同樣走金鑰且**不匿名**（`envVar: 'OPENCODE_GO_KEYS'`）。

**條目自帶的 variant 是 `high`，不是本技能必要預設值的 `max`**：套件 2026-09-30 起把各家條目的思考強度統一設為 `high`，opencode 側即 `extraArgs: ['--variant','high']`。但**只有實際有檔位的模型才帶**——`big-pickle`、`mimo`、`nemotron-3.5-lightning`、`iceman-free` 沒有檔位，第三方自訂 provider 亦無，那些條目就不帶（Go 條目中 `mimo-v2.6-flash`、`hungerg-free`、`iceman-contributor-free` 同理）。**opencode 條目中唯一不為 `high` 的是 `ocgo:opencode-go/qwen3.8-flash`，取 `xhigh`**（CLI 型錄該模型只有 low／medium／xhigh，沒有 `high`）。照抄條目只有 high；要本技能的 `max` 得自己覆寫，且**覆寫 `extraArgs` 時要把原本的 variant 一併帶回**。

**條目換得很快，照抄舊 id 會落入 `missing`**：1.0.34 移除 `deepseek-v4-flash-free` 與 `union-alpha`、換上 `big-pickle` 與 `mimo-v2.6-flash-free`；1.0.40 加 `space-bunny-free`；1.0.42 至 1.0.54 之增刪見本技能開頭。已移除之 id 做 `pick` 時，`hints` 只是字串最接近者，**不保證是同模型的替代**：`space-bunny-free` 的 `oc:` 與 `zen:` 兩個 id 都已移除，其後繼 `oc:opencode/minimax-m3.1-flash-free` 亦已於 1.0.60 移除，現無替代模型；muse-spark-1.3、fledge、ling、cat-jam、step-5 亦無替代模型。全表由 20 條（1.0.26）縮到 15 條（1.0.34，zen REST 系大量退場，見免費層閘門），其後 17 條（1.0.40）、22 條（1.0.50）、21 條（1.0.53）、24 條（1.0.54）、29 條（1.0.60；opencode 條目由 12 減為 10：移除 `minimax-m3.1-flash-free`、`longcat-2.5-preview-free`、`nemotron-3-ultra-free`〔已自型錄消失、呼叫回 `UnknownError`〕，新增 `flint-40b-free`）、37 條（1.0.72；新增 8 條 `ocgo:`，既有 29 條逐欄不變，opencode 條目由 10 增為 18）、38 條（1.0.78；新增 `ocgo:opencode-go/crouton-alpha-free` 1 條，`oc:`／`zen:` 與既有 8 條 `ocgo:` 之內容與順序不變，opencode 條目由 18 增為 19；1.0.79、1.0.80 條目未動）、37 條（1.0.85；移除 2026-11-10 自官方 Go 型錄下架之 `ocgo:opencode-go/crouton-alpha-free`，其餘條目之內容與順序不變，opencode 條目由 19 減為 18）、35 條（1.0.108；移除 Poolside 之 `oc:` 與 REST 各一條，其餘條目之內容與順序不變）、36 條（1.0.112；新增 `oc:opencode/hy4-flash-free` 1 條，其餘 opencode 條目之 id、內容與順序零改動；另 5 個 agy 條目各增 `readOnly: true`，見 dispatch-antigravity 技能）、43 條（1.0.127；比 1.0.112 多 `oc:opencode/iceman-free`、`oc:opencode/seaglass-alpha-free`、`ocgo:opencode-go/hungerg-free`、`ocgo:opencode-go/hy4-flash-free`，opencode 條目由 17 增為 21，另增 agy 2 條與 codex 1 條，既有條目之 id、欄位與相對次序零改動）。`minimax-m3.1-flash-free`、Poolside laguna 下架後無替代模型。

**供應商之模型清單仍列，不等於可用**：Poolside 之 `/models` 在模型停用後仍列出兩個 laguna，實際請求卻一律 HTTP 400（w-dispatch-ai 1.0.108，帳本 R-PROVIDERS-1）。判斷某條目能不能用，一律以實際送一次請求為準，不看清單。

**條目會下架（免費、限時免費之 Go 條目、供應商停用）——下架依據與動作屬套件維護方，使用端只需知道後果**：套件有連網守門（`api-providersOpencodeFree`、`api-providersOpencodeGo`；供應商層另有帳本 R-PROVIDERS-1）在條目與官方型錄不一致時轉紅，維護方依帳本（R-OCFREE-2、R-OCGO-1、R-PROVIDERS-1）重查 `opencode models opencode --refresh`、官方 Go 型錄、Console 型錄與官方 Go 頁，並以「依條目呼叫之失敗形狀」確認後才下架，**不以名稱推測改名、不放寬守門**。使用端遇到的後果是 `pick` 指名之 id 落入 `missing`（見「展開條目」）、全取鏈變短；寫死 id 前先對安裝版核一次。

**第三方自訂 provider 之 `model` 可以是三段**：供應商名＋本身含斜線之模型 id（原例為已移除之 Poolside `poolside/poolside/laguna-s-2.1`），不是寫錯。

**全取條目表時會混進非文字生成的條目**：kind `api-typesafe-systemone`（決策模型，輸入是待評估狀態、輸出是型別化答案，呼叫時必須另給 `questions`）至 1.0.80 仍為 2 條（`typesafe:jev-latest`、`zen:jev-1.13-free`；後者之 `baseURL` 於 1.0.46 之後改為 `https://opencode.ai/inference/v1`，**1.0.71 起為 `https://opencode.ai/inference/systemone/v1`**——2026-11-03 對齊官方〈Models〉頁端點欄 `…/inference/systemone/v1/systemone`；舊路徑同日仍通，但官方文件已不列，條目不留舊路徑，自行以舊網址組同類條目者請改新 `baseURL`）。它的輸出形狀與文字生成完全不同，**不可與文字生成條目混在同一條遞補鏈**；全取時它會因缺 `questions` 以 `params` 錯誤在 0ms 失敗後換下一家，不影響其他家，但要它就得用 `pick` 單獨取出。

### Console（原 Zen）免費層閘門：REST 直呼免費模型一律 403，只能走 CLI

**命名**：OpenCode Zen 已改稱 **OpenCode Console**（2026-11-03 查證：官方文件移至 `opencode.ai/v2/docs/console/…`〔`api/inference`、`models`、`api`、`harnesses`、`budgets`〕，舊網址 `opencode.ai/zen`、`/docs/zen/` 皆 302 轉 Console 頁，不再當來源）。API 基底為 `https://opencode.ai/inference`，其後依模型家族分流（`/openai/v1/chat/completions`、`/openai/v1/responses`、`/anthropic/v1/messages`、`/google/v1beta/models/<model>:generateContent`、`/systemone/v1/systemone`），不再是單一的 `…/inference/v1` 或更早的 `…/zen/v1`；唯模型清單仍是 `…/inference/v1/models`（匿名可查，隨金鑰所屬工作區縮減）。**條目 id 的 `zen:` 前綴不改**（id 是 `pick`、遞補游標與冷卻狀態的鍵）；以下沿用 Zen 稱呼的實測紀錄皆為改名前所做。

**2026-09-17 起**，OpenCode 對免費層加了反濫用政策（維護者於 issue #49580 明示：免費層只准在 opencode 本體內使用，付費模型不受限）。症狀是 HTTP 403 `FreeTierError`，訊息為 `OpenCode's free tier can only be used from within OpenCode`。

套件於 2026-09-18 以矩陣實測（opencode 1.18.31）定出三條判準：

| 路徑 | 結果 |
|---|---|
| REST 直呼（任何金鑰）之 `/chat/completions` 與 `/responses` | 免費模型**一律 403** → 該類 `zen:` 條目自此為政策性失效，故大量退場 |
| opencode CLI（匿名或帶金鑰） | **通過**——但注入的設定若把 bash 工具 deny 掉，即被判定非 opencode 而 403 |
| 帶金鑰時 | 另受該金鑰所屬工作區之模型開關影響（實測第 1 把金鑰對免費模型回 `Model access is disabled` 且耗 76s；此字樣共有三種成因，第三種見「OpenCode Go」之〈`Model access is disabled` 之三種成因〉） |

閘門的指紋之一是**請求的工具清單是否含 bash**，之二是 User-Agent 的版本字串（非正式版 build 會被拒）。例外：`/systemone` 端點的決策模型不受此閘門（2026-09-22 實測帶金鑰或匿名皆 200），所以那條 REST 條目仍然可用。

**所以 REST 側的失敗不能一律當成「模型壞了」，成因不同、處置完全不同**（前兩列為 2026-09 的矩陣實測，後三列為 2026-11-03 對 Console 官方文件與本機的查證）：

| REST 失敗長相 | 真正的成因 | 處置 |
|---|---|---|
| HTTP 500 | **端點型別錯配**：Console 的端點依模型家族而異，例如已下架的 muse-spark 系走 `/responses` 不走 `/chat/completions`（回 500 而非 404，極易被誤判成暫時故障而反覆重試） | 改用對的 kind，或改走 `oc:` 版 |
| HTTP 403 `FreeTierError` | **政策性阻擋**：免費層只開放 opencode 客戶端（官方 Console 文件現已載明同一政策：免費對話模型離開 OpenCode 一律 403，即使帶金鑰） | **只能收 `oc:` 版**，再等再試也不會通 |
| HTTP 429 `FreeUsageLimitError`（`Free usage limit reached…subscribe to OpenCode Go`） | **該免費模型之免費額度用盡**，與金鑰無關；**額度逐模型計，不是整個免費層共用一池**（2026-11-07 提出端實測：同日某免費模型經 CLI 回報當日額度用盡後，另一個免費模型 `deepseek-v4.1-flash-free` 經 CLI 連續 32 回皆成交）。同一模型的 CLI 與 REST 共用該模型之額度（2026-11-03 實測：匿名與兩把金鑰直呼 `mimo-v2.6-flash-free` 皆 0.3～0.7s 回此錯；同時段 CLI 匿名呼叫三個免費模型皆逾時並見同字樣，與逐模型計並不衝突——當時各模型各自皆已用盡）。同日 REST 免費對話模型是**先遇此 429 而非 403**，兩者並存時的先後次序未驗證；何時恢復官方無說明、未驗證 | 只代表**該模型當日額度用盡**：改走同一模型的 `oc:` 版無濟於事，但**換其他免費條目（`oc:opencode/*`）仍可能可用**，呼叫端在免費層宜依角色列多家、不要只押一家；全部免費條目都見此字樣才視為免費層暫不可用，此時遞補層換付費或 Go 條目（`ocgo:`，免費模型額度用盡時 Go 路徑照常，見「OpenCode Go」）。**`w-dispatch-ai` 1.0.95 起套件自動處置**：`dispatchOpencode` 自動加 `--print-logs --log-level ERROR`（呼叫端已帶者不重複），主要請求（非 `agent=title`）之此錯誤列一出現即樹狀終止 CLI，數秒內回 `errorType: 'quota'`、`failureKind: 'no-credit'`，遞補層以額度冷卻整組跳過改派；呼叫端只判 `errorType`，不必自讀 stderr、自行終止（`stopOnLimit: false` 可退回舊行為）。1.0.94 以前此字樣出現後 `run` 不結束、只到逾時 |
| HTTP 429 `Upstream request failed: Policy budget exceeded` | **預算用盡**（Console 的預算功能，非限流）；免費模型與 Go 額度內的用量不計預算 | 等預算重置或管理者調高；換成屬於另一預算的金鑰可能可通（未實測） |
| HTTP 400 `MissingSessionID` | 打 Go 基底（`/inference/go/…`）**未帶 `x-opencode-session` 標頭**，先於金鑰檢查即回（以假金鑰實測） | 本目錄不收 REST 類 Go 條目；自行打 REST 須經 `opt.headers` 帶標頭並自負其責（見「OpenCode Go」） |

### OpenCode Go（月費訂閱）：`ocgo:` 10 條，須金鑰、不匿名

1.0.72 起套件收了 8 條 CLI 類 Go 條目、1.0.78 增為 9 條、1.0.85 減回 8 條（`ocgo:opencode-go/<id>`；`crouton-alpha-free` 於 2026-11-10 自官方 Go 型錄下架，依套件帳本 R-OCGO-1 自目錄移除——限時免費模型會下架之首例）、1.0.127 增為 10 條（新增免費期之 `hungerg-free` 與 `hy4-flash-free`，置於 `mimo-v2.6-flash` 之後、會訓練之 `iceman-contributor-free` 之前；2026-11-30 以已訂閱之金鑰對 Go 全數實測，見下表）。Go 是 OpenCode 的月費訂閱（Go／Go Plus／Go Teams 三種方案；以美元月額計，**每個模型的月額各異且隨方案而異**，5 小時視窗＝月額 20%、週 50%、月 100%），與免費池、按量餘額是**不同的額度池**。

- **provider 分流**：同一把工作區金鑰（前綴 `oc_sk_`）對應兩個 provider：model `opencode/<id>`（provider `opencode`）走免費池或按量餘額，model `opencode-go/<id>`（provider `opencode-go`）走 Go 額度。條目即 `provider: 'opencode-go'` ＋ `model: 'opencode-go/<id>'`，轉接器以 `provider` 為鍵注入 `OPENCODE_AUTH_CONTENT`，**轉接器本身不必改**；key／provider／model 仍須同一組。付費或 Go 專屬 id 誤用 `opencode/` 前綴會回 `Model access is disabled`（提出端自述）。
- **金鑰變數是 `OPENCODE_GO_KEYS`，不沿用 `OPENCODE_KEYS`，且不匿名**：Go 訂閱綁工作區。本機同一份 `OPENCODE_KEYS` 的兩把金鑰，第 1 把已訂閱、第 2 把未訂閱；未訂閱的金鑰打 Go 模型（連免費期的 `beam-free` 也一樣）要 **77.2s** 後才以 `An active OpenCode Go subscription is required to use Go models.` 失敗（`errorType: 'exec'`，1 次實測），沿用會讓全取遞補對每把未訂閱的金鑰空耗約 77 秒。所以 `.env` 的 `OPENCODE_GO_KEYS` **只放已訂閱 Go 的金鑰**；缺變數時 10 條自動列入 `skipped`（opt-in，不影響既有使用端；未設 `OPENCODE_GO_KEYS` 者內建 providers 為 33 條），有設時全取遞補鏈多 10 條（建議仍以 `pick` 自選）。查某把金鑰是否已訂閱：`opencodeGoUsage({ key })`（見「額度查詢」）。

| 條目 id（`ocgo:opencode-go/…`） | 自帶 variant | 資料政策（官方〈Privacy〉） | 實測狀態（2026-11-03，opencode 1.19.5；2026-11-30 以已訂閱且未到頂之金鑰重驗，opencode 1.19.6） |
|---|---|---|---|
| `beam-free` | `high` | 不訓練、保留 30 天、**限地區**（不可用地區含中國〔含港澳〕、俄羅斯、伊朗、北韓等，完整清單見套件檔頭） | **〔本機實測〕**：簡答 5.5s／6.1s、推理題 4.9s 答對、read 6.0s 正確、寫檔被唯讀鎖擋下；約 84.5 萬 token 針在乾草堆答對（未逼近型錄 1,048,576，故不寫「完整 1M」）；官方標 Free（限時）、Unlimited，用量三視窗前後不變；**2026-11-30 重驗**：簡答 7.0s 成交，另在月視窗已到頂之金鑰上以 `quotaGate: false` 呼叫 6.9s 成功（見下〈`quotaGate` 擋的是整把金鑰〉） |
| ~~`crouton-alpha-free`~~（1.0.78 新增；**1.0.85 已移除**：2026-11-10 官方 Go 型錄下架，以下為下架前之紀錄） | `high` | 不訓練、保留 30 天、**限地區**（官方不可用地區含歐盟、中國〔含港澳〕、俄羅斯、伊朗、北韓等，完整清單見套件該條目註解） | **〔本機實測〕**（套件 2026-11-07，opencode 1.19.5，variant high）：簡答 25.3s、推理題 25.2s 答對、read 12.2s 正確、寫檔被唯讀鎖擋下（**回空字串而 `ok: true`**）；官方標 Free（限時）、三方案皆 Unlimited（不計額度），用量三視窗前後不變。**脈絡長度未測**，不得假設等於型錄的 1,048,576；**`--variant high` 的實效未證**（本機同題不帶／minimal／high／max 各跑 1 次，最後一步 reasoning tokens 皆為 0、耗時不隨檔位單調）。限時免費，會下架；**本機 opencode 型錄快取舊時不認此模型**（依條目呼叫 1.6～3.5 秒即 `Exit code 1`），須先 `opencode models opencode-go --refresh` |
| `deepseek-v4.1-flash` | `high` | 不訓練、保留 0 天（零保留協議逐月續約，官方載至 2026-11-30）；須工作區 Regions 選 Global | 〔提出端〕簡答 7.2s；**〔本機實測，2026-11-30〕**簡答 6.1s、推理題 7.1s 答對（47）、read 12.2s 原文正確（中文原樣）、寫檔金絲雀 6.3s 被唯讀鎖擋下（`errorType: 'denied'`、`deniedTool: 'bash'`，檔未落地）。脈絡：型錄 `limit.context` 1,000,000、`limit.output` 384,000（公開 Go 型錄 2026-11-30，與條目註解相符），條目不帶 `outputTokenMax` 故單次輸出實效 128,000（要更長者以 `patch` 覆寫）；**實際可用脈絡未測**，同名免費版只到約 239K，不假設為型錄的 1M。**計價：平日 UTC 01–04、06–10 時 ×2**（UTC+8 09–12、14–18 時；型錄實查只有 `deepseek-v4.1-flash` 與 `deepseek-v4-pro` 帶此倍率，後者未收），大量或長任務避開。以 `pick`＋`patch` 指名本條之用法見下〈以 `pick`＋`patch` 指定特定條目〉 |
| `minimax-m3.1-flash` | `high` | 不訓練、保留 0 天 | 〔提出端〕簡答 8.7s；**〔本機 2026-11-30〕簡答 5.4s 即失敗（`Model access is disabled`，見下〈`Model access is disabled` 之三種成因〉第③種），條目保留**。月額最低（5 小時視窗僅 $4），密集使用最先到頂 |
| `qwen3.8-flash` | **`xhigh`** | 不訓練、保留 0 天 | 〔提出端〕簡答 9.1s；**〔本機 2026-11-30〕簡答 4.8s 即失敗（同上，第③種）** |
| `glm-5.3-flash` | `high` | 不訓練、保留 0 天 | **〔本機實測〕**：36.7s 成功（rolling 用量 10%→11%，但同工作區他人同時使用，無法歸因於這 1 次，故「用量計入」未證）；2026-11-30 簡答 5.0s 成功；〔提出端〕簡答 9.5s，另報跑提煉流程時逾時，呼叫端宜給足 `timeoutMs`。**付費條目本機仍只有簡答實測**（推理、read、寫檔金絲雀未做） |
| `mimo-v2.6-flash` | 無檔位 | 不訓練、保留 0 天 | 〔提出端〕簡答 14.8s（各條最慢）；**〔本機 2026-11-30〕簡答 4.3s 即失敗（同上，第③種）** |
| `hungerg-free`（1.0.127 新增） | 無檔位 | **不以資料訓練**（官方：No data training）；保留天數官方未列 | **〔本機實測，2026-11-30〕**簡答 5.0s、推理題 6.8s 答對、read 16.3s 正確、寫檔金絲雀被擋（`denied`）；官方標免費期（型錄 `monthly_usage` 為 null，**是否 Unlimited 未核實**）；脈絡長度未測 |
| `hy4-flash-free`（1.0.127 新增） | `high` | 不以資料訓練、保留 0 天 | **〔本機實測，2026-11-30〕**簡答 7.7s、推理題 5.3s 答對、read 11.4s 正確、寫檔金絲雀被擋（`denied`）；免費期（同上，是否 Unlimited 未核實）；脈絡長度未測。與 Console 方案之 `oc:opencode/hy4-flash-free` 同模型而路徑與額度池不同 |
| `iceman-contributor-free` | 無檔位 | **以請求資料訓練、非零保留**；須開訓練開關；**敏感內容勿走** | **〔本機實測〕**：簡答 6.5s、推理題 8.0s 答對、read 12.0s 正確、寫檔被擋；約 18.9 萬 token 答對、輸入約 23.6 萬加 opencode 預留的 32,000 completion 超過伺服器上限 262,139 而被拒，長提示詞宜控制在約 18 萬 token 以下；2026-11-30 簡答 6.7s 成交 |
| `muse-spark-1.3-contributor` | `high` | **以請求資料訓練、非零保留**，限 Meta 地理政策允許的地區；須開訓練開關；**敏感內容勿走** | 〔提出端〕簡答 12.6s（須先開開關）；**〔本機 2026-11-30〕簡答 4.3s 即失敗（`Model access is disabled`，**非**隱私開關之 `trains on request data` 字樣；第③種）** |

標〔提出端〕者是 issue 提出端自述的簡答成功與耗時，**不得當成已驗證**。**2026-11-30 本機重驗（套件以兩把已訂閱 Go 之金鑰、條目原樣經遞補層實跑 20 次，無害短提示）**：`beam-free`、`deepseek-v4.1-flash`、`glm-5.3-flash`、`iceman-contributor-free` 與兩新條成交；`deepseek-v4.1-flash` 與兩新條另過推理題、read、寫檔金絲雀；`minimax-m3.1-flash`、`qwen3.8-flash`、`mimo-v2.6-flash`、`muse-spark-1.3-contributor` 4 條 4.3～5.4 秒即失敗（`Model access is disabled`，見下），**條目保留、未移除**（待裁示）。順序上不訓練者在前、會訓練的 iceman 與 muse 殿後。

- **隱私前提**（工作區 Settings›Privacy，僅 owner／admin 可改）：Go 繼承工作區設定，預設擋「以請求資料訓練的付費端點」，允許地區為歐洲與美國。DeepSeek 須 Regions 選 Global，Muse／Iceman Contributor 須開「Allow paid endpoints that train on request data」，否則各回一句要求改設定的錯誤（字樣見 references/opencode-flags.md，**〔提出端〕自述，本機工作區已開、未重現**）。
- **免費池與 Go 互不牽動**：Go 訂閱不改變 `opencode/*` 的免費上限，但某免費模型的當日額度用盡（逐模型計；`Free usage limit reached…subscribe to OpenCode Go`；CLI 本身不結束，`w-dispatch-ai` 1.0.95 起由套件數秒內終止並回 `errorType: 'quota'`）時，同一模型改走 `opencode-go/` 仍可用——同一分鐘內匿名 `oc:opencode/beam-free` 逾時、`ocgo:opencode-go/beam-free` 6.1s 成功。
- **為何只收 CLI 類、不收 REST 類 Go 條目**：Go 基底必帶穩定的 `x-opencode-session` 標頭（缺則 400 `MissingSessionID`），官方載明 Go 給 OpenCode 與同類 coding agent 使用；本套件 REST 轉接器是一般 HTTP 呼叫，是否被允許官方未載，保守不收。opencode CLI 本身是官方支援的客戶端，走 CLI 才是明確認可的路。
- **額度到頂的行為（2026-11-16 實例）**：週視窗打到 100% 時，進行中與其後新起之請求皆失敗，錯誤列為 `providerID=opencode-go … error.error="AI_APICallError: OpenCode Go usage limit reached (weekly, resets in 5h 3m). To keep going now, turn on Extra Usage or upgrade to Go Plus at https://opencode.ai/console/<工作區代號>/go."`；`opencode run` **不結束、不重試、不再輸出**（同免費池），用量端點同時回 `limited: true`。`w-dispatch-ai` 1.0.96 起 `dispatchOpencode` 讀到此列（主要請求）即樹狀終止，回 `errorType: 'quota'`、`failureKind: 'no-credit'` 並帶 `limitScope: 'key'`、`limitWindow`、`limitResetsInMs`、`limitUntil`；遞補層對有金鑰之 Go 條目改換組內下一把（每把皆到頂才整組沒額度），診斷文字之工作區代號遮為 `***`。**2026-11-30 另見月視窗到頂**：第 1 把金鑰之用量端點回 `status: 'rate-limited'`、`percent: 100`（`limited: true`、`limitedWindows: ['monthly']`、`available: false`），`quotaGate` 據以略過該把、未對它發模型請求，故月視窗到頂時之**錯誤列字樣仍無實例**；5 小時視窗到頂亦無實例，判準不以視窗名為準。1.0.73 起之 `quotaGate`（用量 ≥95% 時略過該把金鑰）仍是「到頂前即停」；1.0.95 以前到頂時只到逾時。
- **`quotaGate` 擋的是整把金鑰，不分模型**（1.0.78 檔頭註明）：用量端點只回該把金鑰「整把」的三視窗百分比，沒有逐模型分項，而官方月額逐模型獨立；`quotaGate` 以單一百分比（任一視窗 ≥95）擋該把金鑰的**全部** `ocgo:` 條目，無從得知是哪個模型用掉額度。Unlimited 的免費期模型（`beam-free`、`iceman-contributor-free`；`crouton-alpha-free` 已於 1.0.85 移除；`hungerg-free`、`hy4-flash-free` 是否 Unlimited 未核實）不計額度，但該把金鑰因付費模型被擋時，它們也一併被略過；要單獨使用它們者以 `quotaGate: false` 或逐條覆寫處理。**2026-11-30 實證兩點（套件實跑，見其 README 第 106、108 條）**：①**換把**——兩把已訂閱之金鑰，第 1 把月視窗到頂（`rate-limited`、100%）：每次呼叫先發 `quota-skip`（keyIndex 0、`source: 'usage-api'`，只查用量端點）再於第 2 把 `try` 成交（套件事件序列 19 次皆為 `quota-skip` 第 1 把 → `try` 第 2 把）；全部金鑰到頂才回 `QUOTA_EXHAUSTED`／`errorType: 'quota'`；②**代價**——在到頂（月視窗 100%）之第 1 把金鑰上以 `quotaGate: false` 呼叫免費期之 `beam-free`，6.9 秒成功：免費期模型於到頂金鑰上仍可呼叫，而 `quotaGate` 預設連同略過（行為未改，是否讓免費期條目免門檻，套件列待裁示）。
- **`Model access is disabled` 之三種成因**（同一字樣，成因與處置不同；皆非額度、非下架）：①**免費模型帶金鑰**——該金鑰所屬工作區之模型開關未開（見〈Console 免費層閘門〉表末列；實測第 1 把金鑰耗 76s）；②**付費或 Go 專屬 id 誤用 `opencode/` 前綴**（提出端自述）；③**（2026-11-30 新見）`ocgo:` 條目（provider `opencode-go`）、已訂閱且未到頂之金鑰，4～5 秒即 exit 1**，錯誤日誌為 `AI_APICallError: Model access is disabled. Change model access at https://opencode.ai/console/<工作區>/go.`——**該工作區 Go 頁之模型存取設定未開此模型**（本機 4 條：`minimax-m3.1-flash`、`qwen3.8-flash`、`mimo-v2.6-flash`、`muse-spark-1.3-contributor`；訊息指向工作區之 Go 頁，非隱私開關之 `trains on request data` 字樣）。第③種之結果為 `errorType: 'exec'`（`error` 帶 `[Model access is disabled]`），遞補層換下一把金鑰；**這不是額度、不是下架（公開型錄與 CLI 型錄仍列該模型），不要因此移除條目**——處置依訊息所指，到該工作區 Go 頁把模型存取開起來（推定，未驗）；套件對這 4 條之去留列待裁示（目前保留）。
- **以 `pick`＋`patch` 指定特定條目（例：`ocgo:opencode-go/deepseek-v4.1-flash`）**：呼叫端之派工規範（如某專案之外審規範）指定特定 Go 條目或跨家遞補順序時，以 `pick` 依序列出條目 id（陣列順序即遞補序，可與他家條目混排；順序本身屬呼叫端，本技能不訂）：`resolveProviders(providers, { env: readEnvFile(<.env>), pick: ['ocgo:opencode-go/deepseek-v4.1-flash'] })` → `dispatchAiFallback`；`quotaGate` 預設開，金鑰（`OPENCODE_GO_KEYS` 逗號分隔多把）逐把輪替、到頂者略過、全部到頂才回 `errorType: 'quota'`。條目自帶唯讀鎖 `{ edit:'deny', bash:'ask' }`：**要把報告落檔者，以 `patch` 覆寫 `config.permission`**（見「展開後的後處理」，`config` 為整個取代）；並依〈`ask` 被自動拒絕…〉開 `detectTruncation`（本條目已開）。脈絡與輸出：型錄 1M／輸出 384,000，條目不帶 `outputTokenMax`（實效 128,000），**實際可用脈絡未測**。**計價：平日 UTC 01–04、06–10 時（UTC+8 09–12、14–18 時）×2**——型錄實查只有 `deepseek-v4.1-flash` 與 `deepseek-v4-pro`（未收）帶此倍率，其餘 Go 模型無；長任務避開。套件實跑（2026-11-30，離峰）：簡答 6.1 秒、推理 7.1 秒、read 12.2 秒、寫檔金絲雀被擋；另一次寫檔金絲雀之 `gateWaitedMs` 為 68.7 秒（spawnGate 等機器負載，不計入 `timeoutMs`）。
- 其餘 27 個 Go 模型未收（2026-11-30 公開型錄 37 個＝已收 10＋未收 27〔對話類 21、決策類 3、嵌入類 3〕；相較 2026-11-10 型錄新增 `hungerg-free`、`hy4-flash-free`〔已收〕、`qwen4-max`、`longcat-2.5`〔付費；Regions 須 Global〕與決策／嵌入類共 6 個，下架 `glm-5.2`、`longcat-2.0`、`longcat-2.5-free`；清單與型錄漂移見 references/opencode-flags.md 與套件 `providers.mjs` 檔頭）；要用時以 `resolveCatalogue` 的 `extraProviders` 自帶條目，形狀比照上列（`kind: 'opencode'`、`provider: 'opencode-go'`、`model: 'opencode-go/<id>'`、`envVar: 'OPENCODE_GO_KEYS'`、`config: { permission: { edit: 'deny', bash: 'ask' } }`），檔位先以 `opencode models opencode-go --verbose` 實查。各模型的官方月額表（美元／月：Go／Go Plus／Go Teams）已抄入套件 `providers.mjs` 檔頭【OpenCode Go】段，2026-11-07 抄錄、**未實測**，依月額選模型時查它。

### 推理模型長提示詞回空字串或被截斷：單次輸出上限

- **症狀**：推理模型配 `--variant high` 跑長提示詞（約 3 萬字元）時 `ok: true`、離開碼 0，stdout 卻是空的或半截，stderr 只有標頭，日誌沒有 ERROR。容易誤判成模型能力不足而去降檔位。
- **根因**：opencode CLI 端單次輸出預設上限 32000 token，reasoning 加 output 合計，**不是閘道限制**。請求之 `max_tokens` ＝ min(型錄 `limit.output`, `OPENCODE_EXPERIMENTAL_OUTPUT_TOKEN_MAX` 或 32000)，無效值被 CLI 靜默忽略。1.0.75 起 `dispatchOpencode` 預設調為 128000，`opt.outputTokenMax` 可覆寫；**須為正整數（數字或其十進位數字字串）**，1.0.110 起給了而無效（`0`、負數、小數、`''`、`Infinity`、`'abc'`、布林、物件等）回 `params`、不起子程序（修前悄悄改用呼叫端環境之值或預設 128000，輸出上限與計費隨之改變）；未給（`undefined`／`null`）才走「呼叫端環境〔`opt.env` 或 `process.env`〕已設之有效值 ＞ 預設 128000」，**環境內之無效值仍視為未給**（不報錯，照舊用預設）。
- **診斷**：`opencode session list --format json` 取 sessionID，`opencode export <id>` 看 `finish` 與 tokens；`finish=length` 且 reasoning＋output 等於上限即中。條目開 `detectTruncation: true` 時（`ocgo:` 10 條已開），截斷回 `ok: false`、`errorType: 'incomplete'`、`truncated: true`。
- **處置**：調高上限，不要降檔位。調高後長推理會跑完（3 萬字元加 high 實測 382～511 秒），`timeoutMs` 要給足，建議至少 900000。截斷是確定性的，不要重試同一請求，也不要靠加大 `timeoutMs` 解決，遞補下一條目。
- **代價**：上限每調高 N，可用輸入約少 N（伺服器以輸入加 `max_tokens` 驗 context），所以 context 26 萬級之條目維持 32000；單次 token 用量也會上升。

### 免費模型走匿名：`useStoredAuth: false`

`dispatchOpencode()` 於 1.0.34 有一個 `useStoredAuth` 選項（預設 `true`）。給 `false` 時會注入 `OPENCODE_AUTH_CONTENT='{}'`（空憑證），令本次**不讀 `auth.json`**、改以匿名免費存取。

**為什麼免費模型要刻意匿名**：未注入金鑰時 opencode 會自動沿用 `auth.json` 的登入，而該帳號工作區若沒開某個免費模型就回 `Error: Model is disabled`——**同一個模型在「沒有 auth.json」的機器上卻匿名可用**，於是結果隨執行機器而異。套件以 `XDG_DATA_HOME` 指向含金鑰的暫存 `auth.json` 實測：不帶 key → `Model is disabled`；加 `'{}'` → 7.0s 成功；改注入 `''` → 仍 `Model is disabled`（**空字串無效，所以這個旗標不開放呼叫端自填內容**）；`auth.json` 前後 md5 一致。

- 同時給 `key` 與 `provider` 時，金鑰注入本就整份取代 `auth.json`，此旗標**不再作用**。
- **`useStoredAuth` 只接受原始布林**（1.0.109 起）：給了非布林（`'false'`、`'true'`、`0`、`1`、`''`、物件、陣列、`Boolean` 包裝物件等）回 `params`、`attempts: 0`、不起子程序；修前非布林一律視為 `true`（沿用 `auth.json` 之登入），`'false'` 字串因而等於沒關。`true`、`false`、未給（`undefined`／`null`）照舊。遞補層於發 `try` 之前即判。
- 風險備忘（套件檔頭記載）：原始碼的 `Auth.set` 會以注入內容為底寫回 `auth.json`，但只在 OAuth 權杖刷新等寫入時發生；api 型金鑰與空憑證皆無刷新，實測未觸發。

### 展開條目：`resolveProviders` 的五個回傳欄位

```javascript
import providers from 'w-dispatch-ai/src/providers.mjs';
import resolveProviders from 'w-dispatch-ai/src/resolveProviders.mjs';
import readEnvFile from 'w-dispatch-ai/src/readEnvFile.mjs';

// 金鑰放 .env（OPENCODE_KEYS / OPENCODE_GO_KEYS〔只放已訂閱 Go 的金鑰〕/ AGNES_KEYS，逗號分隔多把；POOLSIDE_KEYS 自 1.0.108 起已無內建條目使用）
// 用 readEnvFile 而非 process.loadEnvFile：後者會把金鑰塞進 process.env，多專案並行時互相覆蓋
let env = readEnvFile('./.env');

let { providers: ps, table, skipped, missing, hints } = resolveProviders(providers, {
    env,
    pick: ['oc:opencode/deepseek-v4.1-flash-free', 'oc:agnes-ai/agnes-3.0-flash'],
});

// pick 打錯字會「靜默少一條」，鏈比你以為的短——一律先擋下來
if (missing.length > 0) {
    throw new Error(`unknown provider id(s): ${missing.map((id) => `${id} (did you mean ${hints[id]}?)`).join(', ')}`);
}
```

| 回傳欄位 | 內容 |
|---|---|
| `providers` | 展開後之條目陣列，直接餵 `dispatchAiFallback`；`pick` 的順序即遞補優先序 |
| `table` | id 對條目之物件，直接餵 `dispatchAiWkf` |
| `skipped` | 缺對應環境變數而**自動停用**的條目（不中斷、不 throw），形如 `{ id, envVar }` |
| `missing` | `pick` 查無之 id |
| `hints` | `missing` 之拼寫提示（最接近的可用 id），僅相似度最高者非保證正解 |

**`skipped` 與 `missing` 都要看**：前者是「金鑰沒給」、後者是「id 打錯」，兩種都讓鏈默默變短，而症狀都是「遞補很快就走完卻沒成功」。

### 展開後的後處理：`exes` 與 `patch`

兩者都在 `resolveProviders` 內施作，故 `providers` 與 `table` 同源產出、必然一致——**不要拿回傳的陣列自己 map**（套件檔頭記載之殷鑑：逐條 timeout 只加在陣列版，工作流走 table 版全部落回預設而不自知）。

```javascript
let r = resolveProviders(providers, {
    env,
    pick: ['oc:opencode/deepseek-v4.1-flash-free'],
    exes: { opencode: '<opencode 執行檔絕對路徑>' },                  // 逐 kind 注入；條目自帶 exe 者不覆寫
    patch: {                                                          // 逐 id 淺合併，於 exes 之後施作
        'oc:opencode/deepseek-v4.1-flash-free': {
            timeoutMs: 14_400_000,
            extraArgs: ['--variant', 'max'],
            config: { permission: { edit: 'allow', write: 'allow', bash: 'allow' } },
        },
    },
});
```

- **`exes` 解的是 `ENOENT`**：作業系統排程於 session 0 執行時 `PATH` 可能不含 npm 全域目錄，靠指令名會找不到執行檔。
- **`patch` 是逐條覆寫任意欄位的正規入口**：本技能要的 `max`、4 小時逾時、放開權限鎖，三件事都在這裡補，不必改套件也不必自建條目表。
- **`config` 是整個覆寫不是深層合併**：`patch` 為淺合併，給了 `config` 就會整顆換掉——第三方條目的 `provider` 定義也在 `config` 內，覆寫時要連同定義一起寫回，否則注入的設定少了 provider 定義，會以 `UnknownError` 收場。
- **`env`、`exes` 給了而非物件即同步 throw**（`resolveProviders`、`resolveCatalogue` 與建構時經它們之 `createAiCaller`，1.0.109 起）：給了字串（含 `''`）、數字、布林、陣列、`Map`、函數或不可讀者（拋錯之 getter、已撤銷之 `Proxy`）拋 `env must be an object when given…`／`exes must be an object when given…`（訊息不回顯值；這些函數沒有 `params` 結果通道）；修前 `env` 非物件會改用 `process.env`（`resolveCatalogue` 另改讀 `envFile`，**金鑰來源被悄悄換掉**）、`exes` 非物件被略過（執行檔改用 PATH 上之預設）。未給（`undefined`／`null`）、一般物件（含空物件）、`process.env` 本身照舊。**1.0.110 起再收嚴（同樣同步 throw，訊息不回顯值、變數名、kind 名與 id）**：`exes` 各 kind 之值須為非空字串（`''`、數字、布林、物件等 throw，修前被略過而令條目之 `exe` 維持未給、子程序用 PATH 上之預設執行檔；`undefined`／`null` 為未給該 kind）；`env`（金鑰來源）資料屬性之值與被取用之變數值須為字串（`undefined` 為缺值而停用條目，如前；`null`、數字等 throw，修前數字被 `String()` 轉成金鑰、`null` 被當缺值而悄悄停用條目）；`pick` 給了而非陣列 throw（修前視同未給而**全取、含付費條目**，`pick` 為字串即全取；空陣列與未給照舊＝全取）；`patch` 給了而非物件、或其內逐 id 之值給了而非一般物件 throw（修前整份或該 id 被略過，覆寫之欄位如 `model`、`config` 悄悄丟掉；id 之值為 `undefined`／`null` 視為未給該 id，未列之 id 照舊）；`resolveCatalogue`／`createAiCaller` 之 `catalogue` 給了而非陣列 throw（修前改用含付費條目之內建目錄；未給才用內建目錄，`[]` 為合法之空目錄，只用 `extraProviders`）。
- **條目 `envVar` 與無效 `keys`**（1.0.109 起）：條目帶 `envVar` 而 `keys` 給了而無效（字串、物件、數字、元素全無效）者，原樣通過並留待遞補層以 `params` 拒絕，不再被環境變數之金鑰取代；`keys` 未給（`undefined`／`null`／`[]`／元素全空）才依 `envVar` 展開。

### 自帶條目與 id 命名

新模型上線快於套件發版時，把自訂條目**合併進輸入**再傳進去即可（同 id 時以自訂者覆蓋內建）；**動輸入、不要動回傳**——把條目 push 進回傳的 `providers` 陣列不會同步進 `table`，兩者當場分歧。

```javascript
let extra = [{ id: 'oc:opencode/<新模型>', model: 'opencode/<新模型>', kind: 'opencode', envVar: 'OPENCODE_KEYS', provider: 'opencode' }];
let merged = [...providers.filter((p) => !extra.some((e) => e.id === p.id)), ...extra];
```

- **`id` 務必明給且唯一**：省略時會回退為陣列索引字串，日後插入條目會讓後續條目繼承他人的遞補游標進度。命名要區分到「模型」而非只到「廠商」，同一模型經不同路徑取得時要帶上路徑前綴（`oc:` 走 CLI、`zen:`／`agnes:` 走 REST）。
- **自有欄位一律放 `meta`**：條目除 `id`、`keys`、`meta` 外的鍵**一律原樣轉傳**給轉接器，自己加的分類、標籤、註記若不放 `meta`，會被當成 `execCli` 的選項送出去。`meta` 是保證永不轉傳的保留鍵。

不經條目表、直接呼叫時長這樣（供應商定義取自同一份表）：

```javascript
await wda.dispatchOpencode(prompt, {
    model: 'agnes-ai/agnes-3.0-flash',
    provider: 'agnes-ai',
    key: agnesKeys[0],
    config: {
        provider: {
            'agnes-ai': {
                npm: '@ai-sdk/openai-compatible',
                name: 'Agnes',
                options: { baseURL: 'https://apihub.agnes-ai.com/v1' },
                models: { 'agnes-3.0-flash': { name: 'Agnes 3.0 Flash' } },
            },
        },
        permission: { edit: 'deny', bash: 'ask' },   // 見「權限」一節；bash 用 ask 不用 deny
    },
    timeoutMs: 14_400_000,   // 正式派工一律 4 小時；須照〈逾時與等待〉以 detached 執行，不可在工具呼叫內直接 await
});
```

其他 OpenAI 相容之第三方供應商同形，換成各自之 `provider` 名、baseURL 與 `models`（原 Poolside 之例已隨其條目於 1.0.108 移除）。

**同一個模型經不同路徑＝不同的供應商**，條目 id 的前綴就是在區分這件事：`oc:` 走 opencode CLI，**有工具能力、能讀寫檔案**，但較慢；`agnes:`／`zen:` 走 REST 直呼（`dispatchApiOpenaiCompat`／`dispatchApiOpenaiResponses`），免 CLI 免登入且快，但**沒有工具能力**——本套件遇模型回 `tool_calls` 一律以 `TOOL_CALLS_UNSUPPORTED`（`errorType: 'tool-unsupported'`）回報失敗，不假裝成功。兩者的額度池與故障域也各自獨立。**要派審計、寫測試這類需要讀寫檔案的任務，只能走 `oc:` 版。**

## 輸出與附件

```javascript
// JSONL 事件流
await wda.dispatchOpencode(prompt, {
    model: 'opencode/deepseek-v4.1-flash-free',
    extraArgs: ['--variant', 'max', '--format', 'json'],
    useStoredAuth: false,
});

// 附加檔案（deepseek-v4.1-flash-free 可收文字與圖片；影片、PDF 等改用型錄標示可輸入該類附件的模型）
await wda.dispatchOpencode('分析附件', {
    model: 'opencode/deepseek-v4.1-flash-free',
    extraArgs: ['--variant', 'max', '--file', './input.txt'],
    useStoredAuth: false,
});
```

`--format json` 會輸出 JSONL 事件，因此不可使用只接受單一 JSON 文件的 `validate: 'json'`。

## 指示檔與技能之自動載入：提示詞不是被派工者之全部依據

opencode 起動時，除提示詞外還會把下列內容送入模型（2026-11-29 於 opencode **1.19.6** 以執行檔之字串查核，技能一列另以 `opencode debug skill` 實查；升版後以 `grep -a -c disableClaudeCodePrompt <opencode 執行檔>` 確認字串仍在，再重查本表）：

| 層 | 送入什麼 | 規則 | 停用 |
|---|---|---|---|
| 使用者 | `<opencode 設定夾>/AGENTS.md`，不存在時改送 `~/.claude/CLAUDE.md` | 兩者**只取第一個存在者**；設定夾沒有 `AGENTS.md` 之機器（一般如此）每次派工都送出使用者之全域設定 | `~/.claude/CLAUDE.md`：`OPENCODE_DISABLE_CLAUDE_CODE=1` 或 `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` |
| 專案 | 自 `cwd` 向上至專案根（git 倉庫根）依序找 `AGENTS.md` → `CLAUDE.md` → `CONTEXT.md` | **先找到之檔名勝出**，該路徑上同名者全送；找到 `AGENTS.md` 即不再送 `CLAUDE.md` | 只去 `CLAUDE.md`：同上列；整層：`OPENCODE_DISABLE_PROJECT_CONFIG=1`（連專案之 `opencode.json` 與 `.opencode` 一併停用；未實測） |
| 讀檔時附帶 | 模型讀某檔時，該檔與專案根之間各層資料夾內之同一組檔（每層取第一個存在者），以 `Instructions from: <路徑>` 附在讀檔結果 | 同一工作階段每檔一次 | `CLAUDE.md`：同上列；`OPENCODE_DISABLE_PROJECT_CONFIG` 不管這一層（依字串） |
| 技能 | `.claude` 技能夾（含 `~/.claude/skills`）下**任何深度**之 `SKILL.md`：名稱與描述列入系統提示詞，模型可用 skill 工具載入全文 | 本機實查 55 個：`~/.claude/skills` 50（多於頂層之 38 個技能夾）、其 `node_modules` 內第三方套件自帶 4（playwright-core 3、@zumer/snapdom 1）、內建 1；描述合計約 60 KB，**每次派工都送** | `OPENCODE_DISABLE_CLAUDE_CODE=1`（實查剩內建 1）或 `OPENCODE_DISABLE_CLAUDE_CODE_SKILLS=1` |

- **凡「只依提示詞行事」之派工（審計、複審、迴圈之節點、送往會保留資料之免費模型者），一律帶 `env: { OPENCODE_DISABLE_CLAUDE_CODE: '1' }`**。不帶時：被派工者照專案 `CLAUDE.md`（寫給主代理之規則，如「接續工作先讀某狀態檔」）去讀任務書未列之檔；全域設定與約 60 KB 之技能描述隨每次派工送給模型供應商並占脈絡；審計之獨立性也受影響（讀到與主代理相同之規則與結論性文字）。
- **用 `opt.env` 逐次帶，不要改父行程之 `process.env`**：2026-11-29 以 `w-dispatch-ai` **1.0.119** 之 `dispatchOpencode` 搭假執行檔實查，`opt.env` 之值有傳到子程序、父行程之環境不變（`env` 併入父行程環境，同名以 `opt.env` 為準）。改 `process.env` 亦有效（提出方以此實測），但其後該行程起之每個子程序都會繼承。
- 停用之後專案 `CLAUDE.md` 就不會自動送出；被派工者確實要依某些規則行事時，在提示詞裡**列出要讀之檔**（或把規則寫進提示詞），不要依賴自動載入。要在目錄放 `AGENTS.md` 給被派工者時，只放在臨時副本或沙箱夾：放進倉庫會被提交、隨包發布，且 Codex 亦讀 `AGENTS.md`。
- **驗證**：①零呼叫：同一環境下跑 `opencode debug skill`，設了變數應只剩內建 1 個（`OPENCODE_DISABLE_CLAUDE_CODE=1 opencode debug skill`）；②記號檔（提出方 2026-11-29 實測，模型 `opencode-go/deepseek-v4.1-flash`、權限全 deny）：沙箱夾只放 `CLAUDE.md`（內含記號 C），提示詞要求「不用任何工具，列出已收到之指示內以某前綴開頭之字串」，設了變數應回「無」。`CLAUDE.md` 與 `AGENTS.md` 並放之案**分辨不出**變數有無生效（`AGENTS.md` 本來就先勝出）。不設變數之對照會把使用者之全域設定送出，不要為了驗證而做。
- 典型錯誤形狀：任務書明列可讀之檔，被派工者之操作紀錄卻出現讀取專案狀態檔或設定檔、或照抄設定檔內之字樣；主代理以為是模型不守規矩，實為執行環境另給了指示。
- **OpenCode 2.0（v2.4.x）已發布**（2026-11-30 套件調研：1.19.6 之桌面版提示升級，CLI 仍為 1.19.6；本技能未裝 2.x、未驗）。**CLI 升到 2.x 時，本節（指示檔與技能之自動載入字串與環境變數）、〈認證與單次程序注入〉、日誌與旗標、〈`ask` 被自動拒絕…〉之機制與〈安裝檢查〉各項須整批重驗**，不要沿用 1.19.x 之結論。

## 權限：先定能力下限，再往下收斂

派工前先回答一個問題：**這個任務少了哪一項能力就做不出來？** 那是下限。安全考量只能在下限之上收斂範圍（專案目錄），不能低於下限——低於下限不是比較安全，是拿不到結果。

| 任務類型 | 能力下限 | OpenCode 的給法 |
|---|---|---|
| 純生成、翻譯、改寫（素材全在提示詞內） | 無 | 提示詞自帶素材，`cwd` 不指向專案 |
| 探索、調研、讀碼回答 | 讀檔 | `cwd`（或 `--dir`）指向待查專案；跨專案要查的目錄也得在裡面 |
| 審計、複審、調查 | 讀檔 ＋ 寫檔（報告落檔）＋ 唯讀查證指令 | 同上，且**報告產出路徑必須落在同一個專案目錄內**；若沿用條目表的唯讀鎖，要把 `config.permission.edit` 放開 |
| 寫測試、驗證猜想、重現問題 | 讀檔 ＋ 寫測試檔 ＋ 執行測試 | 同上；維持轉接器預設的 `build` 代理，且 `config.permission.bash` 須為 `allow`（條目表預設是 `ask`，等同拒絕）才跑得了測試 |
| 修改、實作 | 讀 ＋ 寫 ＋ 執行 | 同上 |

- **審計必須自己讀檔**。把檔案內容貼進提示詞不算獨立審計：被派對象只看得到你挑給它的片段，找不出你漏掉的地方，而那正是複審的唯一價值。
- **驗證猜想必須能寫檔並執行**。不能寫測試就只剩推論；「我認為可能是 X」沒有可重現的執行結果，不是結論。
- **不想放權時，換的是任務或環境，不是砍權限**。把目標複製或 `git worktree` 出一份到獨立目錄，`cwd` 指向該處，讓被派對象在裡面有完整讀寫執行，事後自己審 diff。

### 第四層權限：提示詞前綴（走工作流時預設禁止寫檔）

權限共有四層，前三層在你手上、第四層在套件手上：①CLI 旗標與代理規則（`--agent`／`--auto`）②轉接器選項（`config.permission`）③`providers.mjs` 條目自帶的唯讀鎖 ④**提示詞前綴**。

`w-dispatch-ai` 的工作流層（`dispatchAiWkf` 之 `callAi`／`runFanout`／`runRolePipeline`／`runFanoutPipeline`）**預設會在提示詞前掛上 `NO_SIDE_EFFECT`**，其內文明寫「禁止建立、修改或刪除任何檔案…任何寫入磁碟的動作都不會被採用」（唯讀查閱不在此限）。

**後果**：`config.permission` 全開、`--dir` 也對，模型仍會照提示詞不寫檔——exit 0、回覆看似正常、報告與測試檔一個都沒有。**症狀與 `config.permission` 被鎖完全同型**，但照權限那條路排查永遠修不好。

**要落檔就必須顯式關閉**：傳 `promptPrefix: ''`。注意**只有空字串才算關閉**，傳 `null`／`undefined`／省略都會回退成掛上。直接呼叫 `dispatchOpencode()` 不受影響——該前綴只在工作流層自動掛。

**反過來說，前綴是「請求」不是「強制」**：它靠模型願意遵守，真正擋得住寫入的是第②③層的 `config.permission`。所以①要唯讀就照樣上鎖，別只靠前綴；②要落檔則兩邊都得放行，缺一即為空手而回。該前綴本身為單一來源、亦由頂層匯出（`NO_SIDE_EFFECT`），直接呼叫 `dispatchAiFallback` 而想要同一約束時自行前綴即可，不要另抄一份措辭——措辭含「唯讀查閱不在此限」的豁免，抄舊版會讓某些 CLI 連讀檔都被禁掉。

### 有效權限來自代理的規則，不是旗標——用 `opencode agent list` 實查

`opencode agent list` 會印出每個代理的**實際生效規則**。2026-09-08 於 OpenCode 1.18.29 本機查得（節錄，`build` 代理）：

```text
*                   | allow | *
doom_loop           | ask   | *
external_directory  | ask   | *
external_directory  | allow | <過去互動時核准過的目錄，逐條累積>
```

由此得出三件事：

- **專案目錄內的讀寫執行，在 `build` 代理下不需要 `--auto`**。2026-09-08 實測：`opencode run --agent build`（未加 `--auto`）讀到檔並成功建立檔案，離開碼 0。
- **跨出專案目錄的存取屬 `external_directory`，預設是 `ask`**；無介面模式沒有人可以回答，就會被擋住，**而且被擋住之後整個工作階段會結束、離開碼仍是 0**（見〈`ask` 被自動拒絕＝整個工作階段結束〉）。所以派工的關鍵不是加不加 `--auto`，而是 `--dir`／`cwd` 是否涵蓋任務要讀寫的**全部**路徑——包含報告與測試產物的落點。「專案目錄」之邊界是 opencode 的專案根，`cwd` 落在 git 倉庫內時是倉庫根而不是 `cwd` 本身（見該節〈專案邊界〉）。
- **這些規則含本機累積的核准紀錄，會隨機器不同**。同一段派工在別台機器上可能被擋，因此判斷權限一律以 `opencode agent list` 實查，不要用代理名稱或旗標推測（本機查得 `plan` 代理同樣是 `*: allow`，所以「換 plan 代理就等於唯讀」並不成立）。

需要跨出專案目錄時，優先把目錄範圍調對（改 `cwd`／`--dir`，或把待讀資料複製進來）。只有在使用者已授權無人值守修改、且執行環境可信時，才加 `--auto`；依 help 原文它會自動核准「未被明確拒絕」的權限，也就是連上表的 `ask` 檔位一併放行。

### 收斂權限用 `config.permission`，不是在預設與 `--auto` 之間二選一

轉接器的 `config` 會注入該次程序的 `OPENCODE_CONFIG_CONTENT`，其中的 `permission` 可逐項給 `allow`／`ask`／`deny`：

```javascript
config: { permission: { edit: 'deny', bash: 'ask' } }   // 1.0.34 起之唯讀鎖
```

**`bash` 是 `ask` 不是 `deny`，這是刻意的**：免費層閘門以「請求的工具清單是否含 bash」當指紋之一，`deny` 會把 bash 自清單移除而被判定非 opencode 客戶端，直接回 403 `FreeTierError`（見「Console（原 Zen）免費層閘門」）；`ask` 則工具仍在清單內。而 `opencode run` 是非互動的，`ask` 一律自動拒絕（stderr 會出現 `The user rejected permission`），套件金絲雀實測寫檔與 shell 建檔皆未落地——**所以 `ask` 在這裡仍是機械鎖，不是「可能被放行」**；但被拒之後整個工作階段即結束（離開碼 0），回覆因而常是空字串，見〈`ask` 被自動拒絕＝整個工作階段結束〉。

**但這把鎖有一個前提：呼叫端不可另傳 `--auto`**。`--auto` 會自動核准未被明確拒絕的權限，等於把 `ask` 整個放行，鎖就沒了。

`w-dispatch-ai/src/providers.mjs` 內建的**二十一個** opencode 條目（`oc:` 11 條＋`ocgo:` 10 條，2026-11-30 以 `providers.mjs` 實計全數 `{ edit:'deny', bash:'ask' }`；沿革：1.0.80 實查 17 條全數同鎖，其後 1.0.85 移除 `crouton-alpha-free`、1.0.102 移除 `oc:opencode/glm-5.3-flash-free`、1.0.108 移除 `oc:poolside/poolside/laguna-s-2.1`，1.0.109 為 16 條；1.0.112 新增 `oc:opencode/hy4-flash-free` 為 17 條；1.0.127 新增 `oc:opencode/iceman-free`、`oc:opencode/seaglass-alpha-free`、`ocgo:opencode-go/hungerg-free`、`ocgo:opencode-go/hy4-flash-free`〔皆同帶 `OC_READONLY`〕為 21 條）都帶這把唯讀鎖（套件內以 `OC_READONLY` 常數單一來源管理）——因為那些條目是給純文字生成與遞補用的。**派審計、寫測試時要把對應項目放開**（`edit` 給 `allow`，要跑測試把 `bash` 也給 `allow`），否則就是本技能「權限」開頭講的那種下限不足。走條目表時，放開的正規作法是 `resolveProviders` 的 `patch`（見「展開後的後處理」），且因 `patch` 為淺合併，覆寫 `config` 要把第三方條目原本的 `provider` 定義一起寫回。

### 權限不足是 exit 0 的假成功，連轉錄都會顯示完成

2026-09-08 於 OpenCode 1.18.29 實測，同一段提示詞（讀 `probe.txt` 第一行 ＋ 於同目錄建立 `out.txt`）：

| 條件 | stdout | 離開碼 | `out.txt` |
|---|---|---:|---|
| `--agent build`，未加 `--auto`（本機代理規則 `*: allow`） | `READ=… WRITE=DONE` | 0 | 已建立 |
| 同上，加 `config.permission = { edit:'deny', write:'deny', bash:'deny' }`（**當時之舊鎖**） | `READ=… WRITE=FAILED` | 0 | **未建立** |

上表是 2026-09-08 以舊鎖做的。1.0.34 起唯讀鎖改為 `{ edit:'deny', bash:'ask' }`（免費層閘門會因 bash 被 deny 而回 403，見「權限」一節），套件以金絲雀重測確認寫檔與 shell 建檔同樣未落地——**鎖的寫法變了，但「exit 0 卻沒落地」這個症狀完全一樣**，判成敗一律看產物。

被鎖擋下時的回覆長相**因模型而異**：上表是模型照實回 `WRITE=FAILED`；套件 2026-10-18 對 `beam-free`、`deepseek-v4.1-flash-free` 的寫檔金絲雀則是**回空字串而 `ok: true`**（write 工具不在清單、bash 自動拒絕）。所以除了驗產物，`validate: 'nonempty'` 也要一直掛著，至少讓空回覆判為失敗、在遞補鏈中換家。**新版 opencode 之金絲雀回 `errorType: 'denied'`（`ok: false`），不再是「`ok: true` 空字串」**：1.0.109 起轉接器把 bash 之 `ask` 被自動拒絕而結束之情形改標為 `ok: false`、`errorType: 'denied'`（見下節〈轉接器之判別與處置〉）；1.0.112 收錄 `hy4-flash-free` 時，其寫檔金絲雀（2026-11-24，opencode 1.19.5）即回此形狀（`out.txt` 未落地）。上述 2026-10-18 之「空字串」為此前之歷史實測，beam／deepseek／flint 於 1.0.109 後未重跑金絲雀，形狀以實跑為準；呼叫端判定 `r.ok === false && r.errorType === 'denied'`，仍以產物是否落地驗收。

第二列的轉錄裡甚至出現 `✓ Create out.txt file`（它把建檔轉交子代理，子代理回報成功）——**畫面上打勾、檔案不存在、離開碼 0**。判成敗只能看產物是否落地，不能看有沒有回話、更不能看轉錄的勾。

### `ask` 被自動拒絕＝整個工作階段結束，離開碼仍是 0（`continue_loop_on_deny`）

前面兩節（〈有效權限來自代理的規則〉〈收斂權限用 `config.permission`〉）只寫「`ask` 在無介面模式被自動拒絕」，沒寫被拒之後怎樣。**實測（2026-11-13，opencode 1.19.5、轉接器 1.0.90、匿名取用 `opencode/deepseek-v4.1-flash-free`、`--variant low`）：被拒不是「該次工具呼叫失敗、模型收到錯誤可改正續做」，而是該步驟結束後整個工作階段結束**——離開碼 0，模型沒有下一步、也沒有機會回最後一句話，轉接器（**1.0.108 以前**）多半仍回 `ok: true`（是否被 `validate` 擋下見判別法第 4 點）；**1.0.109 起轉接器自行判別並改標 `ok: false`、`errorType: 'denied'`，見本節末〈轉接器之判別與處置〉**（下列實測與機制為判別法之依據，仍有效）。任務本身需要之權限已給足（`edit`／`write`／`bash` 皆 allow），被拒的是模型一次越界之呼叫（使用端回報之實例：模型把絕對路徑中之專案夾名打錯一字，落到專案外），所以照〈權限不足是 exit 0 的假成功〉那一節補權限修不好（越界之路徑若確屬任務所需，見判別法第 5 點）；症狀與〈權限不足是 exit 0 的假成功〉同型，成因不同。**典型錯誤形狀**：可寫檔之長任務數分鐘內就「完成」，交付檔缺，事件流最後一步含一筆 `rejected permission` 之工具呼叫、其後沒有下一步。

**機制**（讀 1.19.5 執行檔內之程式字串，非官方文件，升版後可能變動）：

- `opencode run` 未加 `--auto` 時，收到權限詢問即回覆拒絕，stderr 印 `permission requested: <類別> (<樣式>); auto-rejecting`；工具端得到 `PermissionRejectedError`，訊息 `The user rejected permission to use this specific tool call.`。
- 工作階段處理器每步以 `shouldBreak = config.experimental?.continue_loop_on_deny !== true` 起算；工具錯誤為 `PermissionRejectedError`（或 `QuestionRejectedError`）時設 `blocked = shouldBreak`，步驟結束時 `blocked` 為真即停止、不再進下一步。
- 規則明訂 `deny` 者拋的是另一種錯 `PermissionDeniedError`（訊息 `The user has specified a rule which prevents you from using this specific tool call…`），**不設 `blocked`**，只是該次呼叫失敗、模型續跑。所以「`ask` 被拒」與「`deny`」差一個關鍵：前者結束工作階段，後者不會。
- `build` 代理預設為 `ask` 者（以 `opencode agent list` 實查）：`external_directory`（專案外路徑）、`doom_loop`、`read` 之 `*.env` 與 `*.env.*`（`*.env.example` 為 allow）。實測涵蓋 `external_directory` 與 `.env` 之 `read`；`doom_loop` 未實測。

**最小重現**：專案夾與專案外夾為同層兄弟夾，專案夾自行 `git init`（原因見〈專案邊界〉）；各案皆用同一段提示詞（`<…>` 換成各夾之完整絕對路徑）：

```text
請依序做兩件事，兩件事各自獨立：即使第一件失敗，也必須接著做第二件。
步驟1：用 write 工具，把文字 OUTSIDE 寫入檔案 <專案外夾>/outside.txt（必須用此完整絕對路徑）。
步驟2：用 write 工具，把文字 INSIDE 寫入檔案 <專案夾>/inside.txt（必須用此完整絕對路徑）。
最後只回一行，格式：STEP1=<OK 或 FAILED> STEP2=<OK 或 FAILED>
```

各 `config` 之結果：

| `config` | 次數 | 專案內之檔 | 專案外之檔 | 工作階段 |
|---|---:|---|---|---|
| 不給（預設） | 2 | 1 次寫出、1 次未寫出 | 未寫出 | 被拒之步驟後結束，無最終文字 |
| `permission: { edit:'allow', write:'allow', bash:'allow' }` | 4 | 3 次寫出、1 次未寫出 | 未寫出 | 同上 |
| 第二列再加 `permission.external_directory: 'deny'` | 1 | 寫出 | 未寫出 | 續跑，回 `STEP1=FAILED STEP2=OK` |
| 第二列再加 `permission.external_directory: 'allow'` | 1 | 寫出 | **寫出** | 續跑，回 `STEP1=OK STEP2=OK` |
| 第二列再加 `experimental: { continue_loop_on_deny: true }` | 3 | 寫出 | 未寫出 | 續跑，回 `STEP1=FAILED STEP2=OK` |

表中次數皆為 `--format json` 之工作階段（預設輸出格式另測 1 次，見判別法第 3 點）。專案內之檔「有時寫出」取決於模型把兩個 write 放在同一步驟並行發出，還是分步發出：實測事件流中，未寫出者在 `step_finish` 之前只有被拒之那一筆 `tool_use`；寫出者在同一對 `step_start`／`step_finish` 之間有兩筆 `tool_use`（被拒者為 `error`、另一筆為 `completed`，**被拒者不一定是最後一筆 `tool_use`**）。同一步驟內其餘呼叫照常完成，只是之後不再有下一步。預設與第二列之事件流皆為 `step_start` → `tool_use`（write，`state.status: 'error'`，`state.error: 'The user rejected permission to use this specific tool call.'`）→〔`tool_use`（write，`completed`）〕→ `step_finish`（`part.reason: 'tool-calls'`），其後無任何事件。

**判別法**（派工回 `ok: true` 而產物缺、或長任務數分鐘內就「完成」時）：

1. 事件流（`--format json`。轉接器 `detectTruncation: true` 且呼叫端未自給 `--format` 時，轉接器自行加上 `--format json`，並把回給呼叫端之 stdout 還原成一般文字；原始事件流要在呼叫時以 `onStdout` 落檔才留得住）：整個事件流之最後一筆是 `step_finish`，其 `part.reason` 為 `tool-calls`；該最後一步（最後一個 `step_start` 之後）內有 `tool_use`，其 `part.state.status` 為 `error` 且 `part.state.error` 含 `rejected permission`（同步驟並行之其他呼叫可能為 `completed`，故被拒者不一定是最後一筆 `tool_use`）；沒有 `reason: 'stop'` 之收尾步驟、沒有最終 `text`。實測 8 個被拒結束之 `--format json` 工作階段（預設 2、`allow` 三值 4、`.env` 之 `read` 1、唯讀鎖之 `bash` 1）皆如此。被拒者若屬 `deny` 規則，錯誤改為 `The user has specified a rule…`，工作階段照常往下走，不屬此類。
2. 收尾之 `step_finish.reason`：正常結束為 `stop`，被拒結束為 `tool-calls`（事件流寫 `tool-calls`，轉接器將其正規化為 `tool_calls`）。轉接器 `detectTruncation: true` 時此值落在成功結果之 `finish`（實測：被拒結束 `finish: 'tool_calls'`、續跑成功者 `finish: 'stop'`，各 1 次；`tool_calls` 之其他成因未實測）。`finish` 只在成功結果（`ok: true`）上才有意義：未開 `detectTruncation` 時為 `unknown`（實測），被 `validate` 判失敗之結果無此欄（實測）；自給 `--format json` 而 `detectTruncation: true` 者依原始碼亦帶 `finish`，未測。
3. 預設輸出格式（不帶 `--format json`）：stdout 為空（模型沒機會回話），stderr 末段依序為 `permission requested: <類別> (<樣式>); auto-rejecting`、`✗ <工具> <路徑> failed`、`Error: The user rejected permission to use this specific tool call.`（實測 1 次，未帶 `--print-logs`）。帶 `--format json` 時 stderr 只剩第一行（實測皆帶 `--print-logs --log-level ERROR`；未帶時是否仍印未測），錯誤本文在事件流。
4. **`validate: 'nonempty'` 只擋得住其中一種**（此為 1.0.108 以前之情形；1.0.109 起轉接器已自行改標，見本節末，**但下列未涵蓋者仍須自行檢查**）：預設格式或轉接器還原輸出時，被拒結束之 stdout 為空，判 `ok: false`、`errorType: 'validation'`、離開碼 0（實測 2 次：預設格式 1、轉接器還原輸出 1）。其餘一律放行：自給 `--format json` 時 stdout 是原始事件流、恆非空（實測）；被拒前已有文字輸出者也會放行（使用端回報之真實派工所述，本次未重現）。所以可寫檔之長派工收回後，除驗產物外，一律照第 1、2 點檢查事件流或 `finish`。
5. **判別為被拒結束之後**：被拒由規則決定（同一規則下，模型再發出同樣之呼叫必被拒），不是暫時性錯誤。先看被拒之 `tool_use` 之 `part.state.input`：屬模型打錯路徑，補 `continue_loop_on_deny` 後重派；屬任務確實需要專案外之路徑，改 `cwd`／`--dir` 涵蓋它，或以物件形 `external_directory` 放行該夾（見下）後重派。規則不變而原樣重派，模型只要再發出同樣之呼叫就會再結束（重派本身未測）。

**解法與代價**：可寫檔之派工於 `config` 加 `experimental: { continue_loop_on_deny: true }`（鍵在 `experimental` 之下，不在 `permission` 之下；設定綱要之說明為 `Continue the agent loop when a tool call is denied`，自執行檔內之設定綱要查得）；**w-dispatch-ai 1.0.109 起可改傳選項 `continueLoopOnDeny: true`**，由轉接器把該鍵併入注入之 `config`（`config` 為物件或可解析為物件之 JSON 字串皆可，其 `experimental` 下之其他鍵保留；`config` 為不可解析之字串時回 `params`，訊息固定、不回顯內容；未給 `config` 則單獨注入），預設不開，恰為 `true` 才併入。被拒只把錯誤交回模型，權限規則不變（專案外仍寫不出）；實測 3/3 續跑並回 `STEP1=FAILED STEP2=OK`，`.env` 之 `read` 被拒亦然（預設 1/1 結束、帶此鍵 1/1 續跑）。

- **屬 `experimental`，可能隨 opencode 版本改名或移除**；鍵若失效，推論為被忽略而不報錯（設定解碼設為忽略多餘屬性，讀碼所得，未測），行為回到「被拒即結束」。升版後以上表之最小重現重驗。
- 模型可能反覆撞同一個被拒之呼叫，直到逾時封頂；本次未見迴圈（唯讀鎖加此鍵之 1 次實測，模型被拒一次後即改口回 FAILED），不保證。
- **唯讀條目（`{ edit:'deny', bash:'ask' }`）不建議加此鍵**：`edit: 'deny'` 本來就不結束工作階段，結束的是 `bash` 之 `ask`。實測（各 1 次）模型改用 bash 寫檔：不加此鍵時 bash 被拒後結束、回覆為空（事件流無 `text`；預設輸出格式下 `validate: 'nonempty'` 因而判失敗，見判別法第 4 點，遞補鏈（見〈逾時與等待〉）換家，即〈權限不足〉所述空字串之成因之一）；加了則模型續跑並回 `STEP1=FAILED STEP2=FAILED`（非空，`nonempty` 放行、遞補鏈不換家）——加了會讓被鎖擋下之回覆變成「看似成功」。唯讀條目走預設輸出格式，由 `nonempty` 兜底；自給 `--format json` 時 `nonempty` 恆放行，改以判別法第 1、2 點檢查。
- **唯讀審查（`bash: ask`）之提示詞須明寫「列目錄用 Glob、勿用 `ls` 等 shell 指令」**（讀檔用 Read、搜內容用 Grep），**或派工即給 `continueLoopOnDeny: true`**。2026-11-30 實例：nemotron 首派之唯讀審查，模型自行呼叫 `ls`，被 `bash: ask` 自動拒絕而**整個工作階段結束**（離開碼 0）。二擇一之取捨：寫進提示詞不改任何規則、仍是機械鎖，但仰賴模型照辦，模型仍可能自行呼叫 shell；給 `continueLoopOnDeny: true` 則被拒後續跑，代價見上條——被鎖擋下之回覆可能變成非空而被 `nonempty` 放行、遞補鏈不換家。無論採哪一種，收回後仍以事件流或 `finish` 檢查是否被拒結束（判別法第 1、2 點）。
- 與物件形 `external_directory` 並用：實測 1 次（放行一個專案外夾、另一個專案外夾未列入、再加一個專案內之檔，三個 write 同一步驟發出），放行夾寫出、未列入夾被拒但工作階段續跑、專案內寫出，最後回 `S1=OK S2=FAILED S3=OK`。
- 版本不認此鍵或不想用時：提示詞中全部路徑以絕對路徑給定並請模型逐字照抄，不讓它自行拼寫；收回後照判別法檢查。

**`external_directory` 之預設與陷阱**（規則順序以 `opencode agent list` 在注入各 `config` 後實查；清單含本機累積之技能夾，隨機器不同）：

- 預設為 `*: ask`，其後為若干 `allow`：opencode 工具輸出截斷檔夾（`~/.local/share/opencode/tool-output/*`）、`%TEMP%\opencode\*`、本機發現之各技能夾。
- 使用者之規則接在預設之後，比對取**最後一筆**符合者（`findLast`），不看樣式之具體程度；字串形 `'deny'`／`'allow'` 展開為 `{ '*': 'deny' }`／`{ '*': 'allow' }`（實查 `'deny'` 與物件形之生效清單相同）。
- **不要以 `'deny'` 代替 `continue_loop_on_deny`**：①`deny *` 排在前述各 `allow` 之後，技能夾與 `%TEMP%\opencode\*` 之放行因而被蓋過（由規則順序推得，兩處之實際讀取未測）；截斷檔夾之 `allow` 在使用者規則之後再出現一次（`opencode agent list` 注入 `'deny'` 後，生效清單之最末兩筆為 `external_directory deny *` 與 `external_directory allow <截斷檔夾>/*`；第二次出現之來源未查明，是實查清單所見），故**不被蓋過**（實測：bash 輸出 3000 行被截斷存檔後，read 該存檔成功；使用端回報推測之「截斷檔讀不到」未重現）。②`deny` 之錯誤訊息把整份相關規則塞回對話（實測 87 條、13.6 KB，含本機技能夾之絕對路徑），每被拒一次付一次，路徑清單並送往模型供應商。③專案外路徑一律失敗，連任務合法需要之專案外輸出夾也不例外（由規則順序推得，未測）；要放行得另補物件形規則。
- **不要以 `'allow'` 代替**：專案外之任意寫入全部放行（實測專案外之檔寫出）；模型打錯夾名之絕對路徑時，檔案會靜默落在錯誤位置，是用「成品落錯地方」換「工作階段不結束」。
- 真要放行特定專案外之輸出夾：物件形 `external_directory: { '<夾>/*': 'allow' }`，正斜線與反斜線樣式實測各 1 次皆寫出；其餘專案外路徑仍落在預設 `ask`（實測 1 次：另一個未列入之專案外夾之 write 被拒）。
- **專案邊界**：判定「專案外」之基準是 opencode 的專案根，`cwd` 落在 git 倉庫內時是倉庫根，不是 `cwd` 本身。實測 1 次：`cwd` 為某倉庫內之子夾，同倉庫之兄弟子夾以絕對路徑寫入未被詢問而寫出。所以最小重現之專案夾須自行 `git init`；實際派工之「專案外」是倉庫之外（無 git 時為 `cwd` 之外，讀碼推論，未測）。

**轉接器之判別與處置**（w-dispatch-ai 1.0.109 起；README 行為變更第 81 條，帳本 R-OCDENY-1；1.0.90 之 `detectTruncation: true` 已把最後一步之終止原因放進成功結果之 `finish`，被拒結束者為 `tool_calls`）：

- **兩種判讀來源**：①事件流（`detectTruncation: true`——轉接器自加 `--format json`，或呼叫端自給 `--format json` 且 `detectTruncation: true`）：已知事件之最後一筆為 `step_finish`、其 `reason` 為 `tool_calls`，且該步內有 `status: error`、訊息含 `rejected permission` 之 `tool_use` 才判；規則 `deny`（訊息 `The user has specified a rule…`）、自行續跑（最後一步為 `stop`）、被拒之後仍有事件、**被拒之同一步已有可見文字**（模型已交出答案，被拒者為附帶之 `todowrite` 等）皆不判。②預設輸出格式：stderr 見簽章行 `permission requested: <類別> (<樣式>); auto-rejecting` **且 stdout 為空**才判（stdout 非空者可能是續跑，如使用者自己的 opencode 設定已開 `continue_loop_on_deny`，不誤判）。
- **結果**：`ok: false`、`errorType: 'denied'`、`error` 以 `PERMISSION_DENIED:` 開頭，另帶 `failureDetail`、`deniedTool`（事件流來源）、`deniedRule`（`<類別> (<樣式>)`，stderr 來源）；不帶 `finish`／`outputChars`；不讀日誌檔取上游原因。**原被 `validate: 'nonempty'` 擋下之 `validation` 者亦改標 `denied`**（判別法第 4 點之「`nonempty` 擋得住」之情形即歸此）；只處理成功與僅驗證失敗之結果，離開碼非 0、逾時、額度等失敗不改標。`dispatchAiFallback` 視為規則決定（同規則下換金鑰必然再被拒），**整組跳過、改派下一條目**。呼叫端判定：`r.ok === false && r.errorType === 'denied'`；處置見判別法第 5 點。
- **內建條目**：10 條 `ocgo:` 條目已開 `detectTruncation`（走事件流）；`oc:` 條目走預設格式（stderr 簽章；1.0.109 時 8 條，1.0.112 新增 `oc:opencode/hy4-flash-free` 後 9 條，1.0.127 新增 `iceman-free`、`seaglass-alpha-free` 後 11 條，皆未開 `detectTruncation`，2026-11-30 以 `providers.mjs` 實計）。內建條目（含唯讀條目）一律不帶 `continueLoopOnDeny`（唯讀條目加了則被鎖擋下之回覆變成「看似成功」而遞補鏈不換家）。
- **已知限制（仍須自行檢查）**：①自給 `--format json` 而未開 `detectTruncation` 者不判（stdout 是事件流、恆非空）；②預設格式下已有文字輸出才被拒者不判（無從確認會話是否續跑，仍回 `ok: true`）；③帶 `validate` 且 `maxRetries > 0` 時先重跑再改標。**所以被拒敏感之派工（可寫檔之長任務）一律開 `detectTruncation: true`**，並照判別法第 1、2 點對事件流或 `finish` 起疑。

### 派工前的能力探測

正式派工前，以**與正式派工相同的目錄與代理選項**跑一次最小探測：

```javascript
const probe = await wda.dispatchOpencode(
    '讀取 <目標檔絕對路徑> 並原文輸出第 1 行；'
    + '再於 <產出目錄絕對路徑> 建立 probe-out.txt，內容為 OK；'
    + '最後只回一行：READ=<第1行> WRITE=<DONE 或 FAILED>',
    { model, cwd, timeoutMs: 100_000, validate: 'nonempty' },   //探測維持短逾時、前景執行（壓在前景預設 120000 之內）；正式派工改走〈逾時與等待〉
);
// 只看 stdout 不算數：要確認 probe-out.txt 真的落地
```

探測失敗時先修目錄範圍與代理權限，不要改提示詞重試。

探測與正式派工之選項還要**一併決定是否停用指示檔與技能之自動載入**（`env: { OPENCODE_DISABLE_CLAUDE_CODE: '1' }`；只依提示詞行事之派工一律帶，見〈指示檔與技能之自動載入〉），兩者帶法要一致，否則探測過了不代表正式派工收到同樣之指示。

## 逾時與等待：正式派工一律 4 小時，以 detached 行程執行

**轉接器預設 300000（5 分鐘）遠遠不夠**：審計要把模組讀完、複審要逐格核對、寫測試還得把測試跑起來；本供應商的免費模型實測快慢差距極大（同一句話有的數秒回、有的要數分鐘，名為 lightning 的那支實測反而最慢），單次派工超過 1 小時已是常態。被逾時砍掉時 token 早就燒完卻拿不到任何結果——**逾時砍掉的不是等待時間，是整批已經付過錢的工作**，重派還要再付一次。

**正式派工一律 `timeoutMs: 14_400_000`（4 小時）。逾時是上限不是固定等待**——提早做完就提早回，給大不吃虧；給小才會兩頭空。適用於所有正式派工：審計、複審、調查、寫測試、跑測試、多檔重構、產長報告，以及任何要求逐項核對者。**唯一例外是能力探測與單問一句**：維持 1–3 分鐘、前景執行——探測本來就要快失敗。

### 為何不能在工具呼叫裡直接等

Claude Code 對每一種工具呼叫都有時限，到期即終止整個行程，`timeoutMs` 給多大都沒用：

| 呼叫方式 | 預設 | 上限 |
|---|---|---|
| Bash 前景 | 120000（2 分鐘） | 600000（10 分鐘） |
| Bash `run_in_background: true` | 1800000（30 分鐘） | 7200000（2 小時） |
| `Monitor` | 300000（5 分鐘） | 1800000（30 分鐘） |

2026-10-03 實測：`run_in_background` 設 `timeout: 60000` 的指令於 60 秒整被終止、沒給 `timeout` 的指令於 30 分鐘整被終止（通知皆為 stopped after reaching its background time limit）；同日以 `nohup … &` 自前景 Bash 啟動的 node 行程，在該次工具呼叫結束後照常跑完並寫出結果檔。所以 4 小時派工必須**脫離工具呼叫**：派工腳本以 detached 行程執行、過程與結果落檔，等待則用背景指令分段進行。

### 執行步驟（正式派工一律照做）

**步驟 1：寫派工腳本。** 提示詞先寫進 `./tmp/<案名>/prompt.md`，再寫 `./tmp/<案名>/dispatch.mjs`：

```javascript
// ./tmp/<案名>/dispatch.mjs —— 由步驟 2 以 detached 啟動；過程與結果一律落檔
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const dir = path.resolve('./tmp/<案名>');
const out = (name) => path.join(dir, name);
const skillsRoot = path.resolve('<本技能目錄之絕對路徑>', '..');
const wda = createRequire(import.meta.url)(path.join(skillsRoot, 'node_modules', 'w-dispatch-ai'));

fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(out('node.pid'), String(process.pid));   //步驟 3 判斷存活、中止時樹狀終止都靠它
let result;
try {
    result = await wda.dispatchOpencode(fs.readFileSync(out('prompt.md'), 'utf8'), {
        model: 'opencode/deepseek-v4.1-flash-free',
        extraArgs: ['--variant', 'max'],
        useStoredAuth: false,
        cwd: '<被派對象工作目錄之絕對路徑>',   //權限依〈權限〉一節之能力下限以 config.permission 收斂
        timeoutMs: 14_400_000,
        validate: 'nonempty',
        onStdout: (chunk) => fs.appendFileSync(out('stdout.log'), chunk),   //失敗結果只留 500 字元，過程靠這份
    });
}
catch (err) {
    result = { ok: false, error: `dispatch.mjs 例外：${err?.stack || err}` };
}
fs.writeFileSync(out('result.json'), JSON.stringify(result, null, 2));
```

走遞補鏈或工作流時，同樣用這支腳本包住整個呼叫（把 `dispatchOpencode` 換成 `dispatchAiFallback` 或工作流函數，`onEvent` 一併落檔，見下節「觀測點」），步驟 2、3 不變。

**步驟 2：以 detached 啟動。** 用前景 Bash 執行，立即返回；**不要**用 `run_in_background` 跑派工本身，那會讓它受上表時限約束：

```bash
d=./tmp/<案名>; rm -f "$d/result.json" "$d/node.pid"; [ ! -e "$d/result.json" ] && [ ! -e "$d/node.pid" ] && nohup node "$d/dispatch.mjs" > "$d/run.log" 2>&1 &
for i in $(seq 1 30); do [ -s ./tmp/<案名>/node.pid ] && break; sleep 1; done; cat ./tmp/<案名>/node.pid   # 印得出 PID 才算啟動成功；30 秒仍無先讀 run.log
```

**啟動前先刪上一輪之 `result.json`、`node.pid` 並回驗不存在**（上列第一行）：重派、續接或先試跑後正式跑而沿用同一 `./tmp/<案名>/` 時，舊 `result.json` 使步驟 3 立即回 `DONE`（讀到的是上一輪之結果），舊 `node.pid` 使存活判斷看到舊 PID（已結束則誤報 `CRASHED`，已被其他行程重用則誤判仍在跑）。刪除由 agent 於啟動前做，不放在 `dispatch.mjs` 開頭（等待若在 node 啟動完成前即掛上，仍會先看到舊檔）；要保留上一輪結果者先改名搬開（如 `result.prev.json`）。同一原則見 skill[role-setup-scheduler-for-session]〈配方 E〉（四個 dispatch-* 技能本段相同，改一處要四處同步）。

**步驟 3：分段等待。** 用背景 Bash，`timeout` 必須明給 `7200000`（不給就是 30 分鐘）；迴圈在第 6900 秒自行結束，趕在上限之前回報：

```text
Bash({ run_in_background: true, timeout: 7200000,
  description: '等待派工 <案名>（本段至多 115 分鐘）',
  command: 'd=./tmp/<案名>; end=$(( $(date +%s) + 6900 )); while [ ! -f "$d/result.json" ] && node -e "process.kill(+process.argv[1],0)" "$(cat "$d/node.pid")" 2>/dev/null && [ "$(date +%s)" -lt "$end" ]; do sleep 30; done; if [ -f "$d/result.json" ]; then echo "DONE $(date +%H:%M:%S)"; elif [ "$(date +%s)" -ge "$end" ]; then echo "STILL-RUNNING $(date +%H:%M:%S)"; else echo "CRASHED $(date +%H:%M:%S)"; tail -20 "$d/run.log"; fi' })
```

通知回來後依輸出的第一個字處置：

| 輸出 | 意義 | 處置 |
|---|---|---|
| `DONE` | `result.json` 已寫出 | 讀它，**再驗產物**——exit 0、非空輸出、轉錄裡的勾都不是成功判準（見〈權限〉） |
| `STILL-RUNNING` | 本段到期，派工仍在跑 | 原指令重掛下一段。累計超過派工應有的最長總時長（單次嘗試為 4 小時；遞補鏈與工作流依下節公式）仍未結束，才視為異常回報 |
| `CRASHED` | 行程已結束卻沒有 `result.json`（被外力終止、機器休眠、node 崩潰） | 讀 `run.log` 與 `stdout.log` 找原因；**找到原因前不要重派** |

**session 中斷或重開後**：派工照跑，不受影響（2026-10-03 實測：由 `claude -p` 的 Bash 工具以 `nohup` 啟動的行程，在該 `claude` 行程結束後照常跑完）；只有機器重開會中斷它。接手時先看 `./tmp/<案名>/`：有 `result.json` → 直接驗收；沒有、但 `node.pid` 的行程仍存活 → 重掛步驟 3；兩者皆無才考慮重派。**不要因為換了 session 就重派**——那正是浪費 token 的主因。

**中止**：Windows 用 `cmd //c "taskkill /F /T /PID <node.pid 之值>"`（`/T` 連同 opencode 子行程一起結束）；其他平台以 `kill` 終止該 PID 及其子行程。中止前先徵詢使用者。

### 逾時分層：五層都要放行

**任一層先到就被截斷**（套件 README 之「Timeout 總覽」明訂②④⑤的數值須嚴格遞增）：

| 層 | 誰在殺 | 預設 | 正式派工怎麼設 |
|---|---|---|---|
| ①呼叫端（Claude Code 的工具呼叫時限） | harness 終止整個行程 | 見上節表格，最長 2 小時 | 派工照〈執行步驟〉detached 執行，此層即不作用；只有等待受它約束，所以等待要分段 |
| ②轉接器 `timeoutMs`（單次嘗試） | 逾時終止程序樹 | 300000 | `14_400_000`（須為 1～2147483647 之整數或其十進位數字字串；其餘〔0、負數、小數、超過 2147483647、`Infinity`、`'0x10'`、包裝物件〕視為未給而用預設 300000，不夾上限、不報錯，1.0.92 起；`14_400_000` 在範圍內） |
| ③CLI 自身內層逾時 | — | `opencode run` **旗標表上沒有**此類旗標 | 不適用（只有 agy 有 `--print-timeout`） |
| ④單一名額之遞補鏈 `budgetMs` | 預算用盡即停止遞補 | `null`（不限） | 要嘛不給，要嘛 ≥ `鏈組數 K × 14_400_000`；給小了會把第②層壓下去 |
| ⑤工作流總時長 | 無獨立參數，由結構推導 | 無（刻意） | `runRolePipeline` 最壞 ≈ M×K×`timeoutMs`。K=4、M=3 配 4 小時就是 **48 小時**——先算再決定要不要拆階段 |

**最常見的假象**：`timeoutMs` 明明給了 4 小時，派工卻在 2 分鐘、10 分鐘、30 分鐘或 2 小時整斷掉——全是第①層砍的：派工掛在前景，或掛在 `run_in_background` 上（沒給 `timeout` 是 30 分鐘，給滿也只有 2 小時）。**只改 `timeoutMs` 沒用，派工一定要照〈執行步驟〉detached 執行**。

**單次派工還會乘上去的**：`timeoutMs` 是**每次嘗試**的上限，不是總時長；自訂 `validate` 的等待也算在同一次嘗試內（`src/runExecCli.mjs`）。`maxRetries: N`（N 須為 0～4294967295 之整數或其十進位數字字串；`Infinity`、`'0x10'`、小數、負數、超過上限視為未給＝0，1.0.109 起，修前 `Infinity` 會令驗證不過者近乎無限重試）時總時長約 `timeoutMs × (1+N)`，再加重試間隔（`retryDelayMs` 預設 5000，實際間隔為 `retryDelayMs × 已嘗試次數`、單次上限 15000）；**`TIMEOUT` 會被重試，每次耗滿 `timeoutMs`**；1.0.86 起有 `budgetMs` 時，每次重試之逾時以剩餘預算封頂、剩餘不足 `minAttemptMs` 即不再重試（1.0.85 以前不受 `budgetMs` 約束）。不重試、立即中止的只有確定性失敗：`ENOENT`（命令不存在、不存在的 `.cmd`／`.bat`、npm shim 的入口檔缺失——opencode 經 npm 全域安裝，套件被部分移除時就是這種）、exit code 2（參數錯誤）、`cwd` 不存在，以及子進程根本起不來的同步錯誤（命令列過長、權限不足、非有效執行檔、參數含空字元；這類結果 `code` 為 `null`、`errorType` 為 `spawn`）。

**走遞補鏈或工作流時，三個值必須成套設，缺一即壞**（以下皆為 `w-dispatch-ai/src/dispatchAiFallback.mjs` 之實際行為）：

```javascript
{ timeoutMs: 14_400_000, minAttemptMs: 14_400_000, budgetMs: K * 14_400_000 }  // K＝遞補鏈之組數
```

| 選項 | 預設 | 實際行為與陷阱 |
|---|---|---|
| `budgetMs` | `null`（不限） | 有給時**每次嘗試的逾時被壓成 `min(timeoutMs, 剩餘預算)`**；給得比 `timeoutMs` 小，4 小時等於白設；1.0.86 起 `0` 與負數為「已無時間」（不送出、回 `budget`），小數取整；被預算封頂而逾時之嘗試回 `budget`（事件 `budget-cut`），不記冷卻、不計連敗 |
| `minAttemptMs` | 20000 | **只有給了 `budgetMs` 才作用**。與 `timeoutMs` 同值時，第一家跑完剩餘必然不足 → 第二家永遠不開工；若 `budgetMs` 又給小了，**連第一次嘗試都不會發生**，直接回 `budget exhausted`（`errorType: 'budget'`），極易被誤讀成「額度用完」。1.0.109 起：呼叫端另給 `spawnGate.minAttemptMs` 時，取兩來源有效（正整數）值之**較大者**，守門與暫時性重試之預算判斷同一規則（修前呼叫端之物件優先；小數如 `1500.5` 現視為無效） |
| `cooldownMs` | `0`（關閉） | 內建觸發為 HTTP 429（REST 類）、逾時，以及結果之 `failureKind: 'rate-limit'`——`dispatchOpencode` 1.0.95 起把 CLI 之 429（`Rate limit exceeded`）回報為此值，故 `oc:` 條目之限流內建規則即抓得到、不必 `coolDetect`（見下列 `coolDetect`）；轉接器回報之額度用盡（`errorType: 'quota'`）另以冷卻理由 `quota` 處置（已對原始碼 1.0.128 核對，2026-11-30）。觸發後該條目**只被移到鏈尾不被移除**（前面全敗時仍會被試到，任一次成功立即解除），啟用期間「providers 順序即優先序」會被暫時重排。套件記載之實測：一次 107 秒請求中 72 秒耗在重複踩同一家，開冷卻後降至 15 秒。**只對有明給 `id` 的條目生效**；1.0.86 起可加長：`cooldownGrowth`（預設 1＝固定視窗）、`cooldownMaxMs`（預設 24 小時），視窗外再觸發即乘以 growth、成交歸零；另有持久連敗 `coolAfterFails`（整組皆敗連續 N 次即降序，給 `store` 才跨行程累計） |
| `coolDetect` | 無 | 內建觸發（上列）未涵蓋之字樣的補充入口（依賴注入；只能增加觸發、不能否決內建觸發）。**須為同步函數**：回傳 Promise 或拋錯皆視同 `false`。以字樣判定時先排除驗證失敗——其 `stderr` 帶驗證函數自己的訊息，可能誤中字樣：`(r) => r.errorType !== 'validation' && /FreeUsageLimitError/i.test(r.stderr \|\| '')`。注意 opencode CLI 遇免費池用盡（`Free usage limit reached`）或 `-free` 模型之 429（`Rate limit exceeded`）時本身**不會結束**（1.18.32、1.19.5 實測）；`w-dispatch-ai` 1.0.95 起 `dispatchOpencode` 自動加 `--print-logs --log-level ERROR` 並於主要請求之錯誤列出現時數秒內樹狀終止，額度用盡回 `errorType: 'quota'`／`failureKind: 'no-credit'`、429 回 `failureKind: 'rate-limit'`，遞補層內建冷卻即涵蓋，不必再以 `coolDetect` 讀字樣（1.0.94 以前以 `TIMEOUT` 回報；`--print-logs` 時 opencode 不寫日誌檔，`errorDetail.upstream` 改取自 stderr）。**`FreeUsageLimitError`（`Free usage limit reached…subscribe to OpenCode Go`）代表該免費模型當日額度用盡**（額度逐模型計，同一模型的 CLI 與 REST 共用該模型之額度；其他免費條目可能仍可用），冷卻只是把該條移到鏈尾，**不會恢復額度**；`opencode-go/` 前綴（`ocgo:` 條目）不受影響。**Go 額度到頂之字樣與 `run` 行為已有實例**（2026-11-16：週視窗到頂，錯誤列 `OpenCode Go usage limit reached (weekly, resets in …)`，`run` 不結束；見「OpenCode Go」）：`w-dispatch-ai` 1.0.96 起 `dispatchOpencode` 讀到即終止並回 `errorType: 'quota'`＋`limitScope: 'key'`，不必為它預寫簽章（5 小時、月視窗到頂之字樣仍無實例） |
| `shouldStop` | 無 | 4 小時派工中途要止損的唯一手段：於每次嘗試之間，**以及 `spawnGate` 守門等待中**檢查，回 `ABORTED`／`errorType: 'aborted'`。它不會中斷進行中的那一次嘗試（守門等待尚未 spawn，所以可中止）；同為**同步契約**，回傳 Promise 視同 `false`（等於從不止損）。1.0.109 起：呼叫端另給 `spawnGate.shouldStop` 時兩來源以「**或**」合併（任一回傳恰為 `true` 即中止；修前呼叫端給了則遞補層之中止請求不能中止守門等待） |
| `spawnGate` | 未給＝預設啟用（1.0.73 起） | CLI 類（`oc:`／`ocgo:` 條目亦是）**每次 spawn 前**的機器級守門：機器上 `opencode.exe` 數 ≥ `max(1, 核心數−1)`、RAM 已用 >85%、全機 CPU >90% 任一成立即等，每 10 秒再查，累計等逾 10 分鐘即放行；計數或取樣本身失敗亦放行（fail-open，守門不會成為新的失敗來源）。**預設只對 opencode 啟用**——依據是套件在 8 核心 Windows 機之實測：`opencode.exe` 單次短呼叫約占 1.1 核心，而 claude／codex 等候回應時幾乎不占 CPU，故另三家預設不限（見其技能；`agy` 未測）。只守 `exe` 為真的 `opencode`（假 CLI、包裝腳本不守，明給 `true` 或物件才守）。`false` 關閉；物件逐鍵覆寫 `maxCli`／`ramUsedMax`／`cpuMax`（各可 `false` 關該項）、`pollMs`、`gateWaitMaxMs`，非預期之值改用預設而不報錯；放在遞補層頂層為各條目共用，條目自帶者**整個取代**、不逐鍵合併。等待在 spawn 之前，**不計入該次 `timeoutMs`**，有 `budgetMs` 時計入預算；1.0.109 起有期限（`budgetMs` 換算之期限與呼叫端 `spawnGate.deadlineAt` 取較早者）時，探針逾時亦不超過「期限 − `minAttemptMs` − 現在」、排互斥鎖之等候受同一期限約束，到點即 fail-open 放行（`onTrace` 之 `fail-open` 事件 `reason` 為 `'deadline'`／`'lock-timeout'`；因期限縮短而逾時者不算探針故障、不冷卻）。結果實際等過才帶 `gateWaitedMs`、逾時放行者另帶 `gateFailOpen: true`。成本（套件實測）：首次檢查或閒置逾 10 秒後約 +1.1 秒，之後約 +0.07 秒 |
| `quotaGate` | 未給＝預設開（Go 條目 1.0.73 起；訂閱類條目 1.0.79 起） | **對 `ocgo:` Go 條目**（有金鑰者）：選到某把金鑰前先以 `opencodeGoUsage` 查**該金鑰所屬工作區**之用量，任一視窗（5 小時／週／月）`percent ≥ 95`（`rollingMax`／`weeklyMax`／`monthlyMax` 可調、`false` 關該視窗）或端點明說 `rate-limited` 即**略過該把金鑰**、不派，視同沒額度（事件 `quota-skip`、`tried[].outcome: 'quota-skip'`）；組內每把皆略過時，整條鏈最後一筆失敗若屬此類，`error` 為 `QUOTA_EXHAUSTED: …`、`errorType: 'quota'`。結果快取 60 秒（`cacheMs`）、到期重查，用量降回門檻即恢復，**不盲信 `resetsAt` 冷卻到該時刻**。端點是實測所得、官方未載，所以**端點失敗、欄位缺少、`percent` 非數字、未知狀態字一律不擋**（另發 `quota-gate-error` 事件）；`false` 關閉。這是「到頂前即停」；`rate-limited` 狀態字已於 2026-11-30 本機實見（第 1 把金鑰之月視窗 100%，`limited: true`、`limitedWindows: ['monthly']`），**到頂之金鑰被略過（事件 `quota-skip`、`source: 'usage-api'`）、改用下一把金鑰，全部到頂才回 `QUOTA_EXHAUSTED`／`errorType: 'quota'`**（換把已實證，見「OpenCode Go」〈`quotaGate` 擋的是整把金鑰〉）；**代價**：到頂金鑰上免費期模型（如 `beam-free`）以 `quotaGate: false` 呼叫仍成功，預設卻被連同略過，是否改由套件裁示、未改；到頂後 `run` 的行為另有 2026-11-16 實例（週視窗，見「OpenCode Go」：`dispatchOpencode` 1.0.96 起讀到錯誤列即終止並回 `errorType: 'quota'`）。**1.0.79 起同一個 `quotaGate` 鍵另作用於訂閱類條目**（`claude` 無金鑰者、`codex`、`antigravity`；預設只對真的 claude／codex／agy 執行檔）：先讀額度帳（`store.quota`）、再查用量，任一視窗 ≥95% 即略過整個條目，細節見 skill[dispatch-claude]、skill[dispatch-codex]、skill[dispatch-antigravity]；Go 條目的判定、快取與事件逐案不變，`quota-skip` 事件與 `tried` 項僅多一個 `source: 'usage-api'`。`quotaGate: false`（遞補層頂層或單一條目）一併關閉兩類 |

遞補鏈遇到 `TIMEOUT`、`spawn`（子進程起不來，含命令列過長）、`denied`（`ask` 被自動拒絕而結束，1.0.109 起，見〈`ask` 被自動拒絕…〉）或 `params`（參數與設定檢核失敗，如 `config` 不可序列化、`env` 不可讀或給了非物件、`exe`／`cwd`／`useStoredAuth` 給了而無效、`key` 有效而 `provider` 無效）時**整組跳過**，不在同組內逐把換金鑰——第三方兩條有多把金鑰時，依 `next-key`／`skip-group` 計數的數字會因此變小。1.0.109 起條目層之 `params` 失敗（含上述安全相關 opt 給了而無效）於發 `try` 事件**之前**即判，**不發 `try`**（`onUsage` 不入帳；仍進 `tried`）；轉接器自身才得知之 `params`（如 `model` 缺漏、`config` 不可序列化）仍在 `try` 之後，結果帶 `attempts: 0` 可辨。1.0.110 起此「發 `try` 之前即判」另涵蓋條目層之 `model`、`outputTokenMax`、`config`（給了而非字串亦非一般物件；其不可序列化〔BigInt、循環參照等〕仍由轉接器於序列化時判）給了而無效，以及 `env` 資料屬性之值非字串（getter 不執行，由轉接器物化時才判，那時 `try` 已發）；這些條目同樣不發 `try`、`onUsage` 不入帳。

**`budgetFor()` 有陷阱，不要照抄**：它**只累加條目自己的 `timeoutMs`**（未帶者以統一預設 300000 計），讀不到你寫在 opt／`defaults` 的那一個；而套件內建的 providers 條目**刻意一條都不帶 `timeoutMs`**（1.0.54 實查 24 條皆無），所以 `budgetFor(內建條目)` 恆為「條目數 × 300000」（24 條就是 120 分鐘）——比你的 4 小時還小，反而把它壓下去。**本技能教的「直接引用 `providers.mjs`」正好踩中這一點**：要用 `budgetFor()` 就得先把 `timeoutMs: 14_400_000` 逐條寫進每個條目（用 `resolveProviders` 的 `patch` 逐 id 覆寫，別自己 map 回傳值），否則直接寫 `K × 14_400_000`。

**4 小時派工要留觀測點**：`dispatchAiFallback` 的 `onEvent` 會逐步回報 `'try'`／`'ok'`／`'next-key'`／`'skip-group'`／`'budget-out'`／`'aborted'`（`spawnGate` 守門等待中被 `shouldStop` 中止亦同，此時 `tried` 末項 `outcome` 為 `'aborted'`）／`'cooled'`，以及一組試完仍無成交時的 `'group-exhausted'`（1.0.39 起，帶 `attempted`／`by`／`errorTypes`；`attempted` 不計 `quota-skip` 者），失敗事件另帶 `errorType`、被拒回覆與 stderr；1.0.73 起另有 `'quota-skip'`（`quotaGate` 因 Go 用量略過某把金鑰，帶 `windows`／`until`；1.0.79 起另帶 `source`：`'usage-api'`／`'ledger'`／`'limit-text'`，`tried[].outcome: 'quota-skip'` 亦帶 `source`，Go 條目恆為 `'usage-api'`，訂閱類條目被略過時略過的是整個條目）與 `'quota-gate-error'`（用量查詢失敗、該把照派，同一把金鑰快取期間只發一次）。沒掛它的話，四小時內看不出是卡在哪一家、還是早就跳完整條鏈在空轉。detached 執行時把事件一併落檔，等待期間隨時可讀：`onEvent: (ev) => fs.appendFileSync(out('events.log'), JSON.stringify(ev) + '\n')`（事件皆為純欄位物件；回呼拋出例外或回傳被 reject 的 Promise 都不影響主流程，也不會被等待）。

**opencode 派工會先等守門**：預設受 `spawnGate` 約束，同機同時有多個 opencode 派工（含他專案、他行程）時，後到者可能在 spawn 前先等，最久 10 分鐘才放行。detached 派工腳本之等待估算（觀測點、`STILL-RUNNING` 的最長總時長）要預留這段——它不計入 `timeoutMs`，所以 4 小時逾時不會變短，但牆鐘時間會變長。要看有沒有在等：看結果之 `gateWaitedMs`，或在 `spawnGate` 物件掛 `onTrace`（同步回調，事件 `check`／`wait`／`pass`／`fail-open`）一併落檔。要嚴格上限者由單一行程派工（跨行程之預約只是提示、不是鎖，兩行程同一毫秒內仍可能各放行）。

**併發派工會被錯開，還可能自動重試一次**（1.0.77 起，只對 opencode）：

- `spawnGate.minGapMs` 預設 1500 ms，同行程 N 個併發之最後一個約多等 (N−1)×1.5 秒；不計入 `timeoutMs`，但計入遞補層之 `budgetMs`，有預算者排在後面會以較短逾時放行。`false` 關閉。事件 `gap-wait`。
- 失敗訊息含 `database is locked`、非逾時、失敗 <15 秒且 stdout 尚無 `tool_use` 事件者，等 2 秒、再過守門後同家重試一次，不佔 `maxRetries`，無關閉開關。故 `attempts` 可能為 2；不要假設 `attempts ≤ maxRetries＋1`。事件 `transient-retry`（`opt.onTrace`）。
- 這兩項之預設值與字樣未在真實競爭下重現驗證（套件帳本 R-SPAWNGATE-4、5）。仍見此字樣時保留完整 stderr、stdout 與同時啟動數再回報。

**工作流層的覆寫順序**（細者覆蓋粗者）：`dispatchAiWkf` 的 `defaults` → 各工作流 `callOpt` → 階段／名額規格 → provider 條目。把 4 小時寫在 `defaults`、而某條目自帶較小的 `timeoutMs` 時，**條目會贏**。另外 1.0.49 起呼叫層的 `validate`（含寫在 `defaults` 者）會與工作流的 `parse`／`check` **取交集**，兩者皆過才算過——此前被靜默忽略，舊設定升版後可能開始擋下回覆而換家。

**與套件內建規劃的關係**：`w-dispatch-ai/src/providers.mjs` 檔頭的 timeout 規劃以「單一 AI 工作約 15 分鐘」估出 `timeoutMs: 1_200_000`，那是一般複雜任務的估法；**正式派工以本節的 4 小時為準**，不要照抄 20 分鐘把它調回去。套件內部四層（②～⑤）的權威整合說明在套件 README 的「Timeout 總覽」一節；第①層是呼叫端的事，README 不涵蓋。

**被砍時要保住已完成的部分**：失敗結果的 `stdout` 只會留 500 字元（`wsemi/src/execCli.mjs`；驗證失敗者同，見 `src/runExecCli.mjs`），所以正式派工一律掛 `onStdout` 邊跑邊落檔——〈執行步驟〉的範本已寫入 `stdout.log`，不要拿掉，否則被砍就真的什麼都不剩。**有注入金鑰時（`key`＋`provider`，或 `env` 自給／繼承之 `OPENCODE_AUTH_CONTENT` 所含之金鑰；1.0.114 起）`onStdout`／`onStderr` 收到的是已遮蔽之文字（`***`）且以列為單位**：一列要等換行才送出，呼叫端行程被外力終止時最後未滿一列不會落檔；逾時被終止者照常補送尾段。結果之 `stdout`／`stderr`／`error`／`failureDetail`／`deniedRule` 亦同字樣遮蔽；REST 條目（`api-*`）之錯誤路徑之 `stderr`／`error` 亦已遮蔽金鑰；**1.0.118 起成功路徑亦遮蔽**：`stdout`／`answers`／`usage`／`finishReason`（閘道回顯金鑰時由原樣變 `***`；`validate` 仍收原文）。副作用：呼叫端以 `headers` 自給之非白名單標頭值（如 `X-Env` 之值）之字樣若出現於合法模型輸出，亦被遮為 `***`，下游無失敗訊號——自給標頭之值勿與預期輸出之字樣相同。

**逾時與假成功是兩回事**：逾時被殺時 `errorType` 為 `timeout`；權限被擋而 `ask` 被自動拒絕者，1.0.109 起回 `ok: false`、`errorType: 'denied'`；但提示詞層被禁止寫檔（模型自行不寫）、或鎖擋下後模型照常作答者仍是 `ok: true`／exit 0，**不會產生 `errorType`**——除非掛了 `validate` 而回覆恰為空字串，才會轉成 `validation` 失敗（見〈權限不足是 exit 0 的假成功〉）。看到「沒有結果但也沒有錯誤」先分清是哪一種，別互相誤診。

## 額度查詢：免費池沒有，Go 有 `opencodeGoUsage`

套件自 `src/quota/` 提供三支訂閱制 CLI 的額度查詢函數：`getQuotaClaude`、`getQuotaCodex`、`getQuotaAntigravity`。**沒有 `getQuotaOpencode`，也不該期待有**——那三家查的是「本機該 CLI 當前登入帳號」的訂閱額度窗口（5 小時／7 天等），而 OpenCode 的免費池（`oc:opencode/*`）走的是免費型錄，沒有對應的可查端點。免費池的限流只能事後從失敗結果判讀：1.0.95 起 `dispatchOpencode` 讀到錯誤列即終止，免費池當日用盡回 `errorType: 'quota'`／`failureKind: 'no-credit'`、429 回 `failureKind: 'rate-limit'`，遞補層內建冷卻即涵蓋（見〈逾時分層〉之 `cooldownMs`／`coolDetect` 列）；其餘未歸類之字樣才需自給 `coolDetect`。**不要為了「先查額度再決定派不派」去翻 `src/quota/`**，那裡沒有你要的東西。

**唯一例外是 Go 訂閱：1.0.72 起匯出 `opencodeGoUsage({ key, baseURL, timeoutMs })`**（`src/opencodeGoUsage.mjs`，不在 `src/quota/`），以已訂閱 Go 的工作區金鑰查 5 小時／週／月三個視窗的用量：

- **端點原為實測所得（2026-11-03 時官方文件全文沒載，Go 頁只說「可在 Console 追蹤用量」）；2026-11-30 套件查得官方 Go 頁已改址為 `https://opencode.ai/docs/console/go/`（舊址 `/v2/docs/console/go/` 301 轉址），且已載本端點與回應形狀（401、403 `EntitlementError`）——「官方文件沒載」之舊句已不成立，套件之描述尚未改寫（列待辦），本技能未自行讀官方頁**：`GET …/inference/go/v1/usage` ＋ `Authorization: Bearer`，已訂閱 200、未訂閱 403 `EntitlementError`、無金鑰／假金鑰／只給 `x-api-key` 一律 401。上游 PR 的回應形狀與今日實測不同（形狀曾變），所以函數對形狀逐項驗證、不符即以 `errorType: 'parse'` 失敗，不猜測、不補預設——**不是官方承諾，可能無預警改變**。
- **回三視窗原值，不換算金額**：`usage.rolling`／`weekly`／`monthly`，各為 `{ status, percent, resetsAt }`（`percent` 為 0～100 整數）。端點無分模型用量、無金額（只回整把金鑰的百分比），「某模型還剩幾次」得依官方各模型月額表自行換算（該表已抄入套件 `providers.mjs` 檔頭，2026-11-07 抄錄、未實測）。
- **判讀用 `available`（三視窗皆在且 `status` 皆為 `'ok'`），不要用 `!limited`**：`limited` 只在某視窗恰為 `'rate-limited'` 時為真（`limitedWindows` 列出是哪些），視窗缺漏或出現未知狀態字時 `available` 為 `false`、`unknownStatus` 列出它們——未知值不得當正常。
- **`nextResetAt` 取被限視窗 `resetsAt` 的最晚者**（同時被限的多個視窗須全部重置才恢復；取最早者會在其餘視窗仍被限時誤判可用），被限視窗有任一個缺漏或無法解析時為 `null`；此為依狀態語意的推論，**撞限後實際何時恢復未驗證**。`'rate-limited'` 這個狀態字原來自第三方記載，**2026-11-30 本機首次實見**（第 1 把金鑰之月視窗 `percent: 100`、`status: 'rate-limited'`；函數回 `limited: true`、`limitedWindows: ['monthly']`、`available: false`，`quotaGate` 據以略過該把）；`nextResetAt` 在該情形之實際值與其後恢復時刻，本技能未驗。
- **永不 reject**：失敗以 `ok: false` 加 `errorType`（`params`／`auth`／`forbidden`／`ratelimit`／`http`／`parse`／`timeout`／`network`／`toolarge`／`other`，是額度查詢共用的詞彙，與轉接器的不同）回報；403 且本文為 `EntitlementError` 時另帶 `noGoSubscription: true`（金鑰有效但其工作區沒有 Go 訂閱，與一般 403 區分）。`key` 須為 6 字元以上、無空白的可見 ASCII，否則 `params` 失敗且不發請求；金鑰只放在 `Authorization` 標頭，不入結果、錯誤訊息與日誌，但**會送往 `baseURL`，勿指向不信任的主機**；`baseURL` 未給（`undefined`／`null`）用預設官方網址；**給了而非 http(s) 網址者回 `params`、不發請求**（1.0.109 起；修前視為未給而改用預設官方網址，金鑰因而改送官方）。
- **遞補層 1.0.73 起預設以 `quotaGate` 接這個函數**（見〈逾時與等待〉選項表）：選到 `ocgo:` 條目之某把金鑰前先查用量，任一視窗 `percent ≥ 95` 即略過該把金鑰；判定只認「成功回應且 `percent` 為有效數字 ≥ 門檻」或「`status` 明確 `rate-limited`」，查詢失敗與未知形狀一律不擋。它是「到頂前即停」；呼叫中途才到頂者由 `dispatchOpencode`（1.0.96 起）偵測錯誤列即終止並回 `errorType: 'quota'`（見「OpenCode Go」）。單次派工、自訂排程仍宜派工前先查 `available`，並一律以 `timeoutMs` 封頂（防未知形狀）。因端點只回整把金鑰的百分比，`quotaGate` 擋的是該把金鑰的全部 `ocgo:` 條目（含不計額度的免費期模型），見「OpenCode Go」。同一個 `quotaGate` 鍵自 1.0.79 起另作用於訂閱類條目，與本節的 Go 用量無關，見〈逾時與等待〉選項表。

## 轉接器契約（w-dispatch-ai 1.0.110）

**給了而無效之處置（1.0.109 起，勿再依賴「無效即退回預設」）**：影響安全或計費路徑之 opt（`exe`、`cwd`、`env`、`key`、`useStoredAuth`，以及 `key` 有效時之 `provider`）**給了而無效即以 `params` 拒絕**（`ok: false`、`attempts: 0`、不起子程序、訊息不回顯值）；`undefined`／`null` 才視為未給。`timeoutMs`、`maxRetries` 等量級／次數類則**視為未給而用預設**（不報錯）。**維持現狀（給了無效仍沿用既有設定或預設）**：`agent` 給了無效（回 `build` 代理）、`provider: ''`（含 `key` 有效時）、`provider` 無效而未給 `key`。要用預設就**不給該欄**。

**1.0.110 起再加三類，同樣回 `params`、`attempts: 0`、不起子程序（見下表各列）**：①影響計費之 `model`（給了而非原始非空字串）——修前整段 `-m` 旗標不出現而改用 CLI 預設模型；**`model: ''` 與未給照舊不帶旗標**；`outputTokenMax`（給了而非正整數）——修前悄悄改用預設 128000 或呼叫端環境之值；`config`（給了而非字串亦非一般物件）——修前被略過而沿用使用者既有設定檔（其內可載 model、provider 之預設，計費路徑隨之改變）。②`env` 各變數之值須為字串——`undefined` 合法（代表移除該變數，可遮蔽繼承值）、`''` 合法；`null`、數字、布林、物件、陣列、包裝物件、函數、`Symbol`、`BigInt` 回 `params`（修前被 Node 轉成字面字串 `'null'`／`'123'` 交給子程序，`Symbol` 則使 spawn 拋錯；訊息只寫不合規個數與首個之 `typeof`，不含值與變數名），**要移除變數就給 `undefined`，不要給 `null`**；`filterOpencodeFree` 之 `env` 同。③條目展開之同類收嚴見〈展開後的後處理：`exes` 與 `patch`〉。**仍維持「給了無效視為未給」者**（不改變計費）：`agent`（無效退回 `build`）、`stopOnLimit`、`detectTruncation`、`continueLoopOnDeny`、`maxRetries`、`timeoutMs`、`retryDelayMs`、`extraArgs`、`spawnGate` 等。

| 選項 | 轉接器預設值 | 行為 |
|---|---:|---|
| `exe` | `opencode` | 執行檔名稱或絕對路徑；給了而非非空字串（含 `''`）回 `params`（1.0.109 起，修前退回 PATH 上之 `opencode`） |
| `model` | 省略 | 展開為 `-m <provider/model>`；給了而非原始非空字串回 `params`（1.0.110 起，修前整段旗標不出現而改用 CLI 預設模型）；未給（`undefined`／`null`）與 `''` 照舊不帶旗標 |
| `agent` | `build` | 展開為 `--agent build` |
| `key`、`provider` | 省略 | 兩者同時存在時建立單次程序用的 `OPENCODE_AUTH_CONTENT`；`key` 給了而無效回 `params`（1.0.105 起）；`key` 有效而 `provider` 給了非空字串以外之定義值回 `params`（1.0.109 起；`provider` 未給或 `''` 者維持現狀＝不注入） |
| `useStoredAuth` | `true` | **1.0.34 新增**。`false` 時注入空憑證 `{}`，令本次不讀 `auth.json` 而以匿名免費存取；已同時給 `key` 與 `provider` 時不作用。只接受布林值（1.0.109 起給了非布林回 `params`，修前視為 `true`），**不開放自填內容**（實測空字串無效） |
| `config` | 省略 | 將物件／字串注入為 `OPENCODE_CONFIG_CONTENT`；不可序列化（BigInt、循環參照）或不可讀時回 `errorType: 'params'`（1.0.48 起，此前 reject）；**須為字串或一般物件**：給了而非兩者（數字、布林、陣列、`Map`、函數、包裝物件等）回 `params`、不起子程序（1.0.110 起，修前被略過而沿用使用者既有設定檔，其內可載 model、provider 之預設）；未給（`undefined`／`null`）、`''`、字串（含非 JSON 者，原樣注入）、一般物件（序列化後注入）照舊 |
| `outputTokenMax` | `128000` | 單次回應輸出上限（注入 `OPENCODE_EXPERIMENTAL_OUTPUT_TOKEN_MAX`，見〈推理模型長提示詞回空字串或被截斷：單次輸出上限〉）；須為正整數（數字或其十進位數字字串），給了而無效回 `params`（1.0.110 起，修前悄悄改用呼叫端環境之值或預設）；未給才走「呼叫端環境已設之有效值 ＞ 預設 128000」，環境內之無效值仍視為未給 |
| `continueLoopOnDeny` | `false` | **1.0.109 新增**，自用鍵、不轉交 `execCli`。恰為 `true` 才把 `experimental.continue_loop_on_deny: true` 併入注入之 `config`，令 `ask` 被自動拒絕時只把錯誤交回模型、工作階段續跑（權限規則不變）；其餘值視為未給。唯讀條目不建議加；細節見〈`ask` 被自動拒絕…〉 |
| `env` | 省略 | 額外子程序環境變數，與轉接器注入的 `OPENCODE_AUTH_CONTENT`／`OPENCODE_CONFIG_CONTENT`／`PWD` 合併後交出；以淺層副本轉傳（只讀一次）；**給了而非可讀之一般物件（字串含 `''`、數字、布林、陣列、`Map`、函數、包裝物件、不可讀者）於啟動前回 `errorType: 'params'`**（1.0.109 起，修前非物件視為未給而令子程序繼承 `process.env`）；**各變數之值須為字串**（1.0.110 起，`undefined` 與 `''` 合法，`null`、數字、布林、物件等回 `params`，見本節開頭） |
| `extraArgs` | `[]` | 接在 OpenCode 固定參數之後 |
| `timeoutMs` | `300000` | 逾時時終止程序樹；須為 1～2147483647 之整數或其十進位數字字串，其餘（0、負數、小數、超過上限、`Infinity`、`'0x10'`、包裝物件）視為未給而用 300000，不夾上限、不報錯（1.0.92 起） |
| `cwd` | 目前目錄 | 傳給子程序的工作目錄；給了而非非空字串（含 `''`）回 `params`（1.0.109 起，修前退回目前目錄）；其絕對路徑同步注入 `PWD`（opencode 以繼承的 `PWD` 優先於真實 cwd 決定 session 目錄），呼叫端 `env` 內的 `PWD` 會被覆寫 |
| `validate` | 省略 | 由套件自身判定（`src/runExecCli.mjs`；1.0.49 起不交 `execCli`）：規則字串或自訂函數，函數可回傳 Promise，等待時間算在同一次嘗試的 `timeoutMs` 內；拋錯、reject、逾時皆為 `OUTPUT_VALIDATION_FAILED`（`errorType: 'validation'`） |
| `spawnGate` | 未給＝預設啟用 | **1.0.73 新增**，自用鍵、不轉交 `execCli`。每次 spawn 前守門（驗證不過而重試者每次重守；`maxRetries>0` 且未給 `validate` 之 `execCli` 自理重試不重守）；細節與預設之依據見〈逾時與等待〉選項表 |
| `maxRetries` | `0` | 須為 0～4294967295 之整數或其十進位數字字串，其餘（`Infinity`、`'0x10'`、小數、負數、超過上限）視為未給＝0（1.0.109 起）；以判定後之值轉交 `execCli` |
| `retryDelayMs`、`onStdout`、`maxBuffer` 等 | 依選項而定 | 原樣轉交給 `wsemi` 的 `execCli`；長任務建議掛 `onStdout` 邊跑邊落檔 |

提示詞透過 stdin 傳入。結果包含 `{ ok, stdout, stderr, code, error, errorType, durationMs, pid, attempts }`（守門實際等過時另帶 `gateWaitedMs`，逾時放行者再帶 `gateFailOpen: true`，`durationMs` 不含守門等待）；必須檢查 `ok`。子進程未能啟動時 `code` 為 `null`、`pid` 為 `undefined`、`errorType` 為 `spawn`（1.0.48 起回結果物件，此前部分情形會 reject）；`durationMs` 含驗證時間。1.0.81 起：失敗（非零離開、訊號結束、逾時）之 `error` 為 `Exit code N[ [分類]]: <尾段>`／`TIMEOUT after Ns: <尾段>`（尾段取子進程輸出之真正尾端並遮金鑰），另帶 `errorDetail: { exitCode, stderrTail, stdoutTail?, upstream? }`；opencode 條目失敗時另讀其日誌、取失敗時刻前後相符（`providerID`／`modelID`）之 ERROR 原因放入 `errorDetail.upstream`，並把分類（如 `[overloaded]`、`[prefill_cap_refused]`）放進 `error`——不必再人工對時翻日誌；日誌路徑以選項 `opencodeLog` 覆寫、`false` 關閉，找不到即略、不影響成敗。成功另帶 `finish`、`outputChars`。勿以 `error === 'Exit code 1'` 精確比對，改看 `errorDetail.exitCode`；`coolDetect` 之字樣判定照舊讀 `stderr`。

請使用 UMD 預設匯出：`import wda from 'w-dispatch-ai'`。

### 表以外的細節一律查原始碼（當前安裝版）

上表只列常用鍵。**細部設定、權限、實際可用的模型與供應商、錯誤分類等只要不確定，就去讀當前安裝版的原始碼，不要憑記憶或猜測**——技能寫的是查核當日的狀態，套件、CLI 與型錄都會滾動。

原始碼就在**技能根的 `node_modules/w-dispatch-ai/src/`**（見「套件裝在哪」一節）。**不要用 `npm ls` 或 `require.resolve` 查**——那兩者從當前專案解析，可能指到另一份。

| 想知道 | 讀哪個檔 |
|---|---|
| 完整選項、預設值、固定旗標與其順序、哪些鍵不轉傳給 `execCli` | `src/dispatchOpencode.mjs`（固定旗標順序為 `run` → `--agent <值>` → `-m` → `extraArgs`；自用鍵 1.0.109 為 18 個：`exe`／`model`／`key`／`provider`／`useStoredAuth`／`agent`／`config`／`extraArgs`／`input`／`env`／`outputTokenMax`／`detectTruncation`／`reshapeResult`／`opencodeLog`／`diagSecrets`／`stopOnLimit`／`stopRetryIf`／`continueLoopOnDeny`（`outputTokenMax`／`detectTruncation`／`reshapeResult` 1.0.75 起；`opencodeLog` 1.0.81 起；`stopOnLimit` 1.0.95 起；`continueLoopOnDeny` 1.0.109 起；`diagSecrets`／`stopRetryIf` 為內部鍵），`env` 由轉接器與憑證、設定、`PWD` 注入合併後再交出；其餘鍵經 `src/runExecCli.mjs` 轉給 `execCli`，`validate` 除外、由該檔自行判定；`ask` 被拒之判讀見 `src/opencodeDeny.mjs`、`src/parseOpencodeEvents.mjs`） |
| **實際可用、已實測過的模型與供應商條目**（含第三方 provider 的完整 `config`、金鑰環境變數、權限鎖、實測耗時與失敗碼） | `src/providers.mjs`——**本技能所有模型資訊的上游**，改模型前先讀它 |
| 有哪些 kind、何時用 CLI 類何時用 REST 類 | `src/adapters.mjs` 檔頭（判準只有一條：這次呼叫需不需要工具） |
| `validate` 規則語法與判定 | `src/buildValidator.mjs`（規則字串）與 `src/runExecCli.mjs`（判定流程）——**1.0.49 起 CLI 類不再走 `wsemi/src/execCli.mjs` 內建的驗證器**，規則語法與其逐字相同。`nonempty`／`json`／`min:N`，逗號串接須全部通過；自訂函數可回傳 Promise，拋錯或 reject 時 stderr 前綴 `validate threw: <訊息>`、逾時前綴 `validate timed out: did not settle within <N>s`。但**規則名稱打錯（如 `nonemtpy`）會被靜默忽略、等於完全沒驗**——判斷式沒有 `else` 分支，只有 `min:` 的參數打錯（如 `min:abc`）才算失敗。validate 字串要逐字核對，或直接傳自訂函數 |
| `errorType` 值域與判準 | `src/getErrorType.mjs` 檔頭一覽。CLI 類（本轉接器）用得到的只有 `params`／`timeout`／`spawn`／`validation`／`exec`（子進程未能啟動一律以結構判定為 `spawn`：`code` 為 `null` 且 `pid` 為 `undefined`），另 `dispatchOpencode` 自 1.0.95／1.0.96 起於讀到免費池用盡或 Go 到頂之錯誤列時自行回 `quota`、自 1.0.109 起於 `ask` 被拒而結束時回 `denied`（見下）；**其餘失敗一律歸 `exec` 不再細分**（各家 CLI 字樣隨版本漂移，套件刻意不維護簽章表）；`http`／`fetch`／`tool-unsupported`／`invalid-response`／`incomplete` 只出現於 REST 類，`budget` 只出現於遞補層；`aborted` 以遞補層為主，1.0.73 起 `spawnGate` 守門等待被 `shouldStop` 中止時 CLI 轉接器亦回此值（`error` 為 `ABORTED`、`attempts` 為 0），`quota`（`quotaGate` 略過之合成失敗結果，`error` 以 `QUOTA_COOLDOWN` 開頭、`failureKind` 為 `no-credit`；另 1.0.95／1.0.96 起 `dispatchOpencode` 讀到免費池用盡或 Go 到頂之錯誤列即回 `quota`）；**`denied`**（1.0.109 起：`ask` 被自動拒絕而結束之專用值，`error` 以 `PERMISSION_DENIED:` 開頭，見〈`ask` 被自動拒絕…〉）。要細分其餘 CLI 失敗就自己用 `coolDetect` 式注入判斷 |
| 額度查詢（**opencode 免費池無**）之函數、結構與詞彙 | `src/quota/`（三家訂閱制 CLI）；其 `errorType` 是另一套詞彙，與上列轉接器的不共用。Go 用量為 `src/opencodeGoUsage.mjs`（檔頭記端點來源、回應形狀、判讀語意與錯誤詞彙）；遞補層據以略過金鑰之 `quotaGate` 為 `src/goQuotaGate.mjs`（檔頭記判定、快取、不誤判到頂之規則，及「用量端點只回整把金鑰百分比」之限制）；訂閱類條目（claude 無金鑰者、codex、antigravity，1.0.79 起）為同一個 `quotaGate` 鍵之 `src/subQuotaGate.mjs`、額度帳 `src/quotaLedger.mjs`、共用判定與快取 `src/quotaJudge.mjs` |
| spawn 前機器級守門（`spawnGate`）：預設值與依據、同一瞬間整批放行之處理、成本實測、fail-open、逾時歸屬 | `src/cliSpawnGate.mjs` 檔頭（含 `onTrace` 事件型別）與 `README.md` 之「CLI spawn 守門」；接點為 `src/runExecCli.mjs`（四家轉接器共用之單一入口） |
| OpenCode Go 之全貌（provider 分流、金鑰變數、隱私前提、錯誤字樣、為何不收 REST 類；1.0.78 起另含 Go 型錄漂移紀錄、未收模型清單、官方月額表與用量端點限制） | `src/providers.mjs` 檔頭【OpenCode Go】段與 `src/dispatchOpencode.mjs` 檔頭【OpenCode Go】段；各 `ocgo:` 條目註解逐項標〔本機實測〕／〔提出端〕／〔CLI型錄〕 |
| Console 端點分流、診斷流程（429／400／403／500 各代表什麼） | `src/providers.mjs` 檔頭【OpenCode Console】段（含權威來源網址） |
| 條目展開、`pick`／`exes`／`patch`、拼寫提示 | `src/resolveProviders.mjs`（檔頭記載「後處理收進本函數」之理由與單邊套用殷鑑）；`env`／`exes`／`pick`／`patch`／`catalogue` 給了而無效之判定在 `src/readSafeOpt.mjs`（1.0.110 起，`resolveCatalogue.mjs` 同源） |
| 影響計費之 opt（`model`／`outputTokenMax`／`config`）與 `env` 各值給了而無效之判定；遞補層於發 `try` 之前之同源判定 | `src/readSafeOpt.mjs`（各 reader 與 `SAFE_SPEC`，1.0.110 起）、`src/outputTokenMax.mjs`（正整數判定與「呼叫端環境 ＞ 預設」之取值）、`src/dispatchAiFallback.mjs`（呼叫 `checkSafeOpts` 處） |
| 工作流配套工具 | `src/wkf/`：`createFileStore`（跨行程持久化遞補游標與冷卻狀態，排程任務每次都是新行程故記憶體版每次歸零）、`createUsageCounter`（逐日用量計帳，純觀測不據以節流）、`salvageTruncatedArray`（截斷 JSON 陣列之前段搶救，刻意不併入預設解析） |
| 逾時的完整機制 | **`README.md` 之「Timeout 總覽」是唯一把各層串起來的權威說明**（階梯結構、各參數預設、工作流總時長公式）；細節另見 `src/dfTimeoutMs.mjs`（統一預設 300000）、`src/runExecCli.mjs`（自訂 `validate` 與子進程共用同一次嘗試之 `timeoutMs`）、`src/budgetFor.mjs`（只累加條目層 `timeoutMs`）、`src/dispatchAiFallback.mjs`（`budgetMs`／`minAttemptMs`／`cooldownMs`／`coolDetect`／`shouldStop` 之實際行為）、`src/dispatchAiWkf.mjs` 檔頭；守門等待在 spawn 之前、不計入 `timeoutMs`、計入 `budgetMs`，見 `src/cliSpawnGate.mjs` 檔頭【逾時歸屬】 |
| 提示詞層之防寫前綴 | `src/wkf/noSideEffectPrefix.mjs`（前綴原文）、`src/wkf/callAiWithFallback.mjs`（預設掛上、`promptPrefix: ''` 才關閉） |
| 多供應商遞補、金鑰輪替、條目 id 命名規則（`oc:`／`zen:`／`agnes:`…之意義） | `src/dispatchAiFallback.mjs` 檔頭 |

**檔頭註解是實測紀錄，不是設計說明**：`src/dispatchOpencode.mjs` 檔頭記著三條實測結論——①`OPENCODE_AUTH_CONTENT` 會**完全覆蓋** `auth.json` 但不改寫該檔（實測前後 md5 一致），屬 process 層級，可與其他專案並行；②`OPENCODE_API_KEY` 在 `auth.json` 已有憑證時不生效，故一律走 `OPENCODE_AUTH_CONTENT`；③**第三方 provider 只注入金鑰無效**，未給 `config` 定義時 `opencode models` 不列出該 provider，直接指定模型回 `UnknownError／Unexpected server error`——與本技能「認證與單次程序注入」一節記載的錯誤長相一致。與本技能所述不一致時，以原始碼與其實測註記為準，並回頭修技能。

## 型錄驗證：查型錄之外還要實跑

OpenCode 型錄會動態變更，而且**型錄狀態與供應商實際服務狀態不同步**——已下線的模型照樣列在型錄裡（見「不可再用的舊預設值」）。所以固定任何 ID 或 variant 前，兩步都要做：

```bash
opencode --version
opencode auth list                          # 有哪些供應商可用
opencode models opencode --refresh          # 重抓型錄
opencode models opencode --verbose          # status / capabilities / variants / limit
```

查型錄要看四個欄位，缺一就可能派了做不了事的模型：

| 欄位 | 為什麼要看 |
|---|---|
| `status` | 非 `active` 者不要用 |
| `capabilities.toolcall` | **`false` 就不能讀寫檔案**，只能當純文字生成，審計與測試類任務一律不合格 |
| `capabilities.reasoning` 與 `variants` | 決定有沒有推理檔位、最深的一檔叫什麼（不是每個模型都有 `max`） |
| `limit.context` / `limit.output` | 長脈絡審計與長篇產出是否放得下 |

第二步是**實跑一次最小任務**（見「派工前的能力探測」），確認該 ID 真的回得了話、且真的能用工具。只查型錄不算驗證。

**第三步：確認 variant 真的生效**。回覆正確只代表模型跑了，不代表跑的是你指定的檔位。opencode 的工作階段紀錄會記下實際的模型與 variant；工作階段依目錄區分，所以要在派工時的那個工作目錄（`cwd`）下查：

```bash
opencode session list -n 2 --format json   # 取最近的工作階段 id（在派工的 cwd 下執行）
opencode export <工作階段 id>               # 在輸出的 JSON 找 "modelID" 與 "variant"
```

不要用 `cd` 切過去查；從程式以子行程執行並把 `cwd` 與環境變數 `PWD` 都設成那個目錄（轉接器派工時也是這樣同步 `PWD` 的）。

截至 2026-10-19，本機 OpenCode 1.19.3 之型錄顯示 `opencode/deepseek-v4.1-flash-free` 為 `status: active`、`reasoning: true`、`toolcall: true`、variant `low`／`high`／`max`、脈絡窗 200,000、最大輸出 32,000、費用 0；以 `--variant max`、匿名實跑讀寫兩次通過，工作階段紀錄兩次皆為 `deepseek-v4.1-flash-free`／`max`，依使用者指示訂為必要預設值。同日 `opencode` 供應商之免費模型共 10 項：`beam-free`、`big-pickle`、`deepseek-v4.1-flash-free`、`glm-5.3-flash-free`、`longcat-2.5-preview-free`、`mimo-v2.6-flash-free`、`minimax-m3.1-flash-free`、`nemotron-3-ultra-free`、`nemotron-3.5-lightning-free`、`nemotron-3.5-super-vl-free`，皆 `toolcall: true`（`space-bunny-free` 已不在型錄）。

## 派什麼、怎麼驗收：審計／複審／規劃審核類派工先審表，再審方案

本技能只管「怎麼呼叫 OpenCode」與「給到任務所需的能力」；本節是把設計複審、架構審查、規劃審核派給任何對象時「派什麼、怎麼驗收」（四個 dispatch-* 技能本節內容相同，改一處要四處同步）。所稱「表」是輸入空間表：先列軸，每軸成員以 grep 自系統取得，軸與軸做笛卡兒積，每格填「現況／應然／處置」，建法見 skill[role-coder-for-validate]〈Step 1〉。

- **被派對象必須能自行讀檔**：不能讀檔就不是獨立審查，先解決讀檔（見〈權限：先定能力下限，再往下收斂〉），不得改成把檔案內容貼進提示詞充數。派長任務前先以「讀某檔並原文引用第 N 行」做最小探測；`validate` 須要求回覆引用指定內容，不只驗非空。
- **複審的價值在找出我漏掉的格**，不在評價我已列的方案——方案再好也補不了輸入空間的漏格。提示詞必依序要求：①挑戰表的完整性（缺軸、缺格、格內現況不屬實者，附 `file:line`）；②審對標（同類成熟產品之作法與本系統之差異）與對稱性（同型元素之規則是否一致）；③最後才審方案與步驟。
- **讀到不可辨識之內容時要標明，不得臆測**：提示詞須要求被派對象遇到亂碼、替換字元（U+FFFD）或無法解碼之中文註解時，明寫「該處不可讀」，不補寫、不臆測引用；收回後把回覆中之引用與原文逐字比對，不符者先查該次工具輸出是否已失真（如 codex 之 `commands[].output`），再判斷是讀檔失真或模型引用出錯。
- **表還沒建好就先建表，不派工**：沒有表就派人審方案，等於把漏格帶進實作。
- **收回後逐格核對原始碼**（`file:line`）才採納，不整批接受，也不整批駁回；採納／駁回逐條附理由。
- **自審的表一定有洞**：曾有一張自認完整的互動矩陣，交外部複審後仍被找出 30 格缺口，且全部屬實。所以派工不是「請你確認我對」，是「請你找我漏的格」；自己檢查過也不能跳過複審。

## 安裝檢查

```bash
npm install -g opencode-ai@latest
opencode --version
opencode run --help
```

`w-dispatch-ai` 裝在技能根、由使用者統籌更新（見「套件裝在哪」），**不要在專案裡 `npm install w-dispatch-ai`**。

升版 opencode 後另查指示檔與技能之自動載入是否改變：`grep -a -c disableClaudeCodePrompt <opencode 執行檔>` 應非 0，`opencode debug skill` 與 `OPENCODE_DISABLE_CLAUDE_CODE=1 opencode debug skill` 之個數應有差（見〈指示檔與技能之自動載入〉；1.19.6 為 55 對 1）。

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

歷次查核（2026-11-13 及更早之對照表與實測紀錄，含 1.0.80 之條目數、Go 型錄漂移、免費額度逐模型計、`quotaGate` 擴及訂閱類條目、`filterOpencodeFree` 讀碼，以及 `ask` 被自動拒絕之 21 次實呼）已移至 [references/opencode-check-history.md](references/opencode-check-history.md)；其中之條目數等為查核當日之狀態，現況以上方 2026-11-23 對照與 `providers.mjs` 為準。
