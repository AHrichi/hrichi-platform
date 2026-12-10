// Writes three-pages.pdf: the reader's e2e book. Three pages of selectable
// text, a table of contents, a web link and a link inside the book.
// Run with: node apps/products/studytrack/web-e2e/src/fixtures/make-pdf.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const page = (n, extra = '') =>
  `BT /F1 28 Tf 72 700 Td (Study Track test page ${n}) Tj ET\n` +
  `BT /F1 14 Tf 72 660 Td (Chapter ${n}: a sentence you can select.) Tj ET\n` +
  extra;
const links =
  'BT /F1 14 Tf 72 600 Td (Python docs, on the web) Tj ET\n' +
  'BT /F1 14 Tf 72 570 Td (Go to page 3) Tj ET\n';

// Objects in order; `n 0 R` refers to the n-th, from 1.
const objects = [
  '<< /Type /Catalog /Pages 2 0 R /Outlines 12 0 R /PageMode /UseOutlines >>',
  '<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 4 0 R /Annots [10 0 R 11 0 R] >>',
  page(1, links),
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 6 0 R >>',
  page(2),
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents 8 0 R >>',
  page(3),
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Type /Annot /Subtype /Link /Rect [70 595 250 615] /Border [0 0 0] /A << /S /URI /URI (https://docs.python.org/3/) >> >>',
  '<< /Type /Annot /Subtype /Link /Rect [70 565 190 585] /Border [0 0 0] /Dest [7 0 R /Fit] >>',
  '<< /Type /Outlines /First 13 0 R /Last 15 0 R /Count 3 >>',
  '<< /Title (Chapter 1) /Parent 12 0 R /Next 14 0 R /Dest [3 0 R /Fit] >>',
  '<< /Title (Chapter 2) /Parent 12 0 R /Prev 13 0 R /Next 15 0 R /Dest [5 0 R /Fit] >>',
  '<< /Title (Chapter 3) /Parent 12 0 R /Prev 14 0 R /Dest [7 0 R /Fit] >>',
];

let out = '%PDF-1.4\n';
const offsets = [];
objects.forEach((body, i) => {
  offsets.push(out.length);
  const content = body.startsWith('BT')
    ? `<< /Length ${body.length} >>\nstream\n${body}endstream`
    : body;
  out += `${i + 1} 0 obj\n${content}\nendobj\n`;
});
const xref = out.length;
out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const at of offsets) out += `${String(at).padStart(10, '0')} 00000 n \n`;
out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

writeFileSync(
  fileURLToPath(new URL('three-pages.pdf', import.meta.url)),
  out,
  'latin1',
);
