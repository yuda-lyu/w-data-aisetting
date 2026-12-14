# 跑他套件(複本、沙箱、發布包解開之目錄)之測試:解析守門與配置

> 本檔為 SKILL.md §5.1 之細則.實測環境:Windows,Node v24.22.1,2026-11-19(夾具:上層目錄之 `node_modules` 放 `outerpkg`,沙箱自建 `node_modules` 放 `innerpkg`;沙箱內之測試檔分別以 ESM 與 CJS 匯入).

**觸發**:在某專案之樹下,對另一個套件之複本(沙箱、`npm pack` 解開之目錄)跑其測試;審查此類作法;要證明測試沒有讀到沙箱以外之模組.

## 規則(原 SKILL.md §5.1 正文,2026-12-15 移入)

**why**:套件之測試常於載入時以行程之工作目錄為專案根而讀設定檔;裸名匯入、git、eslint 皆向上層目錄尋找——在上層專案之樹下即讀到上層專案之內容(可能含機密),且無任何訊息.**典型錯誤形狀**:自上層專案之目錄以 `node <複本>/node_modules/mocha/bin/mocha.js …` 起測,測試於載入時去解析上層專案之設定檔(兩次,幸皆解析失敗、未印內容);沙箱未自建 `node_modules`,裸名匯入向上解析到上層專案之 `node_modules`(版本不同而測試照過).

1. 動手前先查該套件之測試如何定位設定檔與專案根(讀其設定載入處與測試夾具).
2. **一律以該複本之根為工作目錄**:`npm --prefix <根> test`(實測 script 之 cwd 即 `<根>`),或以包裝程式設定工作目錄與其專案根變數;**不自上層專案之目錄直接起 runner**.派工時任務書須明寫此條(全域 §2.1〈任務書必寫〉).
3. 沙箱位於另一個專案之樹下時:先在沙箱**自建** `node_modules`,放相依套件之發布包複本(不建目錄連結);不用 git;eslint 明指該套件之設定**並隔絕上層之設定**:eslint 8(`.eslintrc*`)為 `-c <設定檔> --no-eslintrc --resolve-plugins-relative-to <沙箱根>`——只給 `-c` 時,該套件之設定未寫 `root: true` 即向上合併上層專案之 `.eslintrc*`(8.57.1 實測:上層之規則照樣報錯;提案端另見 plugin 重複載入而無輸出);9 以上之 flat config 依其說明.
4. **要證明沒有向上解析**:以 `NODE_OPTIONS=--import=<守門模組>` 加 `module.registerHooks` 掛解析守門,凡解析到沙箱之外即拋錯(寫法與實測見 references;ESM 與 CJS 皆擋).
5. 於**發布包解開之目錄**跑全套:`npm pack` 之發布包不含 `.gitignore`,依賴它之測試於此配置必敗,驗證步驟須寫明哪些測試因此排除;安裝相依產生之 `package-lock.json` 視 npm 版本可能含倉庫位址,跑「發布內容不含內網位址」類之測試前先檢查並刪除.每輪之步驟(pack → 解開 → 複製 lockfile → `npm ci` → 移除真實外部 CLI 之 PATH 並驗證 → 限制平行度)、新版冷卻期之 `ETARGET`,以及解開目錄可兼作變異之鏡像根,見 references §3 第 5 點.
6. **跑全套前先查有無會安裝瀏覽器或外部執行檔之測試**(Grep `ensureChromium`、`chromium`、`install`、下載外部執行檔之函式名):有則以環境變數把快取指到沙箱內(如 `PLAYWRIGHT_BROWSERS_PATH`,同 §5.3 第 6 點),或排除該類測試並於報告寫明;不寫入使用者共用之快取——沙箱所裝之版本與共用快取所配者不同時,即在共用快取另裝一版,中途逾時則留下鎖目錄(Playwright 為 `__dirlock`),使用者之其他套件其後安裝瀏覽器時受阻.事後檢查共用快取無新增之鎖或安裝目錄,有則回報.
7. **乾淨目錄安裝後原生模組沒有建置**:npm 12 擋未列入 `allowScripts` 之安裝腳本(警告 `npm warn install-scripts … had install scripts blocked`,離開碼仍為 0),原生模組(如 `sqlite3`)要到執行時才報 `Could not locate the bindings file`.先看安裝紀錄有無該警告;審過其腳本內容後以 `npm --prefix <乾淨目錄> install-scripts approve <套件>` 放行(寫入該目錄 `package.json` 之 `allowScripts`,只放行、不執行),再 `npm --prefix <乾淨目錄> rebuild <套件>`(不帶 `--prefix` 即作用到當前專案)——專案範圍之安裝不收命令列之 `--allow-scripts`(報 `EALLOWSCRIPTS`;以上 npm 12.1.0 實測,以本機 tarball 相依為例).不要執行任何腳本者,改自本套件之 `node_modules` 複製同版之建置產物並於報告寫明.建乾淨目錄之 `package.json` 以寫檔建立(skill[role-handler-for-command-windows] §2.7).典型錯誤形狀:乾淨目錄實跑缺 binding,被當成發布包缺檔去查 `files`.
8. **`npm pack --json` 之回傳形狀隨 npm 版本而異**:npm 12 回以套件名為鍵之物件(12.1.0 實測),之前版本為陣列(舊版之形狀未另實測);解析腳本兩種皆收(`Array.isArray(o) ? o[0] : Object.values(o)[0]`).典型錯誤形狀:驗證發布包之腳本取 `o[0].filename`,升 npm 12 後 `o[0]` 為 `undefined` 而拋 `TypeError`.
9. **套件 `./tmp/` 下之複本與本庫之測試共用固定埠時須依序跑,不並行**:對外服務與 e2e 用固定基準埠(§5),兩邊同時起服務會 `EADDRINUSE`,或連到對方之服務而互相干擾,紅燈看似被測物之缺陷.一邊跑完並確認埠已釋放,再跑另一邊.

## 1. 為何要守門

裸名匯入(`import x from 'pkg'`)在沙箱之 `node_modules` 找不到時,會**向上層目錄逐層尋找**:沙箱位於另一個專案之樹下時,解析到上層專案之 `node_modules`,版本不同而測試照過,沒有任何訊息.實測(無守門):沙箱內 `import x from 'outerpkg'`(ESM)與 `require('outerpkg')`(CJS)皆成功解析到上層目錄之副本,離開碼 0.git 與 eslint 同理向上讀上層專案之設定(§5.1 第 3 點).

## 2. 解析守門模組

以 `NODE_OPTIONS=--import=<守門模組之 file URL>` 載入,以 `module.registerHooks`(同步鉤子;對 `import` 與 `require` 皆生效)攔下解析結果,凡落在沙箱根之外即拋錯:

```js
//guard.mjs:沙箱解析守門
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

let root = path.resolve(process.env.SANDBOX_ROOT || process.cwd()).toLowerCase() + path.sep
let inside = (p) => (path.resolve(p).toLowerCase() + path.sep).startsWith(root)

registerHooks({
    resolve(specifier, context, nextResolve) {
        let r = nextResolve(specifier, context)
        if (r.url.startsWith('file:')) {
            let p = fileURLToPath(r.url)
            if (!inside(p)) {
                throw new Error(`[sandbox-guard] 解析到沙箱之外: ${specifier} -> ${p}`)
            }
        }
        return r
    },
})
```

用法(bash):

```bash
NODE_OPTIONS="--import=file:///<守門模組絕對路徑>" SANDBOX_ROOT=<沙箱根絕對路徑> node <沙箱根>/node_modules/mocha/bin/mocha.js <與 scripts.test 相同之參數>
```

**不要用 `npm --prefix <沙箱根> test` 帶守門**:`NODE_OPTIONS` 會傳給 `npm`／`npx` 自身(其 `npm-prefix.js`、`npx-cli.js` 在沙箱外),守門把 npm 自己之模組解析攔下,測試根本沒跑(使用端實測).以工作目錄為沙箱根、直接以 node 起沙箱內之 mocha;`scripts.test` 之參數照抄.

實測結果(夾具同上,工作目錄故意取在沙箱之外以模擬誤用):

| 配置 | 結果 |
|---|---|
| 無守門,沙箱內匯入 `outerpkg`(ESM／CJS) | 解析到上層目錄之副本,離開碼 0(兩者皆是) |
| 有守門,沙箱內匯入 `outerpkg`(ESM／CJS) | 拋 `[sandbox-guard] 解析到沙箱之外`,離開碼 1(兩者皆是) |
| 有守門,沙箱內匯入沙箱自建之 `innerpkg` 與 `node:fs`(ESM／CJS) | 正常,離開碼 0 |

要點與限制:
- 守門只擋**模組解析**;以 `fs` 讀設定檔(如依 `process.cwd()` 找設定)不被擋,故仍須以複本之根為工作目錄(§5.1 第 2 點).
- 路徑比對在 Windows 不分大小寫;Node 解析時預設還原符號連結／目錄連結為真實路徑,故以目錄連結接回上層專案之 `node_modules` 者,守門會視為沙箱之外而擋下——這也是沙箱不建目錄連結之理由.
- `--import` 之值須為 file URL(Windows 之磁碟機代號路徑不可直接給).
- `mocha --parallel` 之 worker 繼承 `NODE_OPTIONS`,守門於 worker 內亦觸發(使用端實測:於發布包解開之目錄之 worker 內匯入只在上層專案才有之套件即拋 `[sandbox-guard]`);仍建議每次以一個「故意解析到沙箱外」之探測案確認守門生效.僅於 Node v24.22.1 實測,其他版本之 `registerHooks` 可用性未測.

## 3. 沙箱配置

1. 沙箱自建 `node_modules`,放相依套件之**發布包複本**(`npm pack <套件>@<版本>` 解開之內容),不建目錄連結.
2. 不用 git(沙箱在另一個倉庫之樹下時,git 會向上找到上層專案之倉庫);eslint 明指該套件之設定並隔絕上層之設定:eslint 8 為 `-c <設定檔> --no-eslintrc --resolve-plugins-relative-to <沙箱根>`.只給 `-c` 時 `-c` 之設定是**追加**的,檔案所在目錄往上之 `.eslintrc*` 照樣合併,直到某層寫有 `root: true`(2026-11-30 以 8.57.1 實測:上層設 `no-console`、下層設 `semi`,只給 `-c 下層` 時兩條規則皆報,加 `--no-eslintrc` 後只報 `semi`);提案端另見上層與沙箱各載入同名 plugin 而無輸出,本庫未重現.9 以上之 flat config 無此旗標,依其說明.
3. 於發布包解開之目錄跑全套:`npm pack` 之發布包**不含 `.gitignore`**(實測 `npm pack --dry-run`,tarball 內只有 `package.json` 與原始檔),依賴它之測試於此配置必敗,驗證步驟須寫明哪些測試因此排除;安裝相依所產生之 `package-lock.json` 於提案端環境含倉庫位址,須在跑「發布內容不含內網位址」類之測試前檢查並刪除(本機 npm 12.1.0 所產鎖檔無 `resolved` 欄,視 npm 版本與設定而異,故不假設,以檢查為準).
4. 以 `npm --prefix <根> test` 起測時,script 之 `process.cwd()` 即 `<根>`(實測);但帶守門時不用此法(見 §2),改以沙箱根為工作目錄直接以 node 起 mocha.
5. **發布包配置之全套(每輪)**(提案端之作法,本庫未另行實跑):`npm pack` → 解開 → 複製 lockfile → `npm ci`(依 lockfile 精確安裝)→ 被測物會起外部程式者,移除真實 CLI 之 PATH 並以 `where`／`which` 驗證(SKILL §5.2)→ 平行執行時 `--jobs` 不超過邏輯核數減 2(以免占滿使用中之機器).
   - 本機 npm 設有新版冷卻期(`min-release-age`)而 lockfile 之版本仍在冷卻期內者,`npm ci` 報 `ETARGET`(提案所述:約 3 分鐘後才失敗,並留下半裝之 `node_modules`,重試前先刪除);只在 lockfile 之版本與工作樹已安裝者相同時,才對該驗證複本以 `--min-release-age=0` 覆寫——不藉此引入新版本.
   - 解開之目錄自帶 `node_modules`、無目錄連結,可兼作變異之鏡像根.
   - 每輪步驟相同而各套件各寫一份包裝者,宜提案由自有套件之共用工具提供,不在技能內附腳本.

## 檢核

(由 SKILL.md §7 完成前勾選移入;不適用者寫明理由.)

- [ ] 跑他套件之複本／沙箱測試者:以複本之根為工作目錄,沙箱自建 `node_modules`(無目錄連結),已掛解析守門並確認其會觸發;與本庫之測試共用固定埠者依序跑(§5.1)
