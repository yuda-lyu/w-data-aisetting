# 步驟 6:`npm i` 有安裝腳本被擋下時

npm 12 起,未核准之 `preinstall`、`install`、`postinstall` 不執行,只印 `npm warn install-scripts … had install scripts blocked …` 與逐行之 `<套件>@<版> (<腳本>)`.npm 11 印 `… not yet covered by allowScripts …` 只是預告,腳本照常執行,不必處置.

**不自行核准**:要不要執行第三方之安裝腳本是使用者之安全取捨.

1. 判定所列每個套件本次有無重裝:版本有變,或安裝目錄之修改時間晚於快照之 `createdAt`.警告會列出全部未核准者,含本次未動者.
2. 看其 `package.json` 有無以套件名載入之進入點(`exports` 之 `.`;無 `exports` 者看 `main` 或根目錄之 `index.js`):
   - 有:於子程序實際載入(作法同步驟 6a),原生模組再呼叫一個最小功能(如建一個 2×2 之畫布).
   - 沒有(只有 `bin` 或安裝腳本,如 git hooks 安裝器),或進入點就是命令列程式或安裝腳本本身:**不載入**.前者必得 `MODULE_NOT_FOUND`,會被誤判為故障;後者一載入就執行.改確認 `bin` 與腳本所指之檔存在,並讀腳本判定它該產生什麼.
3. 列為須使用者裁示:載入失敗者;被重裝而腳本之產物未產生或停在舊版者.建議指令為 `npm install-scripts approve <套件>` 後 `npm rebuild <套件>`,再驗一次.未重裝者產物不變、腳本本無產物(只印訊息)者照實記,不列裁示.
4. 原生模組常是間接依賴,步驟 6a 看不到,不可以 6a 之結果代替本項.
