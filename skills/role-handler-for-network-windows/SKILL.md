---
name: role-handler-for-network-windows
description: "Windows 上網路慢、連線逾時、下載或 npm 安裝卡住、同一請求時快時慢、錯誤訊息之位址為 IPv6(含冒號)、已設 IPv4 優先而瀏覽器仍慢,或大量連線時間歇出現 EADDRINUSE、ENOBUFS、ERR_ADDRESS_IN_USE,要查或放大臨時埠(動態埠)範圍時使用:先量測,再請使用者改設定並回驗."
---

# role-handler-for-network-windows — Windows 網路連線之盤查

收兩型,先依症狀選:

| 症狀 | 型 |
|---|---|
| 慢、逾時、時快時慢,錯誤位址為 IPv6 | Windows 預設 IPv6 優先,而該網路之 IPv6 較慢(常見於手機行動網路分享):§1～§3 |
| 大量連線時間歇出現 `EADDRINUSE`(連出時)、`ENOBUFS`、`EADDRNOTAVAIL`、瀏覽器之 `ERR_ADDRESS_IN_USE` | 臨時埠用完:§4 |

## 必守

1. **先量再下結論**.只有 §1 量出「IPv6 慢或不通、IPv4 正常」才走 §2,只有 §4 判別成立才放大臨時埠;其他結果查別的成因(DNS、代理、對方服務、本機負載).
2. **在出問題之那台量**.使用者以遠端桌面連進 VM 時,VM 與他面前之電腦是兩個網路.
3. **量使用者實際用的程式**.Chrome 不依系統之 IPv4 優先設定,`curl` 與 node 正常不代表瀏覽器正常.
4. **agent 不執行 `netsh … set` 或 `add`,不提權**;把指令全文交給使用者以系統管理員 cmd 執行.
5. **不叫使用者關閉 IPv6**(網卡或登錄檔 `DisabledComponents` 皆同).唯一例外見 §3.
6. 使用者執行後要回驗(§2、§4);IPv6 型沒量過使用者之瀏覽器,不說「已解決」.

## 1. IPv6 較慢:盤查(皆唯讀)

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

## 4. 臨時埠用完

每條連出之 TCP 連線占一個本機臨時埠,關閉後仍占用數分鐘(`TIME_WAIT`).Windows 預設範圍為 49152～65535,共 16,384 個,全機程式共用;並行測試、負載試驗、爬蟲、代理等短時間建立大量短連線者會把它用完,其他無關之程式也跟著連不出去.

**1) 判別**(皆唯讀,Git Bash)

```bash
# 事件紀錄
MSYS_NO_PATHCONV=1 wevtutil qe System "/q:*[System[Provider[@Name='Tcpip'] and (EventID=4227 or EventID=4231 or EventID=4266)]]" /c:10 /rd:true /f:text
# 目前範圍
netsh int ipv4 show dynamicport tcp
# 各狀態之連線數、範圍內已用之埠數(49152 改為上一列所示之起始埠)、TIME_WAIT 集中於哪個對方埠
netstat -ano | awk '$(1)=="TCP"{s[$(4)]++; n=split($(2),a,":"); if($(4)!="LISTENING")p[a[n]]=1; m=split($(3),b,":"); if($(4)=="TIME_WAIT")r[b[m]]++} END{for(k in s)print k,s[k]; for(k in p)if(k+0>=49152)c++; print "used",c+0; for(k in r)if(r[k]>50)print "remote port",k,r[k]}'
```

| 所見 | 判讀 |
|---|---|
| 事件 4231(TCP)、4266(UDP),時間與錯誤相符 | 臨時埠已用完,是這一型 |
| 事件 4227 | 重用到尚未釋放之同一端點,表示臨時埠周轉過快;與 4231 同期出現者屬這一型 |
| 沒有上列事件,只是 `TIME_WAIT` 很多 | 不足以判定;錯誤當下已用之埠數接近範圍總數才算 |
| `EADDRINUSE` 只出現在固定埠之 `listen` | 不是這一型,查誰占用該埠 |

`TIME_WAIT` 之 PID 一律為 0,看不出是誰建立;由對方埠回推是哪個服務之用戶端.

**2) 處置:先減量,再放大**

- 減量:HTTP 用戶端重用連線(keep-alive、共用同一 agent),降低並行份數,不為每個請求新建連線.微軟文件明載放大範圍只是暫時作法,仍要找出用量最大者.
- 放大:起始埠取「高於本機所有寫死之監聽埠」且低於 49152.落在範圍內之固定埠會先被別的連線取走,服務啟動時得 `EADDRINUSE`.查固定埠時除現在監聽者外,也搜專案設定與測試,含以 49152 為前提之挑埠算法.限制:起始埠 ≥ 1025,數目 ≥ 255,終點不超過 65535.
- 例(起始 30000,共 35,535 個),請使用者以「以系統管理員身分執行」之命令提示字元貼上;UDP 另計,未用完者不改:

```bat
netsh int ipv4 set dynamicport tcp start=30000 num=35535
netsh int ipv6 set dynamicport tcp start=30000 num=35535
```

立即生效,不需重開機,重開機後仍在.此後固定埠一律低於新之起始埠.

**3) 回驗**

1. `netsh int ipv4 show dynamicport protocol=tcp store=active` 與 `store=persistent`,ipv6 同,四者皆為新值.
2. 配發沿原本位置往上走,到頂才繞回新起點:剛改完之新連線仍 ≥ 49152 是正常的.要確認真的用到新範圍,連續取埠至繞回:

```bash
node -e "const n=require('net');const one=()=>new Promise((r,j)=>{const s=n.createServer().on('error',j).listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p))})});(async()=>{for(let i=1;i<=40000;i++){const p=await one();if(p<49152){console.log('ok',i,p);return}}console.log('no')})()"
```

3. 重跑原本出錯之動作,事件紀錄不再新增 4231.

**還原**:同上兩列,改為 `start=49152 num=16384`.

**4) 相關情形**

- 固定埠綁定得 `EACCES`(10013)而無人占用:該埠落在系統保留區段,以 `netsh int ipv4 show excludedportrange protocol=tcp` 查;裝有 Hyper-V、WSL2、Docker 者常見,區段可能於重開機後改變(社群回報).固定埠改用低於臨時埠起點者.
- 該機為已加入網域之 Hyper-V 主機:微軟文件(Windows Server 2012)載範圍改離預設可能使 `vmms` 註冊服務主體名稱失敗(事件 14050).改前告知使用者,改後查該事件.
