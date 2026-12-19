import assert from "node:assert/strict";
import { test } from "node:test";
import { indexCsv } from "../src/csv.js";

const encode = (text) => new TextEncoder().encode(text).buffer;

test("preserves literal, quoted, empty and ragged cells across pages", () => {
  const values = Array.from({ length: 25 }, (_, i) => `row-${i},00123`);
  const csv = indexCsv(encode(`\uFEFFname,count\r\n${values.join("\n")}\n"a,b","c""d","e\r\nf",\nlast\n`));
  assert.equal(csv.columnCount, 4);
  assert.equal(csv.recordCount, 28);
  assert.deepEqual(csv.readPage(1, true).rows[0], ["row-0", "00123"]);
  assert.deepEqual(csv.readPage(2, true).rows, [["a,b", 'c"d', "e\r\nf", ""], ["last"]]);
  assert.deepEqual(csv.readPage(2, false).rows[0], ["row-24", "00123"]);
  assert.deepEqual(csv.readPage(2, true).headers, ["name", "count"]);
  assert.deepEqual(csv.readPage(1, false).rows[0], ["name", "count"]);
});

test("handles empty and header-only files without making a terminal blank record", () => {
  assert.equal(indexCsv(encode("")).recordCount, 0);
  assert.deepEqual(indexCsv(encode("title\r\n")).readPage(1, true).rows, []);
  assert.deepEqual(indexCsv(encode("title\n\n")).readPage(1, true).rows, [[""]]);
});

test("rejects malformed, invalid UTF-8 and over-limit input before returning rows", () => {
  for (const text of ['"no end', 'un"quoted', '"closed"junk', 'a\rb']) {
    assert.throws(() => indexCsv(encode(text)), { message: "invalidCsv" });
  }
  assert.throws(() => indexCsv(Uint8Array.of(0xff).buffer), { message: "invalidEncoding" });
  assert.throws(() => indexCsv(encode(",".repeat(100))), { message: "columnLimit" });
  assert.throws(() => indexCsv(encode("x".repeat(65537))), { message: "recordLimit" });
  assert.throws(() => indexCsv(new ArrayBuffer(64 * 1024 * 1024 + 1)), { message: "sizeLimit" });
});

test("jumps to the end of a 64 MiB CSV within the sparse index budget", () => {
  const bytes = new Uint8Array(64 * 1024 * 1024).fill(10);
  bytes.set([120, 10, 121], bytes.length - 3);
  const csv = indexCsv(bytes.buffer);
  const lastPage = Math.ceil((csv.recordCount - 1) / 25);
  assert.ok(csv.indexBytes <= 11 * 1024 * 1024);
  assert.equal(csv.readPage(lastPage, true).rows.at(-1)[0], "y");
  assert.ok(csv.readPage(lastPage, true).rows.length <= 25);
});
