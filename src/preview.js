import { MAX_BYTES } from "./csv.js";

export function startPreview({ sizeBytes, readBytes, createWorker, onPage, onError }) {
  const controller = new AbortController();
  const { signal } = controller;
  let worker;
  let requestId = 0;
  let timer;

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

  function request(page, hasHeader, buffer) {
    if (!worker) return;
    clearTimeout(timer);
    timer = setTimeout(() => fail("timeout"), 10000);
    try {
      worker.postMessage({ id: ++requestId, page, hasHeader, buffer }, buffer ? [buffer] : []);
    } catch {
      fail("failed");
    }
  }

  // Defer reading until after React has had a chance to dispose a temporary mount.
  Promise.resolve().then(async () => {
    if (signal.aborted) return;
    if (sizeBytes > MAX_BYTES) return fail("sizeLimit");
    const buffer = await readBytes(signal);
    if (signal.aborted) return;
    if (buffer.byteLength > MAX_BYTES) return fail("sizeLimit");
    worker = createWorker();
    worker.onmessage = ({ data: { id, data, error } }) => {
      if (signal.aborted || id !== requestId) return;
      clearTimeout(timer);
      if (error) fail(error);
      else onPage(data);
    };
    worker.onerror = () => fail("failed");
    worker.onmessageerror = () => fail("failed");
    request(1, true, buffer);
  }).catch(() => fail("failed"));

  return { page: request, close };
}
