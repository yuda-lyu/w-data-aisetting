---
name: role-handler-for-network-windows
description: Windows 上網路連線問題之盤查與處置，現收「IPv6 優先而 IPv6 路徑慢」一型：本機有公網 IPv6 時，Windows 預設先試 IPv6，某些網路（使用端回報：經手機行動網路上網者）IPv6 路徑明顯較慢，使 npm 安裝、git、fetch／curl、外部 API 呼叫時快時慢、首次連線卡住或逾時；另含「系統已 IPv4 優先而 Chrome 仍走 IPv6」（Chrome 不依系統之位址選取表）與「IPv6 交握正常而傳輸極慢」之判讀。內容：三步唯讀盤查（本機有無公網 IPv6、以 curl -4／-6 比對兩條路徑含固定大小下載之吞吐、讀優先順序表 netsh interface ipv6 show prefixpolicies）與判讀；處置為請使用者以系統管理員 cmd 執行之 IPv4 優先指令全文（agent 不提權、不代執行、不叫使用者關閉 IPv6；三條件皆成立時「在路由器關閉 IPv6」為使用者自決之最後手段）；回驗含瀏覽器實測；切回 IPv6 優先之指令。觸發條件：Windows 上盤查網路慢、連線逾時、下載或安裝卡住、同一請求時快時慢，或錯誤訊息中之連線位址為 IPv6（含冒號者，如 [2606:…]:443），或已設 IPv4 優先而使用者之瀏覽器仍慢——先調用本技能，照步驟量測後才下結論或請使用者改設定。
---

# role-handler-for-network-windows — Windows 網路連線之盤查

## 0. 一分鐘看懂

| 項目 | 內容 |
|---|---|
| 現收之問題型 | IPv6 優先而 IPv6 路徑慢(§1);含「系統已 IPv4 優先而 Chrome 仍走 IPv6」(§1,§3.1) |
| 盤查 | 三步皆唯讀、不需系統管理員(§2):本機有無公網 IPv6 → `curl -4`／`curl -6` 比對(含固定大小下載之吞吐、多家站點) → 讀優先順序表 |
| 處置 | 請使用者以「系統管理員」cmd 執行 IPv4 優先之指令(§3);agent 不提權、不代執行;已生效而瀏覽器仍慢者見 §3.1 |
| 回驗 | 優先順序表、curl 與 node 之位址族、瀏覽器實際連線之位址族(§4) |
| 切回 | 一行指令(§5) |

**先量再下結論**:網路慢之成因很多(DNS、代理、對方服務、本機負載),只有 §2 之比對指出「IPv6 慢、IPv4 正常」時才走 §3;不憑症狀直接請使用者改設定.**量測對象須是使用者實際操作之程式**:使用者以瀏覽器操作者,不以 curl 或 node 之結果代表瀏覽器(§1,§4).

## 1. 問題型:IPv6 優先而 IPv6 路徑慢

- Windows 依位址選取原則表(prefix policy;RFC 6724 之目的位址排序)決定同一主機有 IPv4 與 IPv6 位址時先試哪一個;預設表之 `::/0`(一般 IPv6)優先順序 40 高於 `::ffff:0:0/96`(IPv4 對應位址)35,即 **IPv6 優先**.
- 本機有公網 IPv6,而該網路之 IPv6 路徑較慢時,凡先試 IPv6 之程式都受影響.使用端回報:經手機行動網路(含手機分享)上網之環境常見,改為 IPv4 優先後恢復.
- 症狀:npm 安裝、git clone／fetch、`fetch`／`curl`、外部 API 呼叫時快時慢,首次連線卡數秒至數十秒或逾時(`ETIMEDOUT`、`ECONNRESET`、`UND_ERR_CONNECT_TIMEOUT` 等);錯誤訊息中之位址含冒號(IPv6).
- 遠端桌面連入之機器(VM、遠端主機)與使用者面前之電腦各有網路:在出問題之那台量,不以另一台之結果代表.
- **§3 之處置只改善經系統解析(`getaddrinfo`)之程式(curl、node、npm、git 等),不及於 Chrome**(使用端以系統安裝之 Chrome 159 實測並錄 netlog;本技能未重現、未讀 Chromium 原始碼;Edge 同為 Chromium 系、Firefox 自有邏輯,皆未測):系統層已 IPv4 優先(表為 45 對 40,`curl` 與 node 皆走 IPv4)時,Chrome 之每個連線工作首連仍先試 IPv6 位址,約 300 ms 內未交握才另試 IPv4;位址由 Chrome 自身之解析器排序,不經 Windows 之位址選取表.
- **IPv6 路徑可為「交握正常、傳輸極慢」**(使用端一例:IPv6 之 `connect` 與 IPv4 相近,2 MB 下載約 0.12～0.27 MB/s 對 IPv4 之 2.7～4.3 MB/s):瀏覽器之首連只看交握是否於約 300 ms 內完成(推論,未讀原始碼),IPv6 交握成功即採用,不看其後之傳輸速度;只量連線與 TLS 時間會判成「無差異」(見 §2 Step 2 之吞吐比對).瀏覽器層目前無已驗證之「IPv4 優先」開關:`--disable-features=HappyEyeballsV3`、`--disable-features=AsyncDns` 或兩者並用,首連仍以 IPv6 為主(使用端實測).

## 2. 盤查(皆唯讀)

### Step 1 本機有無公網 IPv6

```bash
node -e "for (const [n, a] of Object.entries(require('os').networkInterfaces())) for (const x of a) if (!x.internal) console.log(n, x.family, x.address)"
```

- IPv6 位址只有 `fe80:` 開頭(本機連結)或 `fd` 開頭(唯一本地位址,如 VPN 之內部位址)者:**無公網 IPv6**,連外不會走 IPv6,不是本問題型.
- 有 `2`、`3` 開頭之 IPv6 位址(全球單播)者:續 Step 2.
- 以 node 讀而不用 `ipconfig`:`ipconfig` 之輸出為主控台字碼頁之中文,在 Git Bash 可能亂碼.

### Step 1b 區分路由器內外(選用;Step 2 已見 IPv6 慢時再做)

```bash
tracert -6 -d -h 6 <出問題主機之 IPv6 位址>
ping -6 -n 5 -l 1400 <路由器之 IPv6 全球位址>
```

- `<出問題主機之 IPv6 位址>` 取 Step 2 之 `-6` 結果中 `ip=` 之值;路由器之 IPv6 位址自 `ipconfig` 之「預設閘道」取(連結本機位址 `fe80::…` 須帶 `%<介面索引>`,如 `fe80::1%12`;使用端實測不帶時無回應).
- 到路由器之 1400 位元組 ping 無遺失且延遲低(使用端一例:0% 遺失、3～5 ms),而自路由器之後 `tracert` 全逾時,即問題在路由器之外(業者端或其上游),不在本機與區網.
- Git Bash 內以 `MSYS_NO_PATHCONV=1` 前置;輸出為中文字碼頁,以 node 之 `TextDecoder('big5')` 解碼(寫法見 skill[role-handler-for-command-windows] §7.1).指令之旗標以對 `::1` 之迴路實跑確認接受.

### Step 2 比對兩條路徑

```bash
curl -4 -s -o /dev/null --max-time 15 -w "connect=%{time_connect}s total=%{time_total}s ip=%{remote_ip} code=%{http_code}\n" https://<出問題之主機>/
curl -6 -s -o /dev/null --max-time 15 -w "connect=%{time_connect}s total=%{time_total}s ip=%{remote_ip} code=%{http_code}\n" https://<出問題之主機>/
```

再各量一次固定大小之下載,比對吞吐(交握正常而傳輸慢者,上列之 `connect`／`total` 看不出,小回應尤然):

```bash
curl -4 -s -o /dev/null --max-time 25 -w "ttfb=%{time_starttransfer} total=%{time_total} speed=%{speed_download}B/s ip=%{remote_ip}\n" "https://speed.cloudflare.com/__down?bytes=2000000"
curl -6 -s -o /dev/null --max-time 25 -w "ttfb=%{time_starttransfer} total=%{time_total} speed=%{speed_download}B/s ip=%{remote_ip}\n" "https://speed.cloudflare.com/__down?bytes=2000000"
```

| `-6` 之結果 | 判讀 |
|---|---|
| `connect`／`total` 為 `-4` 之數倍,或逾時(離開碼 28) | IPv6 路徑慢:本問題型,續 Step 3 |
| `connect` 與 `-4` 相近,而 `speed` 差約一個數量級以上 | IPv6 路徑傳輸差(交握正常、傳輸慢):同屬本問題型;Chrome 不因 §3 改走 IPv4(§1),續 Step 3,並做 §4 第 4 點之瀏覽器實測 |
| 離開碼 6、`code=000`、`ip=` 空白 | 本機查不到該主機之 IPv6 位址(實測:無公網 IPv6 之機器即如此):不是本問題型 |
| 離開碼 7(連不上)而 `-4` 正常 | IPv6 路徑不通:同屬本問題型(先試 IPv6 之程式可能等待後才改試 IPv4) |
| 與 `-4` 相近 | 不是本問題型,查其他成因 |

- 各量 2～3 次再判讀(首次含 DNS 查詢與 TLS 交握);`<出問題之主機>` 用症狀中實際連線之主機(如 npm 之 registry).
- **以 2～3 家不同業者之站點比對**(如 Google、Cloudflare、Facebook 各量 `-4`／`-6`):各家 `-6` 皆慢才是整條 IPv6 路徑之問題;只有單一服務慢者,歸因於該服務,不走 §3.
- Git Bash 之 `curl` 與 Windows 內建之 `curl.exe` 皆可.
- 吞吐比對之下載網址與 `-w` 變數取自使用端之實測;本技能只以本機檔案確認 `-w` 變數可被 curl 8.18 接受,未對該網址連線.

### Step 3 讀優先順序表

```bash
netsh interface ipv6 show prefixpolicies
```

- 看 `::ffff:0:0/96` 與 `::/0` 兩列之第一欄(優先順序):前者 **小於** 後者(預設 35 對 40)為 IPv6 優先;前者 **大於** 後者(§3 之 45 對 40)為 IPv4 優先.
- 標題列之中文可能亂碼,判讀只看數字與首碼兩欄.
- `store=persistent` 可讀重開機後仍生效之設定;不帶時讀目前生效之表.
- node 程式先試之位址族:`node -e "require('dns').lookup('<主機>', { all: true }, (e, a) => console.log(e ? e.code : a.map((x) => x.family).join(',')))"`;node 之 `dns.lookup` 預設依系統回傳之順序,開頭為 `6` 而 Step 2 之 `-6` 慢者即本問題型.

## 3. 處置:請使用者切換為 IPv4 優先

- **agent 不代執行**:須系統管理員權限,屬使用者之機器層設定;agent 不提權(不用 `runas`、`Start-Process -Verb RunAs` 等),不叫使用者「關閉 IPv6」(只有 IPv6 之服務會連不上;唯一之例外是 §3.1 之最後手段,由使用者自決,agent 仍不建議).
- 本節之處置只改變經系統解析之程式(§1);使用者以 Chrome 操作者,執行後仍須 §4 第 4 點之瀏覽器實測,不以 curl 與 node 之結果宣告已解決.
- 回覆使用者時附 Step 2、3 之量測結果與下列指令全文,說明以「以系統管理員身分執行」之命令提示字元(cmd)貼上執行:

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

- 第一行把 IPv4 對應位址之優先順序由 35 提高為 45(高於一般 IPv6 之 40);其餘 8 行為原則表之其他預設列(使用端提供之指令;表內已有者可能回報已存在,以 §4 之回驗為準).
- 生效範圍:整台、之後新建之連線;`set`、`add` 之 `store` 預設為 `persistent`(指令說明載「變更將會持續(預設值)」),重開機後仍有效.
- 只改位址之選用順序:IPv6 仍可用,只有 IPv6 位址之主機照常連.

### 3.1 prefix policy 已生效,而瀏覽器仍慢

- **判讀**:§4 第 1、2 點通過(表為 45 對 40,`curl` 與 node 走 IPv4),§4 第 4 點之瀏覽器實測仍以 IPv6 為主且慢:Chrome 不依系統之位址選取表(§1),§3 無從改善它;根因在 IPv6 路徑本身之品質(交握正常、傳輸慢),不在本機設定.不回報「已解決」.
- **處置**:回報 §2 之吞吐比對與 Step 1b 之結果,建議使用者重開路由器與數據機、檢查路由器韌體與 IPv6 設定、向網路業者報修(附吞吐比對之數字).瀏覽器層無已驗證之 IPv4 優先開關(§1).
- **最後手段(使用者自決)**:**三條件皆成立**——系統層已 IPv4 優先、瀏覽器實測仍走 IPv6 且慢、業者端短期內修不好——時,才可告知使用者「在路由器關閉 IPv6」是其可自行決定之選項,並寫明代價:只有 IPv6 之服務會連不上,同一路由器下之其他裝置亦受影響.**agent 不建議採用、不代為操作**;三條件缺一不列此選項.

## 4. 回驗(使用者執行後由 agent 做)

1. `netsh interface ipv6 show prefixpolicies`:`::ffff:0:0/96` 為 45、`::/0` 為 40,9 列俱在.
2. Step 2 之指令不帶 `-4`／`-6` 再跑:`ip=` 為 IPv4 位址;node 之 `dns.lookup` 順序以 `4` 開頭.
3. 原症狀重跑(如同一個 `npm i`),與改前之耗時比對後回報.
4. **瀏覽器實測**(使用者以瀏覽器操作者必做;不以 curl 與 node 之結果代表瀏覽器,§1):以 `w-playwright` 之 `launchChromium({ headless: true, channel: 'chrome' })`(臨時設定檔;系統安裝之 Chrome)載入出問題之網址,以 CDP 之 `Network.responseReceived` 取 `response.remoteIPAddress`(含冒號者為 IPv6)統計位址族,並取 `response.protocol`(`h3` 走 QUIC,另計);或以 `--log-net-log` 錄 netlog,看 `TCP_CONNECT_JOB_CONNECTOR_CONNECT_START` 之 `connector`(`first`、`second`)與位址.IPv6 仍為主且慢,見 §3.1.
   - 啟動、守門與殘留回收依 skill[role-handler-for-command-windows] §5(經 `w-playwright`;系統 Chrome 之回收另核對命令列):同一次盤查只起一個瀏覽器、逐網址開新分頁,跑完以 `tasklist` 比對前後之 `chrome.exe`,無殘留才結束.
   - 本步驟為使用端實測所得,本技能未重現;任務書或使用者禁止啟動安裝版瀏覽器時,不啟動,請使用者以其 Chrome 之開發人員工具網路面板之 Remote Address 欄(位址含冒號者為 IPv6;欄位名本技能未重現)回報位址族.

## 5. 切回 IPv6 優先

```bat
netsh interface ipv6 set prefixpolicy ::ffff:0:0/96 35 4
```

- 同樣由使用者以系統管理員 cmd 執行;改回預設之 35(低於一般 IPv6 之 40).
- 何時切回:使用者要求,或網路環境已改變(如改用 IPv6 正常之固定網路)且 §2 之比對顯示 IPv6 不再較慢.

## 6. 典型錯誤形狀

- 未比對 `-4`／`-6` 就把慢歸因於對方服務或套件倉庫,一再重試、拉長逾時,問題每次換個指令重現.
- 在遠端連入之 VM 上量得正常,即判定使用者之電腦也正常(兩端網路不同).
- agent 自行嘗試以提權方式執行 `netsh`,或請使用者關閉網卡之 IPv6.
- 使用者執行後未回驗,不知是否生效(如貼在一般權限之 cmd 而全部回報「需要提升的權限」).
- §3 已生效、`curl` 與 node 皆走 IPv4,即回報「已解決」,未做瀏覽器實測;使用者之 Chrome 仍先試壞掉之 IPv6,再度來問同一件事(§1,§4 第 4 點).
- 只量連線與 TLS 時間、只量單一服務之小回應(差 3～5 倍),把「交握正常、傳輸極慢」之 IPv6 判成「略慢」而未走本問題型(§2 之吞吐比對與多站點比對).

## 7. 完成前勾選

```
完成前勾選
- [ ] 已在出問題之那台機器量測 §2 三步(含固定大小下載之吞吐與 2～3 家站點之比對),並附結果
- [ ] 只有「IPv6 慢、IPv4 正常」(或 IPv6 不通、或交握正常而吞吐差一個數量級)時才請使用者改設定
- [ ] 指令全文交給使用者以系統管理員 cmd 執行;agent 未提權、未代執行、未建議關閉 IPv6
- [ ] 使用者執行後已依 §4 回驗並回報;使用者以瀏覽器操作者已做 §4 第 4 點之瀏覽器實測,未以 curl 與 node 代表瀏覽器
- [ ] 已生效而瀏覽器仍慢者依 §3.1 回報;「路由器關閉 IPv6」僅在三條件皆成立時列為使用者自決之選項並寫明代價,未建議、未代做
```
