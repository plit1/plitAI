import { redirect } from 'next/navigation';
/** 결제 내역은 MY › 플릿 부스터 패스(/my/passes)로 통합 (데모 v3.0) */
export default function Orders() { redirect('/my/passes'); }
