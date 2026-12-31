/** 첨부 테스트용 파일: 위치정보가 든 JPEG, 텍스트 청크가 든 PNG */
const seg = (marker: number, payload: Buffer) => { const h = Buffer.alloc(4); h[0] = 0xff; h[1] = marker; h.writeUInt16BE(payload.length + 2, 2); return Buffer.concat([h, payload]); };
const chunk = (type: string, data: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); return Buffer.concat([l, Buffer.from(type, 'latin1'), data, Buffer.alloc(4)]); };
export const JPEG_WITH_GPS = Buffer.concat([
  Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from('JFIF\0\x01\x01', 'latin1')),
  seg(0xe1, Buffer.from('Exif\0\0GPS 37.5665N 126.9780E', 'latin1')), seg(0xfe, Buffer.from('comment', 'latin1')),
  seg(0xdb, Buffer.alloc(65, 1)), Buffer.from([0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0, 0x12, 0x34, 0xff, 0xd9]),
]);
export const PNG_WITH_TEXT = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', Buffer.alloc(13, 1)), chunk('tEXt', Buffer.from('Location\0Seoul', 'latin1')), chunk('IDAT', Buffer.alloc(10, 2)), chunk('IEND', Buffer.alloc(0))]);

