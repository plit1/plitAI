import { redirect } from 'next/navigation';

/** 글쓰기는 커뮤니티 목록의 글쓰기 창(데모 v3.0)으로 통합 */
export default function Write() { redirect('/community'); }
