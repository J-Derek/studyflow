import { parseMarkdown, spansText, type Block, type ParseOptions } from '../utils/miniMarkdown';
import { fileNameFor } from './exportDocx';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 50;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM_Y = 54;

type FontKey = 'F1' | 'F2';

interface PdfLine {
  text: string;
  font: FontKey;
  size: number;
  x: number;
  spaceBefore?: number;
  spaceAfter?: number;
}

/** Converts Unicode symbols common in notes/checklists to WinAnsi-safe ASCII for built-in PDF Helvetica. */
function toPdfSafe(raw: string): string {
  return raw
    .replace(/\u2610/g, '[ ]')
    .replace(/\u2611|\u2713|\u2714/g, '[x]')
    .replace(/\u2022/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

function escapePdfString(text: string): string {
  return toPdfSafe(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Word-wraps text to fit within `maxWidth` points using conservative Helvetica average glyph width. */
function wrapText(text: string, fontSize: number, maxWidth: number, bold = false): string[] {
  const avgCharW = fontSize * (bold ? 0.56 : 0.52);
  const maxChars = Math.max(16, Math.floor(maxWidth / avgCharW));
  const out: string[] = [];

  for (const hardLine of text.split('\n')) {
    const words = hardLine.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      if (!current) {
        if (word.length <= maxChars) {
          current = word;
        } else {
          for (let i = 0; i < word.length; i += maxChars) {
            const chunk = word.slice(i, i + maxChars);
            if (i + maxChars < word.length) out.push(chunk);
            else current = chunk;
          }
        }
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ` ${word}`;
      } else {
        out.push(current);
        if (word.length <= maxChars) {
          current = word;
        } else {
          current = '';
          for (let i = 0; i < word.length; i += maxChars) {
            const chunk = word.slice(i, i + maxChars);
            if (i + maxChars < word.length) out.push(chunk);
            else current = chunk;
          }
        }
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function blocksToLines(title: string, blocks: Block[]): PdfLine[] {
  const lines: PdfLine[] = [];
  const cleanTitle = title.trim() || 'Untitled';
  const titleWrapped = wrapText(cleanTitle, 18, CONTENT_W, true);
  titleWrapped.forEach((line, idx) => {
    lines.push({
      text: line,
      font: 'F2',
      size: 18,
      x: MARGIN,
      spaceAfter: idx === titleWrapped.length - 1 ? 10 : 0
    });
  });

  const pushWrapped = (text: string, size: number, font: FontKey, indent = 0, spaceBefore = 0, spaceAfter = 5) => {
    const wrapped = wrapText(text, size, CONTENT_W - indent, font === 'F2');
    wrapped.forEach((line, i) => {
      lines.push({
        text: line,
        font,
        size,
        x: MARGIN + indent,
        spaceBefore: i === 0 ? spaceBefore : 0,
        spaceAfter: i === wrapped.length - 1 ? spaceAfter : 0
      });
    });
  };

  for (const b of blocks) {
    if (b.kind === 'heading') {
      const size = b.level === 1 ? 15 : b.level === 2 ? 13 : 11.5;
      pushWrapped(spansText(b.spans), size, 'F2', 0, 8, 4);
    } else if (b.kind === 'paragraph') {
      pushWrapped(spansText(b.spans), 10.5, 'F1', 0, 0, 6);
    } else if (b.kind === 'list') {
      b.items.forEach((item, i) => {
        const prefix = b.ordered ? `${i + 1}. ` : '- ';
        pushWrapped(`${prefix}${spansText(item)}`, 10.5, 'F1', 12, 0, i === b.items.length - 1 ? 6 : 2);
      });
    } else if (b.kind === 'checklist') {
      b.items.forEach((item, i) => {
        const mark = item.checked ? '[x]' : '[ ]';
        pushWrapped(`${mark} ${spansText(item.spans)}`, 10.5, 'F1', 12, 0, i === b.items.length - 1 ? 6 : 2);
      });
    } else if (b.kind === 'recall') {
      pushWrapped(`Q: ${spansText(b.question)}`, 10.5, 'F2', 0, 2, 2);
      pushWrapped(`A: ${spansText(b.answer)}`, 10.5, 'F1', 12, 0, 6);
    }
  }

  return lines;
}

/** Builds a valid, multi-page PDF 1.4 document from Markdown notes or assignment writing. */
export function buildPdf(title: string, body: string, format: ParseOptions = {}): Blob {
  const blocks = parseMarkdown(body, format);
  const lines = blocksToLines(title, blocks);

  const pages: string[][] = [[]];
  let y = PAGE_H - MARGIN;

  for (const line of lines) {
    const leading = Math.round(line.size * 1.42);
    y -= line.spaceBefore ?? 0;
    if (y - leading < BOTTOM_Y) {
      pages.push([]);
      y = PAGE_H - MARGIN;
    }
    y -= leading;
    pages[pages.length - 1].push(`BT /${line.font} ${line.size} Tf 1 0 0 1 ${line.x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfString(line.text)}) Tj ET`);
    y -= line.spaceAfter ?? 0;
  }

  // Object layout: 1=Catalog, 2=Pages, 3=Helvetica, 4=Helvetica-Bold, then (Page, Content) pairs starting at 5.
  const objects: string[] = [];
  const pageIds: number[] = [];

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(''); // placeholder for object 2 (Pages)
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

  pages.forEach((cmds, idx) => {
    const pageId = 5 + idx * 2;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    const stream = cmds.join('\n');
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(`${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
  });

  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj\n`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export async function downloadPdf(title: string, body: string, format: ParseOptions = {}): Promise<void> {
  const blob = buildPdf(title, body, format);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileNameFor(title, 'pdf');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
