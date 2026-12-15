# L0a 之匯入檢查：命令列進入點不 import

> 下列行為於 Windows、Node v24.22.1 以三份夾具實跑（無守門、`pathToFileURL(process.argv[1])` 守門、`process.argv[1] &&` 先判之守門；夾具只寫標記檔，不呼叫任何外部程式）。

**觸發**：L0a 要以 `node -e "import('./<檔>')"` 驗「模組可載入」，而該檔可能是命令列進入點（檔頭有 `#!`、列於 `bin`、頂層讀 `process.argv`、含直接執行判定）；或要把該指令寫進檢查紀錄、範本。

- **`import()` 不只載入，會執行該檔之頂層與主流程**：命令列進入點只做 `node --check <檔>`，加以 `fs.existsSync` 確認檔案存在，不匯入。實測：無守門者主流程被執行（exit 0、印 `ok`）；以 `pathToFileURL(process.argv[1])` 守門者於匯入時拋 `TypeError [ERR_INVALID_ARG_TYPE]`（exit 1、未執行）；以 `process.argv[1] &&` 先判者未執行（exit 0）。
- **why**：以 `node -e` 執行時 `process.argv[1]` 為 `undefined`，依 `argv[1]` 之直接執行判定不成立（未執行，也沒驗到什麼）、不防其缺者拋錯被誤讀成「載入失敗」、無守門者真的跑；會呼叫外部 AI 或連網之進入點，等於 L0a 發出真實之外連。
- **其餘模組之匯入**：在子程序內做、specifier 以環境變數傳入而非命令列引數；可能外連者另以空資料夾為 `PATH`。排除命令列進入點之判準與寫法，與 skill[update-pks] 步驟 6a 同源，照該處，不在此另寫一份。

## 檢核

（SKILL.md §8 完成前勾選原無本情境之專項；逐點對照上文。）

- [ ] L0a 之檢查指令未對命令列進入點（`#!`、`bin`、頂層讀 `process.argv`、含直接執行判定者）做 `import()`：只有 `node --check` 加存在確認；其餘模組於子程序匯入，specifier 以環境變數傳入
