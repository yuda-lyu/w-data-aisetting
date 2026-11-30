---
name: fetch-web
description: 抓取任意網頁的文章內容並提取純文字。支援四種方法自動階梯升級：curl+Readability（繞過 TLS 指紋）→ Playwright 無頭（SPA 渲染）→ Playwright 有頭（反自動化偵測）→ Camofox 反偵測瀏覽器（Cloudflare Turnstile 等進階驗證）。適用於 AI Agent 自動擷取新聞全文、文章摘要等場景。觸發條件：要取得指定網址之文章正文（新聞、部落格、公眾號、SPA 頁面），或一般抓取遇 403、CAPTCHA、空內容而須升級為瀏覽器抓取時——先調用本技能。YouTube 字幕改用 fetch-youtube-transcript。
---

# fetch-web — 抓取網頁文章內容（自動階梯升級）

## 概述

以四種方法自動階梯升級抓取網頁文章內容，提取純文字：

1. **curl + Readability**（預設）— curl 的 OpenSSL TLS 指紋繞過層級 1-3 反爬蟲，Readability（Firefox Reader Mode 核心）提取乾淨文章主體
2. **Playwright 無頭** — 完整 JS 執行環境，處理 SPA 動態渲染頁面（如 X/Twitter）
3. **Playwright 有頭** — 有視窗模式繞過 DataDome 等進階反自動化偵測（如 WSJ）
4. **Camofox 反偵測瀏覽器** — 使用 Camoufox（修改版 Firefox）繞過 Cloudflare Turnstile 等進階反自動化偵測，透過 accessibility snapshot 取得結構化頁面資料（如微信公眾號）

## 安裝指引

依賴之套件由**技能根**（本技能目錄之上一層）之 `package.json` 管理，使用者在技能根執行 `npm i` 即完成安裝；腳本自技能根之 `node_modules` 解析，**不要在專案內安裝**。

### 抓取層實作來源

四個抓取方法的實作**皆由 `w-fetch-web` 套件提供**（本技能的 `scripts/fetchWeb.mjs` 為轉發層）：

| 方法 | 對應套件函式 | `--method` 值 |
|---|---|---|
| ① curl | `fetchWebByCurl` | `curl` |
| ② Playwright 無頭 | `fetchWebByPlaywrightHeadless` | `playwright` |
| ③ Playwright 有頭 | `fetchWebByPlaywrightHead` | `playwright-headed` |
| ④ Camofox | `fetchWebByCamofox` | `camofox` |

> 先前拆為 `fetch-web-by-*` 四個子技能的作法已移除；實作統一收斂至 `w-fetch-web` 套件，
> 不再有同層目錄相對載入的擺放要求。需單獨使用某一階，以 `--method` 指定即可。

各方法的系統需求：

| 方法 | 系統需求 |
|---|---|
| curl | 系統有 `curl`（Windows 10 1803+ 內建） |
| Playwright 無頭 | Google Chrome（`w-fetch-web` 經 `w-playwright` 以 `channel: 'chrome'` 啟動，不用 Playwright 受管之瀏覽器） |
| Playwright 有頭 | Google Chrome（啟動方式同上）+ 桌面 session |
| Camofox | 首次安裝會下載 Firefox binary（~200MB） |

### 本技能直接依賴

所需套件：**`w-fetch-web`**（抓取與解析實作皆由其提供；`@askjo/camofox-browser`、`@mozilla/readability`、`jsdom`、`w-playwright`（帶入 `playwright-core`）、`wsemi` 為其內部相依，會隨之自動安裝；不需、也不應另裝 `playwright`）

執行前驗證（以技能根之實裝為準；不要在專案目錄下 `import('w-fetch-web')`——它自專案解析，會誤判未裝）：
```bash
node -p "require('<技能根>/node_modules/w-fetch-web/package.json').version"
```

報 `Cannot find module` 即回報使用者到技能根執行 `npm i`，不要自行另找地方安裝。

> **實作已抽出至 `w-fetch-web` 套件**：本技能的 `scripts/fetchWeb.mjs` 現為轉發層，
> 函式名稱、參數與回傳格式皆與先前一致，既有呼叫端無須改動。
> 完整 API 見 [w-fetch-web 文件](https://yuda-lyu.github.io/w-fetch-web/global.html)。
>
> ⚠ `w-fetch-web` 為 UMD 套件，**只能 default import**（`import wfw from 'w-fetch-web'`），
> named import（`import { fetchWeb } from 'w-fetch-web'`）取不到函式。

### 依賴之組成

> **`w-fetch-web` v1.0.1 起已內含全部相依**（現行版為 `@askjo/camofox-browser`、`@mozilla/readability`、
> `jsdom`、`w-playwright`、`wsemi`），裝這一個即可跑完四階；②③另需本機已安裝 Google Chrome。
> （v1.0.0 未含 camofox，須另裝；若卡在 `camofox-not-found`，先確認 `w-fetch-web` 已升到 v1.0.1+。）
> 首次安裝會下載 Camofox 的 Firefox binary（~200MB）。
>
> ⚠️ 本技能依網站防禦強度自動階梯升級（curl → Playwright 無頭 → Playwright 有頭 → Camofox），長期執行必定會遇到需要 Playwright/Camofox 的場景：`w-fetch-web` 本身或 `@mozilla/readability`、`jsdom`、`w-playwright` 缺漏時匯入即失敗（`Cannot find package …`／`Cannot find module …`）；缺 `@askjo/camofox-browser` 只使④回 `camofox-not-found`；未裝 Google Chrome 時②③回 `playwright-error`（`browser launch failed`）。

## 技術原理

```text
傳入 URL
│
├─ 方法① curl + Readability（預設）
│    curl（OpenSSL TLS 指紋，繞過層級 1-3 反爬蟲）
│    → execFile 以參數陣列非同步呼叫（避免命令注入、不阻塞事件迴圈）
│    → @mozilla/readability 解析文章主體
│    → 回傳純文字
│    ├─ 成功 → 使用結果
│    └─ 失敗（403/401/空內容/CAPTCHA）→ 升級
│
├─ 方法② Playwright 無頭
│    系統 Chrome（headless: true）
│    → 完整 JS 渲染
│    → DOM 選擇器提取文章
│    ├─ 成功 → 使用結果
│    └─ 失敗（CAPTCHA/空內容）→ 升級
│
├─ 方法③ Playwright 有頭
│    系統 Chrome（headless: false）
│    → 隱藏 webdriver 標記
│    → 繞過 DataDome 等偵測
│    → DOM 選擇器提取文章
│    ├─ 成功 → 使用結果
│    └─ 失敗（驗證頁偵測）→ 升級
│
└─ 方法④ Camofox 反偵測瀏覽器
     Camoufox（修改版 Firefox）
     → 啟動 Camofox server
     → 建立 tab 瀏覽目標 URL
     → 取得 accessibility snapshot
     → 轉換為 HTML 供 Readability 解析
     → 繞過 Cloudflare Turnstile 等進階反自動化偵測
```

### 各方法適用範圍

| 方法 | 可突破層級 | 速度 | 適用場景 |
|------|-----------|------|----------|
| ① curl + Readability | 1-3（UA/Headers/TLS） | 快（1-2s） | 大多數新聞網站（預設） |
| ② Playwright 無頭 | 1-4（含 JS 渲染） | 中（3-8s） | SPA 動態頁面（X/Twitter） |
| ③ Playwright 有頭 | 1-4+（含反自動化） | 慢（5-15s） | DataDome 等進階偵測（WSJ） |
| ④ Camofox 反偵測瀏覽器 | 1-4+（含 Cloudflare Turnstile） | 慢（15-30s） | Cloudflare Turnstile 等進階驗證（微信公眾號） |

### 安全設計

低階抓取（curl 命令注入防護、瀏覽器資源清理、Camofox 進程樹清理等）由 `w-fetch-web` 套件實作；本技能僅負責轉發。摘要：
- URL 透過非同步 `execFile` 之參數陣列傳遞（**防止命令注入**，且抓取期間不阻塞事件迴圈） — 由 `w-fetch-web` 的 `fetchWebByCurl` 實作（已對 w-fetch-web 1.0.75 原始碼核對，2026-11-30）
- Playwright 的 `browser.close()` 放在 `finally` 區塊 — 由 `w-fetch-web` 的兩個 playwright 函式實作
- Camofox server 進程樹清理（Windows 用 `taskkill /F /T`）— 由 `w-fetch-web` 的 `fetchWebByCamofox` 實作
- 四個方法皆內建自動重試（最多重試 5 次，**含初始請求最多執行 6 次**，線性遞增退避 3s→6s→…→15s）；curl 針對 5xx/429 及網路錯誤重試，Playwright/Camofox 針對導航逾時、瀏覽器 crash 等例外重試

## 執行方式

> 執行前須先偵測所需套件是否已安裝（參考安裝指引中的驗證指令）。

### 基本用法

```bash
node fetch-web/scripts/fetch_web.mjs <url> [outputPath] [--method=auto|curl|playwright|playwright-headed|camofox]
```

- `url`（必填）— 要抓取的網頁 URL
- `outputPath`（選填）— 輸出 JSON 檔案路徑；未指定時直接輸出至 stdout
- `--method`（選填）— 指定抓取方法，預設 `auto`（自動階梯升級）

### 範例

```bash
# 自動模式（預設，依序嘗試四種方法）
node fetch-web/scripts/fetch_web.mjs "https://www.axios.com/2026/03/28/some-article" ./result.json

# 強制使用 curl + Readability
node fetch-web/scripts/fetch_web.mjs "https://36kr.com/p/123456" ./result.json --method=curl

# 強制使用 Playwright 無頭（適合 SPA）
node fetch-web/scripts/fetch_web.mjs "https://x.com/user/status/123" ./result.json --method=playwright

# 強制使用 Playwright 有頭（適合 DataDome）
node fetch-web/scripts/fetch_web.mjs "https://www.wsj.com/articles/xxx" ./result.json --method=playwright-headed

# 強制使用 Camofox 反偵測瀏覽器（適合 Cloudflare Turnstile 等進階驗證）
node fetch-web/scripts/fetch_web.mjs "https://mp.weixin.qq.com/s/xxx" ./result.json --method=camofox
```

## 輸出格式

結果為 JSON，寫入檔案或輸出至 stdout。

### 成功

```json
{
  "status": "success",
  "url": "https://www.axios.com/...",
  "title": "Article Title",
  "content": "OpenAI spent the last year trying to be everything...",
  "contentLength": 3431,
  "method": "curl",
  "fetchedAt": "2026-03-28 14:30:00",
  "attempts": [
    { "method": "curl", "status": "success", "contentLength": 3431 }
  ]
}
```

### 錯誤

```json
{
  "status": "error",
  "url": "https://example.com/...",
  "message": "all methods failed",
  "fetchedAt": "2026-03-28 14:30:00",
  "attempts": [
    { "method": "curl", "status": "failed", "reason": "http-error", "message": "HTTP 403" },
    { "method": "playwright-headless", "status": "failed", "reason": "captcha", "message": "generic CAPTCHA" },
    { "method": "playwright-headed", "status": "failed", "reason": "playwright-error", "message": "browser launch failed" }
  ]
}
```

**判讀以 `reason` 為準，不比對 `message` 字樣**：`message` 依判識規則與上游套件而變（同為 `captcha` 可能是 `DataDome CAPTCHA`、`generic CAPTCHA` 等），`reason` 才是對外契約。完整值域見 `w-fetch-web` README 之 `reason` 一節（權威定義為其 `src/constants.mjs` 之 `REASONS`）；常見者：`invalid-url`、`http-error`、`empty-response`、`curl-error`、`playwright-error`、`camofox-not-found`、`camofox-error`、`camofox-empty`、`parse-error`、`empty-content`、`captcha`、`verify`、`redirect`、`empty`、`unknown`（已對 w-fetch-web 1.0.75 原始碼核對，2026-11-30）。

## AI Agent 標準操作流程

1. 取得要抓取的 URL
2. 執行腳本（預設 auto 模式會自動選擇最佳方法）
3. 讀取輸出結果，檢查 `status` 是否為 `success`
4. 若成功，使用 `content` 欄位的純文字進行後續處理（摘要、分析等）
5. 若失敗，檢查 `attempts` 陣列了解各方法失敗原因

## 常見錯誤與排除

| 錯誤（`reason`：代表性 `message`） | 原因 | 解法 |
|------|------|------|
| 匯入即失敗（`Cannot find package …`／`Cannot find module …`） | 技能根未安裝 `w-fetch-web`，或 `@mozilla/readability`、`jsdom`、`w-playwright` 缺漏 | 回報使用者到技能根執行 `npm i`（不在專案內安裝） |
| `playwright-error`：`browser launch failed` | 本機未安裝 Google Chrome，或瀏覽器啟動失敗 | 安裝 Google Chrome 後重試 |
| `playwright-error`：`unsupported environment: …`、`playwright-core version … does not match …` 或登入守門拒絕 | `w-playwright` 拒絕啟動（`PWDEBUG` 為 inspector 模式之值、`SELENIUM_REMOTE_URL` 有值；依賴樹之 `playwright-core` 版本與 `w-playwright` 不符；或 `W_PLAYWRIGHT_LOGON_GUARD` 開啟且守門拒絕） | 依訊息清除該環境變數、重裝使版本一致，或排除守門原因；拒絕條件持續期間重試無效（`w-fetch-web` README〈拒絕啟動之情形〉） |
| `camofox-not-found`：`@askjo/camofox-browser not installed …` | 技能根之 `w-fetch-web` 為 v1.0.0（未含 camofox 相依），或該相依被清理掉 | 回報使用者到技能根更新並執行 `npm i`（v1.0.1+ 已內含） |
| `http-error`：`HTTP 403` | TLS 指紋被擋（curl 也被擋） | 嘗試 `--method=playwright` 或 `--method=playwright-headed` |
| `captcha`／`verify`：`… CAPTCHA` 等 | 網站要求驗證碼或驗證頁 | 嘗試 `--method=playwright-headed`（需桌面環境）或 `--method=camofox` |
| `empty-content`：`content too short (N chars)` | 頁面為 SPA 需 JS 渲染 | 嘗試 `--method=playwright` |
| 頂層 `message` 為 `all methods failed` | 所有方法皆無法取得內容 | 檢查 `attempts` 各項之 `reason` 了解各方法失敗原因；可能為付費牆或需登入 |
| Playwright 有頭模式失敗 | 無桌面環境 | 有頭模式需要 Windows 桌面 session |

## 無法處理的情況

| 情況 | 說明 |
|------|------|
| 付費牆全文 | WSJ/FT 等付費內容僅能取得免費預覽段落 |
| 需登入認證 | 需帳號密碼的頁面無法自動取得 |

## 快速執行

```bash
# 執行前須先偵測所需套件是否已安裝（參考安裝指引中的驗證指令）
node fetch-web/scripts/fetch_web.mjs <url> [outputPath] [--method=auto|curl|playwright|playwright-headed|camofox]
```
