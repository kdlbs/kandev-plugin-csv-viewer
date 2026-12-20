import { startPreview } from "./preview.js";
import { catalogs } from "./translations.js";

function createWorker() {
  const bundle = new URL(import.meta.url);
  const worker = new URL("./ui/ui/worker.js", bundle);
  worker.search = bundle.search;
  return new Worker(worker, { type: "module" });
}

function createViewer(host) {
  const { createElement: h, useEffect, useRef, useState } = host.React;
  const { Button, Input } = host.ui;

  function Table({ data, scrollArea, t }) {
    function headings() {
      return Array.from({ length: data.columnCount }, (_, column) =>
        h("th", { key: column, scope: "col" },
          data.headers[column] || t("column", { values: { column: column + 1 } })));
    }
    return h("div", {
      className: "kandev-csv-scroll",
      ref: scrollArea,
      tabIndex: 0,
      role: "region",
      "aria-label": t("table"),
    }, h("table", null,
      h("thead", null, h("tr", null, headings())),
      h("tbody", null, data.rows.map((row, index) =>
        h("tr", { key: data.first + index }, Array.from({ length: data.columnCount }, (_, column) =>
          h("td", { key: column }, row[column] ?? "")))))));
  }

  function rangeLabel(data, loading, format, t) {
    if (loading) return t("seeking", { values: { page: format.format(loading) } });
    const values = { first: format.format(data.first + 1), last: format.format(data.end) };
    if (data.total === undefined) return t("partial", { values });
    return t("range", { values: { ...values, total: format.format(data.total) } });
  }

  function Paging({ data, navigate, t, locale, loading }) {
    const [pageInput, setPageInput] = useState(String(data.page));
    const [invalid, setInvalid] = useState(false);
    useEffect(() => setInvalid(!!data.invalidPage), [data]);
    useEffect(() => {
      setPageInput(String(data.page));
      setInvalid(false);
    }, [data.page, data.hasHeader]);
    const format = new Intl.NumberFormat(locale);
    function jump(event) {
      event.preventDefault();
      if (loading) return;
      const page = Number(pageInput);
      if (!/^[0-9]+$/.test(pageInput) || !Number.isSafeInteger(page) || page < 1 || page > data.pageCount) {
        setInvalid(true);
        return;
      }
      setInvalid(false);
      navigate(page);
    }
    return h("div", { className: "kandev-csv-pages" },
      h("span", { className: "kandev-csv-range", role: "status" }, rangeLabel(data, loading, format, t)),
      h("form", { onSubmit: jump, className: "kandev-csv-jump" },
        h("label", null, t("page"), h(Input, {
          type: "text",
          inputMode: "numeric",
          value: pageInput,
          readOnly: !!loading,
          maxLength: 8,
          "aria-invalid": invalid || undefined,
          onChange: (event) => {
            setPageInput(event.target.value);
            setInvalid(false);
          },
        })),
        data.pageCount && h("span", null, t("pageCount", { values: { total: format.format(data.pageCount) } })),
        h(Button, { type: "submit", "aria-disabled": !!loading, size: "sm", variant: "outline" }, t("go"))),
      h("div", { className: "kandev-csv-step" },
        h(Button, { size: "sm", variant: "outline", "aria-disabled": !!loading, disabled: data.page === 1,
          onClick: () => navigate(data.page - 1) }, t("previous")),
        h(Button, { size: "sm", variant: "outline", "aria-disabled": !!loading, disabled: data.page === data.pageCount,
          onClick: () => navigate(data.page + 1) }, t("next"))),
      invalid && h("div", { className: "kandev-csv-range", role: "alert" }, t("invalidPage")));
  }

  function Preview({ file, readRange }) {
    const { t, locale } = host.i18n.useTranslation();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const preview = useRef(null);
    const scrollArea = useRef(null);
    const [loading, setLoading] = useState(null);

    function navigate(page, hasHeader) {
      if (loading) return;
      setLoading(page);
      preview.current?.page(page, hasHeader);
    }

    useEffect(() => {
      const session = startPreview({
        sizeBytes: file.sizeBytes,
        readRange,
        createWorker,
        onPage: (page) => {
          setLoading(null);
          if (page.invalidPage) {
            setData((current) => ({ ...current, invalidPage: true,
              total: page.total ?? current.total, pageCount: page.pageCount ?? current.pageCount }));
            return;
          }
          scrollArea.current?.scrollTo({ top: 0 });
          setData(page);
        },
        onError: setError,
      });
      preview.current = session;
      return () => {
        session.close();
        preview.current = null;
      };
    }, [file.sizeBytes, readRange]);

    function contents() {
      if (error) return h("p", { className: "kandev-csv-status", role: "alert" }, t(error));
      if (!data) return h("p", { className: "kandev-csv-status", role: "status" }, t("loading"));
      if (!data.columnCount) {
        return h("p", { className: "kandev-csv-status", role: "status" }, t("empty"));
      }
      return h(host.React.Fragment, null,
        h("label", { className: "kandev-csv-heading" },
          h("input", { type: "checkbox", disabled: !!loading, checked: data.hasHeader,
            onChange: (event) => navigate(1, event.target.checked) }),
          t("header")),
        h(Table, { data, scrollArea, t }),
        data.total !== 0
          ? h(Paging, { data, t, locale, loading, navigate: (page) => navigate(page, data.hasHeader) })
          : h("p", { className: "kandev-csv-status", role: "status" }, t("headerOnly")));
    }
    return h("div", { className: "kandev-csv", "data-testid": "csv-viewer" }, contents());
  }

  return function CsvViewer(props) {
    return h(Preview, { ...props, key: props.file.generation });
  };
}

window.registerKandevPlugin("kandev-plugin-csv-viewer", {
  initialize(registry, host) {
    if (typeof registry.registerFileViewer !== "function") throw new Error("file_viewer_host_required");
    registry.registerTranslations(catalogs);
    registry.registerFileViewer({ id: "csv", readMode: "range", Component: createViewer(host) });
  },
});
