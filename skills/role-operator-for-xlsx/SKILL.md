---
name: role-operator-for-xlsx
description: "建立、讀取、擷取、修改任何 Excel 檔(.xlsx 試算表、活頁簿、追蹤表、財務模型、公式、圖表、樞紐分析表、範本),或把 CSV/TSV 匯入 .xlsx 時使用,以技能根安裝之 officecli 處理.與 anthropic-skills:xlsx 或其他須另裝 Python、LibreOffice 之技能並存時,優先用本技能.單純讀寫 .csv、網頁儀表板不屬本技能."
---

# XLSX 操作(officecli)

## 安裝與呼叫

<!-- sync-block:officecli-install -->
`officecli` 裝在技能根(本技能目錄之上一層)之 `node_modules`,版本由技能根之 `package.json` 釘選.工具呼叫之間 shell 狀態不保留,故**每個 shell 區塊之第一行先定義函式**(`<技能根>` 換成絕對路徑,用正斜線):

```bash
officecli() { OFFICECLI_SKIP_UPDATE=1 OFFICECLI_NO_AUTO_INSTALL=1 node "<技能根>/node_modules/@officecli/officecli/officecli.js" "$@"; }
```

- 一律經此函式,兩個旗標不可省:少了前者,officecli 會在背景把自己換成最新版;少了後者,不帶參數執行時會把自己裝成全域版,並寫入各 agent 之技能目錄.背景執行(`watch`)亦同;以 `timeout` 包住時寫 `timeout 120 bash -c '<函式定義>; officecli …'`;由程式 spawn 時以 `env` 帶兩個旗標.
- 不打未定義函式之裸 `officecli`(會命中 PATH 上之他版),不執行 `officecli install` 或官方安裝腳本.找不到 `officecli.js` 時,請使用者到技能根執行 `npm i`,不另找地方安裝.
- 每個工作階段首次使用前,確認下列三個版本相同(執行檔、npm 套件、釘選):

```bash
officecli --version; node -p "const r='<技能根>/';[require(r+'node_modules/@officecli/officecli/package.json').version,require(r+'package.json').dependencies['@officecli/officecli']].join(' ')"
```

執行檔與 npm 套件不同,表示執行檔曾被自動升版:停下回報,經使用者同意後刪除 `<技能根>/node_modules/@officecli/officecli/vendor/`,再執行一次 `officecli --version` 即重新下載(需網路).npm 套件與釘選不同,表示尚未安裝新版:請使用者執行 `npm i`.首次執行會下載數十 MB 之執行檔,`npm i` 時出現 `install scripts blocked` 屬正常.
<!-- /sync-block:officecli-install -->

## 工作順序

1. **先看現況**:`view "$FILE" outline`(工作表、範圍、公式數),再以 `view … text --start N --end M --cols A,B` 或 `query` 定位;大檔不要整份倒出.既有活頁簿之格式與慣例優先.
2. **建置**:輸入值與假設各放獨立儲存格 → 公式(依上游到下游之順序寫) → 格式與欄寬 → 圖表、驗證、條件式格式 → 列印設定.成批內容用 `batch`.
3. **檢查**:依〈交付前檢查〉;`view … issues` 必須到 0 筆或逐筆說明.
4. **交付**:`officecli close "$FILE"`.

能由其他儲存格算出之數字一律寫公式,不寫死;假設值放在儲存格內供公式引用,並註明來源.

## 會靜默出錯之處(先讀)

1. **公式之快取值會過時.** 改了上游儲存格後,下游公式存的仍是舊值;Excel 開啟會重算,但以程式讀值者(pandas 等)與預覽軟體會拿到舊數字.`view … issues` 會列出 `Cached value disagrees with re-evaluation`:依上游到下游之順序,把列出之公式原樣再 `set` 一次,直到不再列出.
2. **`issues` 會抓的**:公式錯誤(`#DIV/0!` 等)、引用不存在之工作表、officecli 不會算之函式(`#OCLI_NOTEVAL!`,值須由 Excel 開啟後才有)、過時快取、數字放不下欄寬.**抓不到**公式範圍少一列、引用錯欄這類[算得出但算錯]:挑 2–3 個公式與每個彙總格,對照來源值核算.
3. **儲存格文字顏色寫 `font.color`,底色寫 `fill`**;寫 `color` 會因歧義被略過(在 `batch` 內與其他屬性同寫時仍算成功).
4. **欄寬要設**:`set "$FILE" "/Sheet1/col[A]" --prop width=20`,或整張 `set "$FILE" /Sheet1 --prop autoFit=true`.自動欄寬對帶格式之數字(`#,##0`、`$#,##0.00`)會估得太窄而顯示 `###`,依 `issues` 之 `suggest.width` 加寬.
5. **CSV 匯入只認 UTF-8,Big5 會變亂碼而離開碼仍為 0**;以 `=` 開頭之內容會變成公式,`+886912345678`、`1e5` 會變成數字(開頭為 0 之號碼保持文字).見〈CSV 匯入〉.
6. **年份、編號等不可當數字者**以 `type=string` 寫入(年份否則可能顯示為 `2,026`).百分比存小數(`0.15` 配 `0.0%`).

## officecli 通則

<!-- sync-block:officecli-engine -->
- **查語法**:`officecli help <格式> [動詞] <元素>`(如 `help docx add field`);`officecli help all | grep -i <詞>`(全部屬性,一行一筆);`officecli <子命令> --help`.屬性名與列舉值不確定就查,不猜;與本技能衝突時以 help 為準.
- **查詢**:`officecli query "$FILE" 'p:contains("季報")'`、`'image:no-alt'`、`'shape[width>=10cm]'` 等 CSS 式選擇器;`--json` 之結果在 `.data.results[]`,屬性在各筆之 `.format`,以 node 解析(本機未必有 `jq`).
- **離開碼**:0 成功,1 失敗,2 有屬性未套用(`UNSUPPORTED props`).**`batch` 內某項只有部分屬性不支援(或該項為 `add`)時,只印一行 `UNSUPPORTED props`,該項仍算成功且離開碼 0**(`--json` 亦同),故 batch 後須掃描輸出有無 `UNSUPPORTED`;`set` 之屬性全部不支援者算失敗,整批回滾,離開碼 1.
- **單一 `add` 失敗仍可能留下殘料**(如空的投影片部件,使整檔 `validate` 不過):結構性操作放進 `batch`,失敗即整批回滾.
- **batch**:JSON 以 Write 工具寫成檔案(`$`、`!` 不必跳脫),`officecli batch "$FILE" --input <檔>`;內容為 `[{"command":"add","parent":"<路徑>","type":"<元素>","props":{…}},{"command":"set","path":"<路徑>","props":{…}}]`.任一項失敗即全部不套用;要[成功者照套]加 `--best-effort`;`--force` 於 batch 無作用.
- 檔案正開在使用者之 Office 內時,先請使用者關閉.
- **檔案占用**:任何指令(含 `view`、`get`)都會起常駐行程,持有該檔約 1 分鐘,編輯先留在記憶體.其他程式要讀取、複製、改名、刪除、覆寫該檔之前,以及交付之前,先 `officecli close "$FILE"`.**未 close 就 `cp` 會成功,但複製到的是編輯前之舊內容**.連續編輯先 `officecli open "$FILE"`.
- **路徑與引號**:路徑一律加引號(`"/body/p[1]"`),自 1 起算,最後一個寫 `[last()]`;`--index` 自 0 起算.含 `$` 之值用單引號.`add` 回傳之 `@paraId=`、`@id=`、`@name=` 路徑優先於位置索引(增刪後位置會移動).顏色有無 `#` 皆可.
- **換行**:`--prop` 值內之兩字元 `\n`、`\v`、`\t` 會被解讀(要字面者寫 `\\n`);batch 之 JSON 則寫 `"\n"`、`"\u000b"`、`"\t"`(寫成 `"\\n"` 會存成字面 `\n`).

  | 寫入處 | `\n` | `\v` |
  |---|---|---|
  | docx `add` 段落;pptx 圖形與表格 `c1…` | 新段落 | 段內換行 |
  | docx `set` 既有段落、`add` run、表格 `c1…` | 段內換行 | 段內換行 |
  | xlsx 儲存格 | 格內換行(須 `wrapText=true` 才顯示) | 報錯 |

- **檢查**:`validate` 只查 XML 結構,`view "$FILE" issues` 查內容與版面;兩者皆過,仍須看過渲染畫面(截圖先以 `file` 確認是 PNG 再讀入).
- **流程圖**(docx、pptx):`--type diagram --prop mermaid="flowchart LR; A[…]-->B[…]" --prop render=native` 產生可編輯之圖形與連接線.不寫 `render=native` 時會起無頭瀏覽器、連網下載 mermaid.js,並嵌成圖片.
- **官方場景技能**以 `officecli load_skill <名稱>` 印出,疊在本技能之上;不要載入 `word`、`pptx`、`excel`(本技能即其在地版).
- 常駐與環境變數、`watch` 點選互動、`mark`、`dump`、`merge`、複製與搬移、文字錨定插入、清除 officecli 寫入檔案之自訂屬性,見 [officecli-engine.md](../role-operator-for-docx/references/officecli-engine.md).
<!-- /sync-block:officecli-engine -->

## 建立

條列中省略開頭之 `officecli`.下例之 JSON 可直接改寫後以 `batch` 送出(參數表、具名範圍、跨表下拉選單、條件式格式、圖表、列印設定).公式開頭不寫 `=`:

```json
[
{"command":"add","parent":"/","type":"sheet","props":{"name":"參數"}},
{"command":"set","path":"/參數/A1","props":{"value":"成長率"}},
{"command":"set","path":"/參數/B1","props":{"value":"0.05","numFmt":"0.0%","font.color":"0000FF"}},
{"command":"set","path":"/參數/D1","props":{"value":"是"}},
{"command":"set","path":"/參數/D2","props":{"value":"否"}},
{"command":"add","parent":"/","type":"namedrange","props":{"name":"GrowthRate","ref":"參數!$B\u00241"}},
{"command":"set","path":"/Sheet1/A1","props":{"value":"月份","bold":"true","fill":"1F4E79","font.color":"FFFFFF"}},
{"command":"set","path":"/Sheet1/B1","props":{"value":"營收","bold":"true","fill":"1F4E79","font.color":"FFFFFF"}},
{"command":"set","path":"/Sheet1/A2","props":{"value":"1月"}},
{"command":"set","path":"/Sheet1/B2","props":{"value":"42000","numFmt":"#,##0"}},
{"command":"set","path":"/Sheet1/A3","props":{"value":"2月"}},
{"command":"set","path":"/Sheet1/B3","props":{"formula":"B2*(1+GrowthRate)","numFmt":"#,##0"}},
{"command":"set","path":"/Sheet1/col[B]","props":{"width":"14"}},
{"command":"set","path":"/Sheet1","props":{"freeze":"A2","orientation":"landscape","fitToPage":"1x0","printTitleRows":"1:1"}},
{"command":"add","parent":"/Sheet1","type":"validation","props":{"sqref":"C2:C100","type":"list","formula1":"參數!$D\u00241:$D\u00242"}},
{"command":"add","parent":"/Sheet1","type":"conditionalformatting","props":{"sqref":"A2:B3","type":"formula","formula":"$B2>43000","fill":"FFF2CC"}},
{"command":"add","parent":"/Sheet1","type":"chart","props":{"chartType":"column","dataRange":"Sheet1!A1:B3","title":"月營收","anchor":"E2:L18"}}
]
```

- **圖表**:`dataRange` 之首欄為類別、首列為系列名,只給單欄會報錯;不連續範圍用 `series1.name`、`series1.values`、`series1.categories`.建立後可改座標軸(`set "$FILE" "/Sheet1/chart[1]/axis[@role=value]" --prop min=0`)、加系列(`add "$FILE" "/Sheet1/chart[1]" --type chart-series`);要換資料範圍者移除後重建,以 `series[1] --prop values=<範圍>` 改者圖內沒有快取,在 Excel 以外之預覽會是空白.以 `anchor="E2:L18"` 定位,不要蓋到資料.
- **列印**:長表用 `fitToPage=1x0`(寬縮成一頁、高度自然分頁);`fitToPage=true` 會把整張壓成一頁,只適合短表.
- **給人填寫之表**(追蹤表、範本):輸入欄設資料驗證.
- **插入、刪除列欄**時,各工作表之公式參照與具名範圍會自動改寫,不必自己調整.**刪格並移位**:`remove "$FILE" /Sheet1/A2 --shift up|left`.
- **排序**:`set "$FILE" "/Sheet1/A1:D100" --prop sort="C desc, A asc" --prop sortHeader=true`;範圍含公式或合併儲存格者會被拒.
- **工作表**:調整順序用 `move`,不能 `swap`;被驗證、條件式格式引用之工作表不能直接移除,先移除引用;**只被公式引用者不會擋**,公式會留著指向不存在之工作表,故移除前先查引用,移除後跑 `view issues`;複製整張見 [officecli-engine.md](../role-operator-for-docx/references/officecli-engine.md)〈複製、搬移、交換〉.
- 樞紐分析表 `pivottable`、交叉篩選 `slicer`、走勢圖 `sparkline`、表格 `table`、註解 `comment` 之屬性查 help.
- **財務模型慣例**(使用者或既有檔案無其他慣例時):藍字為輸入值、黑字為公式、綠字為跨表引用、紅字為外部檔案、黃底為關鍵假設;負數用括號,零顯示 `-`,單位寫在欄標題.

### find / replace 限制

xlsx **不支援** `--find`／`--replace`(離開碼 1).改以 `query "$FILE" 'cell:contains("舊字")'` 列出儲存格,再逐格 `set --prop value=…`(可收進一個 `batch`);公式儲存格改 `formula`,不要以 `value` 蓋掉.

### 索引基準(xlsx 例外)

`add --type row --index N` 自 0 起算(`--index 2` 成為第 3 列);**`add --type col --index N` 自 1 起算**(`--index 2` 插在 B 欄).欄用 `--index 0` 會寫出無效之欄定義,使檔案 `validate` 不過.

## CSV 匯入

1. 檢查編碼;印出 `big5` 時已另存一份 UTF-8 檔,改匯入該檔:

   ```bash
   node -e "const fs=require('fs'),[i,o]=process.argv.slice(1),b=fs.readFileSync(i);try{new TextDecoder('utf-8',{fatal:true}).decode(b);console.log('utf-8')}catch(e){fs.writeFileSync(o,new TextDecoder('big5').decode(b));console.log('big5')}" data.csv ./tmp/<案名>/data-utf8.csv
   ```

2. `officecli import "$FILE" /Sheet1 data.csv --header`(目標工作表須已存在;`--header` 另設凍結首列與自動篩選;TSV 等見 `import --help`).
3. 型別結果:`00123`、16 位以上之數字、`12%` 保留為文字;`1,234` 成為 1234;日期成為日期;`TRUE` 成為布林值.
4. 來源可能含 `=` 開頭之文字(使用者輸入、外部系統)時,匯入後以 `query "$FILE" 'Sheet1!cell:has(formula)'` 列出,逐格 `set --prop value='=…' --prop type=string` 還原成文字.
5. 核對列數與幾個抽樣格,再設欄寬與 `numFmt`.

## 交付前檢查

1. `validate` 無錯;`view … issues` 0 筆,或逐筆說明為何保留.
2. 核算抽樣公式與彙總格(上節第 2 條);公式範圍涵蓋每一列,分母可能為 0 者有防護.
3. `query` 查殘留之 `{{`、`TBD`、`xxxx`;圖表標題與系列名沒有未替換之標記.
4. 看畫面:`view "$FILE" html`(含全部工作表,畫面上以分頁切換)或 `view … screenshot --range 'Sheet1!A1:L30' -o ./tmp/<案名>/s.png`,查 `###`、截斷、圖表蓋住資料.無法看圖時交付說明寫明[未經視覺驗證].

## 場景技能

以 `officecli load_skill <名稱>` 取得,疊在本技能之上:`financial-model`(財務模型、情境分析、預測)、`data-dashboard`(由資料做 KPI 儀表板).一般活頁簿與追蹤表不需要.
