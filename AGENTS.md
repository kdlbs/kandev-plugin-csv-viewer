# CSV viewer plugin

This repository owns `kandev-plugin-csv-viewer`. Keep the plugin ID consistent
in the manifest, module, UI registration, and archive name. Keep the Go
runtime capability-free. Use the host file handle for CSV content and release
the worker when the preview closes.

Run `npm ci` and `make check-format test vet audit` before verifying the package.
Use `make verify-package-host` and `npm run test:package-smoke` with the
compatible Kandev checkout. See the [README](README.md) for the development
host and release requirements. The template's archive and release version
checks apply to every platform package.
