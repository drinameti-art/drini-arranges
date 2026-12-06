import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { MAX_PDF_BYTES } from "./shop-rules";

export async function stampSheetPdf(bytes: Uint8Array) {
  if (bytes.length > MAX_PDF_BYTES || new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("Invalid PDF");
  const source = await PDFDocument.load(bytes);
  if (source.getPageCount() < 1 || source.getPageCount() > 200) throw new Error("Invalid page count");
  const full = await PDFDocument.create();
  const font = await full.embedFont(StandardFonts.Helvetica);
  const footer = "© DriniArranges. All rights reserved.";
  // A new bottom margin preserves all music and existing footer content, even on tightly cropped PDFs.
  for (const sourcePage of source.getPages()) {
    const embedded = await full.embedPage(sourcePage);
    const angle = ((sourcePage.getRotation().angle % 360) + 360) % 360;
    const sideways = angle === 90 || angle === 270;
    const width = sideways ? embedded.height : embedded.width;
    const height = sideways ? embedded.width : embedded.height;
    const page = full.addPage([width, height + 36]);
    const position = angle === 90 ? { x: 0, y: height + 36 } : angle === 180 ? { x: width, y: height + 36 } : angle === 270 ? { x: width, y: 36 } : { x: 0, y: 36 };
    page.drawPage(embedded, { ...position, rotate: degrees(-angle) });
    const size = Math.min(8, width / 45);
    page.drawText(footer, { x: (width - font.widthOfTextAtSize(footer, size)) / 2, y: 18, size, font, color: rgb(0.45, 0.45, 0.45) });
  }
  // the preview: the first two pages (one for a single-page piece), each with a diagonal watermark
  const preview = await PDFDocument.create();
  const shown = await preview.copyPages(full, full.getPageCount() > 1 ? [0, 1] : [0]);
  if (!shown.length) throw new Error("Missing first page");
  const previewFont = await preview.embedFont(StandardFonts.HelveticaBold);
  const text = "DriniArranges preview";
  for (const page of shown) {
    preview.addPage(page);
    const size = Math.min(34, page.getWidth() / 15);
    const textWidth = previewFont.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (page.getWidth() - textWidth * Math.cos(Math.PI / 6)) / 2, y: page.getHeight() / 2 - textWidth / 4, size, font: previewFont, rotate: degrees(30), color: rgb(0.48, 0.48, 0.48), opacity: 0.5 });
  }
  return { full: await full.save(), preview: await preview.save(), pages: full.getPageCount() };
}