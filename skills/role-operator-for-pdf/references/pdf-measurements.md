# role-operator-for-pdf 實測紀錄

本檔收 role-operator-for-pdf 各配方與限制所依據之實測細節,自主檔〈§1 套件與載入〉與〈§9 實測數據附錄〉逐字移入(〈一〉與〈二〉),主檔只留規則與一句結論;〈三〉為新增之重跑紀錄.查某條規則之實測依據時讀本檔;改配方或限制後,實測結果也更新於此.

## 一、§1 `fontkit` 3.x 載入陷阱之實測細節(自主檔 §1 之該條逐字移入)

**`fontkit` 3.x 亦為純 ESM**：Node 22 起之 `require(esm)` 下 `req('fontkit')` 照常可用，取得之模組物件含 `create`、`registerFormat` 等具名匯出，§4.3 之 `{ ...fontkit, create }` 寫法不變（2026-11-30 以 3.0.0 實測：微軟正黑體、新細明體之中文子集嵌入與抽字皆正確，與 2.0.4 產出之頁面像素逐位元組相同）。查版本同樣讀 `<技能根>/node_modules/fontkit/package.json`。

## 二、§9 實測數據附錄(自主檔 §9 逐字移入)

2026-10-04 於 Windows（Node 24）實測；套件版本 `@cantoo/pdf-lib` 2.11.1、`fontkit` 2.0.4、`mupdf` 1.28.1、`unpdf` 1.8.1、`@napi-rs/canvas` 1.0.10。

2026-11-29 升 `unpdf` 2.2.1 後重測（Windows、Node 24.22.1、`@napi-rs/canvas` 1.1.1;沙箱以本技能之載入法）：`req('unpdf')` 可載入；`renderPageAsImage` 回 `Uint8Array`（PNG，以 `Buffer.from` 寫檔照常）；`getDocumentProxy` 加 `extractText({ mergePages: false })` 正確讀回 2 頁之英文；`scale: 0` 拋 `Invalid canvas size`（2.x 起之行為；本技能之配方皆用正值）。下表之中文、塗銷與替換各列仍為 1.8.1 時之結果，未於 2.2.1 逐列重跑。

| 實測 | 結果 |
|---|---|
| 建立含中文 PDF（微軟正黑體子集） | 正文＋粗體標題 2 頁 35 KB；mupdf 與 unpdf 皆正確讀回中文 |
| 長文換行分頁（`wrapLines`） | 中文填滿行寬、英文單字不被切斷，自動跨到第 2 頁 |
| 替換文字：樣式 | 6 處（字壓在圖上、壓在底色上、粗體「甲方：」後緊接細體、紅字、第 2 頁兩處）新字的基線起點、字級、粗細、顏色皆與原字一致；粗體 20 pt 標題亦同。取整行字型的舊作法在「粗體後緊接細體」處會誤取粗體 |
| 替換文字：比對 | `search` 預設區分大小寫；「原始／文字」分在兩行時 `search` 找不到，逐字比對找得到；英文跨行命中的分組錯亂（第 1 頁 18 處回傳 35 個命中，只有第一處正確分組），`regexp` 模式亦同 |
| 替換與隱私塗銷的移除範圍 | 替換（不清圖片與線條）：背景圖、底色、底線完整保留。隱私塗銷（預設參數）：圖上被塗銷的區塊清成白色；沒有完全落在塗銷區內的底線保留 |
| 替換後的擷取順序 | mupdf 與 pdf.js（unpdf `extractText`）都把新字排在該頁文字最後 |
| 旋轉頁、斜排字 | 兩者都在寫入前報錯停下 |
| 英文多字替換 | 「should not be broken」跨 2 頁 29 處全數替換；新字較短時，句點前留下空白 |
| 掃描後 OCR 的頁 | 整頁圖片＋透明文字層：盤點得 `imageCover` 1、`chars` 6 |
| 簽章欄位 | 帶 `/FT /Sig` 欄位的檔案，盤點的 `fields` 列出 `Signature1(PDFSignature)` |
| 裁切框偏移下之座標換算 | `getTransform()` 為 `[1,0,0,-1,-50,760]`；反矩陣換算後 x=168 正確，「頁高 − y」法差 50 pt |
| 加密 | AES-256；mupdf `needsPassword()` 為 true、密碼驗證通過；pdf-lib 無密碼載入丟 `EncryptedPDFError` |
| 表單 | 填「申請人：王小明」並以中文字型產生外觀，扁平化後欄位數 0、文字仍可擷取 |
| 浮水印、頁碼、貼圖 | mupdf 與 pdf.js 畫面一致；不透明圖片會蓋住底下文字 |
| `insertPage(1, doc.addPage(...))` | 2 頁變 4 頁（多一頁）；`insertPage(1, [w, h])` 正確 |
| 系統字型渲染 | 微軟正黑體 Regular／Bold、新細明體：mupdf 與 pdf.js 皆正常；標楷體：mupdf 正常、pdf.js 破字 |
| 字型嵌入授權（fsType） | 微軟正黑體、新細明體、標楷體為 editable（可嵌入）；Noto Sans TC 無限制 |
| `@pdf-lib/fontkit` 1.1.1 子集化 | 標楷體與 Noto Sans TC 皆失敗（`reading 'pos'`）；不子集化可過但每檔 3–7.5 MB |
| 安裝 | 全部套件無 install scripts，在擋 postinstall 的 npm 設定下正常安裝 |

## 三、2026-11-30 以現裝版本之抽測重跑

現裝版本(讀自技能根 `node_modules/<套件>/package.json`):`@cantoo/pdf-lib` 2.11.1、`fontkit` 3.0.0、`mupdf` 1.28.6、`unpdf` 2.2.1、`@napi-rs/canvas` 1.1.1;Windows、Node 24.22.1.以新建之夾具(非原夾具)跑上表下列各列之縮小版,結果皆與原列一致:

| 對應上表之列 | 重跑結果(2026-11-30) |
|---|---|
| 建立含中文 PDF | 微軟正黑體 Regular + Bold 子集嵌入;mupdf 與 unpdf(`extractText`)皆讀回標題與內文之中文;檔案 32 KB(60 段長文,4 頁) |
| 長文換行分頁 | 依 `wrapLines` 自動跨頁;英文單字未被切斷 |
| 替換文字:比對(中文跨行 `search`) | 兩行各畫「請將下列之原始」「文字替換為新字」,另有同一行之「原始文字」:`search('原始文字')` 只得 1 個命中,位置在同一行者,跨行者找不到 |
| 裁切框偏移下之座標換算 | 裁切框 `[50, 0, 495, 760]`(x, y, 寬, 高)之 842 高頁:`getTransform()` 為 `[1,0,0,-1,-50,760]`;mupdf 字元起點 x=168;以反矩陣換算回 (218, 600) 與寫入值相同;「頁高 − y」法得 y=682,差 82 pt(原列之 50 pt 為其測試頁高之差)。另測裁切框 `[50, 82, 495, 760]`:`getTransform()` 為 `[1,0,0,-1,-50,842]`,反矩陣換算回 (218, 600) 同樣正確 |
| 加密 | AES-256;pdf-lib 無密碼載入丟 `EncryptedPDFError`;mupdf `needsPassword()` 為 true,`authenticatePassword` 回非 0(2);給密碼可重新載入 |
| 表單 | 建立文字欄位、填「申請人：王小明」、`updateAppearances` 以中文字型,扁平化後欄位數由 1 變 0,文字仍可擷取 |
| `insertPage(1, doc.addPage(...))` | 2 頁變 4 頁;`insertPage(1, [w, h])` 為 3 頁 |
| 浮水印、頁碼、貼圖(僅轉圖部分) | mupdf 與 unpdf(pdf.js)轉圖皆得 PNG(檔頭 `89504e470d0a1a0a`) |

**未重跑**(仍為 2026-10-04 或 2026-11-29 之結果):替換文字之樣式與移除範圍,隱私塗銷,替換後之擷取順序,旋轉頁與斜排字,英文多字替換,掃描後 OCR 之頁,簽章欄位,系統字型渲染,字型嵌入授權,`@pdf-lib/fontkit` 子集化失敗(該套件未安裝於技能根)。`mupdf` 自 1.28.1 升至 1.28.6 後,上列替換與塗銷各項之行為是否改變尚未驗證。
