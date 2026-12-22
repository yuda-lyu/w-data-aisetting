---
name: role-handler-for-network-windows
description: "Windows 上網路慢、連線逾時、下載或 npm 安裝卡住、同一請求時快時慢、錯誤訊息之位址為 IPv6(含冒號),或已設 IPv4 優先而瀏覽器仍慢時使用:先量測 IPv4 與 IPv6 兩條路徑,再請使用者改設定並回驗."
---

# role-handler-for-network-windows — Windows 網路連線之盤查

目前只收一型:Windows 預設 IPv6 優先,而該網路之 IPv6 較慢(常見於手機行動網路分享).

## 必守

1. **先量再下結論**.只有 §1 量出「IPv6 慢或不通、IPv4 正常」才走 §2;其他結果查別的成因(DNS、代理、對方服務、本機負載).
2. **在出問題之那台量**.使用者以遠端桌面連進 VM 時,VM 與他面前之電腦是兩個網路.
3. **量使用者實際用的程式**.Chrome 不依系統之 IPv4 優先設定,`curl` 與 node 正常不代表瀏覽器正常.
4. **agent 不執行 `netsh … set` 或 `add`,不提權**;把指令全文交給使用者以系統管理員 cmd 執行.
5. **不叫使用者關閉 IPv6**(網卡或登錄檔 `DisabledComponents` 皆同).唯一例外見 §3.
6. 使用者執行後要回驗(§2);沒量過使用者之瀏覽器,不說「已解決」.

## 1. 盤查(皆唯讀)

**1) 有無公網 IPv6**

```bash
node -e "for (const [n, a] of Object.entries(require('os').networkInterfaces())) for (const x of a) if (!x.internal) console.log(n, x.family, x.address)"
```

沒有 `2` 或 `3` 開頭之 IPv6 位址(只有 `fe80:`、`fd…`)即不是這一型.

**2) 比對兩條路徑**:連線時間與固定大小下載之速度都要量,各 2～3 次.

```bash
curl -4 -s -o /dev/null --max-time 15 -w "connect=%{time_connect} total=%{time_total} ip=%{remote_ip} code=%{http_code}\n" https://<出問題之主機>/
curl -4 -s -o /dev/null --max-time 25 -w "total=%{time_total} speed=%{speed_download}B/s ip=%{remote_ip}\n" "https://speed.cloudflare.com/__down?bytes=2000000"
# 再以 -6 各跑一次
```

| `-6` 之結果 | 判讀 |
|---|---|
| 連線時間為 `-4` 之數倍,或逾時(離開碼 28),或連不上(7) | 是這一型 |
| 連線時間相近,但下載速度差約十倍 | 是這一型;只看連線時間會漏掉 |
| 離開碼 6,`ip=` 空白 | 查不到 IPv6 位址,不是這一型 |
| 都相近 | 不是這一型 |

再以 2～3 家不同業者之網站各量一次:只有一家慢是該服務之問題,不走 §2.

**3) 讀優先順序**:`netsh interface ipv6 show prefixpolicies`.`::ffff:0:0/96` 之數字小於 `::/0`(預設 35 對 40)為 IPv6 優先,大於則已是 IPv4 優先.

**4) 分辨路由器內外**(選用):`ping -6 -n 5 -l 1400 <路由器之 IPv6 位址>` 正常,而 `tracert -6 -d -h 6 <主機之 IPv6 位址>` 過了路由器即全部逾時,問題在業者端.`fe80::` 位址須帶介面索引(如 `fe80::1%12`).Git Bash 內前置 `MSYS_NO_PATHCONV=1`.

## 2. 處置:請使用者改為 IPv4 優先

附上量測結果與下列全文,請使用者以「以系統管理員身分執行」之命令提示字元貼上.**九行要一起給**:只設第一行,其他預設列可能消失(社群回報).

```bat
netsh interface ipv6 set prefixpolicy ::ffff:0:0/96 45 4
netsh interface ipv6 add prefixpolicy ::1/128 50 0
netsh interface ipv6 add prefixpolicy ::/0 40 1
netsh interface ipv6 add prefixpolicy 2002::/16 30 2
netsh interface ipv6 add prefixpolicy 2001::/32 5 5
netsh interface ipv6 add prefixpolicy fc00::/7 3 13
netsh interface ipv6 add prefixpolicy fec0::/10 1 11
netsh interface ipv6 add prefixpolicy 3ffe::/16 1 12
netsh interface ipv6 add prefixpolicy ::/96 1 3
```

對之後新建之連線生效,重開機後仍在;IPv6 仍可用.某列回報已存在可略過,以回驗為準.

**回驗**

1. `show prefixpolicies` 有九列,`::ffff:0:0/96` 為 45、`::/0` 為 40.全部回「需要提升的權限」表示不是以系統管理員執行.
2. `curl` 不帶 `-4`、`-6` 時 `ip=` 為 IPv4.
3. 重跑原本慢的動作,與改前比對.
4. 使用者用瀏覽器者:請他看開發人員工具網路面板之 Remote Address 是否仍為 IPv6;或以 `w-playwright` 之 `launchChromium({ headless: true, channel: 'chrome' })` 載入該網址,由 CDP `Network.responseReceived` 之 `remoteIPAddress` 判定(啟動與回收依 skill[role-handler-for-command-windows] §5;不得啟動安裝版瀏覽器時用前者).

**切回 IPv6 優先**(使用者要求,或換到 IPv6 正常之網路):`netsh interface ipv6 set prefixpolicy ::ffff:0:0/96 35 4`,同樣由使用者執行.

## 3. 已是 IPv4 優先,Chrome 仍慢

- Chrome 自己排序位址,先試 IPv6,約 300 毫秒內連上就用,不管之後傳輸多慢.目前沒有已驗證之瀏覽器開關可改(`--disable-features=HappyEyeballsV3`、`AsyncDns` 皆無效,使用端實測).
- 根因在 IPv6 線路:建議重開路由器與數據機、檢查路由器之韌體與 IPv6 設定,並附速度比對向業者報修.
- **最後手段**:系統已 IPv4 優先、瀏覽器實測仍走 IPv6 且慢、業者短期修不好,三者都成立時,才可告知「在路由器關閉 IPv6」是使用者可自行決定之選項,並說明只有 IPv6 之服務會連不上、同一路由器下之其他裝置也受影響.agent 不建議採用,也不代為操作.
