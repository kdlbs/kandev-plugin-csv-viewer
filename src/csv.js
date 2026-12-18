export const PAGE_SIZE = 25;
export const MAX_BYTES = 64 * 1024 * 1024;
const MAX_RECORD_BYTES = 64 * 1024;
const MAX_COLUMNS = 100;
const INDEX_CHUNK = 4096;
const QUOTE = 34;
const COMMA = 44;
const CR = 13;
const LF = 10;

function validateEncoding(bytes) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunkSize = 64 * 1024;
  try {
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      decoder.decode(bytes.subarray(offset, offset + chunkSize), { stream: true });
    }
    decoder.decode();
  } catch {
    throw new Error("invalidEncoding");
  }
}

// Returns the byte after a record. Only page extraction asks for field values.
function scanRecord(bytes, start, record, field) {
  let fieldStart = start;
  let columns = 1;
  let quoted = false;
  let closed = false;
  let offset = start;
  for (; offset < bytes.length; offset++) {
    const byte = bytes[offset];
    if (offset - start > MAX_RECORD_BYTES) throw new Error("recordLimit");
    if (quoted && !closed) {
      if (byte === QUOTE) {
        if (bytes[offset + 1] === QUOTE) offset++;
        else closed = true;
      }
      continue;
    }
    if (byte === LF || byte === CR) break;
    if (byte === COMMA) {
      field?.(fieldStart, offset, quoted);
      if (++columns > MAX_COLUMNS) throw new Error("columnLimit");
      fieldStart = offset + 1;
      quoted = false;
      closed = false;
      continue;
    }
    if (closed) throw new Error("invalidCsv");
    if (byte === QUOTE) {
      if (offset !== fieldStart) throw new Error("invalidCsv");
      quoted = true;
    }
  }
  if (offset - start > MAX_RECORD_BYTES) throw new Error("recordLimit");
  if (quoted && !closed) throw new Error("invalidCsv");
  if (bytes[offset] === CR && bytes[offset + 1] !== LF) throw new Error("invalidCsv");
  field?.(fieldStart, offset, quoted);
  record?.(columns);
  if (offset === bytes.length) return offset;
  return offset + (bytes[offset] === CR ? 2 : 1);
}

export function indexCsv(buffer) {
  if (buffer.byteLength > MAX_BYTES) throw new Error("sizeLimit");
  const bytes = new Uint8Array(buffer);
  validateEncoding(bytes);
  const start = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  const index = [];
  let recordCount = 0;
  let columnCount = 0;
  const countColumns = (count) => { columnCount = Math.max(columnCount, count); };
  for (let offset = start; offset < bytes.length; recordCount++) {
    if (recordCount % PAGE_SIZE === 0) {
      const entry = recordCount / PAGE_SIZE;
      if (entry % INDEX_CHUNK === 0) index.push(new Uint32Array(INDEX_CHUNK));
      index.at(-1)[entry % INDEX_CHUNK] = offset;
    }
    offset = scanRecord(bytes, offset, countColumns);
  }

  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  function readRow(offset, row) {
    return scanRecord(bytes, offset, undefined, (from, to, quoted) => {
      const value = decoder.decode(bytes.subarray(quoted ? from + 1 : from, quoted ? to - 1 : to));
      row.push(quoted ? value.replaceAll('""', '"') : value);
    });
  }

  const firstRow = [];
  if (recordCount) readRow(start, firstRow);
  function readPage(page, hasHeader) {
    const total = Math.max(0, recordCount - Number(hasHeader));
    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (!Number.isInteger(page) || page < 1 || page > pageCount) throw new Error("invalidPage");

    const rows = [];
    const first = (page - 1) * PAGE_SIZE;
    const end = Math.min(first + PAGE_SIZE, total);
    if (first < end) {
      const entry = page - 1;
      let offset = index[Math.floor(entry / INDEX_CHUNK)][entry % INDEX_CHUNK];
      if (hasHeader) offset = scanRecord(bytes, offset);
      for (let rowNumber = first; rowNumber < end; rowNumber++) {
        const row = [];
        offset = readRow(offset, row);
        rows.push(row);
      }
    }
    return { rows, headers: hasHeader ? firstRow : [], columnCount, total, pageCount, first, end };
  }

  return { columnCount, recordCount, indexBytes: index.length * INDEX_CHUNK * 4, readPage };
}
