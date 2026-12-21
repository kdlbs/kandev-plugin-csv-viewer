import { MAX_BYTES } from "./csv.js";

export function startPreview({ sizeBytes, readRange, createWorker, onPage, onError }) {
  const controller = new AbortController();
  const { signal } = controller;
  let worker;
  let requestId = 0;
  let timer;
  let busy = false;
  let queued;

  function close() {
    controller.abort();
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
  }

  function fail(key) {
    if (signal.aborted) return;
    close();
    onError(key);
  }

  function send(message, transfer = []) {
    timer = setTimeout(() => fail("timeout"), 10000);
    try {
      worker.postMessage(message, transfer);
    } catch {
      fail("failed");
    }
  }

  function request(page, hasHeader) {
    if (!worker) return;
    if (busy) {
      queued = { page, hasHeader };
      return;
    }
    busy = true;
    send({ id: ++requestId, page, hasHeader, sizeBytes });
  }

  async function receive({ data: { id, range, data, error } }) {
    if (signal.aborted || !busy || id !== requestId) return;
    clearTimeout(timer);
    if (range) {
      try {
        const buffer = await readRange(range.offset, range.length, signal);
        if (!signal.aborted && requestId === id) send({ id, buffer }, [buffer]);
      } catch {
        fail("failed");
      }
      return;
    }
    busy = false;
    if (error) return fail(error);
    if (queued) {
      const next = queued;
      queued = undefined;
      request(next.page, next.hasHeader);
    } else onPage(data);
  }

  Promise.resolve().then(() => {
    if (signal.aborted) return;
    if (sizeBytes > MAX_BYTES) return fail("sizeLimit");
    worker = createWorker();
    worker.onmessage = receive;
    worker.onerror = () => fail("failed");
    worker.onmessageerror = () => fail("failed");
    request(1, true);
  }).catch(() => fail("failed"));

  return { page: request, close };
}
