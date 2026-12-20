# CSV viewer for Kandev

Inspect CSV files in a read-only table. Use Previous, Next, or the page number
field to reach a specific set of 25 rows. Clear **First row is header** to show
the first record as data.

![First 25 rows before the viewer knows the total](docs/desktop.png)

[View the phone layout](docs/phone.png)

## Install the development package

1. [Build the archive](#build-and-test) for your platform.
2. In Kandev, open **Settings → Plugins → Install plugin → Upload**.
3. Upload `kandev-plugin-csv-viewer-0.1.0.tar.gz`.
4. Open a CSV file. If the editor opens, select **Open with → CSV viewer**.

Kandev opens CSV files as text when the editor can read them. To open files
above the 10 MiB editor limit, use the [Kandev range reader](https://github.com/kdlbs/kandev/pull/6002)
on both the host and executor. This development build requires that change.
Older hosts and executors cannot serve pages.

## CSV support

The viewer accepts UTF-8 comma-separated files up to 1 GiB. It accepts a
UTF-8 byte order mark, LF and CRLF line breaks, quoted commas, escaped quotes,
and multiline values. Each record can use up to 100 columns and 64 KiB of
source bytes. The viewer preserves source order, empty fields, and literal
values such as `00123`. The plugin processes file content locally and uses
Kandev's existing external-file permissions.

The viewer requests up to 64 KiB to start. It reads more only when needed
to complete a page. A jump to a new page can scan all intervening records,
including quoted line breaks. Row and page totals appear after the viewer
reaches the end. If the file changes or the reader expires after five idle
minutes, use **Retry preview** to reopen it.

## Build and test

Set `KANDEV_HOST_SOURCE` to the absolute path of your Kandev checkout.
Use the revision in `.kandev-tooling-ref` for packaging and browser tests.
Run these commands from the plugin directory.

```sh
npm ci
make check-format test vet audit
make verify-package-host KANDEV_TOOLING="$KANDEV_HOST_SOURCE/apps/backend"
```

For all five platforms, replace `verify-package-host` with `verify-package`.
To test the package in Chromium, build the test binaries and web app first.

```sh
pnpm --dir "$KANDEV_HOST_SOURCE/apps" install --frozen-lockfile
make -C "$KANDEV_HOST_SOURCE" build-backend build-web-e2e build-e2e-plugin-package \
  build-e2e-delivery-fixture build-e2e-send-now-fixture
npm run test:package-smoke
```

The smoke test installs the archive into disposable desktop and phone
Chromium sessions. The cross-platform archive includes Linux and macOS binaries
for x86-64 and ARM64, plus a Windows x86-64 binary. Before a public release,
verify the archive on the first supported release with range reads.
