# 落地契約之條件式 adapter 與共用實作之位置

> 本檔為 SKILL.md §3 之〈條件式 adapter〉表與其後之共用實作段之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：新建或審 e2e-setup；專案有不同 server 設定、持久資料、登入態或 i18n、凍不到之值、動畫式容器或表格 mutation、畫面含由程式取當下時間寫入之欄位、後端跨檔留狀態；寫或改 helper、輔助工具之放置；接入共用套件 `w-package-tools-e2e`。核心必備之契約表（C1、C2、C6、C7、C9、C10、C11、C13、C14）在 SKILL.md §3。

**條件式 adapter**（專案有該特徵才需要；映射表註明「不適用」即可）：

| # | 能力 | 何時需要 |
|---|---|---|
| C3 | `restartBackend(settingsPath, envOverride?)` + `genTempSettings(overrides)` | 有 case 需不同 server 設定（語系注入、mock 開關、SMTP 失敗） |
| C4 | DB 重置（直接 DB API、throwaway page 或快照複製；快照不含之實體檔須有清單，全量執行前後各核對） | 有持久資料 |
| C5 | `openApp(browser)` / `setLang(page, lang)` | 需登入態 / i18n |
| C8 | 遮罩：比對端覆蓋 / 填黑 / 錨右緣 | 有凍不到之值：建置時寫入之產製時間、耗時、即時使用率、非決定性畫布等（執行期由程式取當下時間寫入之時間戳不在此列，用假時鐘 §8.2；分類見 unfixable-values-masking §1） |
| C12 | settle 訊號 helper（抽屜 `[state]`、mutation 簽章） | 有動畫式容器 / 表格 mutation |
| C15 | 程序級假時鐘（preload 模組 + 種子 / 執行期兩個錨點） | 畫面含由程式取當下時間寫入的欄位 |
| — | 逐檔隔離 runner、in-memory 計數清除 API、fixture log | 後端跨檔留狀態 / rate limit / 統計頁 |

參考實作、最小可執行骨架（含 imports / dependencies / scripts）、audit 指令：[e2e-setup-contract.md](e2e-setup-contract.md)。**共用實作套件**：C1–C14 之通用部分已抽成 `w-package-tools-e2e/src/<模組>.mjs`（專案以 devDependency 安裝；契約→模組對照與遷移時之等價驗證協定見 contract §0.5）；專案一律經 `test/tools/e2eLib.mjs` 單一橋接檔引用，`e2e-setup.mjs` 只留專案組態與專案專屬原語，不再各自手寫截圖、比對、篩選、生命週期——手寫第二份＝補丁堆積。**輔助工具的位置**：setup 模組、逐檔隔離 runner、baseline 產生器一律放 `test/tools/*.mjs`（不帶 `.test.` 中綴，免被 runner 抓成測試檔）；測試檔本身放 `test/` 一層，以 `e2e-` 前綴分類，不開 `e2e/` 子目錄。**helper 不重複**：同一 helper 只在 setup 模組定義一次；測試檔內第二份近似實作＝補丁堆積，先收斂再寫新 case。紅框量測 helper 屬 flow 共用模組，設計原則見 §7.4。

## 檢核

（本情境之勾選在 SKILL.md §12 完成前勾選之「核心契約無缺口，條件式 adapter 已標適用/不適用…」一列，未移出。）
