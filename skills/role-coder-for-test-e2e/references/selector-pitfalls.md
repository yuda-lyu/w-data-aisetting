# 焦點與選擇器之兩個陷阱：可點層不等於可見層、style 屬性選擇器

> 本檔為 SKILL.md §4.3 之「可點層不等於可見層」「style 屬性選擇器寫序列化後之形式」兩項之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：`locator.click()` 對自訂圓鈕、樹狀勾選框、工具列圖示逾時；tooltip 只在 hover 才出現而要定位；以 `[style*=…]` 等 style 屬性選擇器找元素（含放在紅框之聯集目標裡）。

- **可點層不等於可見層**：自訂圓鈕、樹狀勾選框、工具列圖示的 `span`/`svg` 常被外層 `pointer-events:none` 或縮放層包住，`locator.click()` 對它們會逾時（命中測試落在別層）。探測時先看哪一層帶 `tabindex`／`role`／`@click`；對這類元素量該容器矩形、以 `page.mouse.click` 點中心（仍是 L2 真滑鼠）。tooltip 只在 hover 才出現者不能靠 tooltip 文字定位，改「畫面順序＋SVG path 起頭」核對功能後再點。
- **style 屬性選擇器寫序列化後之形式**：瀏覽器把 inline style 序列化為冒號後加空格、色碼轉 `rgb()`（`margin-left: 10px`、`color: rgb(198, 40, 40)`），`[style*="margin-left:10px"]` 永不命中；放在聯集目標裡時不報錯、只是框少了一塊。能用文字或 `data-fmid` 就不用 style；修一處時 Grep 全專案同寫法（殷鑑：兄弟檔早已改用文字定位，另一檔沿用舊寫法，紅框漏掉「連線中…」文字）。

## 檢核

（SKILL.md §12 完成前勾選原無本情境之專項；逐點對照上文。）
