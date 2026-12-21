import assert from "node:assert/strict";
import { test } from "node:test";
import { openCsv, MAX_BYTES } from "../src/csv.js";

const encode = (text) => new TextEncoder().encode(text);
function fixture(text, ranges = []) {
  const bytes = typeof text === "string" ? encode(text) : text;
  return openCsv(bytes.length, async (offset, length) => {
    ranges.push([offset, length]);
    return bytes.slice(offset, offset + length).buffer;
  });
}

test("preserves literal, quoted, empty and ragged cells across pages", async () => {
  const values = Array.from({ length: 25 }, (_, i) => `row-${i},00123`);
  const csv = fixture(`\uFEFFname,count\r\n${values.join("\n")}\n"a,b","c""d","e\r\nf",\nlast\n`);
  const first = await csv.readPage(1, true);
  assert.equal(first.total, undefined);
  assert.deepEqual(first.rows[0], ["row-0", "00123"]);
  const second = await csv.readPage(2, true);
  assert.equal(second.columnCount, 4);
  assert.equal(second.total, 27);
  assert.deepEqual(second.rows, [["a,b", 'c"d', "e\r\nf", ""], ["last"]]);
  assert.deepEqual(second.headers, ["name", "count"]);
  assert.deepEqual((await csv.readPage(2, false)).rows[0], ["row-24", "00123"]);
  assert.deepEqual((await csv.readPage(1, false)).rows[0], ["name", "count"]);
  assert.equal((await csv.readPage(1, false)).total, 28);
});

test("handles empty, header-only and exact page endings", async () => {
  for (const text of ["", "\uFEFF", "title\r\n"]) {
    assert.deepEqual((await fixture(text).readPage(1, true)).rows, []);
  }
  assert.deepEqual((await fixture("title\n\n").readPage(1, true)).rows, [[""]]);
  assert.equal((await fixture("x\n".repeat(26)).readPage(1, true)).pageCount, 1);
});

test("defers malformed suffixes and rejects invalid encoding and limits", async () => {
  for (const text of ['"no end', 'un"quoted', '"closed"junk', 'a\rb']) {
    const csv = fixture("x\n".repeat(26) + text);
    await csv.readPage(1, true);
    await assert.rejects(csv.readPage(2, true), { message: "invalidCsv" });
  }
  for (const [data, message] of [[Uint8Array.of(255), "invalidEncoding"], [",".repeat(100), "columnLimit"], ["x".repeat(65537), "recordLimit"]]) {
    await assert.rejects(fixture(data).readPage(1, true), { message });
  }
  assert.throws(() => openCsv(MAX_BYTES + 1), { message: "sizeLimit" });
});

test("splits UTF-8, quotes, delimiters and CRLF at each byte", async () => {
  const line = '"café""\r\nx",🙂\r\n';
  for (let split = 0; split < encode(line).length; split++) {
    const csv = fixture("a".repeat(65535 - split) + "\n" + line);
    assert.deepEqual((await csv.readPage(1, true)).rows, [['café"\r\nx', "🙂"]]);
  }
});

test("reads only one window on open and keeps sparse checkpoints on backward seeks", async () => {
  const ranges = [];
  const csv = fixture("x,001\n".repeat(150001), ranges);
  await csv.readPage(1, true);
  await csv.readPage(2, true);
  assert.deepEqual(ranges, [[0, 65536]]);
  const past = await csv.readPage(6001, true);
  assert.equal(past.invalidPage, true);
  assert.equal(past.pageCount, 6000);
  assert.ok(csv.indexBytes <= 132 * 1024);
  const count = ranges.length;
  assert.equal((await csv.readPage(3200, true)).rows.length, 25);
  assert.ok(ranges[count][0] > 300000);
  assert.ok(ranges.every(([, length]) => length <= 262144));
});
