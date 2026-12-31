---
name: role-coder-for-vue-ui
description: "撰寫、修改或審查 Vue 2(w-component-vue 系)UI 時使用:呼叫後端之非同步送出流程與 loading、送出鈕與 Enter 之防連發、promiseUnlock 按鈕、template 之 @event handler、確認框與訊息框等單例對話框、按鈕自訂底色、slot 依選取狀態換元素、以宿主給之 id 作響應式物件之鍵、監看物件屬性、去抖動之 input、隨滑鼠改變之值."
---

# Vue UI 程式規範

適用 Vue 2 與 `w-component-vue`.一般畫面規則另見 skill[role-coder-for-ui].

**不可違反**:

1. 有副作用之送出一律經 `$ui.runSubmit(key, fn, opt)`,同一操作之所有入口(按鈕、輸入框 Enter、快捷鍵)共用一個 key(§3).
2. `promiseUnlock` 按鈕之 handler **不自己** `msg.pm.resolve()`,把 `pm` 交給 `runSubmit` 釋放.只有不打 API 之按鈕才可在第一行 resolve;純查詢鈕見 §3.
3. `updateLoading(true)` 與 `updateLoading(false)` 一對一;只關自己開的(§1).
4. template 之 `@event` 寫 method 名或非 async 之箭頭函數,不寫 `async` 開頭之行內函數(§2).
5. 先 grep 專案既有寫法(`runSubmit`、`updateLoading`、`showCheckYes`)沿用,不每檔自創.看到不符本篇之既有寫法先提報,經同意後才改齊.

## 1. 非同步送出之統一寫法

順序:①清空舊錯誤 → ②同步檢查,不過就早退(尚未開 loading)→ ③開 loading → ④逐一呼叫 API,各自 catch 並以旗標短路 → ⑤成功才回傳值.可預期之錯誤顯示為欄位旁之紅字;成功與非預期例外之通知依專案既有作法(訊息框、toast 或 inline),用訊息框者(下例之 `showCheckYes`)開框前先關自己的 loading.

```js
submitXxx: function(opt = {}) {                    //opt.pm: 按鈕之 promiseUnlock 鎖, 其他入口不帶
    let vo = this
    let shown = false                              //本流程是否持有 loading
    let load = (b) => {
        if (shown !== b) { shown = b; vo.$ui.updateLoading(b) }
    }
    let core = async (unlockBtn) => {
        vo.aError = ''
        if (!isestr(vo.foo)) { vo.aError = vo.$t('...'); return }
        if (vo.bar === 0) { unlockBtn(); await vo.$dg.showCheckYes(vo.$t('...')); return } //未打 API 即開框: 先放開按鈕鎖
        load(true)
        let okA = false
        await vo.$fapi.doA(...)
            .then(() => { okA = true })
            .catch((err) => { console.log('doA', err); vo.aError = vo.$t('...') })
        if (!okA) return                           //由 finally 關 loading
        load(false)
        await vo.$dg.showCheckYes(vo.$t('saveSuccess'), { type: 'success' })
        return 'ok'
    }
    return vo.$ui.runSubmit('submitXxx', (unlockBtn) => {
        return core(unlockBtn)
            .catch((err) => {
                console.log('catch', err)
                load(false)
                return vo.$dg.showCheckYes(vo.$t('anUnexpectedErrorOccurred'), { type: 'error' })
            })
            .finally(() => load(false))
    }, opt)
}
```

- 同頁常有多個流程同時進行,`updateLoading` 宜為持有數(開加 1、關減 1、大於 0 即顯示),歸零時才呼叫 `releaseBtnLocks()`(§3).持有數須配合一對一,多關一次就會提早關掉別人的遮罩.
- 登入成功後轉址:不關 loading,先把 `shown` 設為 false 使 `finally` 不關,`runSubmit` 之第三個參數改給 `{ ...opt, hold: (r) => r === 'redir' }`(流程回傳 `'redir'` 時保持占位與按鈕鎖);其餘失敗路徑照常關.
- 檢查:Grep `updateLoading\((true|false)\)`,逐條路徑確認成對.兩者數量相等不代表成對.

## 2. template 之 `@event` handler

Vue 2 編譯器不認得 `async` 開頭之行內函數:`@click="async (msg) => {…}"` 編譯後只建立函數而不呼叫,不報錯也不警告;搭配 `promiseUnlock` 時按鈕會永久鎖住.要帶 v-for 或 slot 之變數時寫 `@click="(msg) => onClickX(msg, id)"`,async 寫在 method 內.

檢查:Grep `@\w+="async`(範圍 `src/`),命中即錯.

## 3. 送出之防連發

遮罩與訊息框不能當防護.遮罩只擋滑鼠,鍵盤 Enter 與空白鍵仍送到有焦點之按鈕或輸入框;`w-component-vue` 2.5.111 起 WDialog 開啟時會移走焦點,但從按下到移焦之間仍有空檔(框內沒有可聚焦元素時約 300ms),更舊之版本完全不移焦.

1. **按鈕**:有副作用之 WButtonChip、WButtonCircle 帶 `:promiseUnlock="true"`,handler 為 method,只寫 `vo.submitXxx({ pm: msg.pm })`.
2. **`runSubmit`**:核心為 `src/plugins/submitGuard.mjs`(純邏輯,可單元測試;新專案自已有之專案複製),由 `mUI` 匯出.
    - 同 key 進行中再觸發即略過,直到流程結束,含結果訊息框開啟期間;被略過者立即釋放自己的按鈕鎖.
    - 按鈕鎖於 loading 關閉時由 `releaseBtnLocks()` 釋放;重入由流程狀態擋,不靠按鈕鎖.
    - `fn` 收到 `unlockBtn`.未打 API 就開訊息框,或先開確認框者,於開框前呼叫;確認框起整段都包在 `runSubmit` 內.
    - 原生 `<button>` 無 `pm`,照樣經 `runSubmit`;`:disabled` 只作顯示.
    - 不套用:純查詢、前端 toggle、只把資料交回頁面而不打 API 之對話框按鈕.帶 `promiseUnlock` 之純查詢鈕不經 `runSubmit`,由自己之 handler 於查詢結束(含失敗)後 `msg.pm.resolve()`.
3. **單例對話框**(`show()` 回傳 promise 之共用元件):`show()` 開頭若前一個 `vo.pm` 仍在,先了結它,否則前一流程永久等待、其 key 永不釋放.結果框 `resolve()`,確認框 `reject('close')`,編輯對話框 `reject('close window')`.
4. **後端**:以「操作:操作者 id」原子占位(wsemi `cacheSt().setWithFree`,各專案 `server/lockSave.mjs`),同一操作者之同一操作處理中再送出即 reject 錯誤 key,**不排隊**(排隊之第 2 次會再寫一次).不同操作者仍由既有 mutex 序列化.前端自產新列 id 者,新列帶暫時欄位 `_isNew`,id 已存在即拒;使用者可改寫 id 之表,新列重用本次刪除之 id 時,送出前先轉為修改該列.
5. **驗證**:真瀏覽器中焦點在按鈕與輸入框時連按 Enter,間隔約 5ms(80ms 時第 1 次常已完成,量不到).請求數以後端日誌計.並行測試之斷言只用與時序無關者:至少 1 次成功、被拒者只能是占位之錯誤 key、資料終態正確.
6. **hover 殘留**:`w-component-vue` 須 `^2.5.24` 以上.不得把含殘留提示框之畫面當標準圖;判別與守門見 skill[role-coder-for-test-e2e] §10〈提示框／hover 殘留〉.
7. **強色底之 WButtonCircle 一併給焦點色**:`backgroundColorFocus` 取 hover 底色,`iconColorFocus` 取 hover 圖示色.未給時聚焦會變預設淡灰底、深灰圖示,看似停用(2.5.111 起只在鍵盤聚焦時,先前之版本滑鼠點擊後亦然).白底或淡底按鈕不必給;WButtonChip 無此屬性.
8. **Enter 之觸發時點不同**:原生 `<button>` 於按下時觸發,WButtonCircle、WButtonChip 於放開時觸發.前者之處理把焦點移到後者(關閉面板後焦點交回開啟鈕)時,同一次 Enter 又觸發後者而立即重開;空白鍵與滑鼠看不出.兩端用同類按鈕,並以真鍵盤按 Enter 驗(實測).

檢查:Grep `promiseUnlock` 之每顆有副作用按鈕,handler 內沒有 `msg.pm.resolve()`、送出函數經 `runSubmit`;Grep `vo\.pm = genPm\(\)`,每處之前都有了結前一個等待者.

## 4. 依 slot 狀態改變外觀:切 class,不換元素

元件在 `mousedown` 就更新並傳給 slot 之狀態(如 `selected`),不可用 `v-if`、`v-else` 或 `:key` 依它替換游標下之元素:被按下之元素在放開前已消失,收不到 `click`,第一次點擊只完成選取.保持同一個元素,以 class 切換.自己做這類元件時,在文件寫明此限制.

## 5. 以宿主給之 id 作響應式物件之鍵:加前綴

鍵寫成 `'f:' + id`.未加前綴時 id 為 `constructor`、`toString` 會讀到原型成員而被當成已有資料,`__proto__`、`__ob__`、`_isVue` 會破壞 Vue 2 之響應式.`v-for` 之 `:key` 亦同:Vue 2 以一般物件作 key 表,id 為 `constructor`、`toString` 時報假的 `Duplicate keys`,整批更換清單時可能拋錯(後者由讀 Vue 2.7 原始碼推得,未實跑).測試以這些 id 各跑一次.

元件內之 SVG 定義(`<marker>`、`<clipPath>`、`<pattern>`、漸層、濾鏡)以 `url(#id)` 引用者,id 另加實例之區分(如 `_uid`):引用取整頁第一個同 id 之元素,該元素所在之元件為 `display: none` 時,同頁其他實例之箭頭、裁切隨之失效(無頭 Chromium 實測;被移除者改取下一個,不受影響).jsdom 看不出,須同頁放兩個實例、隱藏第一個,以真瀏覽器量像素.

## 6. 監看物件屬性、延後更新、`$emit` 之後與高頻改變之值

Vue 2.7 實測:

1. **父層在模板內寫物件或陣列字面值(`:opt="{ a: 1 }"`)者,每次重繪都是新參照**,`watch` 每次都觸發:以內容比對決定是否更新,不以參照不同即重建.改用內容比對時,①交給比對之設定內不得有每次新建之函數(改模組層之固定參考),否則永遠判為不同;②元件補值而新建之設定須為深複本,與使用端共用內層者,使用端就地改動後新舊內容相等而不更新.
2. **以 debounce 延後更新者,遇父層頻繁重繪會永不執行**(每 30 毫秒重繪、延後 100 毫秒,1 秒內執行 0 次):已排定者不重新計時,執行時才讀最新值.測試含「父層持續重繪,而值只改一次」一案.
3. **`$emit` 返回時,元件可能已被父層之處理函數銷毀**,其後之步驟(建立引擎、掛監聽)先判是否已銷毀.父層呼叫 `$destroy()` 者返回時已銷毀;以 `v-if` 移除者返回時**尚未**銷毀,到下次更新才銷毀,故非同步完成後還要再判一次.兩種各測一案.掛載後立即被移除者,等待 `$refs` 之輪詢永遠等不到而空等至次數用盡(等 `$el` 者看不出):以「已移除」為結束條件之一,測試以整棵元件樹未清除之計時器為 0 判定,才看得到子元件之同類缺陷(使用端回報).
4. **以 `deep: true` 監看使用端給之物件,而其某鍵讀取即拋錯時,同一頁之全部 Vue 元件自此不再更新**:錯誤於更新佇列執行中拋出,佇列之旗標不復原,只留一則錯誤訊息.改於計算屬性內逐鍵複製(讀取拋錯之鍵視為未給),監看該副本.測試之輸入須含**未凍結**者:凍結之物件不被走訪,只以它測試時全綠.
5. **元件內有去抖動之 `input` 者,不在 `beforeDestroy`、`deactivated` 補送尾端**:以 `:key` 切換而綁定為 `v-model="drafts[id]"` 時,父層之 `id` 已是新的,補送之舊內容會寫進另一筆.改於引起切換、關閉、存檔之使用者操作當下送出(`window` 捕獲階段之 `pointerdown`、`click` 與快捷鍵之 `keydown`),銷毀或停用時取消;由程式切換者,父層先呼叫元件之送出方法.測試含「打字後立即切到另一筆」,兩筆之內容都要斷言.
6. **隨滑鼠、捲動、動畫連續改變之值(如座標面板),不由節點多之元件之模板讀取**:每變一次整個元件重繪一次,只驗文字正確之測試看不出.改由只含該值之小元件讀取,主元件就地改該物件之屬性(整個換成新物件時主元件照樣重繪),或直接寫 DOM.**直接寫之樣式鍵不可同時在該元素之 `:style` 內取自響應式資料**:Vue 2.7.16 每次重繪都寫入 `:style` 之全部鍵(不與前次比較),拖曳途中因別的設定改變而重繪,寬高即被蓋回起手時之值;改由方法讀取當下之非響應式值,或自 `:style` 拿掉該鍵,驗收含「按住不動時改一個無關設定」.驗法:把 `vm._render` 包一層計次,操作期間須為 0,並以改一個標題作對照.
7. **雙向同步數值之元件(地圖位姿、滑桿、捲動位置)**,測試含「父層取位、轉字串或換成新陣列後再寫回」與「父層延後寫回舊值」兩案,斷言放手後值不再變動;不以放大容差解決(使用端回報:改前每次拖曳後持續移動不止).
8. **計算屬性與模板之迴圈內,不逐項讀取另一個計算屬性或響應式陣列**:Vue 2 每讀一次即重新登記其全部相依,耗時隨筆數平方成長(1000 筆登記 200 萬次,於迴圈外先取出者 4 千次).迴圈外先取為區域變數,只作對照用之陣列以 `Object.freeze` 存放.驗法:包住 `Dep.prototype.depend` 計次,不量時間.
9. **數個 watcher 各自觸發同一個昂貴動作(銷毀重建圖表、地圖、編輯器)者**,改為各自累加 `data` 內之一個計數,由列於它們**之後**之 watcher 執行:同一批之多項變更只做一次且仍於該批內完成,執行途中又變更者會再做一次;列於其前者同一批會做兩次.以旗標略過重複觸發、到動作做完才清旗標者,會漏掉執行途中之變更.
10. **拖曳、縮放按住期間,父層可能換入新資料而元件以 `:key` 沿用,手勢續行**:放開時寫回之座標若相對於某個容器(層、父節點),開始時記下容器,放開時再比對,不同即取消.元件是否沿用取決於它落在哪個列表,只試一種換法會誤以為已自動取消,測試須列舉換法(使用端回報:8 種換層中 4 種寫錯座標).
11. **離開元件即送出者(編輯器、行內編輯),以焦點判定,不看滑鼠位置**:監聽 `focusout`、`focusin`,以滑鼠進出判定者,鍵盤移走焦點時漏送.①按在元件內不可聚焦處(工具列空白、選色面板)也會失焦:`mousedown` 時記下按在元件內,於 `mouseup` 或焦點回到元件內時清除;不以計時器清除,主執行緒忙碌時會漏送.②送出延後至 `$nextTick`,先判是否已銷毀或已移出頁面:移除元件時瀏覽器先使其失焦才執行 `beforeDestroy`,當下送出會依父層已切換之綁定寫進另一筆.③測試含鍵盤離開、直接點入另一個編輯器(兩者各送一次)、點存檔鈕(其 `click` 讀得到剛輸入之值)、點入再點出(不送).
12. **包裝文字編輯引擎者,由父層設入內容後清除引擎之復原紀錄**:引擎常把設入之內容也記為可復原之一步(Quill 2 預設如此),剛開啟即按復原會清空內容,換成另一筆後按復原會換回前一筆,離開時即存進錯的一筆.設入內容亦不可取得焦點(父層更新時會打斷使用者在他處之輸入).測試含「剛開啟即按復原」與「換成另一筆後按復原再離開」.
13. **計算屬性讀取第三方引擎之即時狀態(如地圖換算座標)者**:該值不是響應式,相依未變時不重算,以引擎事件遞增 `data` 內之一個計數觸發.引擎動畫途中重算者,讀到的是途中之狀態而不是相依所述之狀態:先判引擎是否已到達該狀態,未到達者用替代算法,到達後再讀.測試含「只改引擎狀態而相依不變」與「動畫途中」兩案.
14. **非同步建立之第三方實例(編輯器、圖表、地圖)不放入 `data`**:Vue 2 會把其整個內部轉為響應式,操作變慢(編輯器連續插入 200 字,實測耗時為不放入者之 2.3 倍).於 `created` 設為一般屬性,銷毀時設回 `null`,間接持有者(去抖動函數、事件物件)一併清除.驗法:以 `WeakRef` 持有實例,銷毀並強制回收後應取不到.

## 7. 傳給子元件之屬性與事件:以已安裝版本核對

Vue 2 對模板所傳而子元件沒有之屬性名、事件名不報錯也不警告,只是沒有作用:元件庫把圖示之屬性由 `path` 改名為 `icon` 後,某元件之 7 個按鈕全部沒有畫面而測試照綠(實例).

- 新增或改用子元件,以及 `w-component-vue` 升版後,逐一核對 `node_modules/<套件>/src/components/<元件>.vue` 之 `props` 與所發出之事件.
- 事件另核對內容之欄位:名稱不變而欄位已移除者,處理函數讀到 `undefined`(如 `WPanelScrolly` 之捲動位置 `r` 在 `change-infor` 而不在 `scroll`).
- 判斷父層是否監聽某事件,不可只看 `$listeners.<事件名>`:以 `.passive`、`.once`、`.capture` 監聽者,鍵前加 `&`、`~`、`!`(並用時依 `&~!` 之序),漏認者把已處理當成沒人處理.比對前先去掉前綴(`key.replace(/^&?~?!?/, '')`).
- 圖示、按鈕是否有畫面,以真瀏覽器量其尺寸大於 0,不以元素存在判斷.
