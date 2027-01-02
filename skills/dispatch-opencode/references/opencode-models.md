# OpenCode 條目、Go 額度與錯誤字樣

型錄常變。本檔查核日 2026-12-31（OpenCode 1.19.6 之 `opencode models opencode --verbose`、套件 `providers.mjs`、官方文件頁）。現行條目以 `wda.providers` 為準；id 已移除時 `resolveProviders` 會放進 `missing`。

免費池收錄原則（使用者常設規則）：有免費模型即自動實測並收錄；資料政策各異，是否使用由使用端依其專案決定，套件與本技能不代為取捨。

## 免費條目（`oc:opencode/<id>`，匿名）

脈絡、輸出為型錄值（token）。「檔位」是條目自帶值，括號內為可選值；「無」者不要帶 `--variant`。

| id | 檔位 | 脈絡／輸出 | 輸入 | 官方資料政策（免費期間） |
|---|---|---|---|---|
| `deepseek-v4.1-flash-free`（預設） | high（low、high、max） | 200K／32K | 文字、圖 | 不保留、不訓練 |
| `hy4-flash-free` | high（none、high） | 1M／64K | 文字、圖 | 不保留、不訓練 |
| `mimo-v2.6-flash-free` | 無 | 200K／32K | 文字、圖、音、影 | 不保留、不訓練 |
| `muse-ember-1.1-free` | high（minimal～max） | 1M／270K | 文字、圖、影、PDF | 不訓練；保留 30 天。限部分地區，有每日次數上限 |
| `nemotron-3.5-super-vl-free` | high（none～xhigh，沒有 max） | 1M／128K | 文字、圖 | 官方載明僅供試用、「do not submit personal or confidential data」；會記錄並用於改進 |
| `nemotron-3.5-lightning-free` | 無 | 256K／256K | 文字 | 同上 |
| `big-pickle` | 無 | 200K（輸入 160K）／32K | 文字 | 可能用於改進模型 |
| `iceman-free` | 無 | 256K／128K | 文字 | 保留並用於改進模型 |
| `flint-v1.1-free` | 無 | 256K／256K | 文字 | 可能用於改進模型；保留 30 天 |
| `crux-alpha-free`（`w-dispatch-ai` 1.0.180 起） | high | 1M／131K | 文字；圖片實測兩次皆未成功 | 官方載明僅供試用、「do not submit personal or confidential data」；會保留並用於改進。美國不可用 |

- 逾 160K token 的免費派工：`hy4-flash-free`、`muse-ember-1.1-free`、`crux-alpha-free` 曾以約 1M token 的長文找字測試答對。
- 脈絡 256K 的條目與 `iceman-contributor-free` 自帶 `outputTokenMax: 32000`（表列輸出是型錄值）：輸出上限會等量扣掉可用輸入，不要調高。
- 不是對話模型的 `jev-1.13-free` 走 REST 條目 `zen:jev-1.13-free`（決策模型，須給 `questions`），不受免費層的 403 限制。

## 第三方條目

`oc:agnes-ai/agnes-3.0-flash`：金鑰變數 `AGNES_KEYS`，沒有檔位。供應商定義在該條目的 `config.provider`。

同一模型的條目前綴代表路徑：`oc:`、`ocgo:` 走 CLI，能讀寫檔；`zen:`、`agnes:` 走 REST，沒有工具能力，模型要用工具時回 `errorType: 'tool-unsupported'`。

## OpenCode Go 條目（`ocgo:opencode-go/<id>`，須金鑰）

| id | 檔位 | 型錄脈絡／輸出 | Go 月額度 | 官方資料政策 |
|---|---|---|---|---|
| `deepseek-v4.1-flash`（2026-12 起為 1214 版，代碼不變） | high（low、high、max） | 1M／384K | $100 | 不保留、不訓練（零保留協議逐月續約，2027-01-02 查得期限 2027-01-31，逾期者先重查官方 Go 頁） |
| `glm-5.3-flash` | high（low、high、max） | 1M／128K | $60 | 不保留 |
| `beam-contributor` | high（low～max） | 1M／128K | 限時不計 | 以請求內容訓練；保留 30 天 |
| `iceman-contributor-free` | 無 | 1M／128K（實際輸入上限約 23 萬） | 限時不計 | 以請求內容訓練 |

- 型錄脈絡不等於實際可用：伺服器可能設更低的上限而拒絕請求，長輸入先以同長度探測一次。
- 5 小時額度為月額的 20%，每週為 50%（週一 00:00 UTC 重置）。各模型月額是「只用該模型時」的金額，實際由整把金鑰共用；所以額度到頂時，限時不計的模型也會被套件略過，要用就給 `quotaGate: false`。
- `deepseek-v4.1-flash` 平日 UTC 01～04、06～10 時計價加倍（套件抄錄，2026-12-09），且工作區須在 Settings › Privacy 的 Regions 選 Global。`beam-contributor` 限部分地區。
- 以請求內容訓練的模型，預設被 Go 擋下，須由工作區管理者在 Settings › Privacy 開啟。
- `claude-haiku-5-5` 月額只有 $15，不適合實作類派工。
- 付費 Go 模型只收使用者選用的，其餘不加條目。月額表見 `https://opencode.ai/console/go`，說明見 `https://opencode.ai/docs/console/go/`。

## 錯誤字樣

| 字樣 | 成因 | 處置 |
|---|---|---|
| `Model is disabled` | 用了本機登入或金鑰，而其工作區沒開這個模型 | 免費模型改匿名（`useStoredAuth: false`）；否則請使用者在工作區開啟 |
| `Model access is disabled` | 工作區沒開；或把 Go、付費模型寫成 `opencode/` 前綴 | 先查前綴，再查 Console 的模型存取設定 |
| `This Go model requires Global regions` | 工作區 Regions 不是 Global | 請使用者在 Settings › Privacy 改 |
| `trains on request data` | 沒開啟允許訓練的模型 | 由使用者決定要不要開 |
| `An active OpenCode Go subscription is required` | 這把金鑰沒訂閱 Go | 從 `OPENCODE_GO_KEYS` 移除 |
| `FreeTierError`（403） | 以 REST 直呼免費模型，或把 `bash` 設成 `deny` | 改走 CLI；`bash` 用 `ask` |
| `Policy budget exceeded`（429） | 工作區或成員的預算用盡 | 請使用者調高或等重置；換同一工作區的條目沒有用 |
| `Free usage limit reached`、`Rate limit exceeded` | 免費額度用盡、限流 | 套件回 `quota` 或 `rate-limit`；換下一個條目 |
| `ProviderModelNotFoundError`、`Model not found` | 模型已下架，或本機型錄太舊 | `opencode models <供應商> --refresh` 後再查 |
| `Provider not found` | 供應商沒在 CLI 註冊或設定 | 以 `config.provider` 帶定義與金鑰。`opencode-go` 例外，不要自補定義：查型錄先注入 `OPENCODE_AUTH_CONTENT={"opencode-go":{"type":"api","key":"…"}}`，或匿名 GET `https://opencode.ai/inference/go/v1/models` |
| `UnknownError`、`Unexpected server error` | 供應商、模型、base URL、金鑰有一項沒對上，或型錄已無該模型 | 逐項核對；`patch` 覆寫 `config` 時常漏了 `provider` 定義 |

型錄把仍在服務的模型標成 `deprecated` 而不能用時，可在 `config` 覆寫 `provider.<供應商>.models.<模型>.status: 'active'`；先以供應商自己的清單確認它還在。
