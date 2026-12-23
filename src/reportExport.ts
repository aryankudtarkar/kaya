import type { Report } from "./analysis";
export const formats = [
  "Copy answer",
  "Markdown",
  "CSV",
  "Excel",
  "Print / PDF",
  "Evidence JSON",
  "SVG",
  "PNG",
];
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
type Cell = string | number | null;
export function csv(rows: Cell[][]) {
  return rows
    .map((row) =>
      row
        .map((x) =>
          typeof x === "number"
            ? x
            : '"' +
              (x ?? "Unavailable")
                .replace(/^[\s]*[=+\-@]/, "'$&")
                .replaceAll('"', '""') +
              '"',
        )
        .join(","),
    )
    .join("\r\n");
}
export function workbook(tables: Record<string, Cell[][]>) {
  return (
    '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    Object.entries(tables)
      .map(
        ([k, rows]) =>
          '<Worksheet ss:Name="' +
          escape(k) +
          '"><Table>' +
          rows
            .map(
              (r) =>
                "<Row>" +
                r
                  .map(
                    (v) =>
                      '<Cell><Data ss:Type="' +
                      (typeof v === "number" ? "Number" : "String") +
                      '">' +
                      escape(String(v ?? "Unavailable")) +
                      "</Data></Cell>",
                  )
                  .join("") +
                "</Row>",
            )
            .join("") +
          "</Table></Worksheet>",
      )
      .join("") +
    "</Workbook>"
  );
}
function download(blob: Blob, ext: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "Kaya-report." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
export async function output(
  format: string,
  r: Report,
  info: string[],
  records: Cell[][],
  svg?: SVGSVGElement | null,
) {
  const rows: Cell[][] = [
    ["Group", ...r.columns],
    ...r.keys.map((key, i) => [key, ...r.values[i]]),
  ];
  const meta = [r.title, r.answer, r.period, r.formula, ...info];
  const body = meta.join("\n\n");
  if (format === "Copy answer") return navigator.clipboard.writeText(body);
  if (format === "Print / PDF") {
    const frame = document.createElement("iframe");
    frame.style.cssText =
      "position:fixed;width:1px;height:1px;bottom:0;border:0";
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const title = doc.createElement("h1");
    title.textContent = r.title;
    doc.body.append(title);
    const p = doc.createElement("p");
    p.textContent = body;
    p.style.whiteSpace = "pre-wrap";
    doc.body.append(p);
    if (svg) {
      const plot = svg.cloneNode(true) as SVGSVGElement;
      plot.setAttribute("width", "100%");
      doc.body.append(plot);
    }
    const table = doc.createElement("table");
    table.style.cssText = "width:100%;font:13px sans-serif";
    rows.forEach((row) => {
      const tr = table.insertRow();
      row.forEach(
        (v) => (tr.insertCell().textContent = String(v ?? "Unavailable")),
      );
    });
    doc.body.append(table);
    frame.contentWindow!.print();
    setTimeout(() => frame.remove(), 60000);
    return;
  }
  if (format === "CSV")
    return download(
      new Blob(["\uFEFF" + csv([...meta.map((s) => [s]), [], ...rows])], {
        type: "text/csv",
      }),
      "csv",
    );
  if (format === "Excel")
    return download(
      new Blob(
        [
          workbook({
            Summary: meta.map((s) => [s]),
            Analysis: rows,
            Evidence: records,
          }),
        ],
        { type: "application/vnd.ms-excel" },
      ),
      "xml",
    );
  if (format === "Markdown")
    return download(
      new Blob([
        "# " +
          body +
          "\n\n" +
          [rows[0], rows[0].map(() => "---"), ...rows.slice(1)]
            .map(
              (row) =>
                "| " +
                row
                  .map((x) => String(x ?? "Unavailable").replaceAll("|", "\\|"))
                  .join(" | ") +
                " |",
            )
            .join("\n"),
      ]),
      "md",
    );
  if (format === "Evidence JSON")
    return download(
      new Blob([JSON.stringify({ info, report: r, records }, null, 2)], {
        type: "application/json",
      }),
      "json",
    );
  if (!svg) throw Error("Choose a graphical view first.");
  const plot = svg.cloneNode(true) as SVGSVGElement;
  plot.setAttribute("width", "940");
  plot.setAttribute("height", "370");
  plot.setAttribute("x", "30");
  plot.setAttribute("y", "105");
  const lines = [
    r.title + " · " + r.period,
    r.columns.join(" / ") + " · " + r.unit,
    r.answer,
    info.join(" · "),
    r.keys[0] + " — " + r.keys.at(-1),
  ];
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="550"><rect width="100%" height="100%" fill="white"/>' +
    lines
      .map(
        (v, i) =>
          '<text x="30" y="' +
          [32, 58, 84, 530, 495][i] +
          '" font-family="sans-serif" font-size="' +
          (i ? 14 : 20) +
          '">' +
          escape(v.slice(0, 124)) +
          "</text>",
      )
      .join("") +
    new XMLSerializer().serializeToString(plot) +
    "</svg>";
  const blob = new Blob([xml], { type: "image/svg+xml" });
  if (format === "SVG") return download(blob, "svg");
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 2000;
  canvas.height = 1100;
  canvas.getContext("2d")!.drawImage(img, 0, 0, 2000, 1100);
  canvas.toBlob((b) => b && download(b, "png"));
}
