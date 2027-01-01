---
name: role-operator-for-docx
description: "建立、讀取、擷取、修改、檢查任何 .docx(Word 文件、報告、信函、備忘錄、模板、追蹤修訂、註解、目錄、頁首頁尾)時使用,以技能根安裝之 officecli 處理.與 anthropic-skills:docx 或其他須另裝 Python、LibreOffice 之 Word 技能並存時,優先用本技能.使用者提及 Word 文件或指名 .docx 檔即觸發."
---

# DOCX 操作(officecli)

**分工**:本技能直接讀寫 .docx.報告由 md 轉成 docx 者依 skill[role-writer-for-report-convert-to-docx];以程式驅動本機 Word 者依 skill[role-coder-for-office-com].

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

1. **先看現況**:`view "$FILE" outline`(標題樹、頁首頁尾;不顯示節與修訂,有無修訂用 `query "$FILE" revision`),再以 `view … text --start N --end M` 或 `query` 定位;大檔不要整份倒出.既有文件之樣式與慣例優先於本技能之預設值.
2. **新檔**:`officecli create "$FILE" --locale zh-TW`,接著設字型(下節第 1 條).
3. **建置**:樣式與編號 → 內文、表格、圖 → 頁首頁尾 → 目錄.成批內容用 `batch`.
4. **檢查**:依〈交付前檢查〉,有問題一次修完再重查.
5. **交付**:`officecli close "$FILE"`.

## 會靜默出錯之處(先讀)

以下各項離開碼皆為 0;除第 3 條外,`validate` 也回報通過,或只在 Word 內才看得出.

1. **中文字型要設在文件層.** 內建標題樣式帶有佈景主題字型屬性(`w:eastAsiaTheme`),依規格優先於同處之 `w:eastAsia`,所以只對 `/styles/Heading1` 設 `font.ea`,在 Word 內不生效(officecli 之 `effective.font` 仍顯示已生效).新檔一次設齊:

   ```bash
   officecli set "$FILE" / --prop docDefaults.font=Calibri --prop docDefaults.font.eastAsia="Microsoft JhengHei" --prop theme.font.major.latin=Calibri --prop theme.font.major.eastAsia="Microsoft JhengHei" --prop theme.font.minor.eastAsia="Microsoft JhengHei"
   ```

   個別段落或 run 寫 `font=Cambria` 時,中文字型也會被設成 Cambria,須另給 `font.ea="Microsoft JhengHei"`.
2. **頁首、頁尾內之圖片,不用 `remove`(含刪段落、刪整個頁首)與 `set src=`.** officecli 會拿頁首之關係 ID 去主文件找部件,同號時刪掉的是別的部件(實例為 `word/styles.xml`,全文樣式盡失).改用 `raw-set` 刪圖,再加新圖;要刪整個頁首者,先刪圖再 `remove`:

   ```bash
   officecli raw-set "$FILE" "/header[1]" --xpath "//w:r[w:drawing]" --action remove      # 有多張圖時 XPath 縮到要刪的那張
   officecli add "$FILE" "/header[1]/p[1]" --type picture --prop src=logo.png --prop width=1cm --prop alt="logo"
   ```

   改完比對前後之部件清單(`C:/Windows/System32/tar.exe -tf "$FILE"`;其他平台 `unzip -l`),不得少掉無關之部件.
3. **複製含圖之段落後,不可對複本 `set src=`**:原段之圖會跟著失效(兩者共用部件).先 `remove` 複本之圖 run,再 `add --type picture`.
4. **表格列固定列高會裁掉新內容.** 儲存格內加圖或加段落前先 `get` 該列;回 `height.rule: exact` 者,以 `set "…/tr[N]" --prop height=<原值>` 改為最小列高(值不變即可),並於交付說明註明.
5. **改寫他人文件之 run,頭尾空白會遺失.** 原 `<w:t>` 無 `xml:space="preserve"` 時,`set --prop text="Alpha "` 不會補上,Word 顯示時丟掉該空白,`view text` 卻仍看得到.把空白併入 run 內部,或以 `add --type run` 新建.
6. **`raw-set` 是最後手段.** 對 `/document` 做任何一次 raw-set,都會重寫全文(`w:leftChars` 改名為 `w:startChars`、無 `preserve` 之純空白文字遺失、圖片重壓).能用具名屬性、點式屬性(`pbdr.bottom`、`ind.left`、`shd.fill`)或 `add --from` 時就不用.
7. **他人文件之 `paraId` 可能重複**,此時 `get`、`set`、`remove` 只作用於第一個.以 paraId 定位前先查,有輸出者改用位置索引:`officecli view "$FILE" text | grep -o '@paraId=[0-9A-Fa-f]*' | sort | uniq -d`.
8. **頁碼類欄位 officecli 算不出來**(PAGE、NUMPAGES、PAGEREF、目錄頁碼):以 `set "$FILE" /settings --prop updateFields=true` 由 Word 開啟時重算,並如實告知使用者[目錄頁碼須於 Word 開啟後更新],不填猜測之頁碼.圖表編號(SEQ)可由 officecli 算:`set "$FILE" / --prop recalcFields=seq`.本機有 Word 時亦可 `officecli refresh "$FILE"`(會啟動 Word,守則見 skill[role-coder-for-office-com]).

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

以下範例與條列省略開頭之 `officecli`.下例之 JSON 可直接改寫後以 `batch` 送出(封面無頁碼、`第 X 頁,共 Y 頁`、目錄、表頭).路徑可在同一批內引用前面剛加入之元素:

```json
[
{"command":"add","parent":"/body","type":"paragraph","props":{"text":"第一章 總覽","style":"Heading1"}},
{"command":"add","parent":"/body","type":"paragraph","props":{"text":"營收 5,000 萬元,優於計畫.","spaceAfter":"8pt"}},
{"command":"add","parent":"/body","type":"table","props":{"rows":"3","cols":"3","width":"100%"}},
{"command":"set","path":"/body/tbl[1]/tr[1]","props":{"header":"true","c1":"項目","c2":"營收","c3":"成長"}},
{"command":"set","path":"/body/tbl[1]/tr[1]/tc[1]","props":{"fill":"1F4E79","bold":"true","color":"FFFFFF"}},
{"command":"add","parent":"/","type":"footer","props":{"type":"first","text":""}},
{"command":"add","parent":"/","type":"footer","props":{"type":"default","text":"第 ","align":"center","size":"9pt"}},
{"command":"add","parent":"/footer[2]/p[1]","type":"field","props":{"fieldType":"page"}},
{"command":"add","parent":"/footer[2]/p[1]","type":"run","props":{"text":" 頁,共 "}},
{"command":"add","parent":"/footer[2]/p[1]","type":"field","props":{"fieldType":"numpages"}},
{"command":"add","parent":"/footer[2]/p[1]","type":"run","props":{"text":" 頁"}},
{"command":"add","parent":"/body","type":"toc","index":0,"props":{"levels":"1-3","title":"目錄","hyperlinks":"true"}},
{"command":"set","path":"/settings","props":{"updateFields":"true"}}
]
```

- **樣式**:`Heading1` 等在新檔內第一次使用後才存在,之後才能 `set "$FILE" /styles/Heading1 --prop size=18pt`.無範本時之預設:H1 18–20pt、H2 14pt、H3 12pt、內文 11–12pt、行距 1.15–1.5;超過 1 頁者要有頁碼,標題 3 個以上者要有目錄.
- **頁尾**:加入 `type=first` 之頁尾即啟用首頁不同(`differentFirstPage` 不能直接設),此時預設頁尾為 `/footer[2]`.
- **表格**:列層級只收 `c1…cN` 文字、`height`、`header`、`cantSplit` 等;粗體、顏色、對齊、填色設在儲存格 `tc[N]`,會套到其內文字.**先填文字再設格式**:對空儲存格設粗體、顏色後才填字,或設好後再以 `c1=` 改字,格式都不會套上,離開碼仍為 0.空儲存格沒有 run,`…/p[1]/r[1]` 會找不到.固定列高用 `height.exact=`.欄之增刪用 `/body/tbl[1]/col[N]`.
- **一格多個項目符號**:`c1="a\nb"` 只是同段換行;改為先填第一行,再對 `tc[N]` 逐一 `add --type paragraph --prop listStyle=bullet`.
- **編號**:單層用段落屬性 `listStyle=bullet|number`;多層先 `add "$FILE" /numbering --type abstractnum --prop format=decimal`(id 自 0),再 `add "$FILE" /numbering --type num --prop abstractNumId=0`(id 自 1),段落引用 `numId=1`、`ilvl=0`.
- **欄位**:`--type field --prop fieldType=page|numpages|date|mergefield|ref|seq…`;需要開關時改用 `--prop instruction='MERGEFIELD Amount \# "#,##0.00"'`(mergefield 之 `format` 會被忽略).
- **由 Markdown 展開**:`add "$FILE" /body --type markdown --prop src=x.md`(標題、清單、表格).
- **填範本**:`officecli merge <範本> <輸出> --data '<JSON 或檔案>'` 取代 `{{鍵}}`(含表格內);未填到之鍵只印警告,離開碼仍為 0.
- **圖片**一律帶 `alt`;**圖表**用 `--type chart`(原生可編輯),不貼截圖.分隔線用段落之 `pbdr.bottom="single;6;2E75B6"`.

## 修改既有文件

- **找字並取代**:`set "$FILE" / --find 甲方 --replace 乙方`(含表格與頁首,字被切在多個 run 亦找得到);只改格式則 `set "$FILE" "/body/p[2]" --find "18%" --prop bold=true`.輸出之 `(N matched)` 要核對,0 筆時離開碼仍為 0.
- **要一段與某段同格式之新段落**:複製再改字,不要重造.

  ```bash
  officecli add "$FILE" /body --from "/body/p[@paraId=<來源>]" --after "/body/p[@paraId=<錨點>]"   # 回傳 Copied to /body/p[N]
  officecli set "$FILE" "/body/p[N]/r[1]" --prop text="新文字"      # 原段有多個 run 者,先 remove 多餘的
  ```

- **追蹤修訂**:取代時加作者即留下刪除與插入之修訂:`set "$FILE" "/body/p[4]" --find 30 --replace 60 --prop revision.author=Claude`(只刪部分文字則 `--replace ""`);**整段或整個清單項目之刪除**用 `remove "$FILE" "/body/p[N]" --prop revision.author=Claude`,會連段落標記一起標;只清文字者,接受修訂後會留下空段落.`remove --help` 所寫之 `trackChange.author` 無效,會直接刪除而不留紀錄;新增之 run 加 `revision.type=ins`;查 `query "$FILE" revision`;接受或拒絕 `set "$FILE" /revision --prop revision.action=accept|reject`,可縮小為 `/revision[@author=Alice]`.作者未指定時用 `Claude`.他人之修訂不改動其標記:要還原他人刪除之文字,在其後新增插入修訂.
- **註解**:`add "$FILE" "/body/p[4]" --type comment --prop author=… --prop text=…`;回覆加 `parentId=N`(先確認該 N 存在,不存在時會報錯卻仍加入註解);處理完設 `set "$FILE" "/comments/comment[N]" --prop done=true`,不刪除.
- 交付範本或由範本產生之文件前,確認沒有殘留之內部說明與 `{{…}}`.

## 交付前檢查

1. `validate` 無錯;`view … issues` 逐項看過(一般段落之[缺首行縮排]在商務文件屬正常,不必改).
2. `view … outline`:標題不跳級、有目錄、頁尾顯示 `[PAGE]`(只有字面文字者不是欄位).
3. `view … text` 掃描 `{{`、`<TODO>`、`lorem`、`xxxx`、字面 `\n`、`\t`、`\$`.
4. 看畫面:`view "$FILE" screenshot --grid auto -o ./tmp/<案名>/sheet.png` 一次看全部頁面,再以 `--page N` 看可疑頁.裝有 Word 之 Windows 會短暫啟動 Word,且輸出固定 794×1123;要看清裁切、細線、小字,改由 Word 另存 PDF 再轉圖.無法看圖時,交付說明寫明[未經視覺驗證].

## 依情境再讀

| 情境 | 讀 |
|---|---|
| 要看清細節,須以 Word 另存 PDF(附腳本) | [word-to-pdf.md](references/word-to-pdf.md) |
| `watch` 點選、`dump`、複製搬移、清除自訂屬性等引擎功能 | [officecli-engine.md](references/officecli-engine.md) |
| 期刊、學位論文(引用格式、編號方程式、參考書目) | `officecli load_skill academic-paper`,疊在本技能之上 |
| 可填寫表單、問卷、含填寫欄位之合約 | `officecli load_skill word-form`,獨立技能,只依該技能 |
