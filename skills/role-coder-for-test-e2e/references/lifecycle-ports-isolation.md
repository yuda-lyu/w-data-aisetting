# 進場、離場、重啟後端與逐檔隔離

**何時讀**：寫或改 `e2e-setup.mjs` 之埠、啟動、`cleanup()`；node 跑完不退出；要重啟後端；寫逐檔隔離 runner；測試之暫存資料要放哪。程式見 [e2e-setup-contract.md](e2e-setup-contract.md) §0、C2、C3。

## 1. 進場與換埠

- setup 最上層先 `reserveE2ePorts([本專案全部基準埠])`。沒有占用就用基準埠；被占用時整組移位（100、200…，順序固定不隨機），實際埠印在輸出。`avoid` 列出專案其他測試寫死之埠。占用者一律不殺，只會清掉已確認身分之本專案殘留。
- 保留之後該埠才出現之服務是別人占走的：拋錯，不沿用。開發中要沿用既有服務者，手動設 `E2E_PORT_OFFSET=0`。
- 逐檔 runner 在最上層保留一次，子行程繼承、不再換埠；多開由工具指定位移。行程內自行監聽者以 `applyEnv: false` 各自保留，綁定遇 `EADDRINUSE` 呼叫 `reselect()`。
- **畫面上會出現埠號之流程**二選一：比對端覆蓋該處（另以語意斷言驗其值）；或只在基準埠跑（`baseOnly: true`，被占用時等待；流程開頭 `assertE2eBasePort`，多開列 `officialOnly`）。測試全綠不能證明畫面不含埠號，差異可能低於容差。
- 宣告換埠可用之前，要實際占住基準埠跑一次（占用者不受影響、e2e 仍全綠）；沒跑就寫明未測。

## 2. 離場

- 收尾函數只有一個 `cleanup()`，兩個入口都要接：mocha 之 root `after`（`registerCleanupHooks`），以及直跑分支末尾顯式呼叫。只掛 `process.on('exit')` 不夠：子行程撐住事件迴圈，exit 根本不會發生。不要用 `unref()` 或 `process.exit(0)` 掩蓋。
- exit 與訊號處理器內只能做同步殺（非同步不會被等待）。
- 唯一例外：第三方 client 內有計時器而無法關閉，才在 root `after` 用 `process.exit()`，並註明原因。
- 跑完不退出之查法：看起了哪些子行程 → 比對冷啟與沿用既有服務（只有冷啟才卡，就是 cleanup 沒接到）→ Grep `spawn` 位置 → 看 cleanup 掛在哪。直跑腳本、探查腳本只要起過服務都適用；找到一處後 Grep 全專案同寫法一併修。
- 不是自己起的測試、重產、後端行程：回報，不殺；它結束前不啟動會共用同一後端之重產。

## 3. 重啟後端

以 `restart(name, { args, env })` 進行，套件會先殺自己起的、等埠釋放、再起。埠仍被占時預設（`killForeignOnRestart: false`）直接拋錯、不殺別人。已導入 `reserveE2ePorts` 者設 `true`，只殺身分確認屬本實例之殘留；未導入者設 `true` 或用 `killPortListeners(埠)` 等於依埠號殺，同時有別的套件在測時會殺到別人，禁用。換過設定之案例以 `try/finally` 還原預設設定。

## 4. 逐檔隔離

- 多個 e2e 檔放在同一個 mocha 行程，後面的檔會用到被前面改過狀態之後端（例如經 API 存過之資料欄位順序改變，表格列序就與標準圖不同）。後端會跨檔留狀態者，每檔獨立 mocha 行程加全新後端；無狀態而啟動慢之前端可共用。
- 用套件 `runIsolatedE2e`，入口放 `test/tools/run-e2e-isolated.mjs`；測試檔清單以目錄列舉，不手寫。只重跑受影響案例時給 `targets: [{ file, grep }]`，grep 對不到任何案例會失敗而不是假綠。
- 一律以專案根為 cwd；cwd 錯時會整檔報「標準圖不存在」。

## 5. 三個目錄

| 目錄 | 放什麼 | 何時刪 |
|---|---|---|
| `test/_tmp/<用途>/` | 臨時設定檔、fixture 副本、資料庫快照 | 測完由 `after` 或 `cleanup()` 刪 |
| `./testPending/` | 比對失敗之證據 | 不自動刪，偶發問題常隔天才分析 |
| `./tmp/` | AI 之暫存區 | 隨時會被清空，**測試不得使用** |

前兩者都列入 `.gitignore`。fixture 資產（輸入檔、預期值、`_staref`）不是暫存，放 `test/<fixture>/` 入版控。
