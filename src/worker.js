import { indexCsv } from "./csv.js";

const knownErrors = new Set([
  "sizeLimit", "columnLimit", "recordLimit", "invalidEncoding", "invalidCsv", "invalidPage",
]);

let csv;
self.onmessage = ({ data: { id, page, hasHeader, buffer } }) => {
  try {
    if (buffer) csv = indexCsv(buffer);
    const data = csv.readPage(page, hasHeader);
    self.postMessage({ id, data: { ...data, page, hasHeader } });
  } catch (error) {
    self.postMessage({ id, error: knownErrors.has(error.message) ? error.message : "failed" });
  }
};
