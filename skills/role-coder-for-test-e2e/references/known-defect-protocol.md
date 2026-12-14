# 壞掉的畫面不得凍結為標準圖（已知缺陷協定）

> 本檔為 SKILL.md §7.5 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：結果畫面出現產品缺陷（未捕捉例外、空白表格、開發伺服器錯誤覆蓋層）；案例走到缺陷徵狀；`createKnownDefect`、`runBaselineCase` 之分流、pending、`defectStages`；缺陷修好後補產。

結果畫面出現產品缺陷（未捕捉例外、空白表格、開發伺服器錯誤覆蓋層）時：①先以未注入任何測試 hook 的環境重現，確認不是測試環境造成；②寫進 spec〈已知落差〉附 `檔案:行號`；③案例走到缺陷徵狀即拋套件 `createKnownDefect` 之錯誤（不手寫標記與 catch），經 `runBaselineCase` 分流，依缺陷落點分兩種——**整案缺陷**（缺陷在第一張圖之前，或整案無可用前段）：`createKnownDefect(msg, { ref })`，產製端整案不寫圖並印原因，比對端呼叫 `onKnownDefect`（mocha 給 `() => this.skip()`）標 pending；**部分缺陷**（缺陷落在後段、前段畫面正常）：由 run 拋 `createKnownDefect(msg, { ref, shots })`（`shots` 為缺陷之前已取得之截圖）並給 `stages` 與 `defectStages`（缺陷步圖鍵），前段照常過語意斷言、產製與比對，缺陷步不產不比，**前段全部一致才 pending**，任一張不符或缺檔即紅——前段回歸不得被 pending 掩蓋；④缺陷修好後徵狀消失 → run 走完全部階段 → 缺陷步因缺標準圖而失敗 → 才補產（缺陷步之既有凍結圖保留、不再比對，修復後依 §7.9 判定是否重產）；⑤有給 gate 時缺陷分支自動記錄，`--names` 點名已知缺陷案例或缺陷步圖鍵不算未命中（`finalize()` 回傳 `{ knownDefects }` 並印〈已知缺陷未產〉摘要），案例根本未執行、圖鍵拼錯仍照常拋錯。不用 `allowPageErrors` 放行、不寫「標準圖凍結的是現況畫面」——現況壞掉的部分不是規格。樣板、三向相符與掛鉤分流見 baseline-as-manual §4。

## 檢核

（由 SKILL.md §12 完成前勾選移入；不適用者寫明理由。）

- [ ] 產品缺陷步驟走 `createKnownDefect` → pending，已以無 hook 環境重現並寫入已知落差；缺陷落後段者用 `shots`＋`defectStages`，前段照常產製與比對；無 allowPageErrors 放行
