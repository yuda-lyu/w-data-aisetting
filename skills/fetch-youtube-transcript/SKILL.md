---
name: fetch-youtube-transcript
description: "抓取 YouTube 影片字幕(逐字稿、轉錄稿),輸出含時戳之段落、純文字與影片資訊;主路徑用 w-dwload-dlp,不開瀏覽器、不需登入.要取得 YouTube 影片之字幕或逐字稿,或把影片轉成文字、摘要、筆記時使用;要摘要有圖表、數字或操作畫面之影片時,另抽畫面核對.一般網頁文章改用 fetch-web."
---

# fetch-youtube-transcript — 抓 YouTube 字幕

## 執行

```bash
node ~/.claude/skills/fetch-youtube-transcript/scripts/fetch_youtube_transcript.mjs <網址或 11 字 ID> ./tmp/subs.json [--language=ko] [--no-fallback] [--headed] [--escalate] [--user-data-dir=<夾>]
```

- 只收單一影片(watch、`youtu.be`、shorts、embed 網址或 ID);播放清單、頻道頁回 `invalid-url`.ID 以 `-` 開頭時前面加 `--`:`… -- -abcdefghij`.
- `--language` 排在預設序(`zh-TW` > `zh-Hant` > `zh` > `en`)之前.
- **成功判準是離開碼 0 且 JSON 之 `status` 為 `success`**;失敗結果也會寫入輸出檔.離開碼:1 抓取失敗,2 參數錯誤(未發出請求),3 抓到但寫檔失敗.
- 給輸出檔時 stdout 只印摘要;讀內容取檔內之 `timestampedText`(每行 `[mm:ss] 文字`)或 `plainText`.

**抓到後先看兩欄再整理**:

- `translated: true` 表示是 YouTube 機器翻譯,品質低,且最容易被限流.改以 `--language=<原文語言代碼>` 抓原文,由自己翻譯.代碼看 JSON 之 `availableTracks`(自動字幕軌只列前 20 筆,總數看 `availableTracksTotal`).
- `languageVerified: false`(只在走備援時)表示不確定載入的是哪一種語言,看內容判斷,不要引用 `requestedLanguage`.
- `kind: "asr"` 為自動字幕,人名、術語常錯.手動字幕一律優先於自動字幕,即使偏好語言只有自動字幕.

**執行中**:

- 正常 5～11 秒;首次使用或套件升版後要先下載 `yt-dlp.exe`(約 23 MB).
- 主路徑沒有整體逾時.超過 2 分鐘無輸出視為卡住,以 `taskkill /F /T /PID <node 之 PID>`(Git Bash 前置 `MSYS_NO_PATHCONV=1`)連子行程一起結束,再確認 `yt-dlp.exe` 已消失.
- 多部影片逐一抓,每部間隔 5 秒以上.遇 `HTTP Error 429` 延後重試,批次時加 `--no-fallback` 以免每部都啟動瀏覽器.

## 要摘要或引用影片內容時:畫面也要看

字幕只有旁白.影片有圖表、數字、程式或操作畫面者(財經、教學、簡報類多半是),摘要前先抽畫面核對;只要逐字稿者不必.摘要寫明是否看過畫面.

把下列存為 `./tmp/<案名>/frames.mjs`,於專案根執行(每 5 秒一格、六格一圖,每格下緣印該畫面在影片中之時刻):

```js
import os from 'node:os'
import { createRequire } from 'node:module'

let rq = createRequire(os.homedir() + '/.claude/skills/noop.js')
let WDwloadDlp = rq('w-dwload-dlp')
let WFfmpeg = rq('w-ffmpeg')
let fd = './tmp/<案名>'
let sec = 5 //每幾秒一格

await WDwloadDlp('<網址>', `${fd}/v.mp4`, { maxRes: 720 }) //720p, 不給則為最高畫質
let vf = [
    'pad=iw:ih+ih/18',
    `drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='%{pts\\:hms}':fontcolor=white:fontsize=h/24:x=8:y=h-th-4`,
    `fps=1/${sec}`, 'scale=960:-2', 'tile=3x2',
].join(',')
await WFfmpeg(['-y', '-i', `${fd}/v.mp4`, '-vf', vf, '-q:v', '3', `${fd}/s_%03d.jpg`])
```

- `maxRes` 須 `w-dwload-dlp` 1.0.126 以上,較舊者不報錯而下載最高畫質(長片可達數 GB):先看已裝版本,不足者請使用者執行 `sync.bat`.長片背景執行,看完即刪 `v.mp4`.首次使用另下載 `ffmpeg.exe`,約 1 分鐘.
- 片長 10 分鐘即有 20 張圖;逾 20 分鐘者把 `sec` 加大(10～30),再就有圖表之段落以 5 秒重抽(`-i` 之前加 `'-ss', '<起秒>', '-t', '<秒數>'`,此時所印時刻自起秒起算).
- 以 `file` 確認為 JPEG 後逐張看.記下圖上之標題、資料來源、期間、座標與數字;與同一時刻之旁白不符者,兩者並列寫明,不擇一照抄.字太小讀不清者去掉 `tile` 與 `scale` 重抽該段,仍不清者改 `maxRes: 1080` 重新下載,不猜.

## 失敗原因

`message` 之格式不穩定,以 `reason` 判斷:

| `reason` | 意思與處置 |
|---|---|
| `no-captions` | 主路徑判定(`method: "w-dwload-dlp"`):影片沒有字幕,本技能不做語音辨識.備援判定(`method: "playwright-ui"`):多半是頁面被同意畫面或驗證擋住,不能據以說沒有字幕 |
| `unavailable`、`invalid-url` | 影片不存在、已移除,或網址不對 |
| `primary-failed` | 給了 `--no-fallback` 而主路徑因限流、連線、需登入等失敗;`message` 含 yt-dlp 原文 |
| `missing-deps` | 缺套件或本機未裝 Google Chrome,依 `message` 處置 |
| `launch-refused` | `w-playwright` 之啟動前安全檢查所擋(環境變數,或登入守門發現錯誤密碼次數 ≥ 1、帳號已鎖),重試與換模式都無效;不要改用其他方式啟動瀏覽器 |
| `transcript-empty`、`playwright-error` | 備援也沒取得;稍後重試,或依下節徵得同意後用有頭 |
| `invalid-option` | `--user-data-dir` 指向日常瀏覽器之設定檔夾 |

## 備援路徑

主路徑發生非確定性失敗(限流、連線、需登入、執行檔取得失敗、非 Windows)時,自動改以本機 Chrome 無頭開 YouTube 頁面取字幕;影片確實沒有字幕或不存在時不啟動.結果沒有標題等影片資訊與 `translated`;載入哪一種語言由 YouTube 決定.

- **有頭(跳出視窗)須明給,且先取得使用者同意**:`--headed` 一開始就有頭(首次登入 YouTube 用),`--escalate` 無頭失敗才升級.有頭未被 `w-playwright` 驗證過能避開 Chromium 以錯誤密碼登入 Windows 之問題(累積會鎖帳號),也沒有比無頭更容易成功.使用者正在操作電腦、遠端或排程執行時不用.
- 需要登入才能看之影片(會員、年齡限制):請使用者以 `--headed` 在開出之視窗登入一次,登入態留在專用設定檔夾 `~/.w-yt-chrome-profile`,之後沿用.不使用日常之 Chrome 設定檔.
- 備援不可併行:同一設定檔夾同時只容一個 Chrome,第二個會啟動失敗.殘留之 Chrome 占住時,只結束使用該夾之 `chrome.exe`,不動使用者日常之 Chrome.

## 程式化呼叫與套件

- `import { fetchYoutubeTranscript } from '<本技能目錄>/scripts/fetchYoutubeTranscript.mjs'`,`await fetchYoutubeTranscript(url, { language, fallback: false })`;不 reject.其他選項見該檔之 JSDoc.
- 套件 `w-dwload-dlp`、`w-playwright` 裝於技能根;缺或過舊時請使用者執行 `sync.bat`.不需 `pip install yt-dlp`,不另裝 `playwright`.離線或鏡像取得 `yt-dlp.exe` 見 w-dwload-dlp README〈外部執行檔〉.
