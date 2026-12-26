---
name: fetch-web
description: "抓取指定網址之文章標題與正文純文字(w-fetch-web),受阻時自動由 curl 升級為無頭瀏覽器與反偵測瀏覽器.要取得新聞、部落格、公眾號、SPA 頁面之正文,或一般抓取遇 403、CAPTCHA、空內容時使用.YouTube 字幕改用 fetch-youtube-transcript."
---

# fetch-web — 抓取網頁文章內容(自動階梯升級)

## 執行

```bash
node ~/.claude/skills/fetch-web/scripts/fetch_web.mjs "<url>" ./tmp/result.json [--method=auto|curl|playwright|playwright-headed|camofox] [--allow-headed]
```

- 預設 `auto`,依序嘗試 curl → Playwright 無頭 →〔有頭,預設略過〕→ Camofox,前一階失敗或被判為驗證頁才升級.一般不必指定 `--method`.
- 受阻之網址每階最多試 6 次(間隔 3～15 秒),`auto` 走完可能數分鐘,超過工具預設之 2 分鐘:以背景執行並等它完成,不要中途砍掉.
- 要以程式解析者一律給輸出檔:未給時 JSON 印到 stdout,前面混有 `[fetchWeb] …` 過程訊息.
- 離開碼 0 成功、1 失敗;失敗結果同樣寫入輸出檔,故看 `status`,不以檔案存在判定成功.

**`--allow-headed` 會在使用者桌面開出可見之 Chrome 視窗**:

- 只有使用者在場且同意時才加(`--method=playwright-headed` 亦須同時加).子代理、排程、背景批次一律不加,派工之任務書也不要叫子代理加.
- 沒加時 `attempts` 會有一列 `skipped`／`headed-not-allowed`,屬正常.其他階都失敗而有此列者,回報「可能須有頭瀏覽器才抓得到」交使用者決定,不自行加旗標重跑.

**不可同時跑多個**:Camofox 階固定用埠 19377,兩個呼叫同時走到該階會互相終止對方之 server(`camofox-error`).`auto` 也可能走到該階,故多個網址逐一抓;要並行者指定 `--method=curl` 或 `playwright`.

## 結果

成功:`{ status: "success", url, title, content, contentLength, method, fetchedAt, attempts }`;內容來自轉址後之另一網址時另有 `finalUrl`,引用來源以它為準.

失敗:`{ status: "error", reason, message, attempts, … }`.逐列看 `attempts` 之 `reason`,不比對 `message` 字樣(會隨套件改變).完整值域見 w-fetch-web README〈Reasons〉;須處置者:

| `reason` | 處置 |
|---|---|
| `playwright-error` 且 `message` 為 `browser launch failed` | 先確認本機有無 Google Chrome:沒有則請使用者安裝,有則為啟動失敗,稍後重試或回報.不要裝 `playwright` 或執行 `npx playwright install` |
| `playwright-error` 且 `message` 為 `unsupported environment: …`、版本不符或登入守門拒絕 | 啟動前之安全檢查所擋,重試無效;依訊息清除該環境變數或重裝套件 |
| `camofox-not-found` | 技能根安裝不全,請使用者執行 `sync.bat` |
| 任一列帶 `launchCode`(1.0.103 起),或 `camofox-error` 且 `message` 為 `tab creation failed: …`(其後不是 `page.goto`) | 本機之瀏覽器起不來,與網址無關:改用其他方法或回報環境問題,不判該站抓不到 |
| `camofox-empty` | 1.0.105 起表示頁面已取得而正文字數不足(需登入、付費或本來就短),不重試 |
| `camofox-error` 且 `message` 含 `content not fully retrieved` | 大頁面沒有取完,稍後再抓一次;另含 `more than 70 segments`(約 520 萬字)者重抓無益 |
| `internal-address` | 轉址後之位址(1.0.103 起含主機名之 DNS)在內網而擋下,不重試.常見成因:本機 DNS 或 hosts 把該網域指到本機、公用網路之登入頁,故不代表網址無效;確認就是要抓之內網頁面者,以結果之 `finalUrl || url` 再抓一次;轉址服務之參數直接帶內網位址者,兩欄都不是它,位址見 `message` |
| 各階都是 `captcha`、`verify`、`http-error` | 該站擋自動抓取;使用者在場且同意時才以 `--allow-headed` 重試,否則換來源 |

付費牆只取得免費段落,`status` 仍可能是 `success`:引用前確認 `content` 是全文.1.0.104 以前之 Camofox 階遇逾 80,000 字之頁面只取得頭尾而仍回 `success`,`content` 內夾有 `[... truncated at char` 者即是.需登入之頁面抓不到.

## 套件

- `w-fetch-web` 裝於技能根,須 **1.0.94 以上**(更舊者會直接開出有頭視窗,或由 Camofox 把當機回報送往第三方).查法:`node -p "require(require('os').homedir() + '/.claude/skills/node_modules/w-fetch-web/package.json').version"`.找不到或較舊,請使用者執行 `sync.bat`,不要裝進專案.
- 自己寫程式呼叫:`import wfw from 'w-fetch-web'`(只能 default import),`await wfw.fetchWeb(url, { allowHeaded: false })`,不 reject.**套件之 `allowHeaded` 預設為 `true`**,無人值守時須給布林 `false`(字串 `'false'` 視為未給).
- 要帶標頭(如 API 金鑰)以程式給 `opt.headers`(1.0.103 起,更舊者不報錯而直接略過;本技能之指令列沒有此參數):只有 curl 階會帶,且只送往與起點同來源之各跳;任一名稱或值不合(如 `Host`、非 ASCII 之值)即整個選項視為未給,也不報錯.
