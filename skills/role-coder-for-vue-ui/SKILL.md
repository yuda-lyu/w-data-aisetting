---
name: role-coder-for-vue-ui
description: |
  Vue UI 程式規範技能（w-component-vue / Vue 2 系）：非同步提交統一寫法（core() 五段結構、loading 成對開關——finally 只關本流程持有者、遮罩宜為持有數，可預期錯誤走 inline 紅字，外包 runSubmit 送出流程狀態）、Vue 2 template `@event` handler 禁用 async 開頭 inline arrow（compiler 靜默編錯陷阱）、有副作用按鈕之雙擊防護（`promiseUnlock` 鎖交給 runSubmit 至請求結束、handler 不解鎖；鍵盤 Enter 與輸入框 Enter 同一流程狀態；結果訊息框期間重入仍擋；單例訊息框須了結前一等待者；後端依操作者占位）、w-component-vue 按鈕之已知缺陷與焦點色（自訂強色底須一併給焦點色）、slot 狀態於 mousedown 更新時以 class 切換（換掉游標下元素即收不到 `click`）、以宿主給之 id 作響應式物件之鍵須加前綴。
  觸發條件：凡撰寫或修改 Vue UI 之非同步提交流程（UI 函式呼叫 async 後端函式、loading/錯誤處理）、template `@event` handler、`promiseUnlock` 按鈕、按鈕自訂底色、送出鈕／確認框／結果訊息框之防連發、或以 `show()` 回傳 promise 之單例對話框、或依元件傳給 slot 之狀態以 `v-if`／`:key` 換元素、或以宿主給之 id 作響應式物件之鍵的任務——寫/改/審/重構——必先調用本技能，整篇入 context 逐項比對後才動工。
---

# Vue UI 程式規範

**觸發條件**:凡撰寫或修改 Vue UI 之非同步提交流程,template `@event` handler,`promiseUnlock` 按鈕,按鈕自訂底色,送出防連發,單例對話框,依元件傳給 slot 之狀態換元素,或以宿主給之 id 作響應式物件之鍵的任務,本篇整篇入 context 逐項比對.

沿革(日期事件、舊版元件缺陷之處置)見 [references/vue-ui-check-history.md](references/vue-ui-check-history.md),本檔只寫現行規則.

## 1. 非同步提交的統一寫法:`core()` 五段 + loading 成對開關,外包 `runSubmit`

[UI 函式呼叫一或多個 async 後端函式]一律走同一個 `core()` 五段結構:①初始化清空舊 inline 錯誤 → ②事先檢測(所有同步 early-return 檢查,在開 loading 之前)→ ③確定要打 API 才 `updateLoading(true)` → ④執行(每個 async 各自 catch 設自己的 inline 錯誤,`okX` 旗標 `if (!okX) return` 短路——短路是 load-bearing)→ ⑤外層 `.catch` 接非預期例外,`.finally` 只關本流程仍持有之 loading.可預期錯誤走 inline 紅字;成功 / 失敗通知依專案政策(如以 `showCheckYes` 訊息框呈現者,開框前先關本流程之 loading).**有副作用之送出,整段再包進 `$ui.runSubmit`**(§3).

**loading 一律成對**:每一次 `updateLoading(true)` 恰對應一次 `updateLoading(false)`.以 `shown` 旗標記本流程是否持有 loading:開時設 true,關時設 false,`finally` 只在 `shown` 為 true 時關——在開 loading 之前早退者沒開過,不得關;訊息框前已先關者,`finally` 不得再關.為何:同一畫面常有多個非同步流程同時進行(開頁之身分確認、清單取得、圖表繪製),多關一次就關掉他處仍在進行中之遮罩(實例:開頁時確認登入者之流程先結束,把仍在取清單之遮罩一併關掉,遮罩分成 2 段;圖表頁在第一張圖畫完前就消失).

**專案之 `updateLoading` 宜為持有數**:開一次加 1、關一次減 1,大於 0 即顯示遮罩;單一布林下任一流程之關閉即關掉其他流程之遮罩.持有數須搭配上述成對規則,否則「沒開也減」「開一次減兩次」反而扣掉他處之持有數,結果同樣是他處之遮罩提早消失;`Math.max(n - 1, 0)` 只防負數,不防扣掉他處之持有.參考寫法:

```js
let nLoading = 0 //載入中遮罩之持有數: 各流程以 updateLoading(true)/(false) 成對持有與釋放, 大於 0 即顯示
function updateLoading(loading) {
    nLoading = loading ? nLoading + 1 : Math.max(nLoading - 1, 0)
    vo.$store.commit(vo.$store.types.UpdateLoading, nLoading > 0)
    if (nLoading === 0) {
        releaseBtnLocks() //遮罩消失時才釋放按鈕鎖(§3 第 2 點)
    }
}
```

Canonical 範本(API 名為 w-component-vue / Vue2 範例,他專案沿用結構替換機制):

```js
submitXxx: function(opt = {}) {                                   //opt.pm: 按鈕之 promiseUnlock 鎖(§3), 其他入口不帶
    let vo = this
    let shown = false                                             //本流程是否持有 loading(成對開關)
    let core = async (unlockBtn) => {
        vo.aError = ''                                            //1) 清空舊 inline 錯誤
        if (!isestr(vo.foo)) { vo.aError = vo.$t('...');return } //2) 同步檢測, 在開 loading 之前(inline 錯誤: 流程隨即結束, 鎖由 runSubmit 釋放; 未開 loading, finally 不關)
        if (vo.bar === 0) { unlockBtn();await vo.$dg.showCheckYes(vo.$t('...'));return } //  早退且開訊息框者: 開框前 unlockBtn()
        vo.$ui.updateLoading(true)                                //3) 確定打 API 才開 loading
        shown = true
        let okA = false                                           //4) 每個 async 各自 catch + 旗標短路
        await vo.$fapi.doA(...)
            .then((res) => { okA = true })
            .catch((err) => { console.log('doA',err);vo.aError = vo.$t('...') })
        if (!okA) return                                          //   可預期錯誤: 由 finally 關本流程之 loading
        vo.$ui.updateLoading(false)                               //   訊息框前先關本流程之 loading
        shown = false
        await vo.$dg.showCheckYes(vo.$t('saveSuccess'), { type: 'success' }) //流程涵蓋至結果訊息框關閉
        return 'ok'                                               //5) 全成功才回傳, 中途失敗回 undefined
    }
    return vo.$ui.runSubmit('submitXxx', (unlockBtn) => {         //同 key 進行中再觸發即略過(§3)
        return core(unlockBtn)
            .catch((err) => {
                console.log('catch',err)
                if (shown) { vo.$ui.updateLoading(false);shown = false } //訊息框前先關
                return vo.$dg.showCheckYes(vo.$t('anUnexpectedErrorOccurred'),{ type: 'error' }) //以訊息框呈現者回傳其 Promise
            })
            .finally(() => {
                if (shown) { vo.$ui.updateLoading(false);shown = false } //只關本流程仍持有者
            })
    }, opt)
}
```

特例:登入重導(成功後跳轉)——成功路徑不關 loading(否則跳轉前閃滅):轉址前把 `shown` 設為 false(遮罩移交給頁面離開,`finally` 不關),其餘路徑(可預期錯誤之短路、非預期例外)照範本由 `catch`/`finally` 關;`runSubmit` 帶 `hold: (r) => r === 'redir'` 保持占位與按鈕鎖至頁面離開.不可只把關閉移到 `catch`:可預期錯誤之短路不經 `catch`,遮罩會一直留著.套用前先 grep 專案既有 canonical 範例沿用,不要每檔自創;看到不符寫法應提報並經同意後改齊.

檢查:以 Grep 工具於 `src` 搜 `updateLoading\((true|false)\)`(顯示行號;本機未必有 `rg`,無 Grep 工具時用 `git grep -nE`)列全集,逐一確認每條路徑成對——開 loading 前之早退不關、訊息框前已關者 `finally` 不再關;兩者數量相等不代表成對(早退路徑之多關與他處之少關會互相抵銷).

## 2. Vue 2 template 內 `@event` handler 一律用 method 名,禁用 `async` 開頭 inline arrow

Vue 2 compiler 對 `@event="async (args)=>{...}"` 會靜默編錯(fnExpRE 不匹配 `async` 開頭 → 整段被包進 `function($event){}` 後 Babel 轉成只定義不呼叫的 IIFE)→ handler 永不執行且無 warning.規則:`@event` 一律用 method 名;需 slot scope / v-for 動態 args 時用 **non-async** arrow bridge 到 method(`@click="(msg) => onClickX(msg,id)"`).偵測:以 Grep 工具於 `src/` 搜 `@\w+="async`(顯示行號;無 Grep 工具時用 `git grep -nE '@\w+="async' -- src`)命中即 bug.搭 `:promiseUnlock="true"` 時此 bug 會讓按鈕鎖永不釋放 → button 永久卡鎖,災難組合.殷鑑:曾有專案 4 顆按鈕用 inline async arrow 致全 e2e 61 fail.

## 3. 有副作用按鈕之雙擊防護:鎖交給 `runSubmit` 至請求結束,handler 不解鎖

**為何**:全頁 loading、確認框與結果訊息框(WDialog)**只擋滑鼠、不搶焦點**,焦點留在按鈕或輸入框時,鍵盤 Enter / 空白鍵照樣觸發;WButtonChip / WButtonCircle 之滑鼠與鍵盤同走元件 `clickBtn`,受 `loadingTrans` 擋——handler 第一行 `msg.pm.resolve()` + fire-and-forget 會使鎖立即解除,鍵盤連按即送 2 次(新增列會被第 2 次當修改覆寫).**`pm.resolve()` 第一行只適用於不打 API 之按鈕**.

1. **按鈕(元件層)**:有副作用之 WButtonChip / WButtonCircle 一律 `:promiseUnlock="true"`,handler 為 method 名、**不於 handler 解鎖**,把鎖交給送出函式:

    ```js
    onClickSaveBtn: function(msg) {     //非 async
        let vo = this
        vo.submitXxx({ pm: msg.pm })    //鎖由 runSubmit 於請求結束(遮罩消失, §1)或流程結束時釋放
    },
    ```

2. **送出流程狀態(`$ui.runSubmit(key, fn, opt)`)**:核心為純邏輯模組 `src/plugins/submitGuard.mjs`(可單元測試;新專案自已實作之既有專案複製),`mUI` 匯出 `runSubmit`,並於遮罩消失時(持有數歸零之 `updateLoading(false)`,§1;遮罩仍為單一布林之舊專案即每次 `updateLoading(false)`)呼叫 `releaseBtnLocks()`——遮罩仍在即按鈕鎖仍在,釋放時點不因他流程多關或先關而提早;重入一律由流程狀態擋,不靠按鈕鎖.規則:
    - 同 key 之流程進行中(自觸發至流程結束,**含結果訊息框開啟期間**)再觸發即略過,被略過之觸發立即釋放其按鈕鎖.
    - **同一操作之所有入口共用一個 key**:按鈕滑鼠 / 鍵盤、輸入框 Enter(不帶 pm)、快捷鍵.
    - `fn` 收到 `unlockBtn`:未打 API 即開訊息框之早退路徑、**先開確認框之流程**(自開確認框起整段包進 runSubmit)於開框前呼叫,按鈕鎖只涵蓋請求期間;重入仍由流程狀態擋.
    - `opt.hold(r)` 回 true 時保持占位與鎖(如登入成功轉址).
    - 原生 `<button>` 無 pm:照樣經 runSubmit,`:disabled` / 旗標只作顯示(重繪後才生效).
    - 不套用:純查詢、無副作用之按鈕、前端純 toggle、只把資料 resolve 回頁面而不打 API 之對話框儲存鈕(可保留第一行 `pm.resolve()` 並註解理由).
3. **單例訊息框 / 對話框**(以 `show()` 回傳 promise 之共用元件,如 CheckYes / CheckYesNo / 編輯對話框):`show()` 開頭若 `vo.pm` 已存在,先了結前一個等待者——結果框 `resolve()`(視同確定)、確認框 `reject('close')`(視同選否)、對話框 `reject('close window')`(視同關閉);否則被取代之流程永久等待,其 runSubmit key 永不釋放、該操作再也無法觸發.
4. **後端(API 直打繞過前端)**:以「操作:操作者 id」原子占位(wsemi `cacheSt().setWithFree`,各專案 `server/lockSave.mjs`),同一操作者之同一操作處理中再送出即 **reject 錯誤 key,不排隊**(排隊之第 2 次會重寫一次:新增列被當修改覆寫或多插一列);不同操作者仍由既有 mutex 序列化.前端自產新列 id 者,新列帶 transient `_isNew` 送後端,id 已存在即拒(擋依序重送);若表之 id 可由使用者改寫,新列重用本次刪除之 id 時送出前先正規化為「修改該列」,否則被誤判為重送.
5. **驗證方法**:以真瀏覽器對「焦點在按鈕 / 輸入框連按 Enter」量測(全頁 loading 只擋滑鼠、不搶焦點,只測滑鼠雙擊會漏),間隔要短(5ms;80ms 時第 1 次常已完成、按鈕已隱藏,「沒重現」不等於有擋);請求數以**後端日誌**計數,不以前端解請求本體.`submitGuard` / `lockSave` 以受控 deferred 單元測試,真後端以只斷言時序無關不變式之 api 測試(`Promise.allSettled` 並行 2 次;至少 1 成功、被拒者只能是占位 key、資料終態;契約依專案:同一操作者 reject 不排隊／不同操作者序列化皆成功).
6. **元件已知缺陷(hover 殘留)**:WButtonCircle 以 `v-if` 換掉游標下之圖示後,tooltip 與 hover 狀態可能殘留(成因與修正見主處);專案依賴一律 `^2.5.24` 以上.**不得把含殘留提示框之畫面當標準圖、也不得寫成「可接受狀態」之註解**;現象、成因、判別、偵測守門與自寫元件之寫法以 skill[role-coder-for-test-e2e] §10〈提示框／hover 殘留〉為主處.
7. **自訂底色之按鈕一併給焦點色**:WButtonCircle 點擊後取得焦點,焦點外觀用 `backgroundColorFocus` / `iconColorFocus`(未給時為元件預設淡灰底 `rgb(230,230,230)`、深灰圖示);WButtonChip 無焦點外觀與這兩個屬性,不適用本條(已對 w-component-vue 2.5.81 核對,2026-11-30).只給一般與 hover 色之強色按鈕(如紅底儲存鈕)點擊後即變灰、圖示對比不足,看似停用——結果訊息框期間與標準圖都看得到.強色按鈕之焦點色取 hover 色、圖示取 hover 圖示色;白底 / 淡底按鈕落回預設灰底即比 hover 深一階,合乎元件「一般 → hover → 焦點」逐級加深之慣例,不必另給.檢查:以 Grep 工具於 `src/components` 搜 `<WButtonCircle`(顯示其後 12 行)中帶 `:backgroundColor` 為強色者,須同時帶 `:backgroundColorFocus` 與 `:iconColorFocus`.

檢查(以 Grep 工具搜,顯示行號;本機未必有 `rg`):`src/components` 內 `promiseUnlock` 之每顆有副作用按鈕,其 handler 不得有可執行之 `msg.pm.resolve()`、送出函式須經 `runSubmit`;`src` 內 `runSubmit\('` 列 key 全集;`src/components` 內 `vo\.pm = genPm\(\)`(顯示其前 6 行)每處之前須有了結段.

## 4. 狀態於 `mousedown` 即更新並傳給 slot 者:以 class 切換,不換掉游標下之元素

元件於 `mousedown` 就更新選取等狀態並傳給 slot(如 `selected`)時,宿主若以 `v-if`／`:key` 依該狀態換掉游標下之元素,按下之元素在放開前已被移出 DOM,收不到 `click`(使用端以 Chromium headless 探測:換上之新元素只收到 `mouseup`,整頁無 `click`)——掛在該處之 `@click`、依 `click` 開啟之彈窗皆不觸發,以 `mousedown`／`mouseup` 自行判定之點擊仍照常,故容易漏看.宿主模板改以 class 切換外觀(元素保持同一個);元件作者提供這類 slot 時於文件寫明此限制.游標下節點被移除之另一類後果(hover 殘留)見 §3 第 6 點.**典型錯誤形狀**:slot 內寫 `<b v-if="selected">…</b><i v-else>…</i>`,第一次點擊只完成選取,`@click` 沒有反應.

## 5. 以宿主給之 id 作響應式物件之鍵:一律加前綴

宿主給之 id(節點、框、列之編號)直接作 Vue 2 響應式一般物件之鍵(`this.$set(obj, id, …)`,或 `data` 內之表)時:`'_isVue'`、`'__ob__'` 使 `observe` 之特殊處置生效,`'__proto__'` 改寫原型,其後之鍵不再被追蹤(使用端回報);`'constructor'`、`'toString'` 等 `Object.prototype` 之成員名,於該鍵未寫入時讀得繼承之成員(真值,如 `({}).constructor`),被當成已有資料.鍵一律加前綴(`'f:' + id`);測試以這些 id 加一個普通 id 迴圈,鍵以實作之函式求(去前綴之變異才只在相撞之 id 轉紅),並斷言物件之原型仍為 `Object.prototype`.**典型錯誤形狀**:id 為 `constructor` 之項從未寫入,卻被判為已有資料而憑空多出一筆結果.
