const keys = [
  "header", "table", "column", "range", "page", "pageCount", "go", "previous", "next",
  "loading", "empty", "headerOnly", "invalidPage", "invalidEncoding", "invalidCsv",
  "sizeLimit", "columnLimit", "recordLimit", "timeout", "failed", "partial", "seeking",
];

function catalog(values) {
  return Object.fromEntries(keys.map((key, index) => [key, values[index]]));
}

export const catalogs = {
  en: catalog([
    "First row is header", "CSV table", "Column {{column}}", "Rows {{first}}–{{last}} of {{total}}",
    "Page", "of {{total}}", "Go", "Previous", "Next",
    "Loading CSV preview", "This file is empty.", "This file contains only a header.",
    "Enter a page number in the available range.", "This file contains invalid UTF-8.",
    "This file contains malformed CSV.", "This file exceeds the 1 GiB limit.",
    "A record exceeds the 100-column limit.", "A record exceeds the 64 KiB limit.",
    "The CSV preview timed out.", "Kandev could not load the CSV preview.",
    "Rows {{first}}–{{last}}", "Loading page {{page}}",
  ]),
  "pt-pt": catalog([
    "A primeira linha é o cabeçalho", "Tabela CSV", "Coluna {{column}}",
    "Linhas {{first}}–{{last}} de {{total}}", "Página", "de {{total}}", "Ir", "Anterior", "Seguinte",
    "A carregar a pré-visualização CSV", "Este ficheiro está vazio.",
    "Este ficheiro contém apenas um cabeçalho.", "Introduza um número de página válido.",
    "Este ficheiro contém UTF-8 inválido.", "Este ficheiro contém CSV inválido.",
    "Este ficheiro excede o limite de 1 GiB.", "Um registo excede o limite de 100 colunas.",
    "Um registo excede o limite de 64 KiB.", "A pré-visualização CSV excedeu o tempo limite.",
    "O Kandev não conseguiu carregar a pré-visualização CSV.",
    "Linhas {{first}}–{{last}}", "A carregar a página {{page}}",
  ]),
  "zh-cn": catalog([
    "首行为表头", "CSV 表格", "第 {{column}} 列", "第 {{first}}–{{last}} 行，共 {{total}} 行",
    "页码", "共 {{total}} 页", "跳转", "上一页", "下一页", "正在加载 CSV 预览",
    "此文件为空。", "此文件只有表头。", "请输入范围内的页码。", "此文件包含无效的 UTF-8。",
    "此文件的 CSV 格式有误。", "此文件超过 1 GiB 限制。", "有一条记录超过 100 列。",
    "有一条记录超过 64 KiB。", "CSV 预览超时。", "Kandev 无法加载 CSV 预览。",
    "第 {{first}}–{{last}} 行", "正在加载第 {{page}} 页",
  ]),
  "zh-tw": catalog([
    "第一列為標題", "CSV 表格", "第 {{column}} 欄", "第 {{first}}–{{last}} 列，共 {{total}} 列",
    "頁碼", "共 {{total}} 頁", "前往", "上一頁", "下一頁", "正在載入 CSV 預覽",
    "此檔案是空的。", "此檔案只有標題。", "請輸入範圍內的頁碼。", "此檔案包含無效的 UTF-8。",
    "此檔案的 CSV 格式有誤。", "此檔案超過 1 GiB 限制。", "有一筆記錄超過 100 欄。",
    "有一筆記錄超過 64 KiB。", "CSV 預覽逾時。", "Kandev 無法載入 CSV 預覽。",
    "第 {{first}}–{{last}} 列", "正在載入第 {{page}} 頁",
  ]),
  "zh-hk": catalog([
    "首行為標題", "CSV 表格", "第 {{column}} 欄", "第 {{first}}–{{last}} 行，共 {{total}} 行",
    "頁碼", "共 {{total}} 頁", "前往", "上一頁", "下一頁", "正在載入 CSV 預覽",
    "此檔案是空的。", "此檔案只有標題。", "請輸入範圍內的頁碼。", "此檔案包含無效的 UTF-8。",
    "此檔案的 CSV 格式有誤。", "此檔案超過 1 GiB 限制。", "有一項記錄超過 100 欄。",
    "有一項記錄超過 64 KiB。", "CSV 預覽逾時。", "Kandev 無法載入 CSV 預覽。",
    "第 {{first}}–{{last}} 行", "正在載入第 {{page}} 頁",
  ]),
  ja: catalog([
    "先頭行を見出しにする", "CSV テーブル", "列 {{column}}", "{{total}} 行中 {{first}}–{{last}} 行",
    "ページ", "全 {{total}} ページ", "移動", "前へ", "次へ", "CSV プレビューを読み込み中",
    "このファイルは空です。", "このファイルには見出しだけが含まれます。",
    "範囲内のページ番号を入力してください。", "このファイルには無効な UTF-8 が含まれます。",
    "このファイルの CSV 形式が正しくありません。", "このファイルは 1 GiB の上限を超えています。",
    "レコードが 100 列の上限を超えています。", "レコードが 64 KiB の上限を超えています。",
    "CSV プレビューがタイムアウトしました。", "Kandev は CSV プレビューを読み込めませんでした。",
    "{{first}}–{{last}} 行", "ページ {{page}} を読み込んでいます",
  ]),
  ko: catalog([
    "첫 행을 머리글로 사용", "CSV 표", "{{column}}열", "전체 {{total}}행 중 {{first}}–{{last}}행",
    "페이지", "전체 {{total}}페이지", "이동", "이전", "다음", "CSV 미리보기 로드 중",
    "이 파일은 비어 있습니다.", "이 파일에는 머리글만 있습니다.", "범위 내 페이지 번호를 입력하세요.",
    "이 파일에는 잘못된 UTF-8 데이터가 있습니다.", "이 파일의 CSV 형식이 잘못되었습니다.",
    "이 파일이 1 GiB 한도를 초과합니다.", "레코드가 100열 한도를 초과합니다.",
    "레코드가 64 KiB 한도를 초과합니다.", "CSV 미리보기 시간이 초과되었습니다.",
    "Kandev에서 CSV 미리보기를 로드할 수 없습니다.",
    "{{first}}–{{last}}행", "{{page}}페이지 불러오는 중",
  ]),
  pseudo: catalog([
    "[Fïïrst rööw ïïs hééàdéer]", "[CSV tààblée]", "[Cöölümn {{column}}]",
    "[Röws {{first}}–{{last}} öf {{total}}]", "[Pààgée]", "[öf {{total}}]", "[Gö]",
    "[Préévïïöus]", "[Nééxt]", "[Lööàdïng CSV préévïéw]", "[Thïs fïïlée ïïs éémpty.]",
    "[Thïs fïïlée cööntàïns öönly à hééàdéer.]", "[Ééntéer à pààgée nümbéer ïn théé rààngee.]",
    "[Thïs fïïlée cööntàïns ïnvàlïd UTF-8.]", "[Thïs fïïlée cööntàïns màlföörméd CSV.]",
    "[Thïs fïïlée éxcééds 1 GiB.]", "[À réécöörd éxcééds 100 cöölümns.]",
    "[À réécöörd éxcééds 64 KiB.]", "[Théé CSV préévïéw tïméd öüt.]",
    "[Kandev cöüld nöt löàd théé CSV préévïéw.]",
    "[Röws {{first}}–{{last}}]", "[Löädïng pägé {{page}}]",
  ]),
};
