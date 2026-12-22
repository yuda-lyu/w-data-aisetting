# 步驟 6b-g:以舊版整組實算,比對兩組輸出

## 舊版整組之起法

- 依交付時之 lockfile 或指定版本,把舊套件**連同其當期相依**安裝至 `./tmp/<案名>/old/`.只換回一個套件(舊套件配新版共用工具套件)常載入即拋錯,或得出兩版皆不是之結果.
- 不重裝、不改使用端,以掛鉤起使用端之實際程式(`--import` 須給 file URL):

  ```bash
  UPKS_OLD_DIR=./tmp/<案名>/old UPKS_OLD_NAMES=<套件,逗號分隔> UPKS_ROOT=<使用端之根> \
    node --import file:///<技能之絕對路徑>/scripts/old-set-hook.mjs <程式>
  ```

- 驅動腳本不在使用端之樹下時,**新版組也須經掛鉤**:`UPKS_OLD_DIR` 改指使用端之根,其餘相同,`UPKS_OLD_NAMES` 列整個封閉集.未列名之套件會自驅動腳本所在之樹向上解析,可能靜默載入他處之同名套件,兩組都跑得出結果而都不是要比的那兩版.
- 比對前以 stderr 之 `[old-set-hook] <套件> <版本> <路徑>` 核對兩組實際載入者.未經掛鉤之新版組沒有這些行,改於驅動腳本內印 `import.meta.resolve(<套件>)`.

## 兩組輸出之比對

- 兩組各寫一份 JSONL,一行一筆 `{"key":…,"out":…}`,不含時刻等每次會變之欄位;`NaN`、`Infinity` 先轉成字串(JSON 會寫成 `null` 而蓋掉差異).
- `node <技能>/scripts/diff-outputs.mjs --a <舊.jsonl> --b <新.jsonl> --out ./tmp/<案名>/diff.json`.
- 「0 處相異」要先證明比得出差異才採信:換過工具或驅動方式時,跑一組只換一個套件之混搭組,須比出相異,且只在依賴該套件之鍵上相異.
- 輸出連同情境參數與實際載入之版本落檔,依 skill[role-coder-for-validate] 之對拍工具規則.
