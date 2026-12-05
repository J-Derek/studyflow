import { describe, expect, it } from 'vitest';
import { detectKind } from './fileTypes';
import { CSV, EXE, ELF, GIF, JPG, PDF, PNG, RTF, TEXT, WEBP, makeOle, makeZip } from './testdata/fixtures';

const docx = () => makeZip([{ name: '[Content_Types].xml', data: '<Types/>' }, { name: 'word/document.xml', data: '<w:document/>' }]);
const pptx = () => makeZip([{ name: 'ppt/presentation.xml', data: '<p:presentation/>' }]);
const xlsx = () => makeZip([{ name: 'xl/workbook.xml', data: '<workbook/>' }]);
const odf = (mime: string) => makeZip([{ name: 'mimetype', data: mime }, { name: 'content.xml', data: '<office/>' }]);
const ODT = 'application/vnd.oasis.opendocument.text';

describe('accepted types, detected from the bytes', () => {
  it.each([
    ['report.pdf', PDF, 'pdf'],
    ['scan.png', PNG, 'png'],
    ['photo.jpeg', JPG, 'jpg'],
    ['diagram.webp', WEBP, 'webp'],
    ['clip.gif', GIF, 'gif'],
    ['letter.rtf', RTF, 'rtf'],
    ['notes.txt', TEXT, 'text'],
    ['notes.md', TEXT, 'text'],
    ['marks.csv', CSV, 'text'],
    ['essay.docx', docx(), 'docx'],
    ['essay-old.doc', makeOle(['WordDocument']), 'doc'],
    ['talk.pptx', pptx(), 'pptx'],
    ['talk-old.ppt', makeOle(['PowerPoint Document']), 'ppt'],
    ['budget.xlsx', xlsx(), 'xlsx'],
    ['budget-old.xls', makeOle(['Workbook']), 'xls'],
    ['essay.odt', odf(ODT), 'odt'],
    ['talk.odp', odf('application/vnd.oasis.opendocument.presentation'), 'odp'],
    ['budget.ods', odf('application/vnd.oasis.opendocument.spreadsheet'), 'ods']
  ])('accepts %s', (name, bytes, kind) => {
    expect(detectKind(bytes, name)).toEqual({ kind });
  });
});

describe('refused, with a plain reason', () => {
  const refused = (name: string, bytes: Uint8Array) => {
    const r = detectKind(bytes, name);
    expect(r).toHaveProperty('error');
    return (r as { error: string }).error;
  };

  it('refuses a program renamed to .docx', () => {
    expect(refused('essay.docx', EXE)).toMatch(/Programs cannot be attached/);
    expect(refused('essay.docx', ELF)).toMatch(/Programs cannot be attached/);
  });

  it('refuses a plain ZIP named .docx', () => {
    expect(refused('essay.docx', makeZip([{ name: 'notes/readme.txt', data: 'hi' }]))).toMatch(/ZIP archives cannot be attached/);
  });

  it('refuses macro-enabled Office files and anything with a macro project', () => {
    const docm = makeZip([{ name: 'word/document.xml', data: '<d/>' }, { name: 'word/vbaProject.bin', data: 'x' }]);
    expect(refused('essay.docm', docm)).toMatch(/macros/);
    expect(refused('essay.docx', docm)).toMatch(/macros/);
    expect(refused('budget.xlsm', makeZip([{ name: 'xl/workbook.xml', data: '<w/>' }, { name: 'xl/vbaProject.bin', data: 'x' }]))).toMatch(/macros/);
    expect(refused('old.doc', makeOle(['WordDocument', '_VBA_PROJECT']))).toMatch(/macros/);
    expect(refused('essay.odt', makeZip([{ name: 'mimetype', data: ODT }, { name: 'Basic/Standard/Module1.xml', data: 'x' }]))).toMatch(/macros/);
  });

  it('refuses password-protected files', () => {
    expect(refused('essay.docx', makeZip([{ name: 'word/document.xml', data: 'x', flags: 1 }]))).toMatch(/Password-protected/);
    expect(refused('essay.docx', makeOle(['EncryptionInfo', 'EncryptedPackage']))).toMatch(/Password-protected/);
  });

  it('refuses a zip bomb shape: a huge declared unpacked size, and a tiny file that unpacks huge', () => {
    expect(refused('essay.docx', makeZip([{ name: 'word/document.xml', data: 'x', declaredSize: 300_000_000 }]))).toMatch(/more than 200 MB/);
    const packedTooWell = makeZip([{ name: 'word/document.xml', data: new Uint8Array(1000), declaredSize: 20 * 1024 * 1024 }]);
    expect(refused('essay.docx', packedTooWell)).toMatch(/compressed too much/);
  });

  it('refuses HTML, SVG and XML even when named .md or .txt', () => {
    const html = new TextEncoder().encode('<html><script>alert(1)</script></html>');
    expect(refused('notes.md', html)).toMatch(/HTML and XML/);
    expect(refused('notes.txt', new TextEncoder().encode('  <?xml version="1.0"?><x/>'))).toMatch(/HTML and XML/);
    expect(refused('image.md', new TextEncoder().encode('<svg onload="x()"/>'))).toMatch(/HTML and XML/);
  });

  it('refuses scripts, archives other than the office ones, and binary data', () => {
    expect(refused('run.txt', new TextEncoder().encode('#!/bin/sh\necho hi'))).toMatch(/Scripts/);
    expect(refused('pack.pdf', Uint8Array.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]))).toMatch(/RAR, 7z and GZIP/);
    expect(refused('data.txt', Uint8Array.from([0x00, 0x01, 0x02]))).toMatch(/not a recognised/);
  });

  it('refuses text that is not UTF-8 (old Excel CSV)', () => {
    expect(refused('marks.csv', Uint8Array.from([0x6e, 0x61, 0x6d, 0x65, 0x2c, 0xe9]))).toMatch(/not UTF-8/);
  });

  it('refuses a file whose content does not match its extension', () => {
    expect(refused('photo.docx', PNG)).toMatch(/is a PNG image, but it is named .docx/);
    expect(refused('essay.doc', docx())).toMatch(/Word document, but it is named .doc/);
  });

  it('refuses empty, truncated and extension-less files', () => {
    expect(refused('empty.txt', new Uint8Array(0))).toMatch(/empty/);
    expect(refused('essay.docx', docx().subarray(0, 40))).toMatch(/damaged or incomplete/);
    expect(refused('notes', TEXT)).toMatch(/needs an extension/);
  });
});
