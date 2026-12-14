import { redirect } from 'next/navigation';
/** 데모 경로(/finder/admin) → 관리자 화면 */
export default function Page() { redirect('/admin/finder'); }
