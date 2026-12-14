import { redirect } from 'next/navigation';

/** 데모 v3.0 경로로 이동: /clear-management/:id/strategy (예전 링크·알림 호환) */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/clear-management/${id}/strategy`);
}
