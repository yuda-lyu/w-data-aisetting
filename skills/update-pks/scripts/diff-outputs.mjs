//update-pks 步驟 6b-g: 新舊兩組輸出之兩階段比對(先對全部鍵雜湊,只對雜湊相異者逐欄比對)
//輸入為兩份 JSONL(一行一筆 {"key": <字串>, "out": <任意 JSON>}); 只讀檔,不連網、不執行任何安裝,只用 node 內建模組
import fs from 'node:fs'
import readline from 'node:readline'
import crypto from 'node:crypto'
import path from 'node:path'
import { parseArgs, usageExit, failExit } from './_lib.mjs'

let USAGE = `用法: node diff-outputs.mjs --a <A.jsonl> --b <B.jsonl> [--out <結果.json>] [--show <列出之相異鍵數,預設 10>]
        [--show-fields <每鍵列出之相異欄位數,預設 5>] [--max-detail <逐欄比對之鍵數上限,預設 5000>] [--float-rel <浮點末位之相對容許,預設 1e-12>]
  步驟 6b-g: 新舊兩組輸出(如舊版整組與新版整組對同一批輸入之實算結果)之兩階段比對,供大量鍵(數千至數十萬筆)使用:
    階段一 對 A、B 全部鍵各算 out 之正規化雜湊(物件鍵依 code point 排序,與鍵之先後無關); 雜湊相同者為相同,不再展開。
    階段二 只對雜湊相異之鍵逐欄比對,列出相異之欄位路徑與兩邊之值,並彙總「哪些欄位路徑在多少個鍵上相異」。
  輸入: JSONL,一行一筆 {"key": <字串,同檔內不得重複>, "out": <任意 JSON,可為 null>}; 另可有 {"meta": …} 之行(不含 key 者,只計數、不比對)。
    不含時刻、隨機值等逐次變動之欄位(含者先於產出時去除,否則全部鍵皆相異)。A、B 之情境參數與實際載入之版本另核對(見 skill[role-coder-for-validate] 之對拍工具)。
  分類: 相同 / 相異 / 只在 A / 只在 B。相異者另標「僅浮點末位」(其全部相異欄位皆為數值且相對差 ≤ --float-rel); 浮點末位以外之差異須逐項列入回報。
  輸出: 摘要與前 --show 個相異鍵; 末行 DIFF-OUTPUTS keys=… same=… differ=… float-noise=… onlyA=… onlyB=… detail=…; --out 為全部明細之 JSON(schema 1)。
  離開碼: 0 已比對(有無差異皆 0); 1 執行失敗(找不到檔、行非 JSON、缺 key 或 out、鍵重複); 2 參數錯誤(不認得之參數等)。
  不認得之參數(含 --help)只印本用法並以離開碼 2 結束,不做任何動作。`

let cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0)

//canon, 正規化之 JSON 字串: 物件鍵依 code point 排序(不用 localeCompare,結果不隨語系與 ICU 而異)
let canon = (v) => {
    if (v === null || typeof v !== 'object') {
        return JSON.stringify(v)
    }
    if (Array.isArray(v)) {
        return `[${v.map(canon).join(',')}]`
    }
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
}
let hashOf = (v) => crypto.createHash('sha256').update(canon(v)).digest('hex')

//readRecords, 逐行讀 JSONL,逐筆交給 onRec(key, out, lineNo); 回傳 { count, meta }
let readRecords = async (file, onRec) => {
    let rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity })
    let n = 0
    let meta = 0
    let count = 0
    for await (let line of rl) {
        n++
        if (n === 1 && line.charCodeAt(0) === 0xFEFF) {
            line = line.slice(1)
        }
        if (line.trim() === '') {
            continue
        }
        let o
        try {
            o = JSON.parse(line)
        }
        catch (e) {
            failExit(`${file} 第 ${n} 行不是 JSON`, 1)
        }
        if (!o || typeof o !== 'object' || Array.isArray(o)) {
            failExit(`${file} 第 ${n} 行須為物件 {"key":…,"out":…}`, 1)
        }
        if (!('key' in o)) {
            if ('meta' in o) {
                meta++
                continue
            }
            failExit(`${file} 第 ${n} 行缺 key`, 1)
        }
        if (typeof o.key !== 'string' || !('out' in o)) {
            failExit(`${file} 第 ${n} 行之 key 須為字串且須有 out`, 1)
        }
        count++
        onRec(o.key, o.out, n)
    }
    return { count, meta }
}

let show = (v) => {
    let s = JSON.stringify(v)
    s = s === undefined ? '(無)' : s
    return s.length > 80 ? `${s.slice(0, 77)}...` : s
}

//fieldDiffs, 逐欄比對; 回傳 [{ path, a, b, noise }](a 或 b 缺者記 undefined)
let fieldDiffs = (a, b, rel) => {
    let out = []
    let rec = (x, y, p) => {
        if (x === undefined || y === undefined) {
            out.push({ path: p, a: x, b: y, noise: false })
            return
        }
        let ox = x !== null && typeof x === 'object'
        let oy = y !== null && typeof y === 'object'
        if (!ox && !oy) {
            if (x === y || (typeof x === 'number' && typeof y === 'number' && Object.is(x, y))) {
                return
            }
            let noise = typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= rel * Math.max(Math.abs(x), Math.abs(y), Number.MIN_VALUE)
            out.push({ path: p, a: x, b: y, noise })
            return
        }
        if (ox !== oy || Array.isArray(x) !== Array.isArray(y)) {
            out.push({ path: p, a: x, b: y, noise: false })
            return
        }
        if (Array.isArray(x)) {
            for (let i = 0; i < Math.max(x.length, y.length); i++) {
                rec(x[i], y[i], `${p}[${i}]`)
            }
            return
        }
        for (let k of [...new Set([...Object.keys(x), ...Object.keys(y)])].sort()) {
            rec(x[k], y[k], p === '$' ? k : `${p}.${k}`)
        }
    }
    rec(a, b, '$')
    return out
}

let main = async () => {
    let pr = parseArgs(process.argv.slice(2), { values: ['--a', '--b', '--out', '--show', '--show-fields', '--max-detail', '--float-rel'] })
    if (pr.error) {
        usageExit(USAGE, pr.error)
    }
    let a = pr.args
    if (!a.a || !a.b) {
        usageExit(USAGE, '--a 與 --b 為必要')
    }
    let posInt = (v, def, name) => {
        if (v === undefined) {
            return def
        }
        if (!/^[1-9][0-9]{0,8}$/.test(v)) {
            usageExit(USAGE, `${name} 須為正整數`)
        }
        return Number(v)
    }
    let showN = posInt(a.show, 10, '--show')
    let showFields = posInt(a.showFields, 5, '--show-fields')
    let maxDetail = posInt(a.maxDetail, 5000, '--max-detail')
    let rel = 1e-12
    if (a.floatRel !== undefined) {
        rel = Number(a.floatRel)
        if (!Number.isFinite(rel) || rel < 0 || rel > 1e-3) {
            usageExit(USAGE, '--float-rel 須為 0 至 1e-3 之數')
        }
    }
    for (let f of [a.a, a.b]) {
        if (!fs.existsSync(f) || !fs.statSync(f).isFile()) {
            failExit(`找不到檔: ${f}`, 1)
        }
    }

    //階段一: 全部鍵之正規化雜湊
    let load = async (file) => {
        let map = new Map()
        let dup = []
        let r = await readRecords(file, (key, out, n) => {
            if (map.has(key)) {
                dup.push(`${key}(第 ${map.get(key).line}、${n} 行)`)
                return
            }
            map.set(key, { h: hashOf(out), line: n })
        })
        if (dup.length > 0) {
            failExit(`${file} 有重複之鍵 ${dup.length} 個(同鍵多筆會使後者被靜默忽略,須先修正輸出): ${dup.slice(0, 5).join(', ')}`, 1)
        }
        return { map, count: r.count, meta: r.meta }
    }
    let A = await load(a.a)
    let B = await load(a.b)
    let keys = [...new Set([...A.map.keys(), ...B.map.keys()])].sort(cmp)
    let same = 0
    let onlyA = []
    let onlyB = []
    let differ = []
    for (let k of keys) {
        let x = A.map.get(k)
        let y = B.map.get(k)
        if (!x) {
            onlyB.push(k)
        }
        else if (!y) {
            onlyA.push(k)
        }
        else if (x.h === y.h) {
            same++
        }
        else {
            differ.push(k)
        }
    }

    //階段二: 只對相異之鍵逐欄比對(上限 --max-detail,超過者只計數)
    let detailKeys = new Set(differ.slice(0, maxDetail))
    let outsA = new Map()
    let outsB = new Map()
    if (detailKeys.size > 0) {
        await readRecords(a.a, (key, out) => {
            if (detailKeys.has(key)) {
                outsA.set(key, out)
            }
        })
        await readRecords(a.b, (key, out) => {
            if (detailKeys.has(key)) {
                outsB.set(key, out)
            }
        })
    }
    let details = []
    let agg = new Map()
    let floatNoise = 0
    for (let k of differ.slice(0, maxDetail)) {
        let ds = fieldDiffs(outsA.get(k), outsB.get(k), rel)
        let noiseOnly = ds.length > 0 && ds.every((d) => d.noise)
        if (noiseOnly) {
            floatNoise++
        }
        details.push({ key: k, noiseOnly, fieldCount: ds.length, fields: ds })
        for (let p of new Set(ds.map((d) => d.path.replace(/\[\d+\]/g, '[]')))) {
            let cur = agg.get(p) || { keys: 0, noiseOnly: true }
            cur.keys++
            if (!ds.filter((d) => d.path.replace(/\[\d+\]/g, '[]') === p).every((d) => d.noise)) {
                cur.noiseOnly = false
            }
            agg.set(p, cur)
        }
    }

    //輸出
    let L = (s) => console.log(s)
    let nameOf = (f) => path.basename(f)
    L(`DIFF-OUTPUTS A=${nameOf(a.a)}(${A.count} 筆) B=${nameOf(a.b)}(${B.count} 筆); 鍵聯集 ${keys.length}`)
    L(`  相同 ${same}; 相異 ${differ.length}(其中僅浮點末位 ${floatNoise}${differ.length > maxDetail ? `; 另 ${differ.length - maxDetail} 鍵超過 --max-detail 未逐欄比對` : ''}); 只在 A ${onlyA.length}; 只在 B ${onlyB.length}`)
    if (onlyA.length > 0) {
        L(`  只在 A(前 ${Math.min(showN, onlyA.length)}): ${onlyA.slice(0, showN).join(', ')}`)
    }
    if (onlyB.length > 0) {
        L(`  只在 B(前 ${Math.min(showN, onlyB.length)}): ${onlyB.slice(0, showN).join(', ')}`)
    }
    if (agg.size > 0) {
        L('  相異欄位路徑彙總(路徑 -> 相異之鍵數):')
        for (let [p, v] of [...agg.entries()].sort((x, y) => y[1].keys - x[1].keys || cmp(x[0], y[0])).slice(0, 30)) {
            L(`    ${p} -> ${v.keys}${v.noiseOnly ? '(僅浮點末位)' : ''}`)
        }
        if (agg.size > 30) {
            L(`    … 另 ${agg.size - 30} 條路徑見 --out`)
        }
    }
    for (let d of details.slice(0, showN)) {
        L(`  相異鍵 ${d.key}${d.noiseOnly ? '(僅浮點末位)' : ''}: ${d.fieldCount} 欄`)
        for (let f of d.fields.slice(0, showFields)) {
            L(`    ${f.path}: A=${show(f.a)} B=${show(f.b)}${f.noise ? '(浮點末位)' : ''}`)
        }
        if (d.fieldCount > showFields) {
            L(`    … 另 ${d.fieldCount - showFields} 欄`)
        }
    }
    if (differ.length > showN) {
        L(`  … 另 ${differ.length - showN} 個相異鍵未列(明細見 --out)`)
    }
    L(`DIFF-OUTPUTS keys=${keys.length} same=${same} differ=${differ.length} float-noise=${floatNoise} onlyA=${onlyA.length} onlyB=${onlyB.length} detail=${details.length}`)

    if (a.out) {
        let outPath = path.resolve(a.out)
        fs.mkdirSync(path.dirname(outPath), { recursive: true })
        let conv = (fs0) => fs0.map((f) => ({ path: f.path, a: f.a === undefined ? null : f.a, b: f.b === undefined ? null : f.b, missing: f.a === undefined ? 'a' : f.b === undefined ? 'b' : null, noise: f.noise }))
        let obj = {
            tool: 'update-pks/diff-outputs',
            schema: 1,
            a: { file: a.a, count: A.count, meta: A.meta },
            b: { file: a.b, count: B.count, meta: B.meta },
            counts: { keys: keys.length, same, differ: differ.length, floatNoise, onlyA: onlyA.length, onlyB: onlyB.length, detail: details.length },
            floatRel: rel,
            onlyA,
            onlyB,
            differ: details.map((d) => ({ key: d.key, noiseOnly: d.noiseOnly, fieldCount: d.fieldCount, fields: conv(d.fields) })),
            differNotDetailed: differ.slice(maxDetail),
            paths: [...agg.entries()].map(([p, v]) => ({ path: p, keys: v.keys, noiseOnly: v.noiseOnly })),
        }
        fs.writeFileSync(outPath, JSON.stringify(obj, null, 1) + '\n', 'utf8')
    }
}

main().catch((e) => {
    failExit(`執行失敗: ${e && e.message ? e.message : e}`, 1)
})
