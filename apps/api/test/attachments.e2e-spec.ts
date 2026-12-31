import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AttachmentsService } from '../src/modules/community/attachments.service';
import { JPEG_WITH_GPS, PNG_WITH_TEXT } from './attachment-fixtures';
import { createApp, prisma, resetDb, signup } from './helpers';

const bin = (res: request.Response, cb: (e: Error | null, b: Buffer) => void) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); };

describe('게시글 첨부·스터디룸 자료 (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => { process.env.UPLOAD_DIR = '/tmp/plit-test-uploads'; await resetDb(); app = await createApp(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  const up = (auth: Record<string, string>, buf: Buffer, name: string) => http().post('/api/v1/uploads/post-attachment').set(auth).attach('file', buf, name);
  const post = (auth: Record<string, string>, attachmentIds: string[], title = '기출 정리 공유') => http().post('/api/v1/community/posts').set(auth).send({ category: '질문', title, body: '정리한 자료 올려요', attachmentIds });

  it('업로드: 형식은 시그니처로 판별, 사진 위치정보 제거, 한글 파일 이름 유지, 로그인 필요', async () => {
    const a = await signup(app);
    await http().post('/api/v1/uploads/post-attachment').attach('file', PNG_WITH_TEXT, 'x.png').expect(401);
    expect((await up(a.auth, Buffer.from('<svg/>'), 'fake.png').expect(400)).body.code).toBe('FILE_TYPE');
    const r = await up(a.auth, JPEG_WITH_GPS, '필기 요약.jpg').expect(201);
    expect(r.body).toMatchObject({ name: '필기 요약.jpg', type: 'image/jpeg', isImage: true });
    expect(r.body.size).toBeLessThan(JPEG_WITH_GPS.length);
    const f = await http().get(`/api/v1/community/attachments/${r.body.id}`).set(a.auth).buffer(true).parse(bin).expect(200);
    expect(f.body.toString('latin1')).not.toContain('GPS');
    expect(f.headers).toMatchObject({ 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff' });
    expect(f.headers['content-security-policy']).toContain('sandbox');
    // 글에 붙기 전에는 올린 사람만
    const b = await signup(app);
    await http().get(`/api/v1/community/attachments/${r.body.id}`).set(b.auth).expect(404);
  });

  it('글 작성 시 연결(최대 4개, 남의 첨부 불가) → 상세·목록 표시, PDF 는 내려받기 헤더', async () => {
    const a = await signup(app); const b = await signup(app);
    const ids = [] as string[];
    for (let i = 0; i < 5; i++) ids.push((await up(a.auth, PNG_WITH_TEXT, `p${i}.png`).expect(201)).body.id);
    expect((await post(a.auth, ids).expect(400)).body.code).toBe('TOO_MANY_FILES');
    const others = (await up(b.auth, PNG_WITH_TEXT, 'b.png').expect(201)).body.id;
    expect((await post(a.auth, [ids[0], others]).expect(400)).body.code).toBe('INVALID_ATTACHMENT');
    expect(await prisma.communityPost.count({ where: { authorId: a.id } })).toBe(0); // 트랜잭션: 글도 안 생김
    const pdf = (await up(a.auth, Buffer.from('%PDF-1.7\n1 0 obj\n'), '요약.pdf').expect(201)).body.id;
    const p = await post(a.auth, [ids[0], pdf]).expect(201);
    const d = await http().get(`/api/v1/community/posts/${p.body.id}`).set(b.auth).expect(200);
    expect(d.body.attachments.map((x: any) => x.name)).toEqual(['p0.png', '요약.pdf']);
    const list = await http().get('/api/v1/community/posts').set(b.auth).expect(200);
    expect(list.body.items.find((x: any) => x.id === p.body.id)).toMatchObject({ attachmentCount: 2, hasImage: true });
    const dl = await http().get(`/api/v1/community/attachments/${pdf}`).set(b.auth).expect(200);
    expect(dl.headers['content-disposition']).toMatch(/^attachment;.*filename\*=UTF-8''%EC%9A%94%EC%95%BD\.pdf/);
    await http().get(`/api/v1/community/attachments/${pdf}`).expect(401);
    // 이미 붙은 첨부를 다른 글에 재사용 불가
    expect((await post(a.auth, [pdf], '두번째 글이에요').expect(400)).body.code).toBe('INVALID_ATTACHMENT');
  });

  it('글 수정으로 첨부 빼기·추가, 글 삭제·신고 숨김 시 내려받기 차단(운영자는 숨김 글 열람), 정리 배치가 파일 삭제', async () => {
    const a = await signup(app); const b = await signup(app); const op = await signup(app, { role: 'OPERATOR' });
    const x = (await up(a.auth, PNG_WITH_TEXT, 'x.png')).body.id; const y = (await up(a.auth, PNG_WITH_TEXT, 'y.png')).body.id;
    const p = (await post(a.auth, [x]).expect(201)).body.id;
    await http().patch(`/api/v1/community/posts/${p}`).set(a.auth).send({ title: '기출 정리 공유', body: '정리한 자료 올려요', attachmentIds: [y] }).expect(200);
    const d = await http().get(`/api/v1/community/posts/${p}`).set(b.auth).expect(200);
    expect(d.body.attachments.map((f: any) => f.id)).toEqual([y]);
    await http().get(`/api/v1/community/attachments/${x}`).set(a.auth).expect(404);
    await prisma.communityPost.update({ where: { id: p }, data: { status: 'HIDDEN' } });
    await http().get(`/api/v1/community/attachments/${y}`).set(b.auth).expect(404);
    await http().get(`/api/v1/community/attachments/${y}`).set(op.auth).expect(200);
    await prisma.communityPost.update({ where: { id: p }, data: { status: 'VISIBLE' } });
    await http().delete(`/api/v1/community/posts/${p}`).set(a.auth).expect(204);
    await http().get(`/api/v1/community/attachments/${y}`).set(op.auth).expect(404);
    // 미연결 업로드 취소 + 24시간 지난 미연결 정리
    const z = (await up(a.auth, PNG_WITH_TEXT, 'z.png')).body.id; const old = (await up(a.auth, PNG_WITH_TEXT, 'old.png')).body.id;
    await http().delete(`/api/v1/uploads/post-attachment/${z}`).set(b.auth).expect(404);
    await http().delete(`/api/v1/uploads/post-attachment/${z}`).set(a.auth).expect(204);
    await prisma.postAttachment.update({ where: { id: old }, data: { createdAt: new Date(Date.now() - 25 * 3600_000) } });
    const r = await app.get(AttachmentsService).purge();
    expect(r.removed).toBeGreaterThanOrEqual(4); // x, y, z, old
    expect(await prisma.postAttachment.count({ where: { id: { in: [x, y, z, old] } } })).toBe(0);
  });

  it('스터디룸 자료: 비공개 방 글의 첨부는 참여자만, 자료 모아보기, 탈퇴 시 첨부 삭제', async () => {
    await prisma.studyRoom.upsert({ where: { id: 'is-open' }, create: { id: 'is-open', autoShare: false }, update: { autoShare: false } });
    const a = await signup(app); const b = await signup(app); const outsider = await signup(app);
    for (const u of [a, b]) await http().post('/api/v1/challenges/is-open/join').set(u.auth).send({ plan: 'FREE' }).expect(201);
    const f = (await up(a.auth, Buffer.from('%PDF-1.4\n'), '전기 공식.pdf')).body.id;
    const p = await http().post('/api/v1/study-rooms/is-open/posts').set(a.auth).send({ category: '자료·팁', title: '전기 공식 정리', body: '시험 전에 보세요', attachmentIds: [f] }).expect(201);
    expect(p.body.isPublic).toBe(false);
    await http().get(`/api/v1/community/attachments/${f}`).set(b.auth).expect(200);
    await http().get(`/api/v1/community/attachments/${f}`).set(outsider.auth).expect(404);
    const files = await http().get('/api/v1/study-rooms/is-open/files').set(b.auth).expect(200);
    expect(files.body[0]).toMatchObject({ id: f, name: '전기 공식.pdf', postTitle: '전기 공식 정리', isImage: false });
    await http().get('/api/v1/study-rooms/is-open/files').set(outsider.auth).expect(403);
    await http().delete('/api/v1/me').set(a.auth).send({ confirm: '탈퇴합니다' }).expect(204);
    expect((await prisma.postAttachment.findUnique({ where: { id: f } }))?.deletedAt).not.toBeNull();
    await http().get(`/api/v1/community/attachments/${f}`).set(b.auth).expect(404);
    await prisma.studyRoom.update({ where: { id: 'is-open' }, data: { autoShare: true } });
  });
});
