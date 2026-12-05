// Works out what a file really is from its bytes. The file name and the browser's Content-Type are only checked against the result.
import { MAX_ZIP_ENTRIES, MAX_ZIP_UNCOMPRESSED } from './files';

const OOXML = 'application/vnd.openxmlformats-officedocument.';
const ODF = 'application/vnd.oasis.opendocument.';

// Served with a fixed type per kind (never the client's), always as an attachment.
export const KINDS = {
  pdf: { type: 'application/pdf', exts: ['pdf'], label: 'PDF' },
  png: { type: 'image/png', exts: ['png'], label: 'PNG image' },
  jpg: { type: 'image/jpeg', exts: ['jpg', 'jpeg'], label: 'JPG image' },
  webp: { type: 'image/webp', exts: ['webp'], label: 'WebP image' },
  gif: { type: 'image/gif', exts: ['gif'], label: 'GIF image' },
  rtf: { type: 'application/rtf', exts: ['rtf'], label: 'RTF document' },
  text: { type: 'text/plain; charset=utf-8', exts: ['txt', 'md', 'csv'], label: 'text file' },
  docx: { type: `${OOXML}wordprocessingml.document`, exts: ['docx'], label: 'Word document' },
  doc: { type: 'application/msword', exts: ['doc'], label: 'Word document (older format)' },
  pptx: { type: `${OOXML}presentationml.presentation`, exts: ['pptx'], label: 'PowerPoint presentation' },
  ppt: { type: 'application/vnd.ms-powerpoint', exts: ['ppt'], label: 'PowerPoint presentation (older format)' },
  xlsx: { type: `${OOXML}spreadsheetml.sheet`, exts: ['xlsx'], label: 'Excel spreadsheet' },
  xls: { type: 'application/vnd.ms-excel', exts: ['xls'], label: 'Excel spreadsheet (older format)' },
  odt: { type: `${ODF}text`, exts: ['odt'], label: 'OpenDocument text' },
  odp: { type: `${ODF}presentation`, exts: ['odp'], label: 'OpenDocument presentation' },
  ods: { type: `${ODF}spreadsheet`, exts: ['ods'], label: 'OpenDocument spreadsheet' }
} as const;
export type Kind = keyof typeof KINDS;

export const ACCEPTED_LIST = 'PDF, Word (.docx, .doc), PowerPoint (.pptx, .ppt), Excel (.xlsx, .xls), OpenDocument (.odt, .odp, .ods), text (.txt, .md, .csv), RTF, and images (PNG, JPG, WebP, GIF)';

const MACRO = 'Files with macros cannot be attached (Word, PowerPoint and Excel files that can run code). Save a copy without macros as .docx, .pptx or .xlsx, then attach that.';
const PASSWORD = 'Password-protected files cannot be checked, so they cannot be attached. Remove the password, then attach the file again.';
const DAMAGED = 'This file looks damaged or incomplete, so it cannot be attached. Open it and save it again.';

const ok = (kind: Kind) => ({ kind }) as const;
const refuse = (error: string) => ({ error }) as const;

const u16 = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32 = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16)) + b[at + 3] * 0x1000000;
const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);
const decode = (b: Uint8Array) => new TextDecoder().decode(b);

interface ZipEntry {
  name: string;
  flags: number;
  method: number;
  compSize: number;
  size: number;
  localOffset: number;
}

// Reads only the central directory (the index at the end of a ZIP), with every size and count checked against the file.
export function readZip(b: Uint8Array): ZipEntry[] {
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
    if (startsWith(b, [0x50, 0x4b, 0x05, 0x06], i)) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error(DAMAGED);
  const count = u16(b, eocd + 10);
  const cdSize = u32(b, eocd + 12);
  const cdStart = u32(b, eocd + 16);
  if (count > MAX_ZIP_ENTRIES) throw new Error('This archive has too many files to check safely, so it cannot be attached.');
  if (cdStart + cdSize > b.length || count === 0xffff || cdStart === 0xffffffff) throw new Error(DAMAGED);
  const entries: ZipEntry[] = [];
  let total = 0;
  let p = cdStart;
  for (let n = 0; n < count; n++) {
    if (p + 46 > b.length || !startsWith(b, [0x50, 0x4b, 0x01, 0x02], p)) throw new Error(DAMAGED);
    const nameLen = u16(b, p + 28);
    const entry: ZipEntry = {
      name: decode(b.subarray(p + 46, p + 46 + nameLen)),
      flags: u16(b, p + 8),
      method: u16(b, p + 10),
      compSize: u32(b, p + 20),
      size: u32(b, p + 24),
      localOffset: u32(b, p + 42)
    };
    total += entry.size;
    // Zip bomb guard: the declared unpacked total is capped, and a huge file that packs far too small is refused.
    if (total > MAX_ZIP_UNCOMPRESSED) throw new Error('This archive would unpack to more than 200 MB, so it is refused for safety.');
    if (entry.size > 10 * 1024 * 1024 && entry.size > entry.compSize * 100) throw new Error('This archive is compressed too much to check safely, so it cannot be attached.');
    entries.push(entry);
    p += 46 + nameLen + u16(b, p + 30) + u16(b, p + 32);
  }
  return entries;
}

// Reads a short stored (not compressed) entry, such as the ODF "mimetype" file.
function readStored(b: Uint8Array, e: ZipEntry): string {
  if (e.method !== 0 || !startsWith(b, [0x50, 0x4b, 0x03, 0x04], e.localOffset)) throw new Error(DAMAGED);
  const start = e.localOffset + 30 + u16(b, e.localOffset + 26) + u16(b, e.localOffset + 28);
  return decode(b.subarray(start, start + Math.min(e.compSize, 100))).trim();
}

function zipKind(b: Uint8Array): { kind: Kind } | { error: string } {
  let entries: ZipEntry[];
  try {
    entries = readZip(b);
  } catch (err) {
    return refuse((err as Error).message);
  }
  if (entries.some((e) => e.flags & 1)) return refuse(PASSWORD);
  const names = new Set(entries.map((e) => e.name));
  if (entries.some((e) => e.name.endsWith('vbaProject.bin')) || entries.some((e) => e.name.startsWith('Basic/') || e.name.startsWith('Scripts/'))) return refuse(MACRO);
  if (names.has('word/document.xml')) return ok('docx');
  if (names.has('ppt/presentation.xml')) return ok('pptx');
  if (names.has('xl/workbook.xml')) return ok('xlsx');
  const mimetype = entries.find((e) => e.name === 'mimetype');
  if (mimetype) {
    try {
      const odf: Record<string, Kind> = { [`${ODF}text`]: 'odt', [`${ODF}presentation`]: 'odp', [`${ODF}spreadsheet`]: 'ods' };
      const kind = odf[readStored(b, mimetype)];
      if (kind) return ok(kind);
    } catch (err) {
      return refuse((err as Error).message);
    }
  }
  return refuse('ZIP archives cannot be attached, and a Word, PowerPoint or Excel file that is really a ZIP is not recognised. Attach the individual files instead.');
}

// Legacy Office files (OLE2). The stream names inside tell the type; macro and password markers are searched for in UTF-16.
function containsUtf16(b: Uint8Array, s: string) {
  const needle = new Uint8Array(s.length * 2);
  for (let i = 0; i < s.length; i++) needle[i * 2] = s.charCodeAt(i);
  for (let i = 0; i + needle.length <= b.length; i++) {
    if (b[i] !== needle[0]) continue;
    let j = 1;
    while (j < needle.length && b[i + j] === needle[j]) j++;
    if (j === needle.length) return true;
  }
  return false;
}

function oleKind(b: Uint8Array): { kind: Kind } | { error: string } {
  if (containsUtf16(b, '_VBA_PROJECT')) return refuse(MACRO);
  if (containsUtf16(b, 'EncryptionInfo') || containsUtf16(b, 'EncryptedPackage')) return refuse(PASSWORD);
  if (containsUtf16(b, 'WordDocument')) return ok('doc');
  if (containsUtf16(b, 'PowerPoint Document')) return ok('ppt');
  if (containsUtf16(b, 'Workbook') || containsUtf16(b, 'Book')) return ok('xls');
  return refuse(DAMAGED);
}

function textKind(b: Uint8Array): { kind: Kind } | { error: string } {
  if (b.includes(0)) return refuse('This file is not a recognised document type, so it cannot be attached.');
  const lead = decode(b.subarray(0, 512)).trimStart();
  if (lead.startsWith('<')) return refuse('HTML and XML files cannot be attached, because they can run scripts when opened. Save the text as a .txt or .md file.');
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return refuse('This text is not UTF-8. In Excel choose "CSV UTF-8" when saving, or in Notepad save with UTF-8 encoding.');
  }
  return ok('text');
}

// Looks at the first bytes (and, for containers, the index inside) to decide the kind.
function sniff(b: Uint8Array): { kind: Kind } | { error: string } {
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return ok('pdf'); // %PDF-
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return ok('png');
  if (startsWith(b, [0xff, 0xd8, 0xff])) return ok('jpg');
  if (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) return ok('webp'); // RIFF....WEBP
  if (startsWith(b, [0x47, 0x49, 0x46, 0x38]) && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return ok('gif'); // GIF87a / GIF89a
  if (startsWith(b, [0x7b, 0x5c, 0x72, 0x74, 0x66])) return ok('rtf'); // {\rtf
  if (startsWith(b, [0x50, 0x4b, 0x03, 0x04])) return zipKind(b); // PK\x03\x04
  if (startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return oleKind(b);
  if (startsWith(b, [0x4d, 0x5a]) || startsWith(b, [0x7f, 0x45, 0x4c, 0x46]) || startsWith(b, [0xfe, 0xed, 0xfa]) || startsWith(b, [0xca, 0xfe, 0xba, 0xbe])) {
    return refuse('Programs cannot be attached.');
  }
  if (startsWith(b, [0x52, 0x61, 0x72, 0x21]) || startsWith(b, [0x37, 0x7a, 0xbc, 0xaf]) || startsWith(b, [0x1f, 0x8b])) {
    return refuse('RAR, 7z and GZIP archives cannot be attached. Attach the files inside them instead.');
  }
  if (b.length > 1 && b[0] === 0x23 && b[1] === 0x21) return refuse('Scripts cannot be attached.'); // #!
  return textKind(b);
}

// The result for an upload: the kind, or a plain-words reason it was refused.
export function detectKind(bytes: Uint8Array, name: string): { kind: Kind } | { error: string } {
  if (bytes.byteLength === 0) return refuse('This file is empty.');
  const dot = name.lastIndexOf('.');
  const ext = dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
  if (!ext) return refuse(`The file name needs an extension, such as .docx or .pdf. Allowed: ${ACCEPTED_LIST}.`);
  const found = sniff(bytes);
  if ('error' in found) return found;
  const { exts, label } = KINDS[found.kind];
  if (!(exts as readonly string[]).includes(ext)) {
    return refuse(`This file is a ${label}, but it is named .${ext}. Save it as .${exts[0]} and attach it again.`);
  }
  return found;
}
