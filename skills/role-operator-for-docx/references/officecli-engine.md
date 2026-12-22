# officecli 引擎層參考(docx / pptx / xlsx 共用)

本檔是三份 officecli 技能(role-operator-for-docx、role-operator-for-pptx、role-operator-for-xlsx)之〈CLI 機制〉共用參考,三份 SKILL.md 之同步區塊皆指向本檔,只此一份.內容是 CLI 本身之行為,與文件格式之工藝無關.呼叫 officecli 之函式與版本驗證見各技能之〈安裝與呼叫〉.

**與 help 衝突時以 help 為準**(`officecli help …`,`officecli <子命令> --help`).已對 1.0.161 核對(2026-11-30)者於各處標明;未標者沿用原文(原依 1.0.153 至 1.0.159 之查核),尚未於 1.0.161 重驗.

各節先寫三種格式共通之內容,再於〈各格式補充〉列只適用某一格式者(自原三份技能之該節逐字併入;docx 為基準).

## 版本鎖定:自動升版,技能同步與自我安裝

官方執行檔內建三個會改動本機的機制,都只看執行檔自己的位置,不分安裝方式.〈安裝與呼叫〉函式裡的兩個旗標就是用來關閉它們(2026-10-02 依官方 1.0.153 原始碼查核):

| 機制 | 觸發 | 動作 | 關閉方式 |
|---|---|---|---|
| 自動升版 | 幾乎每次執行(`config` / `skills` / `load_skill` / `mcp` / `install` 除外);使用者層設定 `autoUpdate` 預設為開 | 每 24 小時於背景查一次新版並下載;下一次執行時把正在執行的執行檔換成新版(Windows 會留下 `.old`) | `OFFICECLI_SKIP_UPDATE=1`;另有使用者層設定 `officecli config autoUpdate false`(存於 `~/.officecli/config.json`,本機所有 officecli 共用;使用者 2026-12-22 裁示各台關閉,由 `sync.bat` 設定) |
| 官方技能同步 | 執行檔版本變動後之第一次執行 | 把內建之官方技能覆寫到各 agent 技能目錄中**已存在**的官方技能(不新增) | 只有 `OFFICECLI_SKIP_UPDATE=1`(`autoUpdate false` 擋不住此項) |
| 自我安裝 | 不帶任何參數執行,且執行檔所在目錄不在 PATH 上 | 全域版不存在:複製自己為全域版(Windows `%LOCALAPPDATA%\OfficeCli`,其他 `~/.local/bin`),寫入使用者 PATH,把官方 `officecli` 技能裝進所有偵測到的 agent 技能目錄(含 `~/.claude/skills`);全域版較舊:以自己覆蓋 | `OFFICECLI_NO_AUTO_INSTALL=1` |

自動升版只豁免 Homebrew 與 Scoop 管理的路徑,npm 的 `node_modules` 不在豁免之列;而 npm 套件只在執行檔不存在時才下載,`npm i` 不會把被換掉的版本換回來——所以版本鎖定靠旗標與上述設定,不能靠 npm.`autoUpdate` 已關閉者仍須帶兩個旗標:官方技能同步與自我安裝不受該設定管.officecli 自行啟動之常駐行程會繼承這兩個旗標.

已對 1.0.161 核對(2026-11-30):上述環境變數 `OFFICECLI_SKIP_UPDATE`,`OFFICECLI_NO_AUTO_INSTALL`(及下節之 `OFFICECLI_NO_AUTO_RESIDENT`,`OFFICECLI_RESIDENT_FLUSH`)之名稱,與使用者層設定檔之 `autoUpdate`,`lastSkillRefreshVersion` 欄位,皆仍存在於該版執行檔;表中各機制之觸發與動作未重驗,維持 1.0.153 之查核結果.

## 常駐模式與 flush

**每個指令於首次存取時會自動啟動常駐**(閒置 60 秒逾時)——自動避免檔案鎖衝突.明確 `open`/`close` 可把閒置窗口延長至 12 分鐘:

```bash
officecli open "$FILE"      # 保留於記憶體
officecli set "$FILE" ...   # 無檔案 I/O 負擔
officecli close "$FILE"     # 存檔並釋放
```

以 `OFFICECLI_NO_AUTO_RESIDENT=1` 停用自動啟動(實測只讀之 `get` 不再起常駐).**未先 `open` 而直接 `view`/`get`/`set` 時, 仍會自動起常駐程序並持有該檔**(實測約 70 秒閒置後才結束;已對 1.0.161 核對,2026-11-30:`get` 自動起常駐後每 10 秒以 `mv` 改名,至 55 秒仍被鎖,66 秒時成功):其間以其他程式刪除或改名回 `EBUSY`(或 `EPERM`), 編輯過後之覆寫亦被拒;要以其他程式刪除, 覆寫, 複製回同一路徑前, 先 `officecli close "$FILE"`, 並以 `tasklist` 確認 `officecli.exe` 已消失.**只在非 officecli 邊界才 flush**——officecli 自己的讀取(`get`/`query`/`view`/`dump`)一律看得到你的編輯, 故只有在 python-docx / python-pptx / openpyxl, Word / PowerPoint / Excel, 渲染器或交付要讀該檔前才需 `save`/`close`.閒置階段會於數秒內自動 flush;`OFFICECLI_RESIDENT_FLUSH=each` 可強制每次變更都 flush.

各格式補充:

- **xlsx**:**這對 xlsx 最為重要**——大量 CSV 匯入會跑數百個操作, 保持單一常駐開啟遠勝於每條指令都重新解析活頁簿.

## 穩定 ID 定址

具穩定 ID 之元素會回傳 `@attr=value` 路徑而非位置索引.**多步驟流程優先用它**——位置索引會因插入/刪除而位移, 穩定 ID 不會.

```
/body/p[@paraId=1A2B3C4D]                      # Word 段落
/comments/comment[@commentId=1]                # Word 註解
/slide[1]/shape[@id=550950021]                 # PowerPoint 圖形
/slide[1]/table[@id=1388430425]/tr[1]/tc[2]    # PowerPoint 表格
/slide[1]/shape[@name=Title 1]                 # 依名稱(僅 pptx)
/Sheet1/namedrange[@name=TaxRate]              # Excel 具名範圍
```

各格式補充:

- **docx**:run, 表格列與儲存格沒有穩定 ID, 退回位置索引.他人產製文件之 `w14:paraId` 不一定唯一,以 paraId 定位前之檢查見 role-operator-for-docx 之〈穩定 ID 與 paraId 之唯一性(docx)〉.
- **pptx**:PPT 亦接受 `@name=`, 並能辨識 morph 之 `!!` 前綴.投影片, run 與表格列/儲存格沒有穩定 ID, 退回位置索引.
- **xlsx**:**xlsx 主要依賴原生定址**(`/Sheet1/A1`, `/Sheet1/A1:D100`, `Sheet1!row[Salary>5000]`)而非穩定 ID——列與儲存格退回位置 / A1 參照.

## view 模式——完整表

已對 1.0.161 核對(2026-11-30,`view --help` 與三種格式之夾具實測):

| 模式 | 說明 | 適用格式 | 常用旗標 |
|---|---|---|---|
| `outline` | 結構(docx 文件結構;pptx 簡報結構;xlsx 活頁簿結構:工作表, 表格, 圖表) | 全部 | |
| `stats` | 統計(docx 段落數, 字數;pptx 頁數, 圖形數;xlsx 工作表數, 儲存格數, 公式數) | 全部 | docx:`--page-count`(Windows + Word, 慢) |
| `issues` | 格式/內容/結構問題 | 全部 | `--type format\|content\|structure`, `--limit N` |
| `text` | 純文字擷取 | 全部 | `--start N --end N`, `--max-lines N`;xlsx 另有 `--cols`, `--range` |
| `annotated` | 文字(xlsx:值)加格式標註 | 全部 | |
| `html` | 靜態 HTML 快照——與 `watch` 同一渲染器, 免起服務 | 全部 | `--browser`, `--start N --end N`;docx / pptx 另有 `--page N`(xlsx 不支援,恆渲染使用中工作表) |
| `svg` | 逐頁 SVG | 僅 pptx | `--browser` |
| `screenshot` | 無頭瀏覽器 PNG | 全部 | `-o`, `--screenshot-width/-height`, `--range`(xlsx 為儲存格範圍,docx / pptx 為元素路徑);docx / pptx 另有 `--grid N`, `--render`, `--page N` |
| `pdf` | 匯出外掛 PDF(未裝外掛時失敗:`No exporter plugin found for …`) | 全部 | `-o` |
| `forms` | 表單欄位與內容控制項盤點 | 僅 docx | |

一次性快照(CI 產物, 封存, 差異比對)用 `view html`;需要即時刷新或瀏覽器點選時用 `watch`.

各格式補充:

- **docx**:`screenshot` 於 Windows + Word 預設走 Word 原生渲染, 輸出固定 794 × 1123, `--screenshot-width/-height` 只作用於 `--render html`;`pdf` 需匯出外掛, 未裝時失敗.細判之替代作法見 role-operator-for-docx 之〈以 Word 另存 PDF 作細判〉.`view forms` 不需外掛, 回文字(`Document Protection: …` 與欄位清單;無欄位時印 `No form fields or content controls found.`;1.0.161 實測).

## watch 與互動選取

```bash
officecli watch "$FILE" [--port N]        # 即時預覽服務(預設埠 26315)
officecli unwatch "$FILE"
officecli goto "$FILE" <path>             # 讓監看中的瀏覽器捲動至該元素(docx: p / table / tr / tc)
officecli get "$FILE" selected [--json]   # 讀取使用者點選了什麼
```

點擊選取, shift/cmd/ctrl+click 多選, 自空白處拖曳框選.`get selected` 回傳目前瀏覽器選取之 DocumentNodes(未選取則為空;無 watch 執行中則 exit != 0)——適合[把這些變粗體]這類請求([使用者指, 代理做]之標準流程):

```bash
PATHS=$(officecli get "$FILE" selected --json | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).data.results.map(r => r.path).join('\n')")
for p in $PATHS; do officecli set "$FILE" "$p" --prop bold=true; done
```

選取狀態可跨檔案編輯保留(路徑用穩定 `@id=` 形式);所有連線之瀏覽器共用同一份選取;每個檔案只能有一個 watch.

各格式補充:

- **docx**:**docx 之涵蓋範圍僅限頂層段落與表格**——巢狀元素(表格儲存格, run 層級)不可定址.
- **pptx**:**pptx 之涵蓋範圍是三種格式中最廣的**——圖形, 圖片, 表格, 圖表, 連接線, 群組.繼承自版面配置/母片之裝飾不可定址, 且**群組圖形以整體選取**(v1 不支援深入其子元素).範例改設填色:`officecli set "$FILE" "$p" --prop fill=FF0000`.
- **xlsx**:Excel 使用原生風格的綠色選取:雙擊儲存格可就地編輯, 拖曳圖表可重新定位.**xlsx 之重要限制:** `.xlsx` **不會**輸出 `data-path`, 故整個選取/marks 家族——`get <file> selected`, `mark`, `unmark`, `get-marks`——在活頁簿上一律解析為 `stale=true`(v2 候選項目).點選對人類使用者視覺上有效, 但代理無法讀回該選取——請改用明確路徑 / 選擇器.在 `.docx` / `.pptx` 上選取往返則正常運作.
- 已對 1.0.161 核對(2026-11-30):`mark`,`unmark`,`get-marks`,`goto` 於最上層可直接呼叫(無 watch 行程時回 `No watch process is running for …`);`--help` 則把它們列為 `watch <file>` 之子命令(`mark`,`unmark`,`marks`,`goto`).以上各格式之涵蓋範圍與限制未於 1.0.161 以實際 watch 行程重驗.

## Marks——等待審查之編輯提案

當變更需要人工審查**才能**落到檔案時用 `mark`;marks 只存在於 watch 行程內.一次性變更用 `set`;要永久註記用 `add --type comment`(Word 原生).

```bash
officecli mark "$FILE" <path> [--prop find=... color=... note=... tofix=... regex=true]
officecli unmark "$FILE" [--path <p> | --all]
officecli get-marks "$FILE" [--json]
```

`color` 接受十六進位 / `rgb(...)` / 22 種具名值.**路徑必須是 watch HTML 之 `data-path` 格式.**xlsx 不適用(見上節之 xlsx 限制).

## batch 原子性, dump, refresh

已對 1.0.161 核對(2026-11-30,`batch --help` 與夾具實測)之部分標明於句末.

**預設為原子操作(v1.0.137+):** 每個項目都會執行並回報, 但只要*任一*項目失敗, 整批回滾——檔案保持位元組完全相同.`--best-effort` 可還原[成功的就套用]之舊行為(適用於有損之 `dump→batch` 重播).`--stop-on-error` 只改變停止的早晚, 不影響已完成的工作是否保留——要[第一次失敗就停但保留已成功者]請與 `--best-effort` 併用.回滾之批次其 JSON(`--json`)之 `data.summary` 帶 `"atomicRolledBack": true`,失敗項目帶機器可讀之 `code`(如 `not_found`,`invalid_value`)(以上於 1.0.161 以 docx 與 xlsx 夾具實測).

**`--force` 已棄用,不要用於 `batch`:** 1.0.161 之 `batch --help` 稱其為[預設 continue-on-error 模式之別名(僅為相容而保留)];實測 `batch --force` 之結果與不加完全相同(含失敗項目時仍整批回滾,`atomic: no changes were applied`).要[成功的就套用]用 `--best-effort`,要[遇錯即停]用 `--stop-on-error`.(`set` / `add` 之 `--force` 是另一回事:help 稱 `Force write even if document is protected`,即 docx 保護之繞過;`create --force` 為覆寫既有檔.)

**送出方式:** 項目陣列以 `--input <JSON 檔>` 送出(亦可 stdin 或 `--commands '<行內 JSON>'`).JSON 檔以 Write 工具建立,不經 shell,故 `$`,`!`,`\` 與引號皆原樣保留(1.0.161 實測:`"$1.42"`,`"Revenue!B13"`,`"Revenue!$B$2"` 皆原樣寫入);要在項目間共用變數(如頁碼)時,於 JSON 檔內直接寫入實際值,pptx 可用 `/slide[last()]` 指剛加入之那頁(實測 batch 之 `parent` 接受).

```bash
officecli batch "$FILE" --input ./tmp/<案名>/ops.json
```

```bash
officecli dump "$FILE" [<path>]      # 可重播之 batch JSON(加 -o <檔> 寫入檔案)
officecli refresh "$FILE"            # 重算目錄頁碼 / PAGE / 交叉參照(help:docx 須 Windows + Word)
officecli plugins list               # 擴充支援 .doc, .hwpx, .pdf 匯出
```

`dump` 之子樹路徑(1.0.161 `dump --help`;省略 `<path>` 即 `/`):docx 為 `/`, `/body`, `/body/p[N]`, `/body/tbl[N]`, `/theme`, `/settings`, `/numbering`, `/styles`;pptx 為 `/`, `/presentation`, `/slide[N]`, `/theme`, `/notesMaster`, `/slideMaster[N]`, `/slideLayout[N]`, `/noteSlide[N]`;xlsx 為 `/`, `/SheetName`, `/sheet[N]`.子樹傾印不帶同層級之資源(樣式/編號/佈景主題;pptx 之母片/版面配置;xlsx 之活頁簿設定/具名範圍),重播目標須已定義其引用之樣式,numId 與版面配置.

各格式補充:

- **docx**:`dump` 為完整涵蓋.`refresh` 依 1.0.161 之 `refresh --help` 須 Windows + Word(`Word + Windows required for .docx`),以 Word 為後端(驅動 Word 之守則見 skill[role-coder-for-office-com]);role-operator-for-docx 本文之目錄與欄位流程採 `officecli set "$FILE" /settings --prop updateFields=true`.
- **pptx**:`--best-effort` 對 pptx 常為正確選擇之說明,見 role-operator-for-pptx 之〈batch 與 dump 重播(pptx 補充)〉.**pptx 之 `dump` 涵蓋範圍:** 文字 / 表格 / 圖片 / 圖表 / 備忘稿 / 佈景主題為原生支援;OLE, 3D 模型, 視訊/音訊, SmartArt, morph 與 p15 轉場則透過 `raw-set` 直通往返.
- **xlsx**:**xlsx 之 `dump` 涵蓋範圍:** 儲存格 / 公式 / 樣式, 以及表格, 條件式格式, 驗證, 註解, 圖表, 走勢圖, 圖片, 圖形與樞紐分析表;交叉分析篩選器, chartEx 與 OLE 透過原樣載體往返.

## 複製, 移動, 交換

```bash
officecli add "$FILE" /body --from "/body/tbl[1]"   # docx:連同所有跨部件關聯一起複製
officecli add "$FILE" / --from "/slide[1]"          # pptx:連同所有跨部件關聯複製整頁
officecli add "$FILE" / --from "/Sheet1"            # xlsx:連同關聯複製整張工作表
officecli add "$FILE" /Sheet1 --type row --from "/Sheet1/col[B]"   # xlsx(原文如此)
officecli move "$FILE" <path> [--to <parent>] [--index N] [--after <path>] [--before <path>]
officecli swap "$FILE" <path1> <path2>
```

使用 `--after`/`--before` 時可省略 `--to`——容器由錨點推導.

各格式補充:

- **docx**:複製段落(`--from "/body/p[@paraId=…]" --after …`)之用法, 以及含圖之段落複本與原段共用影像部件之限制, 見 role-operator-for-docx 之〈於既有文件內插入與改寫〉.
- **pptx**:複製投影片是維持整份簡報視覺一致最快的方法.
- **xlsx**:重新排序**工作表**要用 `move`, 不是 `swap`.

## 文字錨定插入(`--after find:X` / `--before find:X`)

以段落內文字比對定位插入點.行內類型(run, picture, hyperlink)插在段落內;區塊類型(table, paragraph)會自動切分該段落.

```bash
officecli add "$FILE" "/body/p[1]" --type run --after find:weather --prop text=" (sunny)"
officecli add "$FILE" "/body/p[1]" --type table --after "find:First sentence." --prop rows=2 --prop cols=2
```

各格式補充:

- **pptx**:以文字比對定位插入點.**PPT 僅支援行內類型**(run, picture, hyperlink)——區塊層級之自動切分是 docx 專屬.範例:`officecli add "$FILE" "/slide[1]/shape[2]" --type run --after find:Revenue --prop text=" (preliminary)"`
- **xlsx**:不適用;xlsx 之文字取代見 role-operator-for-xlsx 之〈find / replace 限制〉.

## 格式別名與 MCP

格式別名:`word`→`docx`, `excel`→`xlsx`, `ppt`/`powerpoint`→`pptx`.動詞:`add`, `set`, `get`, `query`, `remove`.MCP 透過單一 `command` 字串參數暴露相同綱要——`{"command":"help docx paragraph"}`, 原樣傳給 CLI(不是結構化物件).(別名與動詞已對 1.0.161 `--help` 核對,2026-11-30.)

## 索引基準

- 路徑為 **1 起算**(XPath 慣例):`/body/p[3]` = 第三段;`/slide[3]` = 第三頁;`/Sheet1/row[3]` = 第三列
- `--index` 為 **0 起算**(陣列慣例):`--index 0` = 第一個位置(已對 1.0.161 以 docx 之 `add --type paragraph --index` 實測,2026-11-30)

各格式補充:

- **xlsx**:只有 `add --type col` 之 `--index` 為例外(1 起算,`--index 0` 回無效路徑 `col[]`);`add --type row` 照一般規則(0 起算).已對 1.0.161 夾具實測(2026-11-30),見 role-operator-for-xlsx 之〈索引基準(xlsx 例外)〉.
