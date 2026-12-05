// Tiny real-shaped files built in code for tests. Nothing here is a binary committed to the repo.
const enc = (s: string) => new TextEncoder().encode(s);
const le16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const le32 = (n: number) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
const cat = (...parts: (Uint8Array | number[])[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

export interface ZipFile {
  name: string;
  data?: Uint8Array | string;
  flags?: number; // 1 = encrypted
  method?: number; // 0 = stored
  declaredSize?: number; // lie about the unpacked size (zip bomb shape)
}

// Builds a ZIP with stored entries. Enough structure for the Worker to read the index.
export function makeZip(files: ZipFile[]): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc(f.name);
    const data = typeof f.data === 'string' ? enc(f.data) : (f.data ?? new Uint8Array(0));
    const flags = f.flags ?? 0;
    const method = f.method ?? 0;
    const size = f.declaredSize ?? data.length;
    const local = cat([0x50, 0x4b, 3, 4], le16(20), le16(flags), le16(method), le16(0), le16(0), le32(0), le32(data.length), le32(size), le16(name.length), le16(0), name, data);
    centrals.push(cat([0x50, 0x4b, 1, 2], le16(20), le16(20), le16(flags), le16(method), le16(0), le16(0), le32(0), le32(data.length), le32(size), le16(name.length), le16(0), le16(0), le16(0), le16(0), le32(0), le32(offset), name));
    locals.push(local);
    offset += local.length;
  }
  const cd = cat(...centrals);
  const eocd = cat([0x50, 0x4b, 5, 6], le16(0), le16(0), le16(files.length), le16(files.length), le32(cd.length), le32(offset), le16(0));
  return cat(...locals, cd, eocd);
}

const utf16 = (s: string) => {
  const out = new Uint8Array(s.length * 2);
  for (let i = 0; i < s.length; i++) out[i * 2] = s.charCodeAt(i);
  return out;
};

// Legacy Office file: the OLE2 header plus the stream names that identify the type.
export function makeOle(streams: string[]): Uint8Array {
  return cat([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], new Uint8Array(512), ...streams.map(utf16));
}

export const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
export const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
export const PDF = enc('%PDF-1.7\n%test\n');
export const WEBP = cat(enc('RIFF'), [0, 0, 0, 0], enc('WEBPVP8 '));
export const GIF = cat(enc('GIF89a'), [1, 0, 1, 0]);
export const RTF = enc('{\\rtf1\\ansi hello}');
export const EXE = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
export const ELF = Uint8Array.from([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0]);
export const TEXT = enc('Week 3 notes\nPhotosynthesis: light reactions.\n');
export const CSV = enc('name,score\nWanjiru,71\n');
