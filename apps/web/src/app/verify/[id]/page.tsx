'use client';
/**
 * 합격 인증 — 데모 v3.0 Uce. 실제 증빙 업로드 → 운영자 심사 → 승인 시 보상 포인트(원장).
 * 데모의 '예시 결과 제출'·'검토 결과 받기' 시연 버튼은 넣지 않는다.
 */
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Clock, FileUp, Lock } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, ButtonLink, Card, Num, P, PageHead, cx, dLabel } from '@/components/demo-ui';
import { RecordHead, type Dash } from '@/components/record';
import { XPill, type ExamInfo } from '@/components/exam-info';

interface V { status: string; note?: string | null; submittedAt?: string }
const STEPS = ['참여 중', '결과 제출', '검토 중', '승인'];

export default function Verify() {
  const { id } = useParams<{ id: string }>();
  const dash = useApi<Dash>(`/enrollments/${id}/dashboard`);
  const ver = useApi<V>(`/enrollments/${id}/verification`);
  const ex = useApi<ExamInfo>(`/enrollments/${id}/exam-info`);
  const [examNumber, setExamNumber] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if ((dash.loading && !dash.data) || (ver.loading && !ver.data)) return <Spinner />;
  if (dash.error || !dash.data) return <ErrorBox message={dash.error?.message ?? '불러오지 못했어요.'} onRetry={dash.reload} />;
  const d = dash.data, v = ver.data ?? { status: 'none' }, st = v.status;
  const ended = d.daysLeft <= 0;
  const step = st === 'APPROVED' || st === 'FAILED' ? 3 : st === 'REVIEWING' ? 2 : st === 'NEEDS_FIX' || st === 'REJECTED' ? 1 : 0;
  const canSubmit = ended && ['none', 'NEEDS_FIX', 'REJECTED'].includes(st);
  const finalStage = ex.data?.stages[ex.data.stages.length - 1];

  const loadExamNo = async () => {
    if (!finalStage?.reg) return;
    try { setExamNumber((await api<{ examNo: string }>(`/enrollments/${id}/exam-info/${finalStage.key}/reveal`, { method: 'POST' })).examNo); } catch { /* 직접 입력 */ }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) { setMsg({ ok: false, text: '성적 확인서 파일을 선택해주세요.' }); return; }
    setBusy(true); setMsg(null);
    try {
      const fd = new FormData(); fd.append('file', file);
      const up = await api<{ key: string }>('/uploads/evidence', { method: 'POST', body: fd });
      const r = await api<{ message: string }>(`/enrollments/${id}/verification`, { method: 'POST', json: { examNumber, evidenceKey: up.key } });
      setMsg({ ok: true, text: r.message }); ver.reload();
    } catch (err) { setMsg({ ok: false, text: err instanceof ApiError ? err.message : '제출하지 못했어요.' }); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="합격 인증" back={{ href: `/dashboard/${id}`, label: '챌린지 대시보드' }} />
      <RecordHead d={d} className="-mt-2 mb-6" />

      {finalStage && st !== 'APPROVED' && (
        <div className="xp-card rf-mt8" style={{ marginBottom: 16 }}>
          {!finalStage.reg ? (
            <>
              <b>{finalStage.label} 시험정보가 등록되지 않았어요</b>
              <p className="rf-fine">수험번호가 없어도 아래 증빙(성적 확인서 등) 제출로 합격 인증을 신청할 수 있어요.</p>
              <ButtonLink href={`/clear-management/${id}/exam-info`} size="sm" variant="outline" className="rf-mt8">시험정보 등록하기</ButtonLink>
            </>
          ) : (
            <>
              <div className="rf-row"><b>{finalStage.label} 시험정보</b><XPill s={finalStage.status} /></div>
              <p className="rf-fine">등록한 수험번호 {finalStage.reg.masked} · 자동 합격 조회는 연동되지 않아 증빙 제출 후 운영 검토로 확인해요.</p>
            </>
          )}
        </div>
      )}

      <ol className="mb-6 grid grid-cols-4 gap-1" aria-label="인증 진행 단계">
        {STEPS.map((m, g) => (
          <li key={m} className="text-center">
            <div className={cx('h-1.5 rounded-full', g <= step ? (st === 'APPROVED' ? 'bg-clear' : 'bg-cobalt') : 'bg-ink/10')} />
            <div className={cx('mt-2 text-xs font-semibold', g === step ? 'text-ink' : 'text-ink-mute')} aria-current={g === step ? 'step' : undefined}>
              {g === 1 && st === 'NEEDS_FIX' ? '보완 요청' : g === 1 && st === 'REJECTED' ? '반려' : g === 3 && st === 'FAILED' ? '불합격' : m}
            </div>
          </li>
        ))}
      </ol>

      {!ended && st === 'none' && (
        <Card className="text-center">
          <Lock className="mx-auto text-ink-mute" aria-hidden />
          <p className="mt-3 font-bold">시험 종료 후 제출할 수 있어요</p>
          <p className="mt-1 text-sm text-ink-soft">현재 {dLabel(d.daysLeft)} · 시험이 끝나면 결과 제출이 열려요.</p>
          <Button className="mt-5" disabled>결과 제출 (시험 종료 후)</Button>
        </Card>
      )}

      {canSubmit && (
        <Card>
          {(st === 'NEEDS_FIX' || st === 'REJECTED') && <div className="mb-4 rounded-xl bg-risk-tint p-3 text-sm text-risk"><b>{st === 'NEEDS_FIX' ? '보완 요청' : '반려'}</b>{v.note ? ` · ${v.note}` : ''}</div>}
          <h2 className="font-bold">결과를 제출해주세요</h2>
          <p className="mt-1 text-sm text-ink-soft">파일 선택만으로는 합격 처리되지 않아요. 제출 후 검토를 거쳐 승인돼요.</p>
          <form onSubmit={submit} className="mt-4 space-y-4">
            <div>
              <div className="flex items-center justify-between"><label htmlFor="no" className="text-sm font-semibold">수험번호</label>
                {finalStage?.reg && <button type="button" onClick={loadExamNo} className="text-xs font-semibold text-cobalt">등록한 번호 불러오기</button>}</div>
              <input id="no" className="rf-input mt-1" value={examNumber} onChange={(e) => setExamNumber(e.target.value)} required autoComplete="off" />
            </div>
            <label htmlFor="f" className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-ink-line p-4">
              <FileUp className="shrink-0 text-cobalt" aria-hidden />
              <span className="min-w-0 text-sm"><span className="block font-semibold">성적 확인서 (JPG·PNG·PDF, 10MB 이하)</span><span className="block truncate text-ink-mute">{file ? file.name : '파일을 선택해주세요'}</span></span>
              <input id="f" type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="sr-only" />
            </label>
            <p className="text-[11px] text-ink-mute">수험번호는 뒤 4자리만 저장되며, 증빙은 심사 목적으로만 사용돼요.</p>
            {msg && <p role={msg.ok ? 'status' : 'alert'} className={cx('text-sm', msg.ok ? 'text-ink-soft' : 'text-risk')}>{msg.text}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? '제출 중…' : st === 'none' ? '결과 제출' : '결과 다시 제출'}</Button>
          </form>
        </Card>
      )}

      {st === 'REVIEWING' && (
        <Card className="text-center">
          <Clock className="mx-auto text-cobalt" aria-hidden />
          <p className="mt-3 text-lg font-bold">검토 중이에요</p>
          <p className="mt-1 text-sm text-ink-soft">{v.submittedAt && `${new Date(v.submittedAt).toLocaleDateString('ko-KR')} 제출 · `}보통 1~2일 걸려요.</p>
          {msg?.ok && <p role="status" className="mt-3 text-sm text-ink-soft">{msg.text}</p>}
        </Card>
      )}

      {st === 'FAILED' && (
        <Card className="text-center"><p className="font-bold">불합격으로 확인됐어요</p><p className="mt-1 text-sm text-ink-soft">이번 회차는 합격 보상 대상이 아니에요. 다음 회차에 다시 도전해보세요.</p>
          <ButtonLink href="/" className="mt-4">다음 회차 챌린지 보기</ButtonLink></Card>
      )}

      {st === 'APPROVED' && (
        <>
          <section className="rounded-3xl bg-night p-6 text-white">
            <div className="num num-x -rotate-2 text-6xl text-clear">CLEAR!</div>
            <p className="mt-3 font-semibold">{d.cert.name} 합격이 승인됐어요.</p>
            <div className="mt-5 flex items-baseline gap-2"><span className="text-sm text-white/60">지급 보상</span><Num value={`+${d.reward.toLocaleString()}`} unit="P" className="text-4xl text-gold" /></div>
            <p className="mt-1 text-xs text-white/50">포인트 원장에 적립 완료 · 한 참여 건당 1회</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <ButtonLink href="/mall" variant="clear">포인트 사용하기</ButtonLink>
              <ButtonLink href="/my" variant="outline" className="!border-white/20 !bg-transparent !text-white">내 기록 보기</ButtonLink>
            </div>
          </section>
          <h2 className="mb-3 mt-8 text-lg font-bold">다음 챌린지</h2>
          <ButtonLink href="/finder" size="lg" className="w-full">내 자격증 찾기에서 다음 목표 고르기</ButtonLink>
        </>
      )}

      <p className="mt-6 text-center text-xs text-ink-mute">승인 보상: {d.plan === 'PREMIUM' ? '플릿 부스터 패스' : '플릿런'} {P(d.reward)} · 불합격 시 0P</p>
    </div>
  );
}
