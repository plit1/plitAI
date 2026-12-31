/**
 * 게시글 첨부 규칙 (커뮤니티 글·스터디룸 자료 공통, D-076)
 * - 형식은 확장자·Content-Type 이 아니라 파일 시그니처로 판별: JPG·PNG·PDF
 * - 사진의 촬영 위치·기기 정보(EXIF/XMP, PNG 텍스트 청크)는 저장 전에 제거
 */
export const ATTACH_RULES = {
  maxFiles: 4, // 글 하나당
  maxBytes: 5 * 1024 * 1024, // 파일 하나당 5MB
  perDay: 30, // 회원 1인 하루 업로드 수
  orphanHours: 24, // 글에 연결되지 않은 업로드 보관 시간
  nameMax: 80,
} as const;

export type AttachType = 'image/jpeg' | 'image/png' | 'application/pdf';
export const EXT: Record<AttachType, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function sniffAttachment(buf: Buffer): AttachType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(PNG_SIG)) return 'image/png';
  if (buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}

/**
 * JPEG: SOS(이미지 데이터) 전까지의 마커 중 APP1(EXIF·XMP)·APP13(IPTC)·COM(주석) 세그먼트를 뺀다.
 * 구조가 깨진 파일이면 null (업로드 거부).
 */
export function stripJpeg(buf: Buffer): Buffer | null {
  const out: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    if (marker === 0xff) { i += 1; continue; } // 채움 바이트
    if (marker === 0xda) { out.push(buf.subarray(i)); return Buffer.concat(out); } // SOS 이후는 그대로
    if (marker === 0xd9) return null; // 이미지 없이 끝남
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { out.push(buf.subarray(i, i + 2)); i += 2; continue; }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return null;
    const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!drop) out.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return null;
}

/** PNG: 위치·설명이 들어갈 수 있는 eXIf·tEXt·iTXt·zTXt·tIME 청크를 뺀다. 구조가 깨지면 null */
export function stripPng(buf: Buffer): Buffer | null {
  const drop = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
  const out: Buffer[] = [PNG_SIG];
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.subarray(i + 4, i + 8).toString('latin1');
    const end = i + 12 + len;
    if (end > buf.length) return null;
    if (!drop.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') return Buffer.concat(out);
  }
  return null;
}

export function stripMetadata(type: AttachType, buf: Buffer): Buffer | null {
  if (type === 'image/jpeg') return stripJpeg(buf);
  if (type === 'image/png') return stripPng(buf);
  return buf; // PDF 는 내용 변경 없이 보관 (다운로드로만 제공)
}

/** 원래 파일 이름: 경로·제어문자 제거, 길이 제한, 확장자는 실제 형식으로 맞춤 */
export function cleanName(raw: string | undefined, type: AttachType): string {
  let base = (raw ?? '').split(/[\\/]/).pop() ?? '';
  base = base.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '').replace(/\s+/g, ' ').trim();
  base = base.replace(/\.[A-Za-z0-9]{1,5}$/, '');
  if (!base) base = type.startsWith('image/') ? '사진' : '자료';
  const ext = EXT[type];
  return `${base.slice(0, ATTACH_RULES.nameMax - ext.length - 1)}.${ext}`;
}
