// Lê modelo, data de captura (EXIF) e estrela (XMP) direto dos bytes do JPEG.
const CAMERAS = ['Canon EOS RP', 'Canon EOS R6m2'];
const latin = new TextDecoder('latin1');

export function accepts(meta) {
  // A estrela não entra no filtro: o JPEG baixado pelo Camera Connect vem sem ela.
  // Parte dos JPEGs do Camera Connect vem sem modelo: a data de captura basta.
  // Print e imagem de WhatsApp não têm nenhum dos dois.
  return meta.model ? CAMERAS.includes(meta.model) : Boolean(meta.takenAt);
}

// Diagnóstico para o teste do seletor: o que chegou no arquivo.
export function inspect(buf) {
  const found = { exif: false, xmp: false, ratingText: null };
  for (const { kind, body } of segments(buf)) {
    found[kind] = true;
    if (kind === 'xmp') found.ratingText ??= latin.decode(body).match(/.{0,12}Rating.{0,16}/s)?.[0] ?? null;
  }
  return found;
}

function* segments(buf) {
  const b = new Uint8Array(buf);
  if (b[0] !== 0xff || b[1] !== 0xd8) return;
  let at = 2;
  while (at + 4 <= b.length && b[at] === 0xff && b[at + 1] !== 0xda && b[at + 1] !== 0xd9) {
    const length = (b[at + 2] << 8) | b[at + 3];
    if (length < 2) break;
    if (b[at + 1] === 0xe1) {
      const body = b.subarray(at + 4, at + 2 + length);
      const head = latin.decode(body.subarray(0, 29));
      if (head.startsWith('Exif\0\0')) yield { kind: 'exif', body };
      else if (head.startsWith('http://ns.adobe.com/xap/1.0/')) yield { kind: 'xmp', body };
    }
    at += 2 + length;
  }
}

export function readMeta(buf) {
  const meta = { model: null, rating: 0, takenAt: null };
  for (const { kind, body } of segments(buf)) {
    if (kind === 'exif') readExif(body.subarray(6), meta);
    else readXmp(latin.decode(body), meta);
  }
  return meta;
}

function readXmp(xml, meta) {
  const found = xml.match(/\b(?:xmp|xap):Rating\s*(?:=\s*["']|>)\s*(-?\d+)/);
  if (found) meta.rating = Number(found[1]);
}

function readExif(t, meta) {
  const v = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const little = t[0] === 0x49;
  const u16 = (at) => v.getUint16(at, little);
  const u32 = (at) => v.getUint32(at, little);
  const text = (entry) => {
    const count = u32(entry + 4);
    const at = count <= 4 ? entry + 8 : u32(entry + 8);
    if (at + count > t.length) return null;
    return latin.decode(t.subarray(at, at + count)).replace(/\0.*$/s, '').trim() || null;
  };
  const walk = (ifd, visit) => {
    const n = u16(ifd);
    for (let i = 0; i < n; i++) visit(u16(ifd + 2 + i * 12), ifd + 2 + i * 12);
  };
  try {
    walk(u32(4), (tag, entry) => {
      if (tag === 0x0110) meta.model = text(entry);
      if (tag === 0x8769) walk(u32(entry + 8), (sub, e) => {
        if (sub === 0x9003) meta.takenAt = text(e);
      });
    });
  } catch (error) {
    // EXIF cortado ou corrompido: fica com o que já foi lido.
    if (!(error instanceof RangeError)) throw error;
  }
}
