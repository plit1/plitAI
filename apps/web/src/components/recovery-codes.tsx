'use client';
import { useState } from 'react';

/** 2단계 인증 복구 코드: 발급 직후 한 번만 보여준다 (서버는 해시만 저장) */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2 rounded-xl border border-gold/40 bg-gold-tint p-4" role="region" aria-label="복구 코드">
      <p className="text-sm font-bold">복구 코드 {codes.length}개 — 지금 한 번만 보여드려요</p>
      <p className="text-xs text-ink-soft">인증 앱을 쓸 수 없을 때 6자리 코드 대신 입력해요. 코드마다 한 번만 쓸 수 있어요. 안전한 곳(비밀번호 관리자 등)에 보관하세요.</p>
      <ol className="grid grid-cols-2 gap-1 font-mono text-sm" data-testid="recovery-codes">{codes.map((c) => <li key={c} className="rounded bg-surface px-2 py-1">{c}</li>)}</ol>
      <div className="flex gap-2">
        <button type="button" className="btn-ghost border border-ink-line" onClick={() => { navigator.clipboard?.writeText(codes.join('\n')).then(() => setCopied(true)).catch(() => undefined); }}>{copied ? '복사했어요' : '모두 복사'}</button>
        <button type="button" className="btn-primary" onClick={onDone}>보관했어요</button>
      </div>
    </div>
  );
}
