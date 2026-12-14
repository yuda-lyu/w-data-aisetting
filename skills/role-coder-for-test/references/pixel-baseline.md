# 語意斷言與 pixel baseline 之分工、容差比對與重產授權

> 本檔為 SKILL.md §2 之全文(2026-12-15 自 SKILL.md 移出;SKILL.md 該處只留觸發、一句原則與本檔之連結).

**觸發**:產或重產 baseline、pixel 比對;case 有穩定視覺態(modal、轉跳、UI 切換);e2e 標準圖之審圖與採用.

1. 語意斷言驗[特定資訊在/不在],pixel baseline 驗[整體畫面長相],抓的是不同類 regression;對有 stable visual state 的 case,baseline 是**必要補強層非 optional**.雙向約束:只有 pixel-equality 沒語意斷言不接受;modal/轉跳/UI 切換 case 只有 innerText/URL 不加 baseline 也不接受.
2. 補強層之 pixel 比對採**反鋸齒感知容差**,非 byte-exact——白話:不要逐 byte 比整張圖(`buf.equals`),改用[允許少量像素不同]的比對:pixelmatch(`includeAA:false` 自動忽略反鋸齒邊緣像素)+ `maxDiffPixels` 容差.why:SVG icon/字型邊緣之次像素 raster 跨 browser session 不決定性,byte-exact 會把[肉眼等同的反鋸齒 noise]當失敗 → 無止境 flake.**典型錯誤形狀**:icon 全面改用 SVG 後,原本的 byte-exact 比對炸出大量次像素 flake.容差只放補強層,主驗證仍語意斷言(不違反第 1 條);真 regression(icon 換/版面位移/顏色變)量級遠超 maxDiffPixels 仍被抓.同業界 Playwright `toHaveScreenshot`(maxDiffPixels/threshold).
3. 產 baseline 前,從 spec 自己列[每張預期看到什麼]清單;產實際 baseline → 比對 → 不吻合修系統/修 spec,不是改 baseline 將就;不把預期清單丟給使用者 review(skill[role-coder-for-spec] §2).
4. 定點重產(既有之單案例重產)須先取得授權,且只產受影響者;無差別重產＝把 bug 凍結為真理.已審過的圖被重產等於換掉真理,即使內容看起來一樣.全量執行之全量趟(首選單趟收集:`E2E_COLLECT=1` 比對加 `--accept` 採用;次選重產趟)由該專案之主責 agent(或主控)自行發動,不必逐次請示——寫出或收集不等於採用:採用(`--accept`,或保留重產趟之寫出)須經審差異(逐張分類;CHANGED 以改前改後並排圖目視裁定),並於回報中逐張列出採用之變更供使用者事後檢視(可否決,否決即還原).只取數字之全套只跑比對,不重產.細節見 skill[role-coder-for-test-e2e] §7.9,§7.11.
5. 比對失敗之證據(capture/baseline/diff 三聯組)落專案根 `./testPending/`(§4),永不覆蓋、不自動刪——偶發 flake 的當次證據常在隔天才分析.
6. **相依升版之視覺比對**:範例頁(基準頁)未載入該相依之功能者,逐像素零差不能證明無影響,因頁面根本沒走到它;另補觸及該相依之合成輸入頁(以該相依之功能實際渲染),並以發布包之匯入閉包(自入口遞迴解析所得之模組集合與其內容雜湊,升版前後各一份)之比對為主證據,像素零差為輔.**典型錯誤形狀**:升版後範例頁逐像素零差即記為無影響,實則範例頁未載入受影響之模組.

## 檢核

(由 SKILL.md §7 完成前勾選移入;不適用者寫明理由.)

- [ ] 有穩定視覺態之 case 語意斷言與 pixel baseline 兩者皆有;pixel 比對為反鋸齒感知容差非 byte-exact;產前已自 spec 列每張預期;定點重產經授權且只產受影響者,全量趟之採用已逐張列入回報;相依升版之視覺比對已補觸及該相依之合成輸入頁並比對匯入閉包(§2)
