# 以 Word 另存 PDF 作細判(Windows + Word)

用於 `view screenshot` 之解析度(固定 794×1123)不足以判斷裁切、固定列高、細線、小字時.`view pdf` 須另裝匯出外掛,預設不可用.

驅動 Word 之守則見 skill[role-coder-for-office-com]:新起實例、唯讀開啟、只關自己之文件、實例內有他人文件或無法判定時不 `Quit`(下列腳本已照此寫).Word 為全機單一資源,同機一次只讓一組驅動(作法見該技能 §7).

1. `officecli close "$FILE"`.
2. 以 Windows 內建之 `cscript` 執行下列 JScript(不需 PowerShell 與 pywin32;腳本檔名與內容限 ASCII,路徑用絕對路徑):

```js
// word2pdf.js: cscript //nologo word2pdf.js <in.docx> <out.pdf>   (ASCII only)
var src = WScript.Arguments(0), out = WScript.Arguments(1)
var app = null, doc = null, ok = false, msg = ''
try {
    app = new ActiveXObject('Word.Application')   // new instance
    app.Visible = false
    app.DisplayAlerts = 0
    doc = app.Documents.Open(src, false, true, false)   // FileName, ConfirmConversions, ReadOnly, AddToRecentFiles
    doc.ExportAsFixedFormat(out, 17)                    // 17 = wdExportFormatPDF
    ok = true
}
catch (e) { msg = (e && e.message) ? e.message : String(e) }
finally {
    try { if (doc) { doc.Close(0) } } catch (e) {}
    if (app) {
        var n = -1, pv = -1
        for (var i = 0; i < 10; i++) {
            try { n = app.Documents.Count; pv = app.ProtectedViewWindows.Count; break } catch (e) { WScript.Sleep(500) }
        }
        if (n === 0 && pv === 0) { try { app.Quit(0) } catch (e) {} }
        else { WScript.StdErr.WriteLine('note: instance kept, docs=' + n + ' protected=' + pv) }
    }
}
WScript.StdOut.WriteLine(ok ? 'success' : ('error: ' + msg))
```

3. 成敗只看輸出,不看離開碼(失敗時離開碼仍為 0):整行為 `success` 才成功,`error:` 起首即失敗(訊息為系統語系,中文系統須以 big5 解碼).成功後另驗 PDF 存在且大小大於 0.輸入檔含外部連結等會令 Word 跳出可見對話框之情形,見 skill[role-coder-for-office-com] §4.
4. PDF 轉圖依 skill[role-operator-for-pdf] §4.9(scale 1.3～2),以 `file` 確認是 PNG 再讀入.
5. Word 行程約數秒後才退出;稍等再確認本次新起者已無殘留.
