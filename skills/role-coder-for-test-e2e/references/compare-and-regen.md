# 比對、失敗證據與重產

## 1. 比對與證據

- 容差固定為 pixelmatch `includeAA:false`、`threshold:0.1`、`maxDiffPixels` 100，由套件 `assertBaselineMatch` 供給；不為讓測試過而放寬。
- 失敗證據存 `./testPending/<label>__<時間戳>__{capture,baseline,diff}.png`，永不覆蓋、不自動刪、列入 gitignore。
- 未啟用收集模式時，第一張不符即拋錯，其後各張沒有證據。要一次看齊差異用 `E2E_COLLECT=1`（作法見 full-run-and-instances.md §3）。
- **採用只經 `tools/reviewPending.mjs --accept`**，不手動把 capture 複製進 `test/pics`：手動複製會繞過語意斷言、覆蓋與 strict settle。
- `[baseline-headroom]` 告警（差異超過容差一半）要查因，不是通過就好；同一區域每輪都有非零差異即是未遮蔽之訊號。
- 容差抓不到小範圍變化：埠號、版號這類幾十 px 之文字改變會通過。這些值以語意斷言驗。

## 2. 重產政策（業主裁示：標準圖只因有效內容改變而重產）

1. 任何差異先量外接矩形、對應到元素。只落在產製時間、耗時、即時數值等不可固定之值者是遮蔽缺口：補遮蔽、以版控取回原圖、以 `--write-mode changed` 重跑至零寫出；**不重產，也不問使用者要不要重產**（unfixable-values-masking.md §4）。
2. **定點重產**（UI 變更、helper 或旗標改動、追加案例）逐次取得使用者授權，只產受影響者、每語系都涵蓋。改 launch 旗標即全量，仍屬逐次授權。
3. **全量趟**由主責 agent 自行發動，但寫出或收集不等於採用：採用須逐張審差異，並在回報逐張列出供使用者事後檢視，可否決。
4. 只取數字之全套只跑比對，不重產。
5. 文件或記憶中「X 之後重產 N 張」之寫法是待根治之補丁，不照做，改寫為遮蔽。

## 3. 篩選與寫檔（套件 `createBaselineGate`）

- `--names`：圖鍵 → 只寫該張；案例鍵或其邊界前綴（`E2E-005` 不命中 `E2E-0051-x`）→ 該案全部；不符任何鍵即於截圖前報錯。自檢：`--names __none__` 應在啟動服務前報錯。`--langs` 完全比對。
- `--write-mode`：`all`／`missing`（追加案例只補缺圖）／`changed`（只寫超過容差者；寫出者仍須逐張過 §2 第 1 條）。
- `E2E_BASELINE_KEEP_SAME=1` 時改由 `E2E_BASELINE_KEEP_MAXDIFF` 決定保留上限（未設＝容差；`0`＝只保留 RGBA 逐像素相同者，全量重產趟用）。
- `E2E_BASELINE_OUT_DIR`：寫檔導到暫存目錄，不動正式標準圖。只涵蓋經 `runBaselineCase` 之寫檔。
- 兩案共用一張圖者，另一案宣告 `compareOnly` 並以共用圖鍵為 `stages`，否則同一張被兩案輪流重寫。
- 改名後舊圖不會自動刪：`gate.finalize()` 查到孤兒圖即拋錯。
- 追加案例只以 `--names` 產新案例；產前後以 `snapshotBaselines`＋`diffBaselineSnapshots` 證明既有圖未變。
- 各檔手寫 `startsWith` 篩選、比對函式兼寫檔，皆列缺口。

## 4. 改共用層、旗標或預設外觀時之證明

- **等價驗證**（共用層、管線、helper 改寫）：改前後各以 `E2E_BASELINE_OUT_DIR` 產一套 → `compareImageDirs` 比對（給 `sideBySideDir` 即輸出 A、B、差異之並排圖供目視）→ `--write-mode changed` 零寫出 → `test/pics` 之 git status 不變。任一張計數大於 0 即不等價，在容差內也要重產（`changed` 只寫出超過容差者，零寫出不足以證明）。計數 0 而 RGBA 不同者也不算等價（門檻內之整片微小色差不計數），登錄漂移點（座標、色差上限、成因）才可歸等價。
- **改預設外觀**而須證明差異只落在預期區域：拍三套隔離輸出——改前、改後、把該預設翻回舊值；第三套應與改前一致，否則差異另有來源。只對照版控標準圖會把雜訊與真差異混在一起。
- 重產後看 `git diff --stat test/pics` 只有預期之檔，並做 pixel-mismatch-diagnosis.md §4 之認證。
