# 依時區與「現在」之測試

SKILL.md §12 之細則(Node v24～26、Windows 實測).

1. **多時區以 node 子行程之 `env.TZ` 指定,並斷言偏移已生效**:Git Bash 之 `TZ=<區>/<城> node …` 傳不到 node(每次都在本機時區而全綠;skill[role-handler-for-command-windows] §2.3);時區名打錯時 node 靜默當 UTC,故斷言所用時刻取偏移不為 0 者.被測碼在瀏覽器端執行者另以 Playwright 之 `timezoneId` 指定,並在頁內斷言.
2. 時刻含一般日午夜前後,與夏令期間午夜後 1 小時內者(固定用冬令偏移會算成前一日,只取春季轉換日則驗不出);`getTimezoneOffset()` 為 0 之時刻(如 `Atlantic/Azores` 之夏令)不得被 `if (!offset)` 當作未設定.
3. **被測流程含跨行程鎖時,假時鐘不改 `Date.now`**:鎖以它判殘留,改了則活鎖被當殘留或永不過期.以 `Proxy` 包 `Date` 只改無引數建構與 `Date()`(以自訂類別整個換掉會使 `Date()` 拋錯、既有實例 `instanceof` 失效);被測碼經 `Date.now` 取日者則一併假化,並讓鎖用注入之時鐘.
4. 「同一次執行只取一次現在」以流程中途把假時鐘推過午夜驗;規格指定由某函式取今日者,另以替身斷言確實呼叫它(自寫之等價實作以輸出分不出).
5. `mock.timers.enable({ apis: ['Date'], now })` 拒收負數與 `NaN`,`setTime` 不收 `Date` 實例;需 1970 年前之時刻者以 `Date` 實例給 `now`,其後用 `tick`.
6. **夾具含牆上時刻文字**(如 `resets 11pm (Asia/Taipei)`)而被測物取真實時鐘者,每天固定時段會轉紅(時刻剛過、恰為現在、跨日)而與改動無關:時刻由 `Date.now()` 推算(如 2～3 小時後之整點),或換掉時鐘.
