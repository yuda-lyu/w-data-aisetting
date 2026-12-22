# 探索頁面與探測腳本

**何時讀**：要以 w-screenctl 探索頁面；要寫探測腳本取得事實；疑似缺陷要在真瀏覽器重現。測試本體永遠用 Playwright，這裡只做探索。

## 1. w-screenctl

預設只綁本機，除 `/health` 外都要帶 token；`/chrome/evaluate` 要以 `--evaluate` 開啟；探索只用 Chrome，加 `--no-system` 關掉桌面滑鼠鍵盤與整螢幕截圖。token、紀錄、Chrome 使用者資料夾都導到 `./tmp/`（不設時使用者資料夾會留在專案根）：

```bash
export PORT=7000 SCREENCTL_TOKEN_FILE=./tmp/screenctl.token SCREENCTL_AUDIT_LOG_FILE=./tmp/screenctl-audit.jsonl CHROME_USER_DATA=./tmp/screenctl-user-data
nohup node node_modules/w-screenctl/g.mjs --evaluate --no-system > ./tmp/screenctl.log 2>&1 &
until curl -sf http://127.0.0.1:$PORT/health > /dev/null; do sleep 0.5; done
H=http://127.0.0.1:$PORT; AUTH="Authorization: Bearer $(cat ./tmp/screenctl.token)"; J='Content-Type: application/json'
curl -s -H "$AUTH" -H "$J" -X POST $H/chrome/open -d '{"url":"http://127.0.0.1:8080/"}'
curl -s -H "$AUTH" -X POST $H/chrome/screenshot | node -e "process.stdout.write(Buffer.from(JSON.parse(require('fs').readFileSync(0,'utf8')).image,'base64'))" > ./tmp/shot.png && file ./tmp/shot.png
curl -s -H "$AUTH" -H "$J" -X POST $H/chrome/evaluate -d '{"script":"document.title"}'
curl -s -H "$AUTH" -X DELETE $H/chrome
```

- 截圖回傳的是 JSON 包 base64，要先解出 `image`，並以 `file` 確認是合法圖片才能用 Read 讀；直接把回應存成 `.png` 讀進來會弄壞 session。
- 順序：開頁 → 截圖看過 → 才 `evaluate` → 試互動 → 把選擇器寫回測試。連續三次 `evaluate` 沒截圖就先截一張。
- 不傳 `viewport`，否則頁面尺寸固定、無法調視窗驗響應式版面。
- 結束時以埠取 PID 停止服務並確認埠已釋放，再刪上述 `./tmp/` 內之檔。

## 2. 探測腳本

目的是取得計畫檔要的事實（SKILL §1.5）。它跑在共用後端上，寫壞會卡住後面所有工作。

1. `finally` 一律關瀏覽器、`cleanup()`、`process.exit`。失敗路徑沒關瀏覽器，node 就不會退出，後面等它的全部卡死。
2. 每次用新的 log 名；完成與否看殼層寫入之行首標記（`echo "EXIT $?" >> log`），不看腳本自己印的字；等待迴圈要有上限，逾時查行程（只殺自己起的），不空等。
3. 只做使用者做得到之操作（SKILL §4.1），定位與點擊依 [selector-pitfalls.md](selector-pitfalls.md) §1。以程式捲動、自動捲入、直接呼叫元件方法造成之現象，不能當事實寫進計畫檔，也不能當缺陷回報。
4. 看似缺陷者，先檢查語意（視野是否離開主體、資料本來就是空的），再以有頭瀏覽器、不帶確定性旗標跑同一操作（直接用 `w-playwright` 之 `launchChromium({ headless: false })`；缺檔時 `ensureChromium({ kind: 'chromium' })`）。只在 headless、旗標或全頁截圖之一才出現的是環境問題。
