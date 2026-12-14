import { PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { DATA } from "@/config";
import { brand, hexToRgb01 } from "@/config/brand";
import { blocksFrom } from "./checks";

const color = (hex: string) => rgb(...hexToRgb01(hex));
const C = { accent: color(brand.colors.accent), ink: color(brand.colors.ink), quiet: color(brand.colors.quiet), line: color(brand.colors.line), paper: color(brand.colors.paper) };
const W = 612, H = 792; // US Letter

export const APPLY_BOX_TEXT = "Want the rest? Apply to BrandBuilt";
export const BUILT_BY = "Built by Zach AI from your answers and Zach's teaching.";
export const guideTitle = (firstName: string) => `${firstName}'s 2027 Scaling Guide`;
export const pdfFileName = (firstName: string) => `Zach - ${firstName} 2027 Scaling Guide.pdf`;

export interface PdfInput { firstName: string; date: string; output: string; applyLink: string }
export interface PdfOutput { bytes: Uint8Array; pages: number; bodySize: number; margin: number }

/** The built-in PDF fonts cover Western European letters. Anything else loses its accent rather than breaking the file. */
function cleaner(font: PDFFont) {
  const ok = new Set(font.getCharacterSet());
  const keep = (s: string) => Array.from(s).filter((ch) => ok.has(ch.codePointAt(0)!)).join("");
  return (s: string) => Array.from(s).map((ch) => keep(ch) || keep(ch.normalize("NFKD"))).join("");
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${w}` : w;
    if (!cur || font.widthOfTextAtSize(next, size) <= width) cur = next;
    else { lines.push(cur); cur = w; }
  }
  return cur ? [...lines, cur] : lines;
}

async function render(input: PdfInput, body: number, margin: number) {
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const clean = cleaner(reg);
  const name = clean(input.firstName).trim();
  const title = name ? guideTitle(name) : "Your 2027 Scaling Guide";
  doc.setTitle(title);
  doc.setAuthor("Zach, BrandBuilt");
  doc.setLanguage("en-US");

  const width = W - margin * 2, lh = body * 1.36;
  const footerTop = 48; // space kept clear at the bottom of every page
  const pages: PDFPage[] = [];
  let page!: PDFPage, y = 0;
  const newPage = () => { page = doc.addPage([W, H]); pages.push(page); y = H - margin; };
  const room = (h: number) => { if (y - h < footerTop + 8) newPage(); };

  // Top band: Zach in red and BrandBuilt in black on white, closed by a red rule.
  newPage();
  page.drawText(brand.person.toUpperCase(), { x: margin, y: H - 38, size: 15, font: bold, color: C.accent });
  page.drawText(brand.company, { x: W - margin - bold.widthOfTextAtSize(brand.company, 15), y: H - 38, size: 15, font: bold, color: C.ink });
  page.drawRectangle({ x: 0, y: H - 56, width: W, height: 3, color: C.accent });

  y = H - 56 - margin * 0.55;
  let titleSize = 24;
  while (bold.widthOfTextAtSize(title, titleSize) > width && titleSize > 12) titleSize -= 1;
  y -= titleSize;
  page.drawText(title, { x: margin, y, size: titleSize, font: bold, color: C.ink });
  y -= 17;
  page.drawText(`Written for you on ${input.date}`, { x: margin, y, size: 10, font: reg, color: C.quiet });
  y -= 6;

  for (const b of blocksFrom(input.output)) {
    if (b.kind === "heading") {
      const size = body + 3;
      room(size * 2.3 + lh * 2); // never leave a heading alone at the bottom
      y -= body * 1.1 + size;
      page.drawText(clean(b.text), { x: margin, y, size, font: bold, color: C.ink });
      y -= body * 0.5;
      continue;
    }
    const indent = b.kind === "item" ? 20 : 0;
    const lines = wrap(clean(b.text), reg, body, width - indent);
    lines.forEach((ln, i) => {
      room(lh);
      y -= lh;
      if (i === 0 && b.kind === "item") page.drawText(`${b.num}.`, { x: margin, y, size: body, font: bold, color: C.accent });
      page.drawText(ln, { x: margin + indent, y, size: body, font: reg, color: C.ink });
    });
    y -= body * 0.5;
  }

  // Apply box, with the whole box and its visible link clickable.
  const boxH = 58;
  room(boxH + 12);
  y -= 12 + boxH;
  page.drawRectangle({ x: margin, y, width, height: boxH, color: C.paper, borderColor: C.ink, borderWidth: 1.25 });
  page.drawText(APPLY_BOX_TEXT, { x: margin + 16, y: y + 34, size: 13, font: bold, color: C.ink });
  let linkSize = 11;
  const shown = clean(input.applyLink);
  while (reg.widthOfTextAtSize(shown, linkSize) > width - 32 && linkSize > 6) linkSize -= 0.5;
  page.drawText(shown, { x: margin + 16, y: y + 16, size: linkSize, font: reg, color: C.accent });
  page.drawLine({ start: { x: margin + 16, y: y + 14 }, end: { x: margin + 16 + reg.widthOfTextAtSize(shown, linkSize), y: y + 14 }, thickness: 0.6, color: C.accent });
  page.node.set(PDFName.of("Annots"), doc.context.obj([doc.context.register(doc.context.obj({
    Type: "Annot", Subtype: "Link", Rect: [margin, y, margin + width, y + boxH], Border: [0, 0, 0],
    A: { Type: "Action", S: "URI", URI: PDFString.of(input.applyLink) },
  }))]));

  for (const p of pages) {
    p.drawLine({ start: { x: margin, y: footerTop }, end: { x: W - margin, y: footerTop }, thickness: 0.5, color: C.line });
    p.drawText(DATA.disclaimer, { x: margin, y: footerTop - 13, size: 8.5, font: reg, color: C.quiet });
    p.drawText(BUILT_BY, { x: margin, y: footerTop - 25, size: 8.5, font: reg, color: C.quiet });
  }
  return { doc, pages: pages.length };
}

/** 2 pages at most. If the text runs over, margins tighten first, then the text drops to 10.5 points and never lower. */
export async function makePdf(input: PdfInput): Promise<PdfOutput> {
  const layouts: [number, number][] = [[11, 58], [11, 50], [11, 42], [11, 36], [10.5, 36]];
  let out!: PdfOutput;
  for (const [bodySize, margin] of layouts) {
    const r = await render(input, bodySize, margin);
    out = { bytes: await r.doc.save(), pages: r.pages, bodySize, margin };
    if (r.pages <= 2) break;
  }
  return out;
}
