# P2-09 · 교체 가능한 로컬 파일 저장 기반

| | |
|---|---|
| 담당 | Codex |
| 검토 방식 | Codex 자체 검토 |
| 선행 스텝 | P2-08 완료 (`3bf3d4b`) |
| 브랜치 | `codex/p2-09-local-file-storage` |
| 상태 | 자체 검토 완료 |

---

## 지시서 (Codex, 2026-08-04)

### 목표

도메인과 로컬 절대 경로를 분리하는 `StorageAdapter` 계약, 로컬 기본 구현, MIME·크기 정책과 공통 저장 service를 구축한다. `FileObject` 영속화·파일 접근 Guard·Controller는 후속 도메인/API 스텝으로 남긴다.

### 입력

- `docs/현암교회-아키텍처결정.md` §11.1 파일
- `docs/현암교회-기술스펙.md` §10.1 파일
- `docs/현암교회-정책.md` §13 파일 정책
- `docs/현암교회-계층구조.md` §5 FileObject
- 사용자 결정: 교체 가능한 로컬 파일 어댑터

### 산출물

**여기 없는 파일은 수정하지 않는다.**

- `.gitignore`
- `backend/src/app.module.ts`
- `backend/src/common/files/storage-adapter.ts`
- `backend/src/common/files/storage.errors.ts`
- `backend/src/common/files/local-file-storage.adapter.ts`
- `backend/src/common/files/file-upload.policy.ts`
- `backend/src/common/files/file-storage.service.ts`
- `backend/src/common/files/files.module.ts`
- `backend/src/common/files/index.ts`
- `backend/src/common/files/local-file-storage.adapter.spec.ts`
- `backend/src/common/files/file-upload.policy.spec.ts`
- `backend/src/common/files/file-storage.service.spec.ts`
- `docs/작업지시/P2-09-local-file-storage.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`

### 기술 기본값

1. `StorageAdapter`는 `put`, `openReadStream`, `exists`만 노출하고 로컬 경로를 반환하지 않는다.
2. `storage_key`는 CSPRNG 128-bit hex로 만든 `2자리 shard/32자리 key` 불투명 상대 키다.
3. 로컬 root와 실제 파일 경로를 정규화하고 symlink 해석 후에도 root 밖이면 거부한다.
4. 쓰기는 임시 파일에 stream으로 수행하며 성공한 checksum·크기 검증 뒤에만 최종 키로 원자적 이동한다.
5. checksum은 SHA-256 lowercase hex이고, 요청 checksum 불일치 시 blob을 남기지 않는다.
6. MIME은 `FILE_ALLOWED_MIME_TYPES` exact allowlist, 크기는 `FILE_MAX_BYTES`를 사용한다.
7. test 환경의 root 미지정은 module 구성만 가능하게 하되 실제 파일은 test가 만든 임시 root에서만 쓴다.

### 작업 내용

- [x] `StorageAdapter`와 저장 결과·입력 계약을 작성한다.
- [x] 경로 이탈·symlink 이탈을 막는 로컬 stream 저장 구현을 작성한다.
- [x] MIME·선언 크기 정책과 공통 저장 service를 구현한다.
- [x] 크기 초과·checksum 불일치·잘못된 key·없는 blob·입력 stream 오류 경계를 테스트한다.
- [x] FilesModule을 현재 AppModule에 연결하고 runtime 생성 전에는 파일을 쓰지 않게 한다.
- [x] 로컬 storage 산출물을 Git 추적에서 제외한다.
- [x] backend lint·build·Jest와 root gate를 통과시킨다.
- [x] 구현 보고와 진행 원장을 갱신한다.

### 금지

- legacy 경로 읽기·복사
- schema·migration·seed 수정 또는 DB·generate 명령
- `FileObject` repository·Controller·`FileAccessGuard` 선행
- 절대 경로·공개 URL·signed URL 반환
- 업로드 전체를 메모리에 적재
- 확장자나 사용자 파일명을 storage key에 사용
- 파일 소프트 삭제 시 blob 물리 삭제

### 완료 조건

```text
npm.cmd --prefix backend test -- --runInBand common/files
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run build
npm.cmd run gate
git diff --check
schema·migration·seed·Controller 변경 0건
DB 연결·외부 호출·generate 명령 0건
```

### 확인 필요

없음.

---

## 구현 보고 (Codex, 2026-08-04)

### 산출물

- `.gitignore`
- `backend/src/app.module.ts`
- `backend/src/common/files/storage-adapter.ts`
- `backend/src/common/files/storage.errors.ts`
- `backend/src/common/files/local-file-storage.adapter.ts`
- `backend/src/common/files/file-upload.policy.ts`
- `backend/src/common/files/file-storage.service.ts`
- `backend/src/common/files/files.module.ts`
- `backend/src/common/files/index.ts`
- `backend/src/common/files/local-file-storage.adapter.spec.ts`
- `backend/src/common/files/file-upload.policy.spec.ts`
- `backend/src/common/files/file-storage.service.spec.ts`
- `docs/작업지시/P2-09-local-file-storage.md`
- `docs/현암교회-구현계획.md`
- `docs/현암교회-구현진행.md`
- 브랜치 `codex/p2-09-local-file-storage`

### 게이트

```text
npm.cmd --prefix backend test -- --runInBand common/files
통과: 3 suites, 23 tests

npm.cmd --prefix backend run lint
통과

npm.cmd --prefix backend run build
통과

npm.cmd run gate
통과
- 문서 39개·상대 링크 46개
- backend 전체 24 suites·186 tests, schema·migration·금지 식별자·lint·build 통과
- frontend tokens·a11y·build 통과

git diff --check
통과
```

schema·migration·seed·Controller 변경과 DB 연결·외부 호출·generate 명령은 없었다.

### 지시서와 달라진 점

- 없음.

### 판단이 필요했던 지점

- 저장 완료 확정은 같은 디렉터리의 임시 파일을 최종 경로에 atomic hard-link한 뒤 임시 링크를 제거하는 방식으로 정해 기존 blob 충돌 시 덮어쓰지 않게 했다.
- MIME parameter는 제거해 base MIME을 exact allowlist와 대조하고, DB에 저장할 값도 정규화된 base MIME으로 반환한다.
- test 환경에서 root가 없어도 module compile은 가능하도록 지연 생성하며, 실제 adapter 테스트는 OS 임시 디렉터리만 사용했다.

### 자체 검토

#### BLOCKER

- 없음.

#### FIX

- 형식상 유효한 key라도 symlink 해석 결과가 root 밖이면 거부하도록 realpath 경계를 추가하고 실제 junction/symlink 테스트로 고정했다.
- stream 크기 초과·checksum 불일치·입력 stream 오류에서 임시 파일을 항상 정리하게 했다.
- 최종 경로 충돌이 기존 blob 덮어쓰기로 이어지지 않도록 exclusive hard-link 확정으로 보강했다.
- 절대 경로·원본 파일명·공개 URL이 반환 계약에 들어가지 않게 했다.

#### DEFER

- `FileObject` transaction과 삭제·복원은 P3 church 파일 도메인에서 구현한다.
- `FileAccessGuard`, multipart Controller와 인증된 API streaming은 P4 파일 API에서 구현한다.
- object storage adapter는 배포 요구가 생길 때 동일 `StorageAdapter` 계약으로 추가한다.

### 판정

- 완료
