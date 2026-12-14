# 跑 mocha：單檔、長跑與 detached

> 本檔為 SKILL.md §11.1 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：跑 e2e 之 mocha（單檔、全套、重產鏈）；長跑而要背景執行；預估超過 115 分鐘之鏈；看到 exit 3221225794（0xC0000142）而一案都沒跑。

單獨跑某檔時指令自行編寫（如 `npx mocha test/e2e-<flow>.test.mjs --reporter list --timeout N`）；`--reporter list` 且不接 pipe；長跑 `run_in_background` + Read output，**`timeout` 一律明給**：背景指令沒給是 30 分鐘、最長 7200000（2 小時），到期即被終止；被終止後 runner 新開之 mocha／瀏覽器一律 exit 3221225794（0xC0000142）瞬間失敗、一案都沒跑卻像全部失敗。預估 ≤ 115 分鐘之鏈：`run_in_background` 並給大於預估時長之 `timeout`（≤ 7200000）。預估超過 115 分鐘之鏈：以 detached 執行——前景 Bash 下 `nohup bash -c '<鏈>; echo "EXIT $?"' > <本輪新 log> 2>&1 &`，立即返回，該行程不隨工具呼叫或 session 結束（`<鏈>` 內不可再含單引號，會截斷外層引號；複雜的鏈寫成腳本檔再呼叫）；再以背景等待迴圈分段盯（`timeout: 7200000`，每段至多 6900 秒）：`end=$(( $(date +%s) + 6900 )); until grep -q '^EXIT' <log> || [ "$(date +%s)" -ge "$end" ]; do sleep 30; done; grep '^EXIT' <log> || echo STILL-RUNNING`，`STILL-RUNNING` 時先查程序清單確認鏈還活著再重掛；結果以實際跑完之檔為準；`--timeout`（mocha 自己的逾時）依專案。`--grep` 與巢狀 `before` 之陷阱見 skill[role-coder-for-test] §5。標準圖尚未經使用者審圖認可前不跑比對（§7.6；全量執行之採用為事後檢視，§7.9 ②）。**全量執行**（為報告取全量數字、升版後全面回歸）不以一般 mocha 比對起手，依 §7.11 之單趟收集（`E2E_COLLECT=1`）→ 審差異 → 採用；次選重產趟 → 審差異 → 比對趟（標準圖不得變動之全套只跑比對趟，§7.9 ③）；要並行依 §1.5 建臨時實例。

## 檢核

（SKILL.md §12 完成前勾選原無本情境之專項；逐點對照上文。）
