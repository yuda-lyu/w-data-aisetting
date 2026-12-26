# 圖台與圖資之來源標示

用於新增或修改圖台、底圖、套圖,以及把地圖截圖放進報告、手冊、簡報.

**必須標示,不等於全部常駐**.兩種錯都會被退回:漏標套圖與地形;以及把全部來源常駐列出,套圖一多,窄圖台被占去一大塊.多數提供者允許收合,只有少數不行,故先逐一分出「可否收合」再排版.

各家條款會改.§3 之摘錄已對 2026-12-26 之官網原文核對;動工時對實際用到之服務重新開原文.查不到規定者寫「未載」,不推測.本篇為工程上之整理,不是法律意見;條款有「非商業性」「限網域」「相同方式分享」等限制者,列出交使用者判斷.

## 1. 互動圖台:什麼常駐,什麼可收

| 對象 | 顯示方式 |
|---|---|
| 目前底圖之來源文字 | 放得下(扣除比例尺與標誌後兩行以內)就直接列出;放不下時先顯示,滿 5 秒或使用者拖曳、縮放、點擊地圖後收進角落之「(i)」鈕 |
| 圖磚取自 `tile.openstreetmap.org` 之底圖 | 一直列出,不可收合 |
| 提供者之標誌(如 Mapbox) | 一直顯示,不縮小、不改色、不收進選單 |
| 資料取自 OpenStreetMap 之套圖 | 併入底圖那一行(同一來源只列一次),隨該行顯示與收合;不可一開始就只在面板.收合後才勾選者,該行重新顯示一次 |
| 其他套圖、地形、政府開放資料 | 勾選時才列,逐層列於「(i)」面板:圖層名稱、提供機關、年份、資料名稱、條款連結.資料機關與圖磚發布機關不同時兩者都列 |
| 自有資料 | 不需標第三方;由開放資料加工者仍標原提供機關 |

- 不得一開始就只有「(i)」鈕:OpenStreetMap 要求不需操作即可看到.
- 「(i)」鈕在各種寬度都放同一位置,點一下開、再點一下關;面板限高,在面板內捲動時地圖不縮放.底圖那一行收合後,面板亦列出它.
- MapLibre 之內建控制項做不到上表之全部:沒有逐層面板,不會滿 5 秒後收合,一律把顯示中全部圖層之來源排成一段.有套圖要標示者自寫控制項,並以 `attributionControl: false` 關掉內建者.
- 只有底圖而用內建控制項者,留意 `compact`:不給時,圖台寬 640px 以下才會在拖曳後收合;給 `true`(`Map` 之預設)則任何寬度拖曳後都收;給 `false` 則一直展開而沒有「(i)」鈕.底圖可切換者,只在目前底圖不可收合時用 `false`,不要因為其中一種底圖就全部常駐.

## 2. 版面

新做之圖台依下列安排;**既有圖台只是加圖層時不重排既有控制項**(主檔〈不可違反〉第 1 條),要合為一列者先問使用者.

- 比例尺、標誌、來源文字、「(i)」鈕合為底部一列,不各自浮在角落再互相堆疊.比例尺固定在最左;標誌與來源文字分在兩側(同一提供者之標誌與文字相鄰,看起來像重複).
- 縮放鈕、圖例等浮動面板讓出這一列之實際高度.
- 以**最窄圖台加最多來源**之組合出圖檢查.收合後仍逾兩行者,多半是把可收合者也常駐了.寬度以圖台容器計,不以視窗計.

## 3. 各提供者之規定

| 來源 | 原文 | 結論 |
|---|---|---|
| OSM 基金會 `https://osmfoundation.org/wiki/Licence/Attribution_Guidelines` | "should not require individuals to interact with the map or produced work to see the attribution";"You may use a mechanism to fade/collapse the attribution under certain conditions"(關閉鈕、"map interaction such as panning, clicking, or zooming"、"after five seconds") | 先顯示,之後可收;收合後要找得到 |
| 同上 | "This guideline does not concern internal uses." | 純內部使用不在其要求內 |
| OSM 圖磚政策 `https://operations.osmfoundation.org/policies/tiles/`(只管 `tile.openstreetmap.org`) | "Do not hide attribution beneath UI, behind toggles, or off-screen." | 不可收合 |
| Mapbox `https://docs.mapbox.com/help/dive-deeper/attribution/` | "a logo and text attribution";"at least three links: © Mapbox, © OpenStreetMap and Improve this map";"You may not style the Mapbox logo." | 標誌加三個連結,衛星影像等另有來源者依其 TileJSON 加列;標誌可換角落;文字可改色與字級 |
| Mapbox GL JS `https://docs.mapbox.com/mapbox-gl-js/api/markers/` | "Attribution should not be collapsed if it can comfortably fit on the map." | 放得下就要列.以 MapLibre、Leaflet 等取其圖磚者,Mapbox 只要求標誌與文字皆須自行加上,可否收合未載,比照此條 |
| OpenTopoMap `https://opentopomap.org/about` | "Als Lizenztext sollte Folgendes deutlich sichtbar sein" | 文字須清楚可見;可否收合未載 |
| OpenFreeMap `https://openfreemap.org/` | "The OpenMapTiles and OpenStreetMap parts are required by their licenses." | 以 MapLibre 載入其樣式時自帶;可否收合依 OSM 基金會 |
| 地形圖磚 Tilezen Joerd `https://github.com/tilezen/joerd/blob/master/docs/attribution.md` | "Attribution is required for many terrain tile data providers." | 來源很多,以連結列出 |
| 政府資料開放授權條款 `https://data.gov.tw/license` | 「未盡顯名標示義務者，視為自始未取得開放資料之授權。」 | 必標:提供機關、年份、資料名稱與版本、條款名稱與網址;位置與常駐未規定 |
| 創用CC 姓名標示-非商業性 3.0 台灣 `https://creativecommons.org/licenses/by-nc/3.0/tw/legalcode` | 「依您所使用的媒介或工具適當地提供下列資訊」 | 著作人、著作名稱、條款網址,有改作者註明;方式有彈性 |

套圖與開放資料可只放「(i)」面板,是由「條款未規定位置」推得,不是原文明載;提供者另有要求者從其要求.

## 4. 截圖、報告與印刷品

- 裁切時保留角落之來源與標誌;來源已收合者先展開再截.裁掉者於圖說補上.
- 不能點連結者(含 PDF、電子書)把網址印出來:OpenStreetMap 要求印出 `openstreetmap.org/copyright`,可放圖旁、註腳或致謝,同一文件之多張圖標一次即可.其他提供者未載此例外,各圖皆標.
- Mapbox 之說明頁〈Static & print〉:來源以文字寫在圖旁;不能放連結者用標誌加「© Mapbox, © OpenStreetMap」.
- 用到開放資料者,完整之顯名聲明可集中放在報告末之來源表.

## 5. 檢核

- [ ] 每種底圖、每項套圖逐一切換過,來源隨之出現與消失;切走之底圖不再列
- [ ] 每一來源之「可否收合」都有原文出處或註明「未載」
- [ ] 最窄圖台加最多來源之組合已出圖:不可收合者看得到,其餘已收;「(i)」鈕可開出全部來源
- [ ] 放進報告或印刷品之地圖皆有來源,不能點連結者已印出網址
