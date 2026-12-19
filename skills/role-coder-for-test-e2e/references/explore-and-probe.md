# 探索與探測腳本：w-screenctl、Playwright 直跑

> 本檔為 SKILL.md §11.3 與 §11.4 之全文（2026-12-15 自 SKILL.md 移出；SKILL.md 該處只留觸發、一句原則與本檔之連結）。

**觸發**：以 w-screenctl 探索頁面（啟動、認證、截圖、evaluate）；寫探測腳本（Playwright 直跑）以取得計畫檔要的事實；「像缺陷」之現象要在真瀏覽器重現。

## w-screenctl 探索（原 §11.3）

測試本體永遠 Playwright；w-screenctl 只探索。①health → ②第一個動作 navigate + screenshot（JSON wrapper 先取出 `image` 再 `base64 -d`——用下方 `sed` 或 node 寫法（本機未必有 `jq`，不依賴它）；解出後以 `file <圖檔>` 確認為合法圖片，全域設定 §8.1）→ ③視覺確認後才 evaluate → ④試互動 → ⑤selector 寫回。連續 evaluate 三次沒截圖＝立刻截圖。不傳 `viewport`（傳了無法 resize 驗 RWD）。探索用之常駐 REPL 亦可（開一次登入頁、以 HTTP 接程式碼），但要掛 unhandledRejection 處理器。

**啟動與認證（w-screenctl 1.0.27 起）**：預設只綁 `127.0.0.1`，除 `/health` 外每個請求都要帶 `Authorization: Bearer <token>`（否則 401）；`/chrome/evaluate` 須以 `--evaluate` 啟動（否則 `403 EVALUATE_DISABLED`）；探索只用 Chrome，加 `--no-system` 關掉系統級滑鼠鍵盤與桌面截圖（`/chrome/*` 不受影響）。token 檔、操作紀錄與 Chrome 使用者資料夾（`CHROME_USER_DATA`；不設則建在工作目錄下之 `./user_data`，殘留於專案根）一律導到 `./tmp/`，結束一併清掉：

```bash
export PORT=7000 SCREENCTL_TOKEN_FILE=./tmp/screenctl.token SCREENCTL_AUDIT_LOG_FILE=./tmp/screenctl-audit.jsonl CHROME_USER_DATA=./tmp/screenctl-user-data
nohup node node_modules/w-screenctl/g.mjs --evaluate --no-system > ./tmp/screenctl.log 2>&1 &
until curl -sf http://127.0.0.1:$PORT/health > /dev/null; do sleep 0.5; done
AUTH="Authorization: Bearer $(cat ./tmp/screenctl.token)"; H=http://127.0.0.1:$PORT
curl -s -H "$AUTH" -X POST $H/chrome/open -H 'Content-Type: application/json' -d '{"url":"about:blank"}'
curl -s -H "$AUTH" -X POST $H/chrome/navigate -H 'Content-Type: application/json' -d '{"url":"http://127.0.0.1:8080/"}'
curl -s -H "$AUTH" -X POST $H/chrome/screenshot | sed -E 's/.*"image":"([^"]*)".*/\1/' | base64 -d > ./tmp/shot.png && file ./tmp/shot.png
#不用 sed 時以 node 解開 JSON 取 image(二擇一,同樣以 file 驗圖):
#curl -s -H "$AUTH" -X POST $H/chrome/screenshot | node -e "process.stdout.write(Buffer.from(JSON.parse(require('fs').readFileSync(0,'utf8')).image,'base64'))" > ./tmp/shot.png && file ./tmp/shot.png
curl -s -H "$AUTH" -X POST $H/chrome/evaluate -H 'Content-Type: application/json' -d '{"script":"document.title"}'
curl -s -H "$AUTH" -X DELETE $H/chrome
```

token 檔不存在時由服務自動產生（啟動輸出不印全文）；一律用 `127.0.0.1`，不用 `localhost`；啟動輸出之 `[security] capabilities:` 一行可確認 evaluate／system／audit-log 之狀態。結束時以埠號取 PID 樹狀停止服務並回驗埠已釋放，再刪 `./tmp/screenctl.token`、紀錄檔與 `./tmp/screenctl-user-data/`。1.0.26 以前無 token、對所有網卡開放之舊版已淘汰，專案若仍鎖舊版先升級（自有套件之安裝來源見全域設定 §5.1）。

## 探測腳本（Playwright 直跑）紀律（原 §11.4）

探測腳本的目的是取得計畫檔要的事實（§1.5、dispatch-and-review-workflow §2）。「Playwright 直跑」指直接使用 Playwright 之 API（相對於 w-screenctl），瀏覽器仍經 wrapper（C1，`w-playwright`）啟動（下列第 4 點除外）。它跑在共用後端上，寫壞會拖垮後面所有工作：

1. **收尾不可省**：`finally` 一律關瀏覽器、呼叫 cleanup、再 `process.exit`——失敗路徑沒關瀏覽器，node 就永遠不退出，串接在後面的等待迴圈與其他代理全部卡死（殷鑑：一支探測拋錯後掛了 40 分鐘，使用者問「怎麼這麼久」時才發現）。
2. **等待條件以殼層寫入的行首標記為準**（`echo "EXIT $?" >> log`），不以腳本自己印的字樣為準；每次執行用沒用過的 log 名；等待迴圈要有上限（背景執行時 `timeout` 明給且大於該上限，見 §11.1），逾時就查程序清單（以命令列比對，只殺自己啟動的），不空等。
3. **只做使用者做得到的動作**：探測與正式案例一樣走 L1–L3（§4.1），用畫面既有的過濾把目標帶進視野（§4.4）；探測用捷徑（程式捲動、`locator.click` 自動捲入、直接呼叫元件方法）製造的現象不能寫進計畫檔當事實，也不能當產品缺陷回報。以座標或依位置挑選目標點擊者（驗收腳本亦然），點擊之目標與座標於點擊當下取、條件式步驟必檢，同 [waits-and-sync.md](waits-and-sync.md)〈點擊之目標與座標於點擊當下取自當下之狀態〉。
4. **「像缺陷」的現象先在真瀏覽器重現**：用不帶確定性旗標的有頭瀏覽器（此步不走 wrapper，探測腳本直接呼叫 `w-playwright` 之 `launchChromium({ headless: false })`；完整 Chromium 缺檔時 `ensureChromium({ kind: 'chromium' })`）跑同一操作；只在 headless／旗標／全頁截圖（§8.5）之一才出現的是環境問題；此外先檢查語意（視野是否離開主體、資料本來就是空）再檢查渲染。
5. 產物：腳本、log、截圖各自留在暫存區並由計畫檔引用；截圖用過即刪（Read 進對話前先 `file <圖檔>` 確認為合法圖片，全域設定 §8.1）。

## 檢核

（本情境之勾選在 SKILL.md §12 完成前勾選之「探測腳本 finally 關瀏覽器並 exit…」一列，未移出。）
