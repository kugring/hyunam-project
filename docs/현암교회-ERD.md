# 현암교회 — 데이터 관계 ERD

> 기준일: 2026-08-04
> 모든 엔티티는 `created_at`, `updated_at`, `deleted_at`을 가진다. 관계도에서는 가독성을 위해 공통 컬럼을 생략한다.

---

## 1. 사용자·직책·OAuth·카페 계정

```mermaid
erDiagram
  ChurchPosition ||--o{ User : assigns
  User ||--o{ UserOAuthAccount : links
  User ||--o{ UserSession : opens
  User ||--o{ UserPermissionGrant : receives
  User ||--o{ UserPermissionGrant : grants
  User ||--o| CafeAccount : owns
  Team ||--o| CafeAccount : owns
  CafeAccount ||--|| CafeWallet : has

  ChurchPosition {
    bigint id PK
    string code UK
    string name
    int authority_level
    int display_order
  }

  User {
    bigint id PK
    string name
    string nickname
    string email
    string phone_number
    bigint position_id FK
  }

  UserOAuthAccount {
    bigint id PK
    bigint user_id FK
    string provider
    string provider_account_id
    string provider_email
    datetime last_login_at
  }

  UserSession {
    bigint id PK
    bigint user_id FK
    string refresh_token_hash
    datetime expires_at
    datetime last_used_at
  }

  UserPermissionGrant {
    bigint id PK
    bigint grantee_user_id FK
    string permission_code
    string scope_type
    bigint scope_id
    boolean can_delegate
    string grant_source
    bigint granted_by_user_id FK
    bigint revoked_by_user_id FK
  }

  CafeAccount {
    bigint id PK
    string account_type
    bigint user_id FK
    bigint team_id FK
    string display_name
    string pin_hash
    string pin_lookup
    boolean pin_change_required
    boolean is_keeper
  }

  CafeWallet {
    bigint id PK
    bigint cafe_account_id FK_UK
    bigint customer_ledger_account_id FK_UK
    bigint balance
    bigint version
  }
```

관계 규칙:

- OAuth 최초 로그인에 연결이 없으면 성도 레벨 User를 생성한다.
- User 또는 Team 하나당 활성 CafeAccount는 최대 하나다.
- CafeAccount의 `user_id`, `team_id` 중 정확히 하나만 존재한다.
- 활성 CafeAccount의 pin_lookup은 전역 유일하며 숫자 6자리 PIN만으로 개인·단체 계정을 식별한다.
- 초기·재발급 PIN은 pin_change_required=true이고 최초 거래 전 변경한다.
- 조직 관리 API는 UserPermissionGrant의 ORG_MANAGE GLOBAL 또는 해당 조직 scope를 요구한다.
- User 삭제·복원 시 개인 CafeAccount도 같은 트랜잭션에서 삭제·복원한다.
- User에 포인트·PIN·카페지기·조직 역할 컬럼을 두지 않는다.

---

## 2. Team과 특화 조직

```mermaid
erDiagram
  Team ||--o| Praise : specializes
  Team ||--o| Choir : specializes
  Team ||--o| Department : specializes
  Team ||--o| Other : specializes

  Praise ||--o{ PraiseMember : has
  User ||--o{ PraiseMember : joins
  Praise ||--o{ PraiseSetlist : owns
  PraiseSetlist ||--|{ PraiseSetlistItem : contains
  Song ||--o{ PraiseSetlistItem : selected
  Praise ||--o{ PraiseLineup : owns
  PraiseLineup ||--o{ PraiseLineupAssignment : assigns
  User ||--o{ PraiseLineupAssignment : participates
  ServiceOccurrence ||--o{ PraiseSetlist : schedules
  ServiceOccurrence ||--o{ PraiseLineup : schedules

  Choir ||--o{ ChoirMember : has
  User ||--o{ ChoirMember : joins
  Choir ||--o{ ChoirSetlist : owns
  ChoirSetlist ||--|{ ChoirSetlistPiece : contains
  Choir ||--o{ ChoirLineup : owns
  ChoirLineup ||--o{ ChoirLineupAssignment : assigns
  User ||--o{ ChoirLineupAssignment : participates
  ServiceOccurrence ||--o{ ChoirSetlist : schedules
  ServiceOccurrence ||--o{ ChoirLineup : schedules

  Department ||--o{ DepartmentMember : has
  User ||--o{ DepartmentMember : joins
  Other ||--o{ OtherMember : has
  User ||--o{ OtherMember : joins

  Team {
    bigint id PK
    string team_type
  }

  Praise {
    bigint id PK
    bigint team_id FK_UK
    string name
    string description
  }

  PraiseMember {
    bigint id PK
    bigint praise_id FK
    bigint user_id FK
    string part
    boolean is_leader
    datetime joined_at
  }

  ServiceOccurrence {
    bigint id PK
    string title
    string service_type
    datetime starts_at
    string location
  }

  PraiseSetlist {
    bigint id PK
    bigint praise_id FK
    bigint service_occurrence_id FK
    string title
    date service_date
    string scripture_reference
    string theme
    string leader_note
    bigint created_by_id FK
  }

  PraiseSetlistItem {
    bigint id PK
    bigint praise_setlist_id FK
    bigint song_id FK
    int sort_order
    string performance_key
    string tempo_note
    string repeat_note
    int duration_seconds
    bigint source_score_file_id FK
  }

  PraiseLineup {
    bigint id PK
    bigint praise_id FK
    bigint service_occurrence_id FK
    date service_date
    string status
    string note
    bigint created_by_id FK
  }

  PraiseLineupAssignment {
    bigint id PK
    bigint praise_lineup_id FK
    bigint user_id FK
    string part
  }

  Song {
    bigint id PK
    string title
    string artist
    string default_key
    string tags
  }

  Choir {
    bigint id PK
    bigint team_id FK_UK
    string name
    string description
  }

  ChoirMember {
    bigint id PK
    bigint choir_id FK
    bigint user_id FK
    string voice_part
    boolean is_conductor
    boolean is_accompanist
    boolean is_leader
  }

  ChoirSetlist {
    bigint id PK
    bigint choir_id FK
    bigint service_occurrence_id FK
    string title
    date service_date
    bigint created_by_id FK
  }

  ChoirSetlistPiece {
    bigint id PK
    bigint choir_setlist_id FK
    string title
    int sort_order
    int duration_seconds
    bigint score_file_id FK
    string note
  }

  ChoirLineup {
    bigint id PK
    bigint choir_id FK
    bigint service_occurrence_id FK
    date service_date
    string status
    bigint created_by_id FK
  }

  ChoirLineupAssignment {
    bigint id PK
    bigint choir_lineup_id FK
    bigint user_id FK
    string voice_part
  }

  Department {
    bigint id PK
    bigint team_id FK_UK
    string name
    string category
    string description
    string contact
  }

  DepartmentMember {
    bigint id PK
    bigint department_id FK
    bigint user_id FK
    string role
    boolean is_leader
  }

  Other {
    bigint id PK
    bigint team_id FK_UK
    string name
    string description
  }

  OtherMember {
    bigint id PK
    bigint other_id FK
    bigint user_id FK
    string role
    boolean is_leader
  }
```

- Team 하나에는 `team_type`과 일치하는 Praise·Choir·Department·Other 활성 특화 행이 정확히 하나만 존재한다.
- Worship은 ERD 엔티티가 아니라 Praise와 Choir를 묶는 상위 도메인이다.
- 같은 User는 여러 조직에 속할 수 있다.
- 공통 TeamMember와 ServiceLineup은 사용하지 않는다.
- ServiceOccurrence는 Praise·Choir 콘티와 편성이 공유하는 예배 날짜·회차 기준 엔티티다.

---

## 3. 카페 메뉴·주문·현금 요청

```mermaid
erDiagram
  MenuCategory ||--o{ CafeMenu : contains
  CafeMenu ||--o{ CafeMenuOptionGroup : configures
  OptionGroup ||--o{ CafeMenuOptionGroup : assigned
  OptionGroup ||--o{ CafeOption : contains
  CafeAccount ||--o{ CafeOrder : places
  CashOrderRequest ||--o| CafeOrder : creates
  CafeOrder ||--|{ CafeOrderItem : contains
  CafeOrderItem ||--o{ CafeOrderItemOption : selects
  CafeOrder ||--o{ CafeOrderAdjustment : discounts
  CafeOrder ||--o{ CafeOrderStatusHistory : transitions
  CafeOrder ||--o{ WeeklyFreeUsage : consumes
  Promotion ||--o{ CafeOrderAdjustment : applied

  MenuCategory {
    bigint id PK
    string name
    int sort_order
  }

  CafeMenu {
    bigint id PK
    bigint category_id FK
    string name
    bigint base_price
    string description
    bigint image_file_id FK
    int sort_order
  }

  OptionGroup {
    bigint id PK
    string name
    boolean required
    int min_select
    int max_select
  }

  CafeOption {
    bigint id PK
    bigint option_group_id FK
    string name
    bigint additional_price
    boolean is_default
    int sort_order
  }

  CafeMenuOptionGroup {
    bigint id PK
    bigint menu_id FK
    bigint option_group_id FK
    int sort_order
  }

  CashOrderRequest {
    bigint id PK
    string request_number UK
    string call_name
    string status
    json cart_snapshot
    bigint subtotal_amount
    bigint discount_amount
    bigint total_amount
    string idempotency_key UK
    string idempotency_fingerprint
    string resolution_idempotency_key UK
    string resolution_idempotency_fingerprint
    datetime expires_at
    bigint confirmed_by_user_id FK
    datetime confirmed_at
    bigint cafe_order_id FK_UK
  }

  CafeOrder {
    bigint id PK
    string order_number UK
    string idempotency_key UK
    string idempotency_fingerprint
    bigint cafe_account_id FK
    string call_name
    string payment_method
    string status
    bigint subtotal_amount
    bigint discount_amount
    bigint total_amount
    bigint reordered_from_order_id FK
    datetime completed_at
    datetime cancelled_at
    datetime refunded_at
  }

  CafeOrderItem {
    bigint id PK
    bigint order_id FK
    bigint menu_id FK
    string menu_name_snapshot
    string menu_category_snapshot
    bigint base_unit_price_snapshot
    int quantity
    bigint gross_amount
    bigint discount_amount
    bigint net_amount
  }

  CafeOrderItemOption {
    bigint id PK
    bigint order_item_id FK
    bigint option_id FK
    string option_group_name_snapshot
    string option_name_snapshot
    bigint option_unit_price_snapshot
    int quantity
  }

  CafeOrderAdjustment {
    bigint id PK
    bigint order_id FK
    bigint promotion_id FK
    string adjustment_type
    string promotion_name_snapshot
    bigint amount
    json metadata
  }

  CafeOrderStatusHistory {
    bigint id PK
    bigint order_id FK
    string from_status
    string to_status
    string idempotency_key UK
    string idempotency_fingerprint
    bigint changed_by_user_id FK
    string reason
  }

  WeeklyFreeUsage {
    bigint id PK
    bigint cafe_account_id FK
    bigint order_id FK
    date week_start
    bigint amount
    string usage_type
  }

  Promotion {
    bigint id PK
    string name
    string promotion_type
    json conditions
    json benefit
    datetime starts_at
    datetime ends_at
    int priority
  }

  CafeSetting {
    bigint id PK
    string key UK
    json value
  }
```

- 현금 확인 전 CashOrderRequest만 존재하고 확인 후 CafeOrder가 생성된다.
- CashOrderRequest 가격은 5분 동안 보장한다.
- 메뉴 품절·판매 중지는 CafeMenu.deleted_at을 설정하고 재판매 시 복원한다.
- 주문은 스냅샷으로 과거 영수증을 보존한다.
- CafeOrder idempotency_key·fingerprint가 0원 포인트 주문까지 포함한 주문 command 재생·충돌의 기준이다.
- CafeOrderStatusHistory의 nullable idempotency key·fingerprint는 외부 완료·취소·환불 command의 재생·충돌 기준이다.
- CafeSetting은 TTS·PIN 제한·충전 범위·주간 경계의 허용된 운영 키만 저장한다.
- Promotion은 schema_version 1의 FIXED_AMOUNT·PERCENTAGE·WEEKLY_FREE JSON 계약을 사용한다.

---

## 4. 포인트 충전·복식 원장

```mermaid
erDiagram
  CafeAccount ||--|| CafeWallet : owns
  CafeWallet ||--|| CafeLedgerAccount : projects
  CafeLedgerTransaction ||--|{ CafeLedgerEntry : posts
  CafeLedgerAccount ||--o{ CafeLedgerEntry : receives
  CafeAccount ||--o{ PointChargeRequest : requests
  PointChargeRequest ||--o| CafeLedgerTransaction : resolves
  CafeOrder ||--o{ CafeLedgerTransaction : sources
  CafeAccount ||--o{ CafeLedgerTransaction : acts
  User ||--o{ CafeLedgerTransaction : operates

  PointChargeRequest {
    bigint id PK
    bigint cafe_account_id FK
    bigint amount
    string status
    bigint requested_by_user_id FK
    bigint resolved_by_user_id FK
    datetime expires_at
    datetime resolved_at
    string idempotency_key UK
    string idempotency_fingerprint
    string resolution_idempotency_key UK
    string resolution_idempotency_fingerprint
    bigint ledger_transaction_id FK_UK
  }

  CafeLedgerAccount {
    bigint id PK
    string account_type
    bigint cafe_wallet_id FK_UK
    string name
  }

  CafeLedgerTransaction {
    bigint id PK
    string transaction_type
    string source_type
    bigint source_id
    string idempotency_key UK
    bigint reversal_of_transaction_id FK
    bigint actor_user_id FK
    bigint actor_cafe_account_id FK
    json metadata
    datetime occurred_at
  }

  CafeLedgerEntry {
    bigint id PK
    bigint ledger_transaction_id FK
    bigint ledger_account_id FK
    string direction
    bigint amount
    bigint balance_after
  }
```

- 각 거래의 차변 합계와 대변 합계는 동일하다.
- CUSTOMER_WALLET은 credit-normal이며 Wallet.balance는 credit-debit 투영값이다.
- POINT_ISSUANCE·SALES_CLEARING·ADJUSTMENT는 유형별 활성 시스템 계정 하나를 seed한다.
- REVERSAL은 원거래당 최대 하나이며 원분개 방향을 반대로 추가한다.
- Wallet.balance는 원장의 투영값이며 정기 대사한다.
- 업무상 환불 취소 거래는 없다.
- PointChargeRequest는 WAITING·COMPLETED·CANCELLED·EXPIRED 상태와 생성 후 5분 expires_at을 가진다.
- 생성과 complete·cancel은 생성·해결 멱등 필드를 분리하고 COMPLETED만 POINT_CHARGE 원장과 연결한다.
- 직접 충전은 DIRECT_POINT_CHARGE source로 동일 원장 규칙을 사용한다.
- 포인트 충전 원장은 포인트 발행만 기록하며 실제 현금 수납 회계는 포함하지 않는다.

---

## 5. 교회 콘텐츠·파일

```mermaid
erDiagram
  User ||--o{ Notice : creates
  User ||--o{ CommunityPost : writes
  User ||--o{ Bulletin : uploads
  User ||--o{ ChurchMedia : uploads
  User ||--o{ ResourceFile : uploads
  User ||--o{ Gallery : creates
  Gallery ||--o{ Photo : contains
  FileObject ||--o{ Bulletin : stores
  FileObject ||--o{ ChurchMedia : stores
  FileObject ||--o{ ResourceFile : stores
  FileObject ||--o{ Photo : stores

  FileObject {
    bigint id PK
    string storage_key UK
    string original_name
    string mime_type
    bigint size
    string checksum
    string access_scope
    int minimum_authority_level
    bigint uploaded_by_user_id FK
  }

  Notice {
    bigint id PK
    string title
    text content
    boolean is_pinned
    bigint created_by_user_id FK
  }

  CommunityPost {
    bigint id PK
    string title
    text content
    bigint author_user_id FK
  }

  Bulletin {
    bigint id PK
    string title
    date service_date
    bigint file_id FK
    bigint created_by_user_id FK
  }

  ChurchMedia {
    bigint id PK
    string media_type
    string title
    string description
    date service_date
    string source_type
    string external_url
    bigint file_id FK
    bigint created_by_user_id FK
  }

  ResourceFile {
    bigint id PK
    string title
    string description
    string category
    bigint file_id FK
    bigint created_by_user_id FK
  }

  Gallery {
    bigint id PK
    string title
    string description
    bigint cover_photo_id FK
    bigint created_by_user_id FK
  }

  Photo {
    bigint id PK
    bigint gallery_id FK
    bigint file_id FK
    string caption
    int sort_order
  }
```

`ChurchMedia`는 설교·특별집회 영상을 담당하고 Worship은 Praise·Choir 통합 영역으로만 사용한다.

---

## 6. 연습방·콘티 곡 버전

```mermaid
erDiagram
  Team ||--o{ PracticeRoom : opens
  PraiseSetlist ||--o{ PracticeRoom : practices
  ChoirSetlist ||--o{ PracticeRoom : practices
  PracticeRoom ||--|{ PracticeRoomItem : snapshots
  PraiseSetlistItem ||--o{ PracticeRoomItem : originates
  ChoirSetlistPiece ||--o{ PracticeRoomItem : originates
  PracticeRoomItem ||--|{ PracticeItemVersion : versions
  PracticeRoomItem o|--|| PracticeItemVersion : current
  PracticeItemVersion o|--o{ PracticeItemVersion : precedes
  PracticeItemVersion ||--o{ PracticeAnnotation : annotates
  PracticeItemVersion ||--o{ PracticeRender : renders
  FileObject ||--o{ PracticeItemVersion : sources
  FileObject ||--o{ PracticeRender : stores
  User ||--o{ PracticeRoom : opens
  User ||--o{ PracticeItemVersion : creates
  User ||--o{ PracticeAnnotation : authors
  User ||--o{ PracticeRender : requests

  PracticeRoom {
    bigint id PK
    bigint team_id FK
    bigint praise_setlist_id FK
    bigint choir_setlist_id FK
    string status
    bigint opened_by_user_id FK
    datetime opened_at
    datetime closed_at
  }

  PracticeRoomItem {
    bigint id PK
    bigint practice_room_id FK
    bigint praise_setlist_item_id FK
    bigint choir_setlist_piece_id FK
    bigint current_version_id FK
  }

  PracticeItemVersion {
    bigint id PK
    bigint practice_room_item_id FK
    bigint previous_version_id FK
    string version_source
    int version_number
    string source_fingerprint
    bigint source_file_id FK
    string title_snapshot
    string artist_snapshot
    int sort_order
    string performance_key
    string tempo_note
    string repeat_note
    text item_note
    bigint created_by_user_id FK
  }

  PracticeAnnotation {
    bigint id PK
    bigint practice_item_version_id FK
    int page_number
    string annotation_type
    bigint author_user_id FK
    string color
    json path
    decimal x
    decimal y
    text text
  }

  PracticeRender {
    bigint id PK
    bigint practice_item_version_id FK
    bigint file_id FK
    string render_type
    bigint requested_by_user_id FK
  }
```

- PracticeRoom은 PraiseSetlist 또는 ChoirSetlist 중 정확히 하나를 참조한다.
- 방 생성 시 콘티 전체를 곡별 스냅샷으로 고정하며 원본 콘티 변경은 자동 반영하지 않는다.
- source_fingerprint로 원본 변경과 연습방 내부 MANUAL_EDIT를 구분한다.
- 명시적 가져오기만 추가·제외·변경을 반영하고 변경된 곡에 새 PracticeItemVersion을 만든다.
- PracticeRoomItem.current_version_id는 같은 항목의 최신 버전을 가리키며 버전 생성과 함께 원자적으로 교체한다.
- 연습 중 INTERMEDIATE는 선택 곡별로 요청하고 방 종료 시 활성 곡별 FINAL을 자동 생성한다.
- WebSocket room은 `practice:{practiceRoomId}`다.

---

## 7. Outbox·감사

```mermaid
erDiagram
  User ||--o{ AuditLog : acts
  OutboxEvent {
    bigint id PK
    string aggregate_type
    bigint aggregate_id
    string event_type
    json payload
    datetime published_at
    int retry_count
  }
  AuditLog {
    bigint id PK
    bigint actor_user_id FK
    string action
    string target_type
    bigint target_id
    json metadata
    datetime occurred_at
  }
```

- 업무 변경과 OutboxEvent는 같은 트랜잭션에서 저장한다.
- 원장, 권한, User/CafeAccount 삭제·복원, 고직책 팀 파일 열람은 감사 대상이다.
