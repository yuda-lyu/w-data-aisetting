# 以 JSON.stringify 之 replacer 實作「任意深度」規則

> 本檔為 SKILL.md Step 6 之「以 `JSON.stringify` 之 replacer 實作「任意深度」規則」之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：以 `JSON.stringify` 之 replacer 實作遮蔽、截斷、依型別或鍵過濾等任意深度之規則；自寫遞迴走訪而要偵測循環。

- **以 `JSON.stringify` 之 replacer 實作「任意深度」規則**（遮蔽、截斷、依型別或鍵過濾）：①`toJSON` 先於 replacer 套用——replacer 收到之 `value` 已是 `toJSON` 之回傳值，依原物件之型別或身分判斷之規則，對帶 `toJSON` 之物件（`Date`、自訂類別）落空，須以 `this[key]` 取原值（Node v24.22.1 實測：`value instanceof Date` 不成立、`this[key] instanceof Date` 成立；自訂類別之 `toJSON` 回傳普通物件，replacer 所見即該普通物件）；②**不以「遞迴到堆疊溢位」當循環偵測**：自寫之遞迴走訪，深而不循環之結構與循環結構皆得 `RangeError`、無從區分（同版實測）；原生 `JSON.stringify` 對循環拋 `TypeError`、對過深之結構拋 `RangeError`，可分辨。自寫走訪以祖先集合偵測循環，深度另設上限。測試各補一案：帶 `toJSON` 之物件、循環、深而不循環。

## 檢核

（本情境之勾選在 SKILL.md §8 完成前勾選之「漏做掃描十三項」一列，未移出。）
