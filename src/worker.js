import { openCsv } from "./csv.js";

const knownErrors = new Set([
  "sizeLimit", "columnLimit", "recordLimit", "invalidEncoding", "invalidCsv", "invalidPage",
]);

let csv;
let pending;
let currentId;

function readRange(offset, length) {
  return new Promise((resolve) => {
    pending = resolve;
    self.postMessage({ id: currentId, range: { offset, length } });
  });
}

self.onmessage = async ({ data: { id, page, hasHeader, buffer, sizeBytes } }) => {
  if (buffer) {
    if (id !== currentId || !pending) return;
    const complete = pending;
    pending = undefined;
    complete(buffer);
    return;
  }
  if (pending) return;
  currentId = id;
  try {
    csv ??= openCsv(sizeBytes, readRange);
    const data = await csv.readPage(page, hasHeader);
    self.postMessage({ id, data: { ...data, page, hasHeader } });
  } catch (error) {
    self.postMessage({ id, error: knownErrors.has(error.message) ? error.message : "failed" });
  }
};
