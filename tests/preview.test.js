import assert from "node:assert/strict";
import { test } from "node:test";
import { startPreview } from "../src/preview.js";

test("superseded pages and disposed workers cannot publish results", async () => {
  const requests = [];
  const worker = {
    postMessage: (request) => requests.push(request),
    terminate() { this.terminated = true; },
  };
  const rendered = [];
  const preview = startPreview({
    sizeBytes: 16,
    readBytes: async () => new ArrayBuffer(16),
    createWorker: () => worker,
    onPage: (page) => rendered.push(page),
    onError: (error) => assert.fail(error),
  });
  await new Promise(setImmediate);
  const initial = requests[0];
  const respond = ({ id, page }) => worker.onmessage({ data: { id, data: { page } } });
  respond(initial);
  preview.page(2, true);
  preview.page(3, true);
  respond(requests[1]);
  respond(requests[2]);
  assert.deepEqual(rendered, [{ page: 1 }, { page: 3 }]);

  preview.page(4, true);
  preview.close();
  assert.equal(worker.terminated, true);
  respond(requests[3]);
  assert.equal(rendered.length, 2);
});

test("disposal aborts a pending read and skips worker creation", async () => {
  let signal;
  let finishRead;
  const preview = startPreview({
    sizeBytes: 16,
    readBytes: (value) => {
      signal = value;
      return new Promise((resolve) => { finishRead = resolve; });
    },
    createWorker: () => assert.fail("disposed read created a worker"),
    onPage: () => assert.fail(),
    onError: () => assert.fail(),
  });
  await new Promise(setImmediate);
  preview.close();
  assert.equal(signal.aborted, true);
  finishRead(new ArrayBuffer(16));
  await new Promise(setImmediate);
});
