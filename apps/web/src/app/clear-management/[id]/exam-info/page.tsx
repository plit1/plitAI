'use client';
/** 나의 시험정보 — 데모 v3.0 ExInfoPage. 알림은 기존 알림 센터로 일원화(데모의 별도 인앱 알림 목록은 넣지 않음). */
import { useParams } from 'next/navigation';
import { useApi } from '@/lib/use-api';
import { ErrorBox, Spinner } from '@/components/ui';
import { Card, PageHead } from '@/components/demo-ui';
import { ExamStageForm, type ExamInfo } from '@/components/exam-info';

const POLICY: [string, string][] = [
  ['이용 목적', '합격 발표일 안내, 합격 확인(연동된 기관에 한함) 및 합격 리워드 심사'],
  ['수집 항목', '시험 단계별 수험번호, 시험 접수·수험표 발급 여부 (주민등록번호·기관 비밀번호는 수집하지 않아요)'],
  ['처리 주체', '주식회사 플릿랩스 (PLIT 운영팀)'],
  ['검증 방법', '자동 합격 조회는 연동되지 않았어요. 합격 증빙 제출 후 운영 검토로 확인해요. 공개 명단의 번호 일치만으로 본인으로 보지 않아요.'],
  ['보유 기간', '회원이 삭제하거나 탈퇴하면 즉시 파기 · 그 외 합격 인증 마감 후 90일 이내 파기'],
  ['보호 조치', '서버에 암호화(AES-256-GCM)해 저장, 화면 기본 마스킹, 로그·URL 미기록. 번호 보기는 본인만 가능하고 열람 기록이 남아요.'],
];

export default function ExamInfoPage() {
  const { id } = useParams<{ id: string }>();
  const { data: d, error, loading, reload, setData } = useApi<ExamInfo>(`/enrollments/${id}/exam-info`);
  if (loading && !d) return <Spinner />;
  if (error || !d) return <ErrorBox message={error?.message ?? '시험정보를 불러오지 못했어요.'} onRetry={reload} />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="나의 시험정보" desc="수험번호를 등록하면 발표일 안내와 합격 확인에 활용해요. 등록은 선택이에요." back={{ href: `/clear-management/${id}`, label: 'CLEAR 관리' }} />
      <p className="-mt-2 mb-4 text-sm"><b>{d.cert.name}</b> <span className="text-ink-mute">{d.round}</span></p>
      {d.stages.map((s) => (
        <Card key={s.key} className="rf-mt16"><ExamStageForm info={d} stage={s} onChange={setData} /></Card>
      ))}
      <details className="rf-policy rf-mt16">
        <summary>수험번호 수집·이용 안내</summary>
        <div className="rf-table-wrap"><table className="rf-table"><tbody>
          {POLICY.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}
        </tbody></table></div>
        <p className="rf-fine">동의 버전 {d.consentVersion}</p>
      </details>
    </div>
  );
}
