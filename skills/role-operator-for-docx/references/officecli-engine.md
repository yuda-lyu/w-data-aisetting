# officecli 引擎層參考(docx / pptx / xlsx 共用)

三份 officecli 技能共用,只此一份.與 `officecli help`、`officecli <子命令> --help` 衝突時以 help 為準.

## 版本鎖定

執行檔內建三個會改動本機之機制,不分安裝方式:

| 機制 | 何時發生 | 做什麼 | 關閉 |
|---|---|---|---|
| 自動升版 | 幾乎每次執行 | 每 24 小時查一次新版並下載,下次執行時把執行檔就地換掉(`npm i` 不會換回來) | `OFFICECLI_SKIP_UPDATE=1`,或 `officecli config autoUpdate false`(本機共用,由 `sync.bat` 設定) |
| 官方技能同步 | 執行檔換版後第一次執行 | 覆寫各 agent 技能目錄中已存在之官方技能 | 只有 `OFFICECLI_SKIP_UPDATE=1` |
| 自我安裝 | 不帶任何參數執行 | 複製自己為全域版、寫入使用者 PATH、把官方技能裝進各 agent 之技能目錄(含 `~/.claude/skills`) | `OFFICECLI_NO_AUTO_INSTALL=1` |

故 `autoUpdate` 已關閉者仍須帶兩個旗標.自動起之常駐行程會繼承旗標.

## 常駐與寫檔時機

- 任何指令都會自動起常駐(閒置約 1 分鐘結束);明確 `open` 者閒置 12 分鐘才結束.`save` 寫檔並保留常駐,`close` 寫檔並釋放.
- `OFFICECLI_NO_AUTO_RESIDENT=1`:不起常駐,每個指令直接讀寫檔案.
- `OFFICECLI_RESIDENT_FLUSH=each`:每次變更即寫檔.
- officecli 自己之讀取一律看得到未寫入之編輯,只有其他程式要讀檔前才需 `save` 或 `close`.

## 渲染

- `view html` 輸出靜態 HTML,不需瀏覽器.字型替換與分頁和 Office 不同,圖表顏色、動畫、轉場、zoom 看不準.
- `view screenshot` 於 Windows 且裝有 Word／PowerPoint 時,docx、pptx 預設走 Office 原生渲染(會啟動該程式);`--render html` 改用無頭瀏覽器.選取頁面用 `--page N`、`--page 1-5`,一張總覽用 `--grid N|auto`.docx 之原生輸出固定 794×1123,`--screenshot-width/-height` 只對 `--render html` 有效.
- xlsx 之 `view html` 含全部工作表,但畫面只顯示使用中者,其餘以分頁切換;直接對該 HTML 截圖只會拍到使用中之工作表.
- `view pdf` 須另裝匯出外掛.

## watch、選取、mark(使用者指、代理改)

```bash
officecli watch "$FILE" [--port N]        # 即時預覽(預設埠 26315),結束用 unwatch
officecli get "$FILE" selected --json     # 使用者在瀏覽器點選之元素;沒有 watch 時離開碼非 0
officecli goto "$FILE" <路徑>             # 讓瀏覽器捲到該元素
officecli mark "$FILE" <路徑> --prop note=… [--prop find=… --prop tofix=…]   # 只存在 watch 內之待審標記;unmark、get-marks
```

- docx 只能選到頂層段落與表格,選不到 run 與儲存格.
- pptx 可選圖形、圖片、表格、圖表、連接線;群組以整體選取.
- **xlsx 不支援 `selected` 與 `mark` 系列**(一律回 stale),請使用者直接說儲存格位址.

## dump、refresh、merge

- `officecli dump "$FILE" [<路徑>] -o x.json` 輸出可以 `batch` 重播之 JSON.只傾印子樹時不含它引用之樣式、編號、版面配置,目標檔須已有.
- pptx 之特殊部件(OLE、3D、SmartArt、影音)重播會有損,重播時加 `--best-effort`,免得一項不支援而整份回滾.
- `officecli refresh "$FILE"` 重算目錄頁碼與交叉參照,須 Windows + Word(會啟動 Word).
- `officecli merge <範本> <輸出> --data '<JSON 或檔案>'` 取代 `{{鍵}}`;未填到之鍵只印警告.

## 複製、搬移、交換

```bash
officecli add "$FILE" /body --from "/body/tbl[1]"      # docx
officecli add "$FILE" / --from "/slide[1]"             # pptx 複製整頁
officecli add "$FILE" /Sheet1 --from "/Sheet1/row[2]"  # xlsx 複製列
officecli move "$FILE" <路徑> [--to <父>] [--index N | --after <路徑> | --before <路徑>]
officecli swap "$FILE" <路徑1> <路徑2>
```

- xlsx 不能以 `--from` 複製整張工作表:`dump "$FILE" /Sheet1 -o x.json`,把其中之 `/Sheet1` 換成新表名,`add --type sheet` 建新表後 `batch --input x.json`.工作表亦不能 `swap`,改用 `move`.
- xlsx 把列複製到另一張工作表時,公式之相對參照不會平移(同一張內複製才會),複製後須逐一核對公式.
- 同一個 `--index N` 重複插入會使後加者排在前面;改用 `--after` 接在前一個之後,或反序插入.

## 以文字定位插入

```bash
officecli add "$FILE" "/body/p[1]" --type run --after find:天氣 --prop text="(晴)"
officecli add "$FILE" "/body/p[1]" --type table --after "find:第一句." --prop rows=2 --prop cols=2   # 會切開該段
```

pptx 只支援行內類型(run、picture、hyperlink);xlsx 不支援.

## officecli 寫入檔案之痕跡

存檔時會新增 `docProps/custom.xml`,寫入自訂屬性 `OfficeCLI.Version` 與 `OfficeCLI.LastModified`(三種格式皆同),在 Office 之檔案屬性內看得到.交付對象不宜看到時:`close` 後以 zip 工具刪去該檔,並刪去 `_rels/.rels` 與 `[Content_Types].xml` 內指向它之項;之後不可再以 officecli 存檔.
