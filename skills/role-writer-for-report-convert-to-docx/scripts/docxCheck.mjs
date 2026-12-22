//docxCheck: 轉檔產物與範本之檢查(只讀不改), 以 w-zip 直接讀部件, 不解壓整包
//用法: node docxCheck.mjs body <檔.docx> [圖數] [表數]            正文: 圖題、表題、引用、大括號殘留、drawing、欄位、旗標、媒體數
//      node docxCheck.mjs styles <檔.docx>...                     樣式清單與各樣式被引用之次數
//      node docxCheck.mjs cmp <範本.docx> <產出.docx> <前綴>       範本自訂樣式、HTML 帶入之樣式、更名檢查
//      node docxCheck.mjs owner <檔.docx> <字樣>...                全部文字部件掃描業主字樣, 不分大小寫, 列出所在部件
//      node docxCheck.mjs --self-test
//  離開碼: body 給了圖數或表數而不符、owner 有命中、檔案讀不到、用法錯誤時為 1, 其餘為 0
//  w-zip 自本腳本所在位置向上解析至技能根之 node_modules


//textOf, 串接文字節點(Word 常把一句話拆成多個 <w:t>, 不串接會漏)
function textOf(xml) {
    return [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('')
}


//attr, 取第一個符合之屬性值, 無則為空字串
function attr(s, re) {
    return (s.match(re) || [])[1] || ''
}


//readStyles, 解析 styles.xml
function readStyles(xml) {
    let rows = []
    for (let m of xml.matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
        let [a, b] = [m[1], m[2]]
        rows.push({
            id: attr(a, /w:styleId="([^"]*)"/),
            name: attr(b, /<w:name w:val="([^"]*)"/),
            type: attr(a, /w:type="([^"]*)"/),
            custom: /w:customStyle="1"/.test(a),
            link: attr(b, /<w:link w:val="([^"]*)"/),
            basedOn: attr(b, /<w:basedOn w:val="([^"]*)"/),
        })
    }
    return rows
}


//statBody, 正文統計
function statBody(xml, settings, names) {
    let txt = textOf(xml)
    let paras = xml.split('</w:p>').map(textOf) //圖題、表題為以「圖1 」「表1 」起首之段落, 內文裡的「圖2 」不算
    let capNums = (lab) => paras.map((t) => attr(t, new RegExp(`^${lab}(\\d+) `))).filter(Boolean).map(Number)
    let cnt = (s, re) => (s.match(re) || []).length
    let figs = capNums('圖')
    let braces = txt.match(/\{[^}]*\}/g) || []
    return {
        圖題: new Set(figs).size, //啟用 toc 時圖目錄、表目錄會再列一次, 故以不重複之編號計
        表題: new Set(capNums('表')).size,
        最後圖號: figs.length ? Math.max(...figs) : 0,
        圖引用: cnt(txt, /如圖\d+所示/g),
        表引用: cnt(txt, /如表\d+所示/g),
        大括號殘留: braces.length,
        大括號內容前5: braces.slice(0, 5),
        drawing: cnt(xml, /<w:drawing>/g),
        TOC欄位: cnt(xml, /TOC \\/g),
        SEQ欄位: cnt(xml, /SEQ /g),
        不壓縮圖片旗標: /doNotAutoCompressPictures/.test(settings),
        媒體數: names.filter((v) => v.startsWith('word/media/')).length,
    }
}


//cmpStyles, 比對範本與產出之樣式
function cmpStyles(tpl, out, prefix) {
    let byId = new Map(tpl.map((s) => [s.id, s]))
    let isPrefixed = (s) => s.id.startsWith(prefix) || s.name.startsWith(prefix)
    let isLinkedChar = (s) => s.type === 'character' && byId.has(s.link) && !byId.get(s.link).custom //如「標題 1 字元」
    let isCssClass = (n) => /^[a-z][a-z0-9_\-.>:#+*~(),=\[\]\s]*$/.test(n) //全小寫 ASCII, 如 msonormal、katex-display、mfrac>span>span
    let tplNames = new Set(tpl.map((s) => s.name))
    let outNames = new Set(out.map((s) => s.name))
    let added = out.filter((s) => s.custom && !tplNames.has(s.name))
    return {
        範本自訂: tpl.filter((s) => s.custom).length,
        範本其餘: tpl.filter((s) => s.custom && !isPrefixed(s) && !isLinkedChar(s)),
        HTML帶入: added.filter((s) => isCssClass(s.name)),
        產出其他: added.filter((s) => !isCssClass(s.name)),
        不存在: tpl.filter((s) => !outNames.has(s.name)),
    }
}


//countWords, 計算各字樣於一個部件內之命中數, 原始 XML 與串接後文字取較大者
function countWords(raw, words) {
    let hay = [raw.toLowerCase(), textOf(raw).toLowerCase()]
    return words.map((w) => [w, Math.max(...hay.map((h) => h.split(w.toLowerCase()).length - 1))]).filter((v) => v[1] > 0)
}


//selfTest, 以合成之 XML 驗證判定邏輯
function selfTest() {
    let nFail = 0
    let chk = (name, got, want) => {
        let ok = JSON.stringify(got) === JSON.stringify(want)
        if (!ok) {
            nFail++
        }
        console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `: ${JSON.stringify(got)}, 預期 ${JSON.stringify(want)}`}`)
    }
    let p = (...ts) => `<w:p>${ts.map((t) => `<w:r><w:t xml:space="preserve">${t}</w:t></w:r>`).join('')}</w:p>`
    let b = statBody(p('圖', '1 ', '甲') + p('圖1 甲') + p('如圖', '1所示, 見圖2 之說明') + p('{乙', '圖}'), '<w:doNotAutoCompressPictures/>', ['word/media/a.png'])
    chk('拆開之圖題計入, 目錄重複者不重計', [b.圖題, b.最後圖號, b.圖引用], [1, 1, 1])
    chk('拆開之大括號殘留', b.大括號內容前5, ['{乙圖}'])
    chk('旗標與媒體數', [b.不壓縮圖片旗標, b.媒體數], [true, 1])
    let st = (id, name, custom, more = '', type = 'paragraph') => `<w:style w:type="${type}"${custom ? ' w:customStyle="1"' : ''} w:styleId="${id}"><w:name w:val="${name}"/>${more}</w:style>`
    let tpl = readStyles(st('1', 'heading 1') + st('10', '標題 1 字元', true, '<w:link w:val="1"/>', 'character') + st('PxToc', 'Px目錄標題', true) + st('a1', '他案本文', true) + st('a2', '目錄標題', true))
    let out = readStyles(st('1', 'heading 1') + st('10', '標題 1 字元', true) + st('PxToc', 'Px目錄標題', true) + st('a1', '他案本文', true) + st('a3', '目錄標題1', true) + st('k', 'katex-display', true))
    let c = cmpStyles(tpl, out, 'Px')
    chk('範本其餘', c.範本其餘.map((s) => s.name), ['他案本文', '目錄標題'])
    chk('HTML 帶入', c.HTML帶入.map((s) => s.name), ['katex-display'])
    chk('被更名者', [c.不存在.map((s) => s.name), c.產出其他.map((s) => s.name)], [['目錄標題'], ['目錄標題1']])
    chk('拆開之業主字樣', countWords(p('某', '機關'), ['某機關', '無']), [['某機關', 1]])
    console.log(nFail === 0 ? 'SELF-TEST ok' : `SELF-TEST failed: ${nFail}`)
    process.exitCode = nFail === 0 ? 0 : 1
}


async function main() {
    let [cmd, ...args] = process.argv.slice(2)
    if (cmd === '--self-test') {
        selfTest()
        return
    }
    let nMin = { body: 1, styles: 1, cmp: 3, owner: 2 }[cmd]
    if (!nMin || args.length < nMin) {
        console.log('用法: node docxCheck.mjs body|styles|cmp|owner <檔.docx>…(見檔頭)  或  --self-test')
        process.exitCode = 1
        return
    }

    let { default: mZip } = await import('w-zip/src/mZip.mjs')
    let rd = (fp, name) => mZip.readEntry(fp, name)
    let ls = async (fp) => (await mZip.listEntries(fp)).map((v) => v.filename)

    if (cmd === 'body') {
        let [fp, nFig, nTab] = args
        let r = statBody(await rd(fp, 'word/document.xml'), await rd(fp, 'word/settings.xml'), await ls(fp))
        console.log(r)
        for (let [lab, got, want] of [['圖', r.圖題, nFig], ['表', r.表題, nTab]]) {
            if (want !== undefined && got !== Number(want)) {
                console.log(`${lab}題數 ${got} ≠ ${lab}數 ${want}`)
                process.exitCode = 1
            }
        }
    }
    else if (cmd === 'styles') {
        for (let fp of args) {
            let styles = readStyles(await rd(fp, 'word/styles.xml'))
            let used = {}
            let parts = (await ls(fp)).filter((v) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes|numbering|comments)\.xml$/.test(v))
            for (let p of parts) {
                for (let m of (await rd(fp, p)).matchAll(/<w:(?:pStyle|rStyle|tblStyle|numStyleLink|styleLink) w:val="([^"]*)"/g)) {
                    used[m[1]] = used[m[1]] || {}
                    used[m[1]][p.slice(5)] = (used[m[1]][p.slice(5)] || 0) + 1
                }
            }
            console.log(`${fp}: 樣式 ${styles.length} 個\nstyleId\t名稱\t類型\t自訂\tbasedOn\t被引用`)
            for (let s of styles) {
                console.log([s.id, s.name, s.type, s.custom ? 'custom' : '', s.basedOn, Object.entries(used[s.id] || {}).map(([k, n]) => `${k}×${n}`).join(' ')].join('\t'))
            }
            let ids = new Set(styles.map((s) => s.id))
            for (let id of Object.keys(used).filter((v) => !ids.has(v))) {
                console.log(`被引用但 styles.xml 無此 styleId: ${id}`)
            }
        }
    }
    else if (cmd === 'cmp') {
        let [fpTpl, fpOut, prefix] = args
        let c = cmpStyles(readStyles(await rd(fpTpl, 'word/styles.xml')), readStyles(await rd(fpOut, 'word/styles.xml')), prefix)
        let show = (rows) => rows.forEach((s) => console.log(`  ${s.id}\t${s.name}`))
        console.log(`[範本] 自訂樣式 ${c.範本自訂} 個, 不帶前綴者 ${c.範本其餘.length} 個(逐個判讀)`)
        show(c.範本其餘)
        console.log(`[更名] 範本之樣式名稱在產出中不存在者 ${c.不存在.length} 個(應為 0)`)
        show(c.不存在)
        console.log(`[產出] 範本所無之自訂樣式: HTML 帶入(CSS 類別) ${c.HTML帶入.length} 個, 其他 ${c.產出其他.length} 個(逐個判讀)`)
        show(c.產出其他)
        console.log(`  HTML 帶入前 20: ${c.HTML帶入.slice(0, 20).map((s) => s.name).join(' | ')}`)
    }
    else {
        let [fp, ...words] = args
        let parts = (await ls(fp)).filter((v) => /\.(xml|rels|vml)$/i.test(v))
        let hits = 0
        for (let p of parts) {
            for (let [w, n] of countWords(await rd(fp, p), words)) {
                hits += n
                console.log(`${p}\t${w}\t${n}`)
            }
        }
        console.log(`掃描 ${parts.length} 個文字部件, 字樣 ${words.length} 個, 命中 ${hits} 處`)
        process.exitCode = hits > 0 ? 1 : 0
    }
}


main().catch((err) => {
    console.log(`失敗: ${err instanceof Error ? err.message : err}`)
    process.exitCode = 1
})
