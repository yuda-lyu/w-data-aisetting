---
name: role-handler-for-convert-chinese
description: "以 opencc-js 互轉簡體、繁體(台灣、香港)、日本新字體.要轉換文字、檔案或抓取之網頁內容,或要以簡體詞查詢只收簡體之站點時使用;不自行逐字替換或憑記憶改寫."
---

# role-handler-for-convert-chinese — 繁簡中文互轉

## 選方向

| 需求 | 旗標 |
|---|---|
| 簡體 → 給台灣讀者看(預設,含換詞) | `--from cn --to twp` |
| 簡體 → 繁體,保留原作者用詞(引文、學術) | `--from cn --to tw` |
| 台灣繁體 → 給大陸讀者看,或以簡體詞查詢大陸站點 | **`--from twp --to cn`** |
| 香港繁體、日本新字體、OpenCC 通用繁體 | 代碼 `hk`、`jp`、`t` |

- `tw` 只換字、`twp` 另換詞,兩個方向皆然.台灣繁體轉簡體用 `--from tw` 會得到「软体、网路」這種大陸不用的詞,查不到資料;用 `twp` 才得「软件、网络」.
- `twp` 之詞表不完整:「计算机、优盘、软盘、电脑」只換字形,得「計算機、優盤、軟盤、電腦」.給台灣讀者之成品須再看一遍用詞.
- 不偵測輸入是繁是簡,`from` 給錯不報錯,只會少轉或誤轉.

## 執行

```bash
S=~/.claude/skills/role-handler-for-convert-chinese/scripts/convert_chinese.mjs
node $S --text "<文字>"                              # 印到 stdout
node $S --input ./a_cn.md --output ./a_tw.md         # 檔案進、檔案出
<指令> | node $S --stdin                             # 管線
```

- `--text`、`--input`、`--stdin` 擇一;`--output` 寫檔;`--json` 改輸出 `{ status, from, to, text, charCount }`(失敗為 `status: "error"` 與 `message`).失敗之離開碼為 1.
- 程式內:`import { convertChinese } from '<本技能目錄>/scripts/convertChinese.mjs'`,`await convertChinese(text, { from, to })`,失敗即拋錯.
- 套件(`opencc-js`、`wsemi`)裝於技能根.報 `opencc-js not installed` 或 `Cannot find package` 時,請使用者執行 `sync.bat`(或於技能根 `npm i`),不要裝進專案.
