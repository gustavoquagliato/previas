// Monta um JPEG mínimo (SOI + APP1 EXIF + APP1 XMP + EOI) para os testes.
const enc = new TextEncoder();

function exif(model, takenAt, little) {
  const t = new Uint8Array(512);
  const v = new DataView(t.buffer);
  t.set(enc.encode(little ? 'II' : 'MM'), 0);
  v.setUint16(2, 42, little);
  v.setUint32(4, 8, little);
  v.setUint16(8, 2, little);
  const entry = (at, tag, type, count, value) => {
    v.setUint16(at, tag, little);
    v.setUint16(at + 2, type, little);
    v.setUint32(at + 4, count, little);
    v.setUint32(at + 8, value, little);
  };
  const m = enc.encode((model ?? '') + '\0');
  entry(10, 0x0110, 2, m.length, 100);
  t.set(m, 100);
  entry(22, 0x8769, 4, 1, 200);
  v.setUint16(200, 1, little);
  const d = enc.encode((takenAt ?? '') + '\0');
  entry(202, 0x9003, 2, d.length, 300);
  t.set(d, 300);
  return t;
}

function segment(payload) {
  const s = new Uint8Array(payload.length + 4);
  s.set([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff]);
  s.set(payload, 4);
  return s;
}

export function fakeJpeg({ model, rating, form = 'attr', takenAt, little = true }) {
  const tiff = exif(model, takenAt, little);
  const parts = [new Uint8Array([0xff, 0xd8])];
  const e = new Uint8Array(6 + tiff.length);
  e.set(enc.encode('Exif\0\0'));
  e.set(tiff, 6);
  parts.push(segment(e));
  if (rating !== undefined) {
    const body = form === 'attr'
      ? `<rdf:Description xmp:Rating="${rating}"/>`
      : `<rdf:Description><xmp:Rating>${rating}</xmp:Rating></rdf:Description>`;
    parts.push(segment(enc.encode(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>${body}</x:xmpmeta>`)));
  }
  parts.push(new Uint8Array([0xff, 0xd9]));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out.buffer;
}
