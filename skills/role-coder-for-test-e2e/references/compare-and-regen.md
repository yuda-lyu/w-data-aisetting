# 比對與失敗證據、重產政策

> 本檔為 SKILL.md §7.7 與 §7.9 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：mocha 比對失敗、`./testPending/` 之證據、收集模式（`E2E_COLLECT`）、`[baseline-headroom]` 告警；任何標準圖差異、要重產、`--names`／`--langs`／`--write-mode`、`createBaselineGate`、`compareOnly`、孤兒標準圖；改了量測 helper、紅框合成、launch 旗標、假時鐘錨點；追加案例到既有流程；改共用層或管線之等價驗證。

## 比對與失敗證據（原 §7.7）

- 反鋸齒感知容差非 byte-exact：pixelmatch `includeAA:false` + `threshold:0.1` + 差異 ≤ `maxDiffPixels`（100）。why：SVG icon / 字型邊緣次像素跨 session 不決定性；真 regression 動輒數百 px 仍被抓。
- 勿混淆：`captureStable` 內 `curr.equals(prev)` 是 settle 偵測的真 byte 比較。
- 測試當次截圖以 Buffer 比對不落地；只有 regen 寫檔，且**只經同一案例管線**（套件 `runBaselineCase`，全部斷言通過才寫）——比對函式不得兼寫檔。fail-dump `./testPending/<label>__<ms 時間戳>__{capture,baseline,diff}.png`，撞檔 `-N`，永不覆蓋，gitignore。
- **比對失敗即拋錯者，該案其後各張沒有證據**：流程中逐階段比對、或管線逐張比對遇第一張不符即拋錯者，其後各張不比對、不 dump（流程中比對者連截圖都沒拍到）。未啟用收集時，`./testPending/` 之 capture 因此不是臨時標準圖——只有第一張，且繞過管線之語意斷言、覆蓋與 strict settle，不可複製進 `test/pics`；要一次看齊全部差異，首選**收集模式**（`E2E_COLLECT=1`，不符照存三聯組、續拍至案例末才拋固定格式之彙整錯誤；證據由同一案例管線產生，語意斷言失敗之案例標 `failed`、不可採用），經 `tools/reviewPending.mjs` 審查與 `--accept` 採用（§7.11）。收集只收超過容差、尺寸不同與缺標準圖者，容差內之改變不收集（與比對趟同）。流程既未經 `runBaselineCase` 亦未以 `createBaselineCollector` 包住案例本體者，用重產趟（§7.11）或定點重產。收集證據之 capture 同樣不得手動複製進 `test/pics`，採用只經 `--accept`／`acceptPendingShots`（先驗證、全部合格才複製）。
- **餘裕**：通過但計數逾 `maxDiffPixels` 一半＝零餘裕之 flake 源（套件印 `[baseline-headroom]` 告警），應查因，不是「通過就好」：差異只落在不可固定之值者補遮蔽（重產只會在下次建置或執行時再耗用容差，unfixable-values-masking §5），其餘依 pixel-mismatch-diagnosis 查成因後才談重產。
- 下「本專案沒有 pixelmatch」結論前先 grep，不憑他專案函式名落空即斷言。

## 重產政策（原 §7.9）

- **重產之前提是有效內容改變**（業主裁示：「前提是隨機或確認為不可固定之時間戳已遮蔽；有遮蔽就代表有效內容不變，自然不用重產，e2e 也依然能過」）。任何差異——比對失敗、`[baseline-headroom]` 告警、`--write-mode changed` 自動寫出——先量差異範圍並對應到元素：只落在隨機或無法固定之值（建置時寫入之產製時間、耗時、即時使用率）者是遮蔽缺口，補遮蔽（同畫面同性質之值一併）、以版控取回原標準圖（全量執行中，重產趟寫出者一律自本輪副本取回，收集趟未採用者正式標準圖未動，§7.11）、以 changed 模式重跑須零寫出；**不重產，也不問使用者要不要重產**。不只落在該等值者才談授權與受影響範圍。流程文件、spec、規則帳本或記憶中寫著「X 之後重產 N 張」者是待根治之補丁，不當慣例照做。分類、盤點、作法與失敗形狀見 [unfixable-values-masking.md](unfixable-values-masking.md)。
- **重產之授權與範圍分情境，不混用**（[full-run-and-instances.md](full-run-and-instances.md) §2）：①**定點重產**（既有之單案例重產；UI 變更、helper 改動、追加案例等已知範圍）維持逐次授權；只產受影響者（`--names` / `--langs` 在截圖前 gate）；每語系都涵蓋。無差別重產＝把 bug 凍結為真理。受影響範圍即全部者（如下方「加 / 改 launch 旗標＝全量」）仍屬定點重產、逐次授權，不是②。②**全量趟**（§7.11；首選單趟收集，次選重產趟）由該專案之主責 agent（或主控）自行發動，不必逐次請示——**重產趟之寫出、收集趟之證據都不等於採用**。採用（收集模式為 `--accept`，重產趟為保留寫出者）須經審差異（逐張分類；CHANGED 以改前改後並排圖目視裁定），並於回報中**逐張列出採用之變更**供使用者事後檢視；使用者可否決，否決即自本輪副本還原並重跑該流程之比對。③只取數字之全套（凍結碼上之最末全套等）只跑比對趟，不重產；失敗依 pixel-mismatch-diagnosis 查因並回報。
- 篩選語意統一（套件 `createBaselineGate`，contract C13）：`--names` 之項為階段圖鍵→只寫該張；為案例鍵或其**邊界**前綴（`E2E-005` 不命中 `E2E-0051-x`）→寫該案全部階段；不符任何鍵、命中只比對之案例、旗標缺值一律於截圖前報錯並列可用鍵（不靜默略過）；命中已知缺陷案例或缺陷步圖鍵者 `finalize()` 不視為未命中、列入〈已知缺陷未產〉摘要（豁免以 `--names` 之項為單位，要逐語系嚴格者帶語系前綴；§7.5 ⑤）；`--langs` 完全比對；`--write-mode missing`（追加案例只補缺圖）／`changed`（只寫差異超過容差者，不重寫已審過之圖；其寫出之圖仍須逐張過上條之差異分流，自動寫出不等於應寫出。設 `E2E_BASELINE_KEEP_SAME=1` 時，判定改由 `writeBaselineIfChanged` 取代，上限 `E2E_BASELINE_KEEP_MAXDIFF`：未設＝比對端容差、`0`＝只保留 RGBA 逐像素相同者〔全量重產趟用〕；比對端覆蓋給 `runBaselineCase` 之 `compareBuf`、暫時狀態圖以 `transient` 宣告，contract C13）；`E2E_BASELINE_OUT_DIR` 把寫檔導到暫存目錄（改共用層或管線時之等價驗證，不動正式標準圖）。各檔手寫 `startsWith` 之篩選＝缺口。
- 兩案共用一張圖（§7.8 ①）者，另一案宣告 `compareOnly`：產製時照跑流程與語意斷言但不寫圖，否則同一張被兩案輪流重寫。只比對案例**直接宣告其比對之共用圖鍵為 stages**、run 回傳 `{ 共用圖鍵: buf }`；篩選器於全部案例模式須把它交給產製端執行。
- **孤兒**：改名後重產只寫新名、從不刪舊名，舊圖成為無人產出亦無人比對之孤兒（殷鑑：曾有 12 張孤兒圖活了 11 天）。套件 `findOrphanBaselines` 依案例宣告靜態比對標準圖目錄（與執行了哪些案例無關，`_` 開頭參考片段自然排除），`createBaselineGate().finalize()` 有孤兒即拋錯並列出；等價驗證之 `onlyInB`（去 `_` 前綴）須為 0。
- 改了量測 helper、紅框合成、launch 旗標、假時鐘錨點＝受影響範圍重產，先授權；加 / 改 launch 旗標＝全量。**「交叉比對在容差內」不是免重產之判準**：pixelmatch 計數 > 0 者（耗用容差，見 §7.7 餘裕）應重產；計數 0 而 RGBA 不同者，以「登錄漂移點」（座標＋通道差上限＋成因證據，套件 `compareImageDirs` 之 `drift`）歸等價——不以「計數 0」本身為等價（threshold 0.1 下整片均勻 ≤ 約 26 級之亮度差不計，會掩蓋肉眼可見之全域變化）。
- **改預設外觀（改 `src` 之預設值或樣式）而須證明「差異只落在預期區域」時，以三套隔離輸出（`E2E_BASELINE_OUT_DIR`，不寫標準圖）取代目視判斷**：①改 `src` 前先拍一套改前圖（避開版控標準圖自身之雜訊底）；②改後再拍一套，逐張與改前比；③因果跑：暫把該預設翻回舊值再拍一套，應與改前一致（僅雜訊），超容差者即差異不只來自該預設。**典型錯誤形狀**：只對照版控標準圖，雜訊與真差異混在一起，無法證明差異來自哪一項預設。
- **追加案例到既有流程**只以 `--names` 產新案例；產前記下既有圖 mtime，產後回驗未變。已審過的圖被重產等於換掉真理，即使內容看起來一樣。
- regen 時 `captureStable({ strict:true })`：未 settle 即 throw 不寫檔；寫檔前語意斷言先過。
- 重產後 `git diff --stat test/pics`，並認證：LCD 彩邊掃描、同 flow 共通區 hash 分群兩語系對稱、一張帶旗標 capture 與新 baseline 差 0（[pixel-mismatch-diagnosis.md](pixel-mismatch-diagnosis.md) §5）。

## 檢核

（由 SKILL.md §12 完成前勾選移入；不適用者寫明理由。）

- [ ] 篩選以 createBaselineGate（邊界前綴、不符即報錯、--langs 完全比對、--write-mode、E2E_BASELINE_OUT_DIR）；`--names __none__` 於啟動服務前報錯；共用圖之另一案 compareOnly
- [ ] 改共用層或管線時已走等價驗證協定（暫存目錄重產 → compareImageDirs 分層 → write-mode changed 零寫出 → test/pics 快照與 git status 不變）；共用實作經 test/tools/e2eLib.mjs 單一橋接
- [ ] 孤兒檢查為 0（gate.finalize／等價驗證 onlyInB 去 `_` 前綴）；`[baseline-headroom]` 告警為 0 或已查因；等價以 RGBA／登錄漂移點判定，不以 pixelmatch 計數 0 判定
- [ ] baseline 命名 <flow>-<lang>-E2E-NNN-<序>-…；regen 有授權（定點重產逐次授權；全量趟〔單趟收集或重產趟〕由主責 agent 或主控自行發動，寫出／收集不等於採用，採用者已逐張列入回報供事後檢視）；--names 截圖前 gate；strict settle；git diff --stat 僅預期；certify 通過
- [ ] 改預設外觀者：已拍改前、改後、翻回舊預設之因果三套隔離輸出，因果跑與改前一致（僅雜訊）
