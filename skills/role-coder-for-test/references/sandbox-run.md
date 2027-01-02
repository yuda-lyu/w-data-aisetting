# 跑他套件(複本、沙箱、發布包解開之目錄)之測試

SKILL.md §5.1 之細則.沙箱位於另一專案之樹下時,裸名匯入、git、eslint、mocha 設定皆向上層尋找:讀到上層專案之設定(可能含機密)或別版之相依,測試照過而無任何訊息.

## 1. 配置

1. 一律以該複本之根為工作目錄(`npm --prefix <根> test` 之 script cwd 即 `<根>`);先查其測試如何定位設定檔與專案根.
2. 沙箱自建 `node_modules`,放相依之發布包複本,不建目錄連結;不用 git.eslint 8 須 `-c <設定檔> --no-eslintrc --resolve-plugins-relative-to <沙箱根>`:只給 `-c` 仍會合併上層之 `.eslintrc*`.
3. `npm pack` 之發布包不含 `.gitignore`,依賴它之測試必敗,寫明排除哪些.安裝產生之 `package-lock.json` 可能含倉庫位址,跑「發布內容不含內網位址」類測試前先刪.
4. 發布包全套之每輪:pack → 解開 → 複製 lockfile → `npm ci` → 移除真實外部 CLI 之 PATH 並驗證 → `--jobs` 不超過邏輯核數減 2.npm 冷卻期(`min-release-age`)使 `npm ci` 報 `ETARGET` 時,只在 lockfile 之版本與工作樹已裝者相同時對該複本加 `--min-release-age=0`,重試前先刪半裝之 `node_modules`.
5. 跑前先 Grep 會安裝瀏覽器或外部執行檔之測試(`ensureChromium`、`install`):以環境變數把快取指到沙箱內(如 `PLAYWRIGHT_BROWSERS_PATH`)或排除,不寫入共用快取(中途逾時會留下 `__dirlock`,擋住他套件之安裝).
6. npm 12 擋未核准之安裝腳本而離開碼仍為 0,原生模組到執行時才報 `Could not locate the bindings file`:審過後 `npm --prefix <目錄> install-scripts approve <套件>` 再 `npm --prefix <目錄> rebuild <套件>`(不帶 `--prefix` 即作用到當前專案).
7. `npm pack --json` 於 npm 12 回以套件名為鍵之物件,舊版為陣列;解析兩種皆收.
8. 沙箱與本庫之測試共用固定埠者依序跑,不並行.以數份複本分攤測試檔時,分配前先列出共用同一固定埠之測試檔,放在同一份內依序跑;跑完比對複本根層與跑前之差異,可直接找出留下殘檔之測試.同一測試檔以 `--grep` 拆成數份同時跑者,各份用各自之工作目錄:先結束之份於 `after` 刪掉共用之 `test/_tmp/<案名>`,他份即出現與程式無關之紅案.
9. 以夾具模擬 npm 之擺放時,把衝突版本之相依全部巢狀;只巢狀其一會造成假紅或變異假綠.

## 2. 解析守門

以 `NODE_OPTIONS=--import=<file URL>` 載入,凡解析到沙箱之外即拋錯(ESM 與 CJS 皆擋,`--parallel` 之 worker 亦繼承):

```js
//guard.mjs
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

let norm = (p) => path.resolve(p).toLowerCase() + path.sep
let allow = String(process.env.SANDBOX_ALLOW || '').split(path.delimiter).filter((s) => s.trim() !== '')
let roots = [process.env.SANDBOX_ROOT || process.cwd(), ...allow].map(norm)

registerHooks({
    resolve(specifier, context, nextResolve) {
        let r = nextResolve(specifier, context)
        if (r.url.startsWith('file:')) {
            let p = fileURLToPath(r.url)
            if (!roots.some((root) => norm(p).startsWith(root))) {
                throw new Error(`[sandbox-guard] 解析到沙箱之外: ${specifier} -> ${p}`)
            }
        }
        return r
    },
})
```

- 直接以 node 起**沙箱內之** mocha,工作目錄為沙箱根並必給 `SANDBOX_ROOT`:`spawn(process.execPath, ['<沙箱根>/node_modules/mocha/bin/mocha.js', ...<scripts.test 之參數>], { cwd: '<沙箱根>', env: { ...process.env, SANDBOX_ROOT: '<沙箱根絕對路徑>', NODE_OPTIONS: '--import=<guard.mjs 之 file URL>' } })`.**未給 `SANDBOX_ROOT` 時以 cwd 為根:自上層專案起跑則守門無聲失效,`test/*.test.mjs` 跑到的也是上層專案之測試,全綠而離開碼 0**.不用 `npm test`:守門會先擋下 npm 自己之模組.以 `--omit=dev` 安裝者先於沙箱內補裝同版 mocha.
- 受測物或測試會起 `npm`／`npx` 者,`SANDBOX_ALLOW` 放行 Node 安裝目錄與 npm 全域目錄(`npm prefix -g`),兩者皆須給.
- Linux 容器沿用 Windows 安裝之 `node_modules` 時,`npx <工具>` 得離開碼 127(`.bin` 內為 Windows 之轉接檔):以 `node node_modules/<工具>/<進入檔>` 執行.帶平台專屬檔之原生模組(如 rollup)載入不了,列為環境限制,不當成測試失敗.
- 另跑一次匯入「只存在於上層專案之套件」之探測,須被擋;只見全綠不證明守門生效.
- 守門只擋模組解析,不擋以 `fs` 讀設定檔.

## 3. 下游預跑:把下游對某套件之匯入導向改後版

改了某套件,要在不改下游、不先發布之下以下游之既有測試預跑:用同一種掛鉤,解析結果之網址以 `/node_modules/<套件>/src/<檔>` 結尾時回 `{ ...r, url: <改後版之 file URL> }`,行程結束時把命中數附加寫入紀錄檔(只寫檔,不寫標準輸出與標準錯誤:子行程也帶此預載,下游斷言「標準錯誤為空」「恰一行」者會全紅).

「改後版紅、已發布版綠」時,先看斷言訊息內有沒有預載自己之字樣、測試自己之替身是否仍生效,再判為產品之問題.

1. 每個 worker 是一個行程:看紀錄檔中各 worker 之命中皆 ≥ 1(主行程為 0 屬正常);先以舊檔網址直接匯入驗正例.
2. 改後版自它所在之位置解析相依:測試若替換某相依之原型(如對 `ws` 打補丁),補丁會打在另一份而無聲失效;掛鉤內對改後版發出之全部裸名,把 `context.parentURL` 換成下游根之檔再交 `nextResolve`,與實際安裝之情形相同.只處理單一裸名者會漏:共用相依(如 wsemi)有兩份時,測試重置「已提示」之類狀態只重置其一而假紅.
3. 放在被導向路徑下之替身會一併被導走(呼叫次數 0 而不報錯):替身不置於該路徑.
4. 改向時先呼叫 `nextResolve` 再換網址,不看見裸名就以 `shortCircuit` 給出:後者使下游測試以 `module.register` 換入之替身無聲失效(以 `registerHooks` 換入者不受影響;Node 26 實測).第 2 點之裸名若也被測試換入替身,同此處理.
5. 測試以 `fork`、`spawn` 起子行程而自行清空 `NODE_OPTIONS` 者,掛鉤進不了子行程:子行程載入即結束(離開碼 1),測試只看到「子行程已結束」.掛鉤內另包 `child_process.fork`,於 `execArgv` 補 `--import`.
