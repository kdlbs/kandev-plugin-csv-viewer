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
    readRange: async () => new ArrayBuffer(16),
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

test("disposal aborts a pending range and ignores a late completion", async () => {
  const sent = [];
  const worker = { postMessage: (request) => sent.push(request), terminate() {} };
  let signal;
  let finishRead;
  const preview = startPreview({
    sizeBytes: 16,
    readRange: (offset,length,value) => {
      assert.deepEqual([offset,length],[3,4]);
      signal = value;
      return new Promise((resolve) => { finishRead = resolve; });
    },
    createWorker: () => worker,
    onPage: () => assert.fail(),
    onError: () => assert.fail(),
  });
  await new Promise(setImmediate);
  worker.onmessage({data:{id:sent[0].id,range:{offset:3,length:4}}});
  preview.close();
  assert.equal(signal.aborted, true);
  finishRead(new ArrayBuffer(4));
  await new Promise(setImmediate);
  assert.equal(sent.length,1);
});
