---
name: role-handler-for-network-windows
description: Windows 上網路連線問題之盤查與處置，現收「IPv6 優先而 IPv6 路徑慢」一型：本機有公網 IPv6 時，Windows 預設先試 IPv6，某些網路（使用端回報：經手機行動網路上網者）IPv6 路徑明顯較慢，使 npm 安裝、git、fetch／curl、外部 API 呼叫時快時慢、首次連線卡住或逾時。內容：三步唯讀盤查（本機有無公網 IPv6、以 curl -4／-6 比對兩條路徑、讀優先順序表 netsh interface ipv6 show prefixpolicies）與判讀；處置為請使用者以系統管理員 cmd 執行之 IPv4 優先指令全文（agent 不提權、不代執行、不叫使用者關閉 IPv6）；回驗；切回 IPv6 優先之指令。觸發條件：Windows 上盤查網路慢、連線逾時、下載或安裝卡住、同一請求時快時慢，或錯誤訊息中之連線位址為 IPv6（含冒號者，如 [2606:…]:443）——先調用本技能，照步驟量測後才下結論或請使用者改設定。
---

# role-handler-for-network-windows — Windows 網路連線之盤查

## 0. 一分鐘看懂

| 項目 | 內容 |
|---|---|
| 現收之問題型 | IPv6 優先而 IPv6 路徑慢(§1) |
| 盤查 | 三步皆唯讀、不需系統管理員(§2):本機有無公網 IPv6 → `curl -4`／`curl -6` 比對 → 讀優先順序表 |
| 處置 | 請使用者以「系統管理員」cmd 執行 IPv4 優先之指令(§3);agent 不提權、不代執行 |
| 回驗 | 優先順序表與實際連線之位址族(§4) |
| 切回 | 一行指令(§5) |

**先量再下結論**:網路慢之成因很多(DNS、代理、對方服務、本機負載),只有 §2 之比對指出「IPv6 慢、IPv4 正常」時才走 §3;不憑症狀直接請使用者改設定.

## 1. 問題型:IPv6 優先而 IPv6 路徑慢

- Windows 依位址選取原則表(prefix policy;RFC 6724 之目的位址排序)決定同一主機有 IPv4 與 IPv6 位址時先試哪一個;預設表之 `::/0`(一般 IPv6)優先順序 40 高於 `::ffff:0:0/96`(IPv4 對應位址)35,即 **IPv6 優先**.
- 本機有公網 IPv6,而該網路之 IPv6 路徑較慢時,凡先試 IPv6 之程式都受影響.使用端回報:經手機行動網路(含手機分享)上網之環境常見,改為 IPv4 優先後恢復.
- 症狀:npm 安裝、git clone／fetch、`fetch`／`curl`、外部 API 呼叫時快時慢,首次連線卡數秒至數十秒或逾時(`ETIMEDOUT`、`ECONNRESET`、`UND_ERR_CONNECT_TIMEOUT` 等);錯誤訊息中之位址含冒號(IPv6).
- 遠端桌面連入之機器(VM、遠端主機)與使用者面前之電腦各有網路:在出問題之那台量,不以另一台之結果代表.

## 2. 盤查(皆唯讀)

### Step 1 本機有無公網 IPv6

```bash
node -e "for (const [n, a] of Object.entries(require('os').networkInterfaces())) for (const x of a) if (!x.internal) console.log(n, x.family, x.address)"
```

- IPv6 位址只有 `fe80:` 開頭(本機連結)或 `fd` 開頭(唯一本地位址,如 VPN 之內部位址)者:**無公網 IPv6**,連外不會走 IPv6,不是本問題型.
- 有 `2`、`3` 開頭之 IPv6 位址(全球單播)者:續 Step 2.
- 以 node 讀而不用 `ipconfig`:`ipconfig` 之輸出為主控台字碼頁之中文,在 Git Bash 可能亂碼.

### Step 2 比對兩條路徑

```bash
curl -4 -s -o /dev/null --max-time 15 -w "connect=%{time_connect}s total=%{time_total}s ip=%{remote_ip} code=%{http_code}\n" https://<出問題之主機>/
curl -6 -s -o /dev/null --max-time 15 -w "connect=%{time_connect}s total=%{time_total}s ip=%{remote_ip} code=%{http_code}\n" https://<出問題之主機>/
```

| `-6` 之結果 | 判讀 |
|---|---|
| `connect`／`total` 為 `-4` 之數倍,或逾時(離開碼 28) | IPv6 路徑慢:本問題型,續 Step 3 |
| 離開碼 6、`code=000`、`ip=` 空白 | 本機查不到該主機之 IPv6 位址(實測:無公網 IPv6 之機器即如此):不是本問題型 |
| 離開碼 7(連不上)而 `-4` 正常 | IPv6 路徑不通:同屬本問題型(先試 IPv6 之程式可能等待後才改試 IPv4) |
| 與 `-4` 相近 | 不是本問題型,查其他成因 |

- 各量 2～3 次再判讀(首次含 DNS 查詢與 TLS 交握);`<出問題之主機>` 用症狀中實際連線之主機(如 npm 之 registry).
- Git Bash 之 `curl` 與 Windows 內建之 `curl.exe` 皆可.

### Step 3 讀優先順序表

```bash
netsh interface ipv6 show prefixpolicies
```

- 看 `::ffff:0:0/96` 與 `::/0` 兩列之第一欄(優先順序):前者 **小於** 後者(預設 35 對 40)為 IPv6 優先;前者 **大於** 後者(§3 之 45 對 40)為 IPv4 優先.
- 標題列之中文可能亂碼,判讀只看數字與首碼兩欄.
- `store=persistent` 可讀重開機後仍生效之設定;不帶時讀目前生效之表.
- node 程式先試之位址族:`node -e "require('dns').lookup('<主機>', { all: true }, (e, a) => console.log(e ? e.code : a.map((x) => x.family).join(',')))"`;node 之 `dns.lookup` 預設依系統回傳之順序,開頭為 `6` 而 Step 2 之 `-6` 慢者即本問題型.

## 3. 處置:請使用者切換為 IPv4 優先

- **agent 不代執行**:須系統管理員權限,屬使用者之機器層設定;agent 不提權(不用 `runas`、`Start-Process -Verb RunAs` 等),不叫使用者「關閉 IPv6」(只有 IPv6 之服務會連不上).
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

## 4. 回驗(使用者執行後由 agent 做)

1. `netsh interface ipv6 show prefixpolicies`:`::ffff:0:0/96` 為 45、`::/0` 為 40,9 列俱在.
2. Step 2 之指令不帶 `-4`／`-6` 再跑:`ip=` 為 IPv4 位址;node 之 `dns.lookup` 順序以 `4` 開頭.
3. 原症狀重跑(如同一個 `npm i`),與改前之耗時比對後回報.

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

## 7. 完成前勾選

```
完成前勾選
- [ ] 已在出問題之那台機器量測 §2 三步,並附結果
- [ ] 只有「IPv6 慢、IPv4 正常」(或 IPv6 不通)時才請使用者改設定
- [ ] 指令全文交給使用者以系統管理員 cmd 執行;agent 未提權、未代執行、未建議關閉 IPv6
- [ ] 使用者執行後已依 §4 回驗並回報
```
