# 文字輸入 Pattern

> 本檔為 SKILL.md §4.2 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：act 階段要輸入文字（常駐 input、表格 cell editor、搜尋框、Vue v-model／React controlled input）；輸入漏字或焦點跑掉；選擇輸入方式。

- **A**（常駐 input）：`waitFor visible` → `click()` → 驗 `activeElement` → `keyboard.type`。
- **B**（表格 cell editor）：cell `scrollIntoViewIfNeeded` → `dblclick()` → editor visible → 800–1000ms settle → 清空（End + Backspace × (len+2)，不用 Ctrl+A）→ 輸入 → Enter。雙擊位置取儲存格上緣（下緣常被隱形捲軸層蓋住）。
- **C**：`pressSequentially`（先清空）。
- **D**（Vue v-model / React controlled，A/B/C 漏字時必用）：click → 驗 focus → 清空 → `insertText` 一次注入 → 驗 `inputValue` → retry × 3。why：逐字打字每字 re-render，input 可能被替換、焦點瞬間離開 → 後續 keystroke 落到 body（11 字只進 1 字；`delay:50` 仍漏）。
- 搜尋框清空：`Control+a` + `Backspace` 一次刪。
- 選擇：純 HTML → A/B/C；controlled → D；應用 hook `@keydown` 逐字驗證 → A/B/C。

## 檢核

（本情境之勾選在 SKILL.md §12 完成前勾選之「act 無 L4–L6…」一列，未移出。）
