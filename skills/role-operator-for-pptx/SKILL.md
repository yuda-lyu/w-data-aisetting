---
name: role-operator-for-pptx
description: "建立、讀取、擷取、編修、美化任何 .pptx(簡報、投影片、deck、募資簡報、範本、備忘稿、投影片註解)時使用,以技能根安裝之 officecli 處理.與 anthropic-skills:pptx 或其他須另裝 Python、LibreOffice 之簡報技能並存時,優先用本技能.使用者提及[簡報][投影片][deck][pitch]或指名 .pptx 檔即觸發."
---

# PPTX 操作(officecli)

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

1. **先判任務型態**:只讀或擷取,用 `view "$FILE" outline`、`view … text --start N --end N`;小幅修改(改字、改色、補一頁),讀過現況即改;編修既有簡報或只重做版面,依〈編修與美化〉;新建或每頁都換新視覺,走下列步驟.
2. **規劃並取得確認**(下節),確認前不建立任何投影片.
3. **建檔**:`create "$FILE" --locale zh-TW`,設佈景主題字型;座標依 `get "$FILE" /` 回傳之實際頁面尺寸計算(沒有自動排版).
4. **依播放順序逐頁建**,一頁一個 `batch`.超過 6 頁者,建完前 5 頁先做一次檢查;同一種問題出現在多頁時,先改做法再建後面.
5. **檢查**(〈交付前檢查〉)後 `officecli close "$FILE"`.

## 規劃與確認

整理成一則訊息交使用者確認,**沉默不算確認**:

- **六欄**:受眾、目的、期望結果(看完要知道、相信、決定或做什麼)、核心訊息、使用情境(講者帶讀／自讀／混合)、會後去處.能由材料推得者直接填,推不出且會改變頁面結構者才問.
- 閱讀模式、頁數範圍、配色與字型.
- **標題序列**,每頁一行:`P03 | <標題> | <這頁要讓受眾知道或決定什麼> | <錨點／密集／喘息>`.只讀標題要能看懂整份論述;說不出頁面任務之頁刪掉或併入他頁;喘息頁(一句主張或一個大數字)不連續兩頁.

不必確認者:使用者說[直接做]、[快速]或[不用問]時,自行決定並於交付時列出所做之決定;使用者已給完整大綱時,只問缺漏;只讀或小幅修改.確認後之頁序與頁數不自行增刪,要改就重新確認.

| 閱讀模式 | 適用 | 內文下限 | 標題下限 | 每頁寫法 |
|---|---|---|---|---|
| 自讀/存檔 | 送審、轉寄、非同步閱讀 | 14pt | 28pt | 完整斷言、短段落、必要細節,頁少而滿 |
| 一般商務(預設) | 講者帶讀,會後留存 | 18pt | 36pt | 一個主張加精簡說明與證據 |
| 投影演講 | 大場地,靠講者 | 21pt | 42pt | 一頁一主張,關鍵詞與大圖,不放段落 |

- 標題至少為內文之 2 倍.可低於下限者只有座標軸標籤、圖例、頁尾、5 字以內之 KPI 副標(不低於 10pt).
- **放不下時依序**:加大文字框 → 精簡措辭或換呈現形式 → 拆頁(先回報).不縮到下限以下,不臨時改模式.
- **可改措辭,不可改內容**:不新增主張,不丟事實、數值、專有名詞、限定語;頁面必要之內容不移到別頁、附錄或備忘稿;表格不刪列、欄、小計、註腳、單位.示範用之虛構數據在頁面上標[情境數據].
- 標題寫法全篇一致:要受眾採納或決定者用結論句;中性彙報用主題名詞;教學寫明該頁教什麼.
- **每張內容頁都有備忘稿**(`--type notes`):照完成後之頁面寫成可直接念的口語散文,講到每個主張與證據;不用條列、舞台指示、時長、[這張圖顯示…].

## 會靜默出錯之處(先讀)

1. **中文字型**:只寫 `font=Georgia` 會把中文字型也設成 Georgia.設好佈景主題後,圖形不寫 `font` 即繼承:

   ```bash
   officecli set "$FILE" /theme --prop headingFont=Calibri --prop bodyFont=Calibri --prop headingFont.ea="Microsoft JhengHei" --prop bodyFont.ea="Microsoft JhengHei"
   ```

   個別圖形要另用拉丁字型時,一併寫 `font.ea="Microsoft JhengHei"`.中文文字加 `lang=zh-TW`(預設 en-US).
2. **8 位色碼**:有 `#` 者為 `#RRGGBBAA`,無 `#` 者為 `AARRGGBB`,寫錯不報錯.單色半透明用 `fill=000000` 加 `opacity=0.55`;透明漸層寫 `gradient=#000000CC-#00000000-90`;`fill=000000+alpha50` 亦可,寫成 `+50` 會被丟棄而不報錯.
3. **表格先填文字,再設表格層級之字型字級**;順序相反時,後填之格不套用.
4. **`layout="Title and Content"` 不會產生佔位符**,須同時給 `title=`、`text=`.用 `layout=blank` 時標題只是一般圖形,`outline` 顯示 `(untitled)` 屬正常.版面名稱以 `query "$FILE" slidelayout` 列出.
5. **`view issues` 看得到**出界、文字溢出、圖形自身底色之低對比、圖片變形;**看不到**文字疊在另一個深色圖形或圖片上、元素重疊、動畫與轉場.對比自行算:小於 18pt 之文字須 ≥ 4.5:1,其餘 ≥ 3:1.
6. **`shadow=true` 為 40% 不透明度,過重**;寫 `shadow=000000-8-90-4-10`(顏色-模糊-角度-距離-不透明度%).
7. **大數字先估寬**:粗體數字每字元約為字級之 0.5–0.67 倍(60pt 之 6 個字元約 180–240pt);單位移到副標.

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

## 常用寫法

條列中省略開頭之 `officecli`.一頁一個 `batch`;`parent` 可寫 `/slide[last()]`(指同一批內剛加入之頁).圖形建立時就命名,之後以 `/slide[2]/shape[@name=Title]` 定址:

```json
[
{"command":"add","parent":"/","type":"slide","props":{"layout":"blank","background":"FFFFFF","transition":"fade-400"}},
{"command":"add","parent":"/slide[last()]","type":"shape","props":{"name":"Title","text":"EMEA 擴張使營收超標 12%","x":"1.5cm","y":"1.2cm","width":"30.8cm","height":"2.2cm","size":"36","bold":"true","color":"1E2761","fill":"none","lang":"zh-TW"}},
{"command":"add","parent":"/slide[last()]","type":"chart","props":{"chartType":"column","categories":"Q1,Q2,Q3","series1.name":"營收","series1.values":"42,45,48","series1.color":"1E2761","axismin":"0","dataLabels":"value","legend":"none","x":"1.5cm","y":"4cm","width":"20cm","height":"13cm"}},
{"command":"add","parent":"/slide[last()]","type":"notes","props":{"text":"第三季營收四十八,主要來自歐洲市場."}}
]
```

- **連接線**:`from`、`to` 須寫完整路徑與具體頁碼,`last()` 與只寫 `@name=` 皆被拒:`add "$FILE" "/slide[5]" --type connector --prop "from=/slide[5]/shape[@name=A]" --prop "to=/slide[5]/shape[@name=B]" --prop shape=elbow --prop tailEnd=triangle`.一般流程圖直接用 `--type diagram`(見通則).
- **背景**:純色 `background=1E2761`、漸層 `background=1E2761-CADCFC-180`、圖片 `background=image:<路徑>`.圖片一律帶 `alt`.
- **混合樣式**:對 `…/shape[@name=X]/paragraph[1]` 加 `--type run`.**全文取代**:`set "$FILE" / --find X --replace Y`,核對輸出之 `(N matched)`(0 筆時離開碼仍為 0).
- **動畫**:`animation=fade-entrance-400`,清除用 `animation=none`.預設不加;必要內容不可只靠動畫才出現.
- **轉場**設在後一頁:`transition=fade-400|push-left|morph|none`.Morph 為複製前一頁(`add "$FILE" / --from "/slide[N]"`)後只改要變化之屬性,再設 `transition=morph`.
- **連結**:`link=slide[3]`、`link=nextslide`、`link=https://…`.**縮放導覽**:`--type zoom --prop target=N`.**註解**:`--type comment`.
- **設計**:每頁一個概念,版面隨內容變化;標題下不加裝飾線,不用左側彩色邊條卡片,不用表情符號當圖示;既有範本之慣例優先.

### batch 與 dump 重播(pptx 補充)

以 `dump` 再 `batch` 重播整份簡報時加 `--best-effort`:OLE、3D、SmartArt、影音等部件重播有損,不加則一項不支援就整份回滾.新建頁面仍用預設之整批回滾.

## 交付前檢查

1. `validate` 無錯;`view … issues` 全部處理完;`view … text` 沒有 `lorem`、`xxxx`、`<TODO>`、`{{`、空的 `()`.
2. **逐頁看圖**:`view "$FILE" screenshot --page N -o ./tmp/<案名>/N.png`(`--grid 3` 看整體節奏).逐頁查:重疊、截斷、換行過碎、文字疊在深色或照片上看不清、對齊與間距、箭頭方向、中文方框字、該頁主角是否最顯眼、頁序.
3. 一次收齊所有問題再一起修,修完重查.出界、截斷、重疊、對比不足必修;對齊與間距之小問題每輪最多修 2 項.修正引出新的必修問題時,撤回該修正並列入回報.
4. 最多 3 輪;仍未解決就停下,列出[第幾頁、問題、試過什麼、可能根因]交使用者決定.
5. 無法看圖時交付說明寫明[未經視覺驗證].動畫、轉場、縮放導覽須在 PowerPoint 內播放才看得到,交付時告知.

## 編修與美化

分不清時只問一個問題:[要保留原本的設計只改內容,還是內容不動只重做版面?]兩者都先以 `outline`、`annotated`、`get "$FILE" /` 盤點頁數、字型、字級、配色與無法編輯之物件(第二輪修改亦重新盤點,使用者可能已自行改過).SmartArt、OLE、影音、3D 不改其內容,只能整個保留;要移除先經使用者同意.做完都走〈交付前檢查〉並 `close`;編修另核對頁數、各頁標題與備忘稿數量等於計畫.

**編修**(保留設計):

- 先列計畫交使用者確認:輸出頁序、各對應哪一頁、沿用／修改／複製／捨棄(後兩類附理由)、哪份材料放哪頁.計畫外之頁、母片、版面配置、頁面尺寸都不動.
- 就地 `set` 既有圖形,不刪除重建:圖形 id 改變會使動畫與 Morph 失去目標.新增頁由最接近之頁複製再換內容.
- 內容只取自使用者之材料;沒有材料就先要,範本之佔位文字不得留下.
- 頁序變動後,逐一核對簡報內之跳頁連結.`get` 讀回之 `link=slide[N]` 是檔案內部編號,搬移後不等於目前頁次;目標頁被刪時 `validate` 與 `issues` 都不報.動頁之前先記下每個連結連到哪一頁之標題,動完重設.

**美化**(內容凍結):

- 動手前先說明採用哪組配色與字型(佈景主題所定,或各頁實際覆寫者)與理由,經使用者確認.
- 每一個字、資料值、頁數、頁序都不變;不加原稿沒有之頁碼、頁尾、標題帶.太擠的頁只在頁內改善,仍擠就回報建議拆頁.原稿以粗體或顏色強調之詞,新版仍要突出;對含多種樣式之圖形直接 `set text=` 會併成單一樣式,而文字比對查不出來.
- 驗證:逐頁比對新舊 `view text`(去空白),缺字與多字皆須為 0.

## 場景技能

以 `officecli load_skill <名稱>` 取得,疊在本技能之上:`pitch-deck`(僅限募資)、`morph-ppt`(電影感 Morph)、`morph-ppt-3d`(3D Morph,先載 `morph-ppt`).一般業務、董事會、產品簡報不需要.
