---
name: update-pks
description: 盤點當前專案套件更新(ncu 或 npx npm-check-updates),依「自有套件(wsemi 與 w-*)/非自有套件」分組呈現;預設僅更新自有套件至最新並 npm i,非自有套件一律僅列出不更動(須參數 others/major/指名才更);更新完於子程序逐一實際匯入使用端引用之套件(specifier 以環境變數傳入、不放命令列引數;排除命令列進入點與所列之直接執行判定者;抓出只靠間接帶入而消失者)、逐套件核對舊版至新版之破壞性變更並檢查使用端(輸出格式、預設值、錯誤語意之改變;連動發布只升相依之版本不算已含修改;核對對象為安裝前後版本有變之全部自有套件,含被連帶升版者與巢狀副本,使用端含共用其頂層副本之其他自有套件;計算類套件以真實全量資料新舊整組實算並走到下一個消費者,以已交付數據所用之版本為正常版),最後回驗與回報。觸發:盤點套件更新;另凡安裝或升級任一自有套件(含 issue 結案後只升一個套件)亦觸發,此時不走 ncu,直接執行〈只安裝或升級指名之自有套件時〉。
---

# update-pks:套件更新流程

把使用者的既有手動流程(ncu 查更新 → 手動改 package.json 至最新 → npm i)自動化。**套件分組定義:`wsemi` 與所有 `w-` 開頭之套件為[自有套件],其餘為[非自有套件]**。

**預設更新範圍(重要,使用者裁定 2026-07-23)**:預設**僅更新自有套件**——一律直接更至最新,含 major/破壞性更新,「是否更新」不列待決、不徵詢;**更新完再檢查**——由本技能逐套件核對舊版至新版之破壞性變更並檢查使用端(步驟 6b),須使用者裁示者列入回報(使用者 2026-11-14:「要留意自有套件更新會有破壞性更新之問題,得要更新完再檢查」)。**非自有套件預設一律不更動、僅列出**(分「非 major」與「major 跳版」兩節呈現);要更新非自有須明示參數——此設計係防範 vue 2→3、vuex 3→4、eslint 8→10 這類破壞性跳版(殷鑑:Vue 2 專案中 ncu 會建議 vue ^3.x,盲更即炸),且非自有更新本就非本技能之預設任務。

## 參數

- 無參數:僅自有套件(預設)。
- `others`:自有全部+非自有之非 major 更新。
- `major`:自有全部+非自有全部(含 major 跳版)。
- 其他文字:視為套件名單(空白分隔,可含 glob),只更新命中者(指名者含 major 也更)。

## 只安裝或升級指名之自有套件時

不必盤點、只為用某自有套件之新版(如 issue 結案後依全域設定 §5.2 升級)而 `npm i <套件>@<版>` 時,同樣要做更新後之核對:npm 為滿足其相依範圍,常把**共用之自有套件**(如 wsemi)之頂層副本一併升版,而所有未自帶該相依之自有套件都改用新版——只核對指名之套件會漏掉。步驟:1(registry 檢查)→ 2 之最後一點(安裝前快照)→ 安裝(照步驟 5,指令換為 `npm i <套件>@<版>`)→ 6、6a、6b、7(核對對象依 6 之快照比對,不只指名者)。

## 內附腳本(scripts/)

步驟 2、6、6a、6b 之機械部分收為五支腳本(`snapshot`、`check-imports`、`compare-closure`、`old-set-hook`、`diff-outputs`),只用 node 內建模組,不連網、不執行任何安裝;不認得之參數(含 `--help`)只印用法並以離開碼 2 結束(`old-set-hook` 為載入用之掛鉤,以環境變數指定)。腳本路徑相對本檔所在資料夾(下稱 `<本技能目錄>`);各腳本之判準與參數全文見其印出之用法。自驗:`node <本技能目錄>/scripts/self-test.mjs`(於專案根執行,建夾具於 `./tmp/update-pks-selftest/` 並刪除;末行 `RESULT cases=N fail=0`;屬測試,依 skill[role-coder-for-test] 執行)。

## 步驟

### 1. 前置檢查

- 確認 cwd 有 `package.json`,無則回報並終止。
- **檢查 ncu 可用性**(本技能可能被帶到其他 VM 執行,不可假設已裝):
  ```bash
  ncu --version
  ```
  成功 → 後續以 `ncu` 為指令;失敗 → 改用 `npx -y npm-check-updates`(npx 會自動下載,需網路;首次較慢屬正常)。兩者皆不可用(如無網路)→ 回報無法執行並終止。
- **檢查生效之 registry**(自有套件只發布至私有倉庫,見全域設定 §5.1):於 cwd 執行
  ```bash
  npm config get registry
  ```
  ncu 依 npm 設定之順序取 registry(專案 `.npmrc` → 使用者設定 → 預設 npmjs),**不會因查錯倉庫而報錯**。結果為 `https://registry.npmjs.org/`(或其他非私有倉庫之位址)時,自有套件會靜默查到 npmjs 上停更之舊版、看似「已是最新」——**停下並回報**:列出生效之 registry 與其來源(`npm config list` 中標示之設定檔),提示依全域設定 §5.1 於專案根目錄 `.npmrc` 設定私有倉庫(或本機使用者設定),**不得改用 npmjs 之結果繼續**。私有倉庫之位址以全域設定 §5.1 為準,本技能不寫死。

### 2. 查更新

```bash
<ncu指令> --jsonUpgraded
```

- 輸出為 JSON(`{套件名: 新版本範圍}`)。空物件 `{}` 表示全部已是最新,直接回報並結束。
- 讀 `package.json` 取各套件現行版本,組出 `套件名 現行 → 最新` 對照,並判定各套件是否 major 跳版(比對兩邊 semver 第一碼)。
- **安裝前快照**(`npm i` 之後 node_modules 只剩新版,步驟 6、6b 須以此界定核對對象與要讀之變更範圍):執行 [snapshot.mjs](scripts/snapshot.mjs)
  ```bash
  node <本技能目錄>/scripts/snapshot.mjs --out ./tmp/<案名>/own-before.json
  ```
  記全部自有套件之實裝版本(含巢狀 `node_modules/<套件>/node_modules/…`;不只更新名單內者:未列於 `package.json`、經其他自有套件帶入之副本,也會被 npm 連帶升版)、`package.json` 相依宣告(未安裝者記其範圍)、頂層全部套件版本與 lockfile 內自有套件版本;末行 `SNAPSHOT own=… topLevel=… installed=…`。

### 3. 分組呈現

依定義分組列出(各組內按套件名排序),major 跳版者標註:

- **自有套件**:`wsemi` 與 `/^w-/` 命中者。
- **非自有套件(非 major,預設不更新)**:列 `現行 → 最新`,註明須參數 `others` 或指名才更新。
- **非自有套件(major 跳版,預設不更新)**:列 `現行 → 最新`,註明須參數 `major` 或指名才更新。

依參數計算實際更新名單,標明哪些將更新、哪些略過。名單為空則回報後結束(不跑 npm i)。

### 4. 更新 package.json

```bash
<ncu指令> -u --filter "<實際更新名單(空白分隔)>"
```

- 一律用顯式 `--filter` 名單(不整包 `-u`),確保預設僅自有之邏輯生效。

### 5. 安裝

```bash
npm i --no-audit --no-fund
```

- 預估逾 2 分鐘(常見),一開始即以背景執行並等其完成(依全域設定 §2.1、§8.5,作法見 skill[role-handler-for-schedule-session]),不先前景跑到逾時才改背景;輸出落 `./tmp/<案名>/npm-i.log` 供步驟 6 判讀。
- **安裝前先列出會讀 `node_modules` 之常駐程序**(監看或開發伺服器、`--watch` 類建置;含經目錄連結共用同一 `node_modules` 之其他專案副本):以埠、PID 檔與命令列判定各自之歸屬(查法見 skill[role-handler-for-command-windows] §3)。**本 session 所起者**於安裝前停掉並回驗已結束(同其 §4)、安裝後原樣重啟並確認首次編譯成功; **非本 session 所起者**只列於回報(PID、埠、命令列前段),不停、不重啟。why:安裝改寫 `node_modules` 期間,監看程序可能讀到半裝狀態而報錯,或沿用已載入之舊模組而使人以為更新未生效。形狀見 [references/failure-shapes.md](references/failure-shapes.md)。

### 6. 回驗

- `npm i` exit code 為 0 且輸出無 `npm error` 行(舊版 npm 印 `npm ERR!`)。
- **未執行之安裝腳本**(npm 12 起,未核准之 `install` 腳本不執行,只印 `npm warn install-scripts <套件>@<版> (…)`,離開碼仍為 0、無 `npm error`):輸出有此警告時,照 [references/install-scripts.md](references/install-scripts.md) 逐套件處置。**原則:有進入點者實際載入;無進入點者(如 git hooks 安裝器)不以套件名載入,改確認檔案與產物;不自行核准安裝腳本**。結果寫入步驟 7 之一列「未執行之安裝腳本」。
- 逐一以 `node -e "console.log(require('./node_modules/<套件>/package.json').version)"` 抽驗本次更新的套件(至少自有套件全部),確認 node_modules 內版本 = package.json 新版本(避免[以為更新了但 node_modules 是舊的]假象)。
- **安裝後比對安裝前快照**:以 [compare-closure.mjs](scripts/compare-closure.mjs)(用法見 6b)列出**版本有變之全部自有套件**(含被連帶升版者、巢狀副本與新出現／消失者),此清單為 6b 之核對對象,不以更新名單代替。

### 6a. 使用端引用之可解析性(更新完再檢查)

步驟 6 只驗自有套件本身之版本,6b 只看自有套件之對外介面;**依賴樹改變**使使用端之引用落空,兩者都看不到。使用端直接引用、卻未列於自己 `package.json` 之套件,原由某自有套件間接帶入,自有套件改依賴後即消失——版本抽驗全過、變更紀錄也未必寫「使用端須另裝」。

1. **執行 [check-imports.mjs](scripts/check-imports.mjs)**:
   ```bash
   node <本技能目錄>/scripts/check-imports.mjs --before ./tmp/<案名>/own-before.json --out ./tmp/<案名>/imports.json
   ```
   `--before` 讓腳本標出「安裝前頂層存在、現已消失」者(原由間接帶入);`--list-only` 只印收得之 specifier;`--skip <specifier>` 手動排除掃描誤收。離開碼 0＝無失敗、1＝有 `fail` 或 `browser-missing`;末行 `CHECK-IMPORTS total=… ok=… excluded=… browser=… browser-missing=… file=… fail=…`。
2. **腳本之判準**(改寫時不得放寬):
   - **收集**:專案內(src、server、測試、工具與根目錄腳本)`import … from '<x>'`、`import('<x>')`、`require('<x>')` 之 bare specifier(取套件名;含深層匯入 `pkg/src/a.mjs`);以詞法器略過註解、字串、模板與正規式字面內之字樣(手工收集曾於 22 個中誤收 5 個)。專案自身之原始檔(相對或絕對路徑)不在範圍,不匯入。
   - **於子程序逐一實際匯入**:每個 specifier 各起一個子程序,在專案根以 `node --input-type=module -e` 匯入一次,**specifier 以環境變數 `UPKS_SPEC` 傳入、不放命令列引數**(逾時數秒;`windowsHide: true`),以匯入成功與否為準。
     - **為何不放命令列引數**:舊寫法 `-e "await import(process.argv[1])" <specifier>` 把 specifier 放在 `process.argv[1]`;以「`process.argv[1]` 是否為本檔」判直接執行之模組,於 specifier 恰為其檔之路徑時被判為直接執行而真的執行;把 `argv[1]` 當 specifier 解析後比對者(`import.meta.resolve(process.argv[1]) === import.meta.url`),以 bare specifier 匯入時亦然(形狀見 [references/failure-shapes.md](references/failure-shapes.md))。改以環境變數傳入時子程序之 `process.argv[1]` 為 `undefined`,七種常見守門(`isDirectRun(`、`import.meta.main`、`import.meta.url` 與 `argv[1]` 之比對、`esMain(import.meta)` 等)皆不執行;但不防 `argv[1]` 缺者於匯入時拋錯,被誤當成依賴消失,且有無此防護須讀判定函數才知,故下列排除一律從嚴。
     - **先排除命令列進入點**(一匯入即執行;無守門者在新寫法下仍被執行):先以子程序 `import.meta.resolve` 取得實際檔案(只解析、不執行),符合下列任一者**只以 `fs.existsSync` 確認檔案存在**,不匯入:檔頭有 `#!`;所屬套件 `package.json` 之 `bin` 所列;檔內讀 `process.argv`(從嚴);檔內有直接執行判定(從嚴)——`isDirectRun(`、`import.meta.main`、`import.meta.url` 與他值之相等或不等比對(左右任一側;含 `fileURLToPath(import.meta.url) === …`),以及其他以 `import.meta` 或 `import.meta.url` 為唯一引數之函數呼叫(不論用於 `if`、`&&`、三元式或先存入變數;如 `isMain(import.meta.url)`、`esMain(import.meta)`;`fileURLToPath`、`createRequire`、`new URL` 等取自身路徑者除外;判定函數常定義於他檔,進入點本身不含 `process.argv`)。CommonJS 之 `require.main === module` 於新舊兩種寫法下皆不成立(實測),不列;`import.meta.main` 同樣不成立,從嚴列入。
     - **`PATH`**:會呼叫外部 AI CLI 或連網服務之命令列進入點(套件內或專案內皆然),於上列排除漏收而誤執行時,以名稱經 `PATH` 尋找之 CLI 須找不到——子程序以 `process.execPath`(node 之絕對路徑)起,`PATH` 只給一個空資料夾(腳本預設,`--keep-path` 取消);不可只保留 node 所在之資料夾(npm 全域安裝之 CLI 可能與 node 同夾)。以絕對路徑或其他環境變數定位 CLI 者與連網服務不受 `PATH` 影響,須確認上列排除已涵蓋其全部進入點。
     - **為何不只 `resolve`**:`require.resolve` 對僅提供 `import` 條件之 ESM 套件報失敗(假陽性);`import.meta.resolve` 雖過,卻看不到「可解析、載入時其相依已消失」(匯入才失敗)與「載入即懸置」(匯入逾時)。僅 `require()` 使用者於 import 失敗時,腳本改以 `require` 再試一次。
   - **瀏覽器模組(誤報之處理)**:匯入 CSS(`.css`、`.scss` 等樣式檔)或圖、字型等資產之瀏覽器模組、載入時存取 `window`／`document` 者、`package.json` 只有 `browser` 入口者,Node 直接匯入必失敗(`ERR_UNKNOWN_FILE_EXTENSION`、`ReferenceError`),**不計為消失**,分類 `browser`(需改以打包器或靜態檢查):腳本另展開其相對 import 閉包做靜態檢查(確認其中套件目錄與相對檔存在,不執行);缺者轉 `browser-missing`,計為失敗。靜態檢查不辨選用相依(如 `try/catch` 內之可選 `require`),由人判斷;要確證行為者以專案之打包器建置一次。`.json`、`.node`、`.wasm` 等 Node 不能無屬性直接匯入者分類 `file`,只確認解析且檔案存在。
   - **失敗者才回頭看是否掃描誤收**:詞法器已略過註解與字串內之字樣,仍有誤收者以 `--skip` 排除並於回報註明;匯入消去的是上述 `resolve` 之假陽性與漏報,不消去掃描之誤收。
   - **設定檔**(`babel.config.js` 之 presets／plugins、`.eslintrc*`／`eslint.config.*` 之 parser／plugins／extends、`vue.config.js`、`postcss.config.*` 等以字串引用套件者)腳本只列出檔名、不匯入:以其工具實際載入一次(如 `@babel/core` 之 `loadOptions({ cwd, filename })`、`npx eslint <一個檔>`)。解析腳本放 `./tmp/<案名>/`,用完清除。
3. **解析失敗者**:先查是哪個自有套件原本帶入、新版為何不再帶入(讀其變更紀錄或 README):
   - 不再帶入有防護上之理由、且有自有替代者——**改用替代者並明列於 `package.json`,不得直接補裝原套件**(會繞過該防護)。例:自有測試工具改以 `w-playwright` 取代 `playwright`(擋 Windows 上 Chromium 每次啟動以錯誤密碼登入、10 次即鎖帳號之問題),使用端 `import { chromium } from 'playwright'` 者改用 `w-playwright`。
   - 只是自有套件自己不再需要(無防護理由)——使用端仍需要者,明列於自己之 `package.json`(非自有套件,依專案之外部依賴規則與冷卻期);確定不再需要者移除引用。例:建置工具不再帶入某 Babel 外掛,而專案 `babel.config.js` 仍以字串引用之。
4. **解析成功但未列於 `package.json` 之非自有套件**(腳本之「只靠間接帶入之風險」列):由自有套件帶入者(列於相依樹中某自有套件之 `dependencies`)依全域設定 §5.1 一律免宣告、不提醒;只經非自有套件帶入者列入回報(屬「只靠間接帶入」之風險),由使用端決定是否明列;自有套件本身亦不提醒。帶入之自有套件改依賴而使引用落空者,即第 2 點之匯入失敗,照常回報與處置。
5. 結果寫入步驟 7〈破壞性變更核對〉之「使用端引用之可解析性」一列。

### 6b. 破壞性變更之核對(更新完再檢查)

只做到 6 為止會漏掉這種錯:版本號抽驗通過、測試全綠,但使用端「依舊輸出格式、舊預設值、舊錯誤語意」所寫之處理靜默失效——套件端已記下變更,使用端沒有人讀。對步驟 6 比對出之**每個版本有變之自有套件**(含被連帶升版者,不只更新名單):

- **機械比對先行**:執行 [compare-closure.mjs](scripts/compare-closure.mjs)
  ```bash
  node <本技能目錄>/scripts/compare-closure.mjs --before ./tmp/<案名>/own-before.json --out ./tmp/<案名>/compare.json
  ```
  列出各路徑(含巢狀副本)之「舊版 → 新版」(升版、降版、新增、移除)、進入點(路徑含 `dist` 或 `.umd`/`.min` 者標疑為打包檔)與使用端:專案原始檔(含深層匯入)、以及依 node 相依解析模擬得出「舊解析與新解析不同」之其他套件(含共用其頂層副本者;自有套件另標其進入點之相對 import 閉包是否匯入該相依,否者疑為內嵌,頂層副本之升版不及於它;**此判定只就各套件之進入點展開**,打包器自專案入口深層匯入他套件 src 者不在其內,「否」不代表未載入,輸出亦載明此限制);末行 `COMPARE-CLOSURE changed=… consumers=… before=…`。
  - **安裝前未快照時**(已安裝才發現),改以 `--before-from-git <rev>` 自版控中該 rev 之 lockfile 重建安裝前版本(限制:lockfile 須入版控,rev 須為安裝前狀態,已提交安裝後之 lockfile 者選更早之 rev;不入版控者不適用;只支援 npm 之 lockfile)。
  - 取得舊版後(見 e)加 `--old-dir <解開之資料夾> --pkg <套件名>`,即展開該套件進入點、專案深層匯入、`--entry`,以及(給 `--graph-entry` 時)載入圖內到達之該套件檔(及經深層匯入而舊版有、新版已無之檔,列為「移除」)之相對 import 閉包,各檔分「相同／只改註解／有程式改動／新增／移除」並列裸匯入增減;載入圖有未解析或截斷時,入口可能不全,輸出會註明。**不給 `--graph-entry` 時,經其他套件深層匯入而到達之檔不在入口內**(用法與限制另見 [references/load-graph.md](references/load-graph.md))。
  - 限制:閉包比對只比頂層副本,版本有變且在載入圖內之巢狀副本依 e 取兩版另行比對;新版仍有檔而 `exports` 不匯出該子路徑者(執行時同樣載入失敗)不列「移除」,列於「無法對應檔案之深層匯入」(他套件之匯入須給 `--graph-entry` 才看得到)。
  - 腳本只做機械比對與索引:變更紀錄之判讀(a)與站點判定(b)仍須人工。
- **判為「內嵌／否」者,另以載入圖核對**:加 `--graph-entry <專案入口檔>` 自專案入口展開實際載入圖;有任何未解析或截斷時,圖內之「否」不得據以判定不載入,改讀碼確認。參數、未解析之類別與典型錯誤形狀見 [references/load-graph.md](references/load-graph.md)。
- **先判定使用端實際載入之進入點**:每個版本有變之自有套件,依其 `package.json` 判定以套件名匯入時之解析檔(`exports` 有則依之,否則 `main`;Node 不讀 `module`),以及使用端之深層匯入(`<套件>/src/…`)各指向哪個檔。進入點為打包檔(`dist/*.umd.js` 等)者,e 之 src 比對只作為定位變更之索引;判定行為是否改變時,以新舊兩版之打包檔對同一組輸入實算比對(舊版之打包檔同由 `npm pack <套件>@<舊版>` 取得),兩者一致才沿用 src 之判讀。深層匯入 src 者照 e 比對 src。
- a. **讀新版內之變更紀錄,取舊版至新版之間之條目**(新版之檔在 `node_modules/<套件>/`,自有套件之 `sgud/` 隨包發布):
  - README 之升版說明;
  - `sgud/rule/` 之破壞性變更紀錄(如 `rulebook_breaking*.md`);
  - **各規則條目之〈變更紀錄〉**——輸出格式、預設值、錯誤語意之改變常只記在這裡,沒進破壞性變更紀錄,只讀後者會漏;
  - CHANGELOG(若有)。
  範圍以日期界定:各版之發布時間以 `npm view <套件> time --json` 取得(私有倉庫可用;部分 npm 版本之輸出為以陣列包住之一個物件,鍵為版號,指定 `@<版號>` 仍回全部版本)。
  **判斷某修改案是否已發布,不以版號上升為準**:自有套件之連動發布會產生「只升相依之版本範圍、`src/` 不變」之版本,等待某修改案發布時,其版號可先後上升多次而皆不含該修改;以版號判斷會誤以為已發布而開始對接。以該修改案之 issue 之結案留言與發布包之 `src/` 是否含新介面為準(全域設定 §5.2:issue 已結案才安裝並連帶更新);此類版本若無變更紀錄條目,依下列 e 以 `npm pack` 取前後兩版比對 `src/` 確認。
- **b～f(受影響站點之判定、須改者之修改與補測、全套測試、舊版比對、非自有套件之比對)**:讀完 a 之紀錄後、回報前,逐點照 [references/post-update-checks.md](references/post-update-checks.md) 做;**原則:以使用端實際載入之檔與實際呼叫點判定,版本抽驗與測試全綠不算已核對**。
- g. **計算類套件之實算對拍**(數值與領域計算:統計、內插、座標轉換、工程分析等;版本有變者,自有與非自有皆然):
  - **輸入與範圍**:以新舊兩版實算比對,輸入取使用端之**真實全量資料**(含缺值、空層、邊界值之紀錄),不只測試資料;依使用端實際之呼叫鏈**走到把該輸出交給之下一個函數或套件為止**(含另一個版本有變之自有套件)——上游新增之空值語意與下游收嚴之輸入檢查,各自之對拍與測試皆可通過,只有接起來才失敗。
  - **舊版以封閉集整組替換,不做新舊混搭**:舊版連同其當期之相依為一組,與新版整組對照;不重裝者以 `scripts/old-set-hook.mjs` 起使用端之實際程式。環境變數、載入版本之核對與典型錯誤形狀見 [references/old-set-and-diff.md](references/old-set-and-diff.md)。
  - **驅動腳本不在使用端之樹下時,新版組也須經掛鉤**:兩組皆以 stderr 之 `[old-set-hook]` 行核對實際載入之版本與路徑才比對,細節同上參考檔。
  - **兩組輸出之比對**:鍵數多(數千筆以上)時以 [diff-outputs.mjs](scripts/diff-outputs.mjs) 比對兩份 JSONL;「僅浮點末位」者仍須列入回報,不自動放行;工具或驅動方式有改動時以混搭組驗鑑別力,用法與判準同上參考檔。
  - **差異判準**:計算邏輯屬業主或使用端之領域者,以使用端**已交付數據所用之版本**為正常版(查交付時之 lockfile 或部署包,記入回報);浮點末位以外之差異逐項列入回報、待使用者裁示,**不因新版之變更紀錄已載明、或新規則看似較合理,就自行接受或改使用端遷就**;裁示前不上線。
  - 對拍輸出連同其情境參數與實際載入之版本落檔,見 skill[role-coder-for-validate] 之 `references/對拍工具.md`。
- 典型錯誤形狀(去識別):版本抽驗與測試全綠,使用端依舊行為所寫之處理靜默失效。各形狀見 [references/failure-shapes.md](references/failure-shapes.md)。

### 7. 回報

- 各組更新結果(`套件名 舊 → 新`)、略過清單(含 major 跳版待決清單)。
- npm i 結果與抽驗結果。
- **〈破壞性變更核對〉**(每次必有,不得省略):各自有套件之舊版 → 新版、實際載入之進入點(打包檔/src;兩者並存者分列)、讀了哪些紀錄(檔名與條目)、受影響之使用端站點與處置(不受影響/已改/須裁示)、內嵌共用套件而頂層副本之升版不及於它者之清單;無影響者寫「已核對,無影響」。
  - 另一列「使用端引用之可解析性」(步驟 6a):匯入了幾個套件進入點與深層匯入、排除之命令列進入點幾個(只確認存在)、瀏覽器模組幾個(靜態檢查結果)、失敗幾個與各自之處置(含掃描誤收之排除)、只靠間接帶入之非自有套件清單。
  - 另一列「預建 bundle」(有者:不受影響,重建時另審,內嵌版本)。
  - 另一列「未執行之安裝腳本」(步驟 6:所列套件、是否本次重裝、實際載入結果與處置——不載入者寫其原因(無進入點等)、「只確認檔案存在」與其產物之判定——,載入失敗者與被重裝而產物未更新者之核准列為須使用者裁示)。
  - 另一列「內附執行檔」(步驟 6b-d):各套件已取得／未取得(原因),並提醒上線之 `node_modules` 須含已取得之 `bin-cache`(或以 `W_BIN_MIRROR` 提供鏡像),否則上線後首次使用須等待下載,連不到 GitHub 時失敗。
  - 另一列「計算類實算對拍」(步驟 6b-g;有計算類套件版本有變者):正常版之版本與其依據、資料筆數、走到之下一個消費者、差異統計(浮點末位／實質)、待使用者裁示之項目。
- **不自動 commit**(使用者需要時會自行說)。

## 注意事項

- Windows/git-bash 環境:一律於主任務 cwd 執行,不用 `cd` 前綴。
- 相容性核對之範圍:未更新之非自有套件僅列清單供使用者決策參考,不評估;**自有套件之相容性於步驟 6b 核對**,被更新之非自有套件亦依 6b 之 f(逐檔差異)、g(計算類)核對,回歸驗證不再全交使用者事後把關(2026-11-14 調整)。
- 曾誤設計為預設連非自有非 major 一起更,經使用者糾正還原(2026-07-23):本技能之本旨即「更新自有套件」,非自有預設只看不動。
