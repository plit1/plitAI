'use client';
/** 로그인 2단계 입력: 인증 앱 6자리 또는 복구 코드(1회용) */
export function MfaCodeInput({ useRc, setUseRc, value, onChange }: { useRc: boolean; setUseRc: (v: boolean) => void; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      {useRc ? (<>
        <label htmlFor="rcode" className="label">복구 코드</label>
        <input id="rcode" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} autoFocus className="input font-mono tracking-widest" placeholder="XXXX-XXXX-XXXX" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} required />
        <p className="mt-1 text-xs text-ink-mute">2단계 인증을 켤 때 받은 복구 코드 중 하나를 입력하세요. 쓴 코드는 다시 쓸 수 없어요.</p>
      </>) : (<>
        <label htmlFor="otp" className="label">인증 앱의 6자리 코드</label>
        <input id="otp" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} autoFocus className="input tracking-[0.4em]" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} required />
        <p className="mt-1 text-xs text-ink-mute">2단계 인증이 켜진 계정이에요. 5분 안에 입력해주세요.</p>
      </>)}
      <button type="button" className="mt-2 text-xs font-semibold text-cobalt underline" onClick={() => setUseRc(!useRc)}>{useRc ? '인증 앱 코드로 입력' : '인증 앱을 쓸 수 없나요? 복구 코드로 로그인'}</button>
    </div>
  );
}
