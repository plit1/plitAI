import { JPEG_WITH_GPS, PNG_WITH_TEXT } from '../../../test/attachment-fixtures';
import { cleanName, sniffAttachment, stripJpeg, stripMetadata, stripPng } from './attachment.rules';


describe('첨부 규칙', () => {
  it('파일 시그니처로 형식 판별 (확장자 무시)', () => {
    expect(sniffAttachment(JPEG_WITH_GPS)).toBe('image/jpeg');
    expect(sniffAttachment(PNG_WITH_TEXT)).toBe('image/png');
    expect(sniffAttachment(Buffer.from('%PDF-1.7\n'))).toBe('application/pdf');
    expect(sniffAttachment(Buffer.from('<svg onload=alert(1)>'))).toBeNull();
    expect(sniffAttachment(Buffer.from('GIF89a'))).toBeNull();
  });
  it('JPEG: EXIF(위치)·주석 제거, 이미지 데이터는 그대로', () => {
    const out = stripJpeg(JPEG_WITH_GPS)!;
    expect(out.toString('latin1')).not.toContain('GPS');
    expect(out.toString('latin1')).not.toContain('comment');
    expect(out.toString('latin1')).toContain('JFIF');
    expect(out.subarray(-5).equals(Buffer.from([0, 0x12, 0x34, 0xff, 0xd9]))).toBe(true);
    expect(out.length).toBeLessThan(JPEG_WITH_GPS.length);
  });
  it('PNG: 텍스트 청크 제거, 깨진 파일은 거부', () => {
    const out = stripPng(PNG_WITH_TEXT)!;
    expect(out.toString('latin1')).not.toContain('Seoul');
    expect(out.toString('latin1')).toContain('IDAT');
    expect(stripPng(PNG_WITH_TEXT.subarray(0, 30))).toBeNull();
    expect(stripJpeg(Buffer.from([0xff, 0xd8, 0x00, 0x01, 0x02, 0x03]))).toBeNull();
    expect(stripMetadata('application/pdf', Buffer.from('%PDF-1'))?.toString()).toBe('%PDF-1');
  });
  it('파일 이름: 경로·위험 문자 제거, 확장자는 실제 형식으로', () => {
    expect(cleanName('../../etc/기출 정리.PNG', 'image/png')).toBe('기출 정리.png');
    expect(cleanName('C:\\Users\\a\\요약<script>.exe', 'application/pdf')).toBe('요약script.pdf');
    expect(cleanName('', 'image/jpeg')).toBe('사진.jpg');
    expect(cleanName('a'.repeat(200), 'application/pdf').length).toBe(80);
  });
});
