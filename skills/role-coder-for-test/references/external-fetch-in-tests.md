# 測試時取得外部執行檔、資料或 CDN 函式庫

SKILL.md §5.3 之細則.`mocha --parallel` 之 worker 是各自獨立之行程:各自下載同一份而互搶頻寬,全部超過單案時限.依賴一升版,位於 `node_modules/<依賴>/` 下之快取即清空,恰好發生在連動後之測試.批次工具與單檔執行直接起 mocha,`scripts.test` 又是固定寫法,故不靠 `pretest`、`--require` 或 `mochaGlobalSetup`,以下列各點使任何起法皆成立.

1. **取得集中於 `test/tools/` 之一個共用工具**,不在各檔各自呼叫.被測物會隱式取得者,在呼叫它之前先經共用工具取一次;實際發生處常在每檔第一案之內而不是 `before`,以空快取實跑核實.
2. **時限對齊下載預算**:於取得之 `before` 內、`await` 之前寫 `this.timeout(…)`,值取函式庫之預算函式(如 wsemi `fsEnsureBinsBudget`,並行等候者用其 `concurrent` 選項)或約兩倍單次預算;傳給下載函式之每檔上限不短於其預設.其後之案關掉自動安裝(如 `autoInstall: false`),使漏接之新測試立即失敗.取不到即失敗,不 `skip`;只有明確之離線旗標才略過並印原因.
3. **跨行程只下載一次**(鎖檔、逾時、過期鎖之接手),以事件或下載次數驗證,全綠不算證明.確認實際執行的是帶鎖之那一份:依賴套件之 `dist` 常把函式庫舊版一起打包,使用端升級無效,`npm ls` 顯示 deduped 亦會誤導;改經其 `src` 入口或待其重建發布.
4. **`before` 啟動瀏覽器(可能遇首次安裝)之時限**取啟動套件之建議常數(w-playwright `LAUNCH_HOOK_TIMEOUT_MS`),先驗為有限正整數(`this.timeout(undefined)` 會變成無上限);只寫在一檔一次之 `before`,不寫在 `beforeEach`.同一 `before` 先後做兩件事者,時限相加.
5. **測試不連 CDN**:以 w-package-tools-e2e 之 `createCdnLocal` 把外部網址導到本地副本,未列入清單者拋錯;不為此把前端依賴加回 `dependencies`.使用要點:
   - 本機回送位址須放行;使用端自己之路由用 `route.fallback()`,不用 `route.continue()`(會繞過攔截而直達真實來源,只有斷網才現形,驗收須含斷網情境).
   - 違規以「有無」斷言,不斷言筆數.
   - 頁面之 WebSocket 不經 `route`,也不發 `request` 事件,只有頁面之 `websocket` 事件;`route.fetch()` 由測試端(Node)直接取回,頁面之 `request` 事件只見原網址.證明不外連時兩者另行監看.
   - 掛了 `route` 即沒有 HTTP 快取,與快取有關之案見 [stand-ins.md](stand-ins.md) 第 1 點.
   - 自測「載入失敗處置」時對 `fetch()` 以錯誤狀態回應會被記為違規,該段不掛違規斷言.
6. **驗收**:清空該快取後以 `npm test` 跑一次全套並只下載一次,另單檔執行一次.全機共用之快取(如 Playwright 使用者層級)不可清,改以環境變數指到暫存空夾(`PLAYWRIGHT_BROWSERS_PATH`).斷網情境:頁面端用 `--host-resolver-rules=MAP * ~NOTFOUND`,Node 端包覆 `fetch`(內建 `fetch` 不遵守代理環境變數).
7. **「不得下載」之保險**須兩個變數皆設為不可連之位址(`http://127.0.0.1:9`):`PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST` 與 `PLAYWRIGHT_DOWNLOAD_HOST`;只設後者會被前者蓋過.
8. 測「失敗後自頭重下」時,夾具資產須大於一個緩衝區(≥ 64 KB)並於中途斷線,否則首段即讀完而沒走到重試.
9. 隨相依版本改變之事實(預建檔數量、壓縮檔名、大小、釘選版本)取自單一來源,不寫死於測試與案名.

## 以真瀏覽器測函式庫行為(非 e2e 流程)

- 被測碼以 `page.route` 之虛擬主機加 import map 自 `src` 載入,不開埠、不經 `dist`(可能過期,且變異工具改 `src` 對它無效).`/node_modules/` 之請求依 Node 解析慣例逐層向上找:發布包配置中依賴被提升到上層.
- 斷言用行為量測(尺寸、色塊、同次兩次輸出相等),不與固定標準圖逐像素比.
- 修前紅與變異以環境變數令路由改供另一份被測檔,並以一案證明換檔生效.
- 斷言瀏覽器自有之行為(聚焦後之捲動、`scrollIntoView` 落點)時,以同頁同內容之原生元素為 oracle,不自行假設「目標整個可見」.
