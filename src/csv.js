export const PAGE_SIZE = 25;
export const MAX_BYTES = 1024 ** 3;
const MAX_RECORD_BYTES = 64 * 1024;
const MAX_COLUMNS = 100;
const WINDOW = 64 * 1024;
const QUOTE = 34;
const COMMA = 44;
const CR = 13;
const LF = 10;

// Returns the byte after a record. Only page extraction asks for field values.
function scanRecord(bytes, start, final, record, field) {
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
  if (!final && (offset === bytes.length || (bytes[offset] === CR && offset + 1 === bytes.length))) return null;
  if (quoted && !closed) throw new Error("invalidCsv");
  if (bytes[offset] === CR && bytes[offset + 1] !== LF) throw new Error("invalidCsv");
  field?.(fieldStart, offset, quoted);
  record?.(columns);
  if (offset === bytes.length) return offset;
  return offset + (bytes[offset] === CR ? 2 : 1);
}

function decode(bytes, decoder) {
  try {
    return decoder.decode(bytes);
  } catch {
    throw new Error("invalidEncoding");
  }
}

export function openCsv(size, readRange) {
  if (!Number.isSafeInteger(size) || size < 0 || size > MAX_BYTES) throw new Error("sizeLimit");
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const index = new Uint32Array(2 * (1 + Math.floor(size / WINDOW)));
  let entries = 1;
  let frontier = { record: 0, offset: 0 };
  let windowStart = 0;
  let bytes = new Uint8Array();
  let headers = [];
  let columnCount = 0;
  let recordCount;

  // Keep the unfinished record, including a possible CR or half of an escaped quote.
  async function refill(offset, chunk) {
    const end = windowStart + bytes.length;
    const tail = offset >= windowStart && offset < end ? bytes.subarray(offset - windowStart) : new Uint8Array();
    if (tail.length > MAX_RECORD_BYTES + 1) throw new Error("recordLimit");
    const start = offset + tail.length;
    const length = Math.min(chunk, size - start);
    const part = new Uint8Array(await readRange(start, length));
    if (part.length !== length) throw new Error("failed");
    if (tail.length) {
      bytes = new Uint8Array(tail.length + part.length);
      bytes.set(tail);
      bytes.set(part, tail.length);
    } else bytes = part;
    windowStart = offset;
  }

  function checkpoint(target) {
    if (frontier.record <= target) return frontier;
    let i = entries - 1;
    while (i > 0 && index[i * 2] > target) i--;
    return { record: index[i * 2], offset: index[i * 2 + 1] };
  }

  function advance(record, offset) {
    if (record <= frontier.record) return;
    frontier.record = record;
    frontier.offset = offset;
    if (offset - index[entries * 2 - 1] >= WINDOW) {
      index[entries * 2] = record;
      index[entries * 2 + 1] = offset;
      entries++;
    }
  }

  function countColumns(count) {
    columnCount = Math.max(columnCount, count);
  }

  function parse(start, row) {
    const field = row && ((from, to, quoted) => {
      const value = decode(bytes.subarray(quoted ? from + 1 : from, quoted ? to - 1 : to), decoder);
      row.push(quoted ? value.replaceAll('""', '"') : value);
    });
    const next = scanRecord(bytes, start, windowStart + bytes.length === size, countColumns, field);
    if (!row && next !== null) decode(bytes.subarray(start, next), decoder);
    return next;
  }

  async function readPage(page, hasHeader) {
    if (!Number.isSafeInteger(page) || page < 1 || page > Math.max(1, Math.ceil(size / PAGE_SIZE))) {
      return { invalidPage: true };
    }
    const first = (page - 1) * PAGE_SIZE;
    const target = first + Number(hasHeader);
    let { record, offset } = checkpoint(target);
    const rows = [];
    while (offset < size && record < target + PAGE_SIZE) {
      const chunk = target - record > PAGE_SIZE ? 4 * WINDOW : WINDOW;
      if (offset < windowStart || offset >= windowStart + bytes.length) await refill(offset, chunk);
      if (offset === 0 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
        offset = 3;
        if (offset === size) break;
      }
      const row = record === 0 || record >= target ? [] : undefined;
      const next = parse(offset - windowStart, row);
      if (next === null) {
        await refill(offset, chunk);
        continue;
      }
      if (record === 0) headers = row;
      if (record >= target) rows.push(row);
      offset = windowStart + next;
      advance(++record, offset);
    }
    if (offset === size) recordCount = record;
    const total = recordCount === undefined ? undefined : Math.max(0, recordCount - Number(hasHeader));
    const pageCount = total === undefined ? undefined : Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page > pageCount) return { invalidPage: true, total, pageCount };
    return { rows, headers: hasHeader ? headers : [], columnCount, total, pageCount, first, end: first + rows.length };
  }
  return { readPage, indexBytes: index.byteLength };
}
