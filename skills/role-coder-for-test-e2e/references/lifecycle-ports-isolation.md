# Lifecycle 對稱性：進場與離場、restartBackend 與逐檔隔離

> 本檔為 SKILL.md §9.1 與 §9.2 之全文（SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：寫或改 e2e-setup 之進場與離場、埠保留與換埠（`reserveE2ePorts`、`E2E_PORT_HOLD`、`assertE2eBasePort`）、`cleanup()`；node 跑完不退出；`restartBackend`；逐檔隔離 runner、`runIsolatedE2e`；cwd；臨時 settings、fixture 副本、資料庫快照等測試中介資料放哪。

## 進場 ↔ 離場（原 §9.1）

- 進場：e2e-setup 最上層先呼叫 `reserveE2ePorts(本實例全部基準埠)`，之後才取 `resolveE2ePort`、建 `createServiceManager`（順序反了會拋錯）。沒有占用時即基準埠，行為與標準圖不變；被占用時整組移位（位移 0、100、200…，順序固定，不隨機），實際埠印入輸出；`opt.avoid` 列本專案其他測試寫死之埠。保留後埠已有回應且本實例未啟動過，就是他人占走，報錯不沿用（開發中要沿用既有服務者手動設 `E2E_PORT_OFFSET=0`）；沒人 → spawn 等 ready；多服務時 once 旗標依服務分拆。
- 埠之其他情形：逐檔 runner 於最上層保留一次，子行程繼承 `E2E_PORT_HOLD` 不再換埠；多開由工具指定位移並持有預約，自動換埠不會選到；行程內自行監聽者以 `applyEnv: false` 各自保留，綁定遇 `EADDRINUSE` 呼叫 `reselect()`。
- 畫面含埠之流程擇一：比對端覆蓋（`compareBuf` 加 `overlayRegions`，被覆蓋之值另以語意斷言驗）；或只能在基準埠跑（`baseOnly: true`，被占用時等待不換埠；多開列 `officialOnly`；流程開頭 `assertE2eBasePort`）。全綠不能證明畫面不含埠：差異可能低於容差。
- 回報附占用基準埠之實跑結果（占用者不受影響、e2e 仍全綠）；沒有就寫明未測，不算通過。
- 離場死結：spawn 的 child hold event loop，`process.on('exit')` 要等 loop 清空 → 互鎖；`unref()` 單獨用讓 cleanup 沒人觸發；`process.exit(0)` 掩蓋問題——都不要用。正解：同一 `cleanup()`、兩條觸發來源——①`globalThis.after`（框架）②直跑分支主函式末尾顯式呼叫；exit / SIGINT 備援只做**同步**殺（`execSync taskkill`），非同步 spawn 在 exit handler 內不會被等待。
- 第三方 client 無法 close（內部 `setInterval`）時，api 測試層 root `after` 註冊 `process.exit()`，註解原因——明文例外。
- **規則錨定 artifact**：規則寫「接觸 spawned server 的 script」而非「框架跑完不退」，否則直跑模式觸發詞不命中而累犯；發現 recurring bug 第一動作是 grep 全 repo 同 pattern 一起修。
- 診斷順序（先實測再推論）：①看 spawn 了哪些子進程（`tasklist` / PowerShell `Get-CimInstance Win32_Process` / `pgrep -P`）②冷啟 vs 熱啟對照（port 已佔用 reuse 不 spawn → 乾淨退；冷啟才卡）③grep spawn 位置 ④看 cleanup 註冊位置。
- 非自己啟動的 e2e / 重產 / 後端程序：先回報，不擅自殺；但在它結束前不啟動會共用同一後端的重產（§7.6）。

## restartBackend 與逐檔隔離（原 §9.2）

- `restartBackend`：先殺自己 spawn 的；port 仍被佔時，只有正面確認是本實例之殘留才殺（PID 與起始時間完全相符，或沿存活父子鏈走到；`reservation.killOwnListeners(埠)`），否則報錯，等 port 真釋放再 spawn。不依埠下殺：多套件同跑時占用者可能是別的套件，`killForeignOnRestart`（未導入 `reserveE2ePorts` 者；導入後改走 `killOwnListeners`，非依埠下殺）、`killPortListeners(埠)` 這類寫法要換掉。需特殊 settings 的 case 以 `try/finally` 還原預設；環境變數覆寫收斂在 `envOverride`。
- 逐檔隔離 runner：多 e2e 檔塞單一 mocha 進程會共用被前面測試改過狀態的後端（RPC 正規化過欄位序 → 列序與 solo 產的 baseline 不符）。每檔獨立 mocha 進程 + 全新後端；無狀態且啟動慢的前端暖機共用；`readdirSync` 動態白名單。測試之間過於混雜或相依時，套件自己負責建立獨立程序、專用資料來源或獨立儲存區——逐檔隔離 runner 即此類機制之一，放 `test/tools/`，以 `node test/tools/run-e2e-isolated.mjs` 直跑。依差異範圍只重跑受影響案例時，以套件 `runIsolatedE2e` 之 `targets`（檔＋`--grep`）指定：每檔仍換新後端，grep 對不到任何案例即失敗（自動 `--fail-zero`，不假綠）；有本地 mocha 時不經 shell，正則原樣送達（contract §0.5）。
- cwd：以專案根為 cwd 執行，setup 內相對路徑以 `projRoot` 解析；cwd 錯會整檔「標準圖不存在」假紅。
- **測試中介資料一律落 `test/_tmp/`（gitignore），測完即刪**：臨時 settings、fixture 副本、合成 log 目錄、資料庫快照等放 `test/_tmp/<用途>/`，由該測試檔 `after` 或 setup `cleanup()` 刪除（追蹤本進程建立的檔案逐一 `rm`，目錄空了再 `rmdir`）。**絕不可放專案 `./tmp/`**——那是 AI 代理的暫存區，隨時會被整個清除，測試執行途中被刪即假失敗（殷鑑：三專案 `genTempSettings` 原寫 `./tmp/`；golden 產生器留在 `./tmp/` 隨清除佚失）。fixture 資產（golden logs、expected、`_staref`、上傳用 xlsx）不是中介資料，放 `test/<fixture>/` 入版控。**失敗證據也不是中介資料**：baseline 比對失敗之三聯組一律 dump 到專案根 `./testPending/`（gitignore、ms 時間戳、永不覆蓋、**不自動刪除**——偶發 flake 的當次證據常在隔天才分析），這是本技能既定規則（§7.7、contract C9），不因「臨時資料放 test/_tmp」而改變；三者分工：`test/_tmp/`＝中介資料（測完即刪）、`./testPending/`＝失敗證據（人工清理）、`./tmp/`＝AI 暫存區（測試禁用）。

## 檢核

（本情境之勾選在 SKILL.md §12 完成前勾選之「核心契約無缺口…」與「--grep 單跑與全跑一致…」兩列，未移出。）
