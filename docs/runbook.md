# 운영 런북 (staging 기준, production 동일 구조)

> 누가 봐도 그대로 따라 할 수 있게 쓴 장애·운영 절차서. 계정 ID·이메일·비밀값은 이 문서에 적지 않는다.
> 표시: 🔒 = 사용자(대표) 승인 필요 · 💰 = AWS 요금 발생

## 0. 기본 정보
| 항목 | 위치 |
|---|---|
| 서비스 주소 | GitHub 변수 `STAGING_URL` (CloudFront 주소) |
| 상태 확인 | `GET /api/v1/health` → `{"status":"ok","db":"ok"}` |
| 서버 접속 | AWS 콘솔 → EC2 → 인스턴스 → 연결 → **Session Manager** (SSH 없음) |
| 서버 파일 | `/opt/plit/` (`deploy.sh`, `current_tag`, `api.env`, `create-admin.sh`) |
| 로그 | CloudWatch 로그 그룹 `/plit/staging/app` (스트림 `api`·`web`·`caddy`) |
| 경보 | SNS `plit-staging-alerts` → 알림 이메일 (GitHub 변수에만 저장) |
| 배포 기록 | GitHub Actions → Deploy staging |

**경보 목록**: EC2 상태 검사(자동 복구) · RDS CPU 80%↑ 15분 · RDS 남은 용량 2GB↓ · API 5xx 5분 5건↑ · 월 예산 80%/100% 예상

## 1. 장애 대응 — "사이트가 안 열려요 / 오류가 나요"
1. **범위 확인** (2분)
   - 주소 접속 → 화면이 뜨는가? / `.../api/v1/health` 응답은?
   - GitHub Actions 에서 **방금 배포가 있었는가?** 있었다면 → [2. 롤백](#2-롤백)부터.
2. **서버 상태** (Session Manager)
   ```bash
   sudo docker ps --format '{{.Names}} {{.Status}} {{.Image}}'
   sudo docker logs --tail 100 plit-api
   ```
   - 컨테이너가 없거나 재시작 반복 → `sudo docker restart plit-api plit-web plit-caddy`
   - `db: error` / DB 연결 오류 → RDS 콘솔에서 인스턴스 상태(사용 가능?)·CPU·연결 수 확인
3. **로그 검색** (CloudWatch Logs Insights, `/plit/staging/app`)
   ```
   fields @timestamp, req.url, res.statusCode, err.message
   | filter res.statusCode >= 500 or msg = "unhandled"
   | sort @timestamp desc | limit 50
   ```
4. **EC2 자체 장애** → 시스템 상태 검사 경보가 EC2 자동 복구(같은 인스턴스를 다른 하드웨어로 옮겨 재시작)를 실행. 15분 넘게 안 돌아오면 EC2 콘솔에서 "인스턴스 재부팅".
5. 복구 후: `ops/staging-check-request.txt` 날짜를 바꿔 push → 전체 점검(13항목) 통과 확인. 원인·조치를 `docs/development-progress.md` 에 기록.

## 2. 롤백
- **자동**: `deploy.sh` 는 새 버전이 상태 확인에 실패하면 직전 태그(`current_tag`)로 스스로 되돌린다.
- **수동 (배포는 성공했지만 기능이 잘못된 경우)**
  - 권장: `develop` 에서 문제 커밋을 `git revert` → push → 자동 배포 (기록이 남는다)
  - 긴급: 서버에서 직전 이미지 태그로 바로 교체
    ```bash
    sudo docker images --format '{{.Repository}}:{{.Tag}} {{.CreatedSince}}' | grep plit-staging-api   # 보관 중인 태그 확인 (7일)
    cd /opt/plit && sudo ./deploy.sh <직전 git sha>
    ```
- **DB 마이그레이션은 되돌리지 않는다** (앞으로만 진행). 그래서 마이그레이션은 항상 "이전 버전 코드도 동작"하게 쓴다: 열 추가 → 코드 전환 → (다음 배포) 옛 열 삭제. 열 삭제·이름 변경이 들어간 배포는 롤백이 안 되므로 PR 에 명시하고 🔒 승인 후 배포.

## 3. DB 복구 🔒 💰
- 자동 백업: 매일 KST 03:00, 보관 staging 7일 / production 14일, **시점 복구(PITR) 5분 단위** 가능. 삭제 시 최종 스냅샷 자동 생성, 삭제 보호 켜짐(production).
- 복구는 **새 DB 인스턴스를 만드는 방식**(기존 DB 는 그대로) → 요금 발생·승인 필요.
  1. RDS 콘솔 → `plit-staging` → 작업 → **특정 시점으로 복원** → 시각 선택, 이름 `plit-staging-restore-YYYYMMDD`, 같은 서브넷 그룹·보안 그룹, 퍼블릭 액세스 **아니요**
  2. 복원본에서 필요한 데이터만 확인·추출할지, 서비스를 통째로 옮길지 결정 (통째 전환 시 SSM 파라미터 `/plit/staging/config` 의 `db_host` 변경 → 재배포)
  3. 끝나면 복원본 삭제 (요금 중단). 전 과정을 감사 기록·진행 기록에 남김
- **복구 리허설**: 출시 전 1회 staging 에서 위 절차 실행 후 회원 수·원장 합계 비교 (db.t4g.micro 1~2시간, 약 $0.05 내외). → 승인 대기 항목

## 4. 관리자 2단계 인증(OTP) 분실
0. **먼저 복구 코드**: OTP 를 켤 때 받은 복구 코드(10개, 1회용)로 로그인 화면 → '복구 코드로 로그인'. 로그인 후 MY → 계정 설정에서 OTP 해제·재등록 또는 복구 코드 새로 받기. 복구 코드를 쓰면 본인에게 앱 알림(남은 개수)이 남는다.
1. **다른 최고관리자가 있을 때**: 관리자 화면 → 회원(/admin/users) → 해당 관리자 → 2단계 인증 초기화(사유 입력, 감사 로그 `USER_MFA_RESET`). 당사자는 다음 로그인 때 OTP 재등록.
2. **유일한 최고관리자가 잃었을 때 (비상 절차)**
   ```bash
   sudo /opt/plit/create-admin.sh 비상용이메일 비상관리자 --allow-additional
   ```
   → 화면의 임시 비밀번호로 로그인 → 비밀번호 변경 → OTP 등록 → 원래 관리자 OTP 초기화 → 비상 계정은 관리자 화면에서 권한 해제·정지. 모든 단계가 감사 로그에 남는다.
3. 예방: **출시 시 최고관리자를 2명** 두고, OTP 앱 백업(기기 이전 기능)을 켜고, 복구 코드를 비밀번호 관리자에 보관한다.

## 5. 비밀값 교체
비밀값은 Secrets Manager `plit-staging/app` 에 있고 **배포할 때** 서버 `api.env` 로 옮겨진다 → 바꾼 뒤 반드시 재배포(Actions → 실패/성공한 마지막 Deploy staging → Re-run, 또는 `sudo ./deploy.sh $(cat current_tag)`).

| 값 | 교체 영향 | 방법 |
|---|---|---|
| `JWT_ACCESS_SECRET` | 로그인 유지됨(새로고침 토큰은 DB 기준). 발급된 15분짜리 접근 토큰만 무효 | 64자 무작위 값으로 바꾸고 재배포 |
| `MFA_ENC_KEY` | **바꾸면 등록된 OTP 전부 복호화 불가, 복구 코드도 전부 무효** | 교체 금지. 유출 시: 전 관리자 OTP 초기화 후 교체 → 재등록 |
| `ORIGIN_VERIFY_SECRET` | CloudFront 헤더와 같아야 함 | 콘솔에서 바꾸지 말 것. Terraform 으로만 (🔒 apply) |
| DB 비밀번호 | RDS 가 관리(자동 교체 가능) | RDS 콘솔 → 관리형 비밀번호 교체 → 재배포 |
| `TOSS_*`, `ANTHROPIC_API_KEY` | 해당 기능만 | 발급처에서 새 키 → 콘솔에서 값 수정 → 재배포 → 옛 키 폐기 |

유출이 의심되면: 키 교체 → 재배포 → 영향 계정은 관리자 화면에서 일시 정지(정지 시 로그인 세션 전부 폐기) → 감사 로그·CloudWatch 조회 → 기록.

## 6. 비용 경보
- 예산 메일(80% 사용 / 100% 초과 예상)을 받으면: AWS 콘솔 → Billing → **Cost Explorer** → 서비스별 → 일별로 원인 확인.
- 흔한 원인: 데이터 전송량 급증(봇) → CloudFront 지표·로그 확인 / 복원 DB 미삭제 / NAT·로드밸런서 같은 미계획 리소스(우리 구성에는 없음).
- 스테이징을 잠시 멈추기(요금 절감): EC2 중지 + RDS 일시 중지(최대 7일, 지나면 자동 시작). 완전 삭제는 🔒 `terraform destroy`.

## 7. 정기 점검
| 주기 | 항목 |
|---|---|
| 매일 | 경보 메일 확인 |
| 매주 | Actions 의 staging 점검 결과 · 5xx 추이 · CSP 위반 보고(`csp-report` 로그) |
| 매월 | 비용 · `pnpm audit --prod` · 관리자 계정 목록(퇴사자 정지) · 백업 보관 확인 |
| 분기 | DB 복구 리허설 🔒💰 · 비밀값 교체 · 이 런북 갱신 |
