import { acceptFor, cleanFileName, extensionOf, makeObjectPath, validateFile } from './uploads';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13];
const file = (bytes: number[] | string, name: string, type: string) => new File([typeof bytes === 'string' ? bytes : new Uint8Array(bytes)], name, { type });

describe('validateFile', () => {
  it('accepts a real PNG image', async () => {
    expect(await validateFile(file(PNG, 'a.png', 'image/png'), ['image'])).toMatchObject({ ok: true, ext: 'png', mime: 'image/png' });
  });

  it('rejects SVG (can contain script)', async () => {
    const r = await validateFile(file('<svg onload="alert(1)"/>', 'a.svg', 'image/svg+xml'), ['image', 'document']);
    expect(r).toEqual({ ok: false, error: 'admin.fileTypeNotAllowed' });
  });

  it('rejects content that does not match the extension', async () => {
    const r = await validateFile(file('<html>not an image</html>', 'fake.png', 'image/png'), ['image']);
    expect(r).toEqual({ ok: false, error: 'admin.fileContentMismatch' });
  });

  it('rejects a declared MIME type that contradicts the extension', async () => {
    const r = await validateFile(file(PNG, 'a.png', 'text/html'), ['image']);
    expect(r.ok).toBe(false);
  });

  it('enforces the size limit', async () => {
    const big = new File([new Uint8Array(11 * 1024 * 1024)], 'big.png', { type: 'image/png' });
    expect(await validateFile(big, ['image'])).toMatchObject({ ok: false, error: 'admin.fileTooLarge' });
  });

  it('honours per-field extension restrictions (CV must be PDF)', async () => {
    const md = file('# notes', 'cv.md', 'text/markdown');
    expect(await validateFile(md, ['document'], 'media', ['pdf'])).toMatchObject({ ok: false });
    const pdf = file('%PDF-1.7\n...', 'cv.pdf', 'application/pdf');
    expect(await validateFile(pdf, ['document'], 'media', ['pdf'])).toMatchObject({ ok: true });
  });

  it('only allows zip in the private bucket', async () => {
    const zip = file([0x50, 0x4b, 0x03, 0x04, 1, 2], 'a.zip', 'application/zip');
    expect((await validateFile(zip, ['data'], 'media')).ok).toBe(false);
    expect((await validateFile(zip, ['data'], 'private')).ok).toBe(true);
  });

  it('rejects files with no extension or a double extension trick', async () => {
    expect((await validateFile(file(PNG, 'image', 'image/png'), ['image'])).ok).toBe(false);
    expect((await validateFile(file('<script>', 'a.png.html', 'text/html'), ['image', 'document'])).ok).toBe(false);
  });
});

describe('path helpers', () => {
  it('builds unguessable storage paths', () => {
    const p = makeObjectPath('projects', 'png', new Date('2026-12-12T00:00:00Z'));
    expect(p).toMatch(/^projects\/2026\/[0-9a-f-]{36}\.png$/);
  });
  it('cleans file names', () => {
    expect(cleanFileName('a\u0000b<c>"d\\.png')).toBe('abcd.png');
    expect(cleanFileName('')).toBe('file');
  });
  it('extensionOf / acceptFor', () => {
    expect(extensionOf('Model.ONNX')).toBe('onnx');
    expect(acceptFor(['image'])).toContain('.png');
    expect(acceptFor(['image'])).not.toContain('svg');
  });
});
