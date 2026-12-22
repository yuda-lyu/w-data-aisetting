# 範本之清理與檢查

判準見 SKILL.md §3。改範本用 skill[role-operator-for-docx] 之 officecli；檢查用本技能之 `scripts/docxCheck.mjs`（只讀）。

## 1. 動手前

1. 複製原範本至暫存夾，並以原範本轉一份含目錄、圖、表之代表性 md，留作比對基準。
2. `docxCheck.mjs styles <範本> <產出>`：看產出實際引用哪些樣式。被引用之自訂樣式即產線樣式，須改名；只在範本存在而產出未引用者可刪。
3. `docxCheck.mjs owner`：對範本放本案與他案委託單位之名稱、簡稱與樣式前綴；對產出放他案者應為 0，本案名稱另掃一次，只可見於 `word/document.xml` 與頁首頁尾。

## 2. 清理步驟

每步回查後再做下一步。

1. **產線樣式改名**為帶專案前綴之中性名稱：`officecli set <檔> /styles/<styleId> --prop name=<前綴>目錄標題`。styleId 不能由 `set` 改；要改須連同全部引用以 `raw-set` 改，不改也可（判準一以名稱帶前綴即可）。轉檔模組之 `titleStyle`、`headStyles` 同步改。
2. **範本內之段落改套 Normal**：本文只剩一個空段落而套著他案樣式者，移除其 `pStyle`。
3. **斷開對待刪樣式之引用**：編號定義各層之 `pStyle`、各樣式之 `link`、`next`、`basedOn`、表格樣式之 `aliases`（Table Grid 可能被加上他案別名）。
4. **刪除無關之自訂樣式與內建樣式**：`officecli remove <檔> /styles/<styleId>`。保留 Normal、標題 1～9、目錄 1～9、TOC Heading、caption、table of figures、頁首頁尾、page number、Hyperlink、FollowedHyperlink、Table Grid、註腳與章節附註、List Paragraph、Strong，以及產出實際引用者。
5. **頁首頁尾欄位之暫存值**：PAGE 等欄位之快取文字若為他案之頁碼格式，改為中性值（如「1」）。
6. **文件屬性與附加範本**：`docProps/core.xml`、`docProps/app.xml` 之作者、公司、最後修改者、套用範本名稱，`docProps/custom.xml`、`customXml/`，以及 `word/settings.xml` 之 `attachedTemplate` 與 `word/_rels/settings.xml.rels` 之外部連結（可含本機路徑），清空或改中性值。
7. 確認 `word/settings.xml` 仍有 `<w:doNotAutoCompressPictures/>`，並跑 `officecli validate`。

## 3. 改後檢查（換範本、清理範本、升級轉檔套件皆做）

以新範本或新版套件重轉第 1 節之 md，再與基準比對：

- `docxCheck.mjs cmp <範本> <產出> <前綴>`：
  - 「不帶前綴者」逐個判讀，無業主字樣且產線所用者保留並登記於專案要點。
  - 「更名」應為 0；有則多半是名稱與 Word 內建樣式之本地化名稱相同，改名後重轉。
  - 「其他」為套件依選項新建或 Word 另存重編者，確認非預期外之樣式（如漏給 `titleStyle` 而另建）。
  - 「HTML 帶入」以全小寫 ASCII 名稱辨識；他案之樣式前綴恰為全小寫 ASCII 時也會歸入，故業主字樣之掃描不可省。
- 頁數與正文文字相同，目錄標題與各級標題套用預期之樣式，圖數一致。
- 全部通過才替換正式範本並重產全部報告。
