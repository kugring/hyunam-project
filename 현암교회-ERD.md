# 현암교회 — 데이터 관계 ERD

컬럼 상세는 [데이터모델](./현암교회-데이터모델.md).

---

## 1. 전체 관계 (카페 + 교회)

```mermaid
erDiagram
  User ||--o{ Account : has
  User ||--o{ Order : places
  User ||--o{ Order : processes
  User ||--o{ PointCharge : requests
  User ||--o{ PointCharge : approves
  User ||--o{ PointHistory : has
  User ||--o{ WeeklyFreeDrinkUsage : uses
  User ||--o{ WorshipMaterial : uploads
  User ||--o{ Notice : writes
  User ||--o{ TeamMember : joins
  User ||--o{ PraiseSetlist : creates
  User ||--o{ PraiseBoardPost : writes
  User ||--o{ ServiceLineup : creates
  User ||--o{ ServiceLineupAssignment : assigned
  User ||--o{ ChordChartAnnotation : draws
  User ||--o{ Bulletin : uploads
  User ||--o{ ResourceFile : uploads
  User ||--o{ Gallery : creates
  User ||--o{ ChoirMember : joins
  User ||--o{ ChoirLineupAssignment : assigned
  Department ||--o{ User : has

  Order ||--|{ OrderItem : contains
  Order ||--o| WeeklyFreeDrinkUsage : may_have
  OrderItem ||--o{ OrderItemOption : has
  OrderItem }o--|| Menu : refs
  OrderItemOption }o--|| Option : refs

  Menu ||--o{ MenuOption : links
  Option ||--o{ MenuOption : links
  OptionGroup ||--o{ Option : contains
  Menu ||--o{ Promotion : scoped

  Team ||--o{ TeamMember : has
  Team ||--o{ PraiseSetlist : owns
  Team ||--o{ ServiceLineup : owns
  PraiseSetlist ||--|{ PraiseSetlistSong : lines
  Song ||--o{ PraiseSetlistSong : used_in
  ServiceLineup ||--|{ ServiceLineupAssignment : assigns

  Choir ||--o{ ChoirMember : has
  Choir ||--o{ ChoirSetlist : owns
  Choir ||--o{ ChoirLineup : owns
  ChoirSetlist ||--|{ ChoirSetlistPiece : lines
  Song ||--o{ ChoirSetlistPiece : used_in
  ChoirLineup ||--|{ ChoirLineupAssignment : assigns

  Gallery ||--o{ Photo : contains

  CafeSetting ||--|| CafeSetting : singleton
  WorshipMaterial }o--o| FileObject : may_use
  Bulletin }o--|| FileObject : file
  ResourceFile }o--|| FileObject : file
  Photo }o--|| FileObject : image
  Department }o--o| FileObject : cover
  PraiseSetlistSong }o--o| FileObject : chord_chart
  ChoirSetlistPiece }o--o| FileObject : score
  FileObject ||--o{ ChordChartAnnotation : annotated_by
```

> `Menu.default_option_id` 제거, 기본 선택은 `MenuOption.is_default`.  
> `User`·`FileObject`·`Account`는 카페(제이라움)·교회 전 영역이 공유하는 모델.  
> `Department`(부서/단체)는 성도 소속 표시와 단체 카페 주문 계정(`is_group_account=true`)을 겸함.  
> `PraiseBoardPost`(칭찬 게시판)·`ServiceLineup`(예배 편성표)·`ChordChartAnnotation`(코드악보 실시간 주석)은 2차 확장 모델 — [정책 §교회 결정로그 C19·C21·C22](./현암교회-정책.md#17-결정-로그-교회) 참고. `ServiceLineup`은 `PraiseSetlist`와 `(team_id, service_date)`로만 느슨하게 연결되며 FK 관계는 아님.  
> `Bulletin`(주보)·`ResourceFile`(전교인 자료실)·`Gallery`·`Photo`(사진 갤러리)·`Choir` 계열(성가대)은 3차 확장 모델(hyunam.org 벤치마킹 반영) — 결정로그 C23~C27. 성가대(`Choir`)는 찬양팀(`Team`)과 별도 모델이며 `Song` 라이브러리·`ChordChartAnnotation` 연습 주석은 양쪽 공유. `Department`에 소개 콘텐츠·카테고리 필드 추가(C26).

---

## 카페 (제이라움)

### 2. 회원·인증

```mermaid
erDiagram
  User {
    string id PK
    string email UK
    string nickname UK
    string name
    string pin_lookup UK
    string department_id FK
    enum role
    int point
    bool is_staff
    bool is_media_staff
    bool is_clergy
    bool is_guest
    bool is_team
    bool is_group_account
    bool is_active
  }

  Account {
    string id PK
    string user_id FK
    enum provider
    string provider_account_id
  }

  Department {
    string id PK
    string name UK
    bool is_active
  }

  User ||--o{ Account : oauth
  Department ||--o{ User : has
```

- 게스트: `is_guest=true` 공용 계정 (시드)
- 주간 무료: `is_staff`
- `is_media_staff`: 교회 영역(예배자료·공지) 관리 권한 — §교회 참고
- `is_clergy`: 교역자 — `is_media_staff`와 별개 축. 예배자료·공지 관리권(동일 액션) + 소속 무관 찬양팀 콘티·곡 라이브러리·부서 전체 열람권
- `is_group_account`: 개인이 아니라 부서 명의의 공용 카페 주문 계정. `department_id`로 대표 부서 표시, password 없이 PIN만 보유(카페지기 발급) → 교회 포털 로그인 불가

### 3. 메뉴·옵션

```mermaid
erDiagram
  OptionGroup ||--o{ Option : has
  Menu ||--o{ MenuOption : has
  Option ||--o{ MenuOption : has

  Menu {
    string id PK
    int price
    bool is_active
    bool is_sold_out
    bool is_season
    bool is_free
    int display_order
  }

  OptionGroup {
    string id PK
    string name UK
    enum selection_mode
    bool is_required
  }

  Option {
    string id PK
    string group_id FK
    int price
    bool is_sold_out
  }

  MenuOption {
    string menu_id PK_FK
    string option_id PK_FK
    bool is_default
  }
```

- `is_required=false` 그룹(시럽 등): 선택 안 해도 됨
- `is_default`: 그 메뉴에서 해당 옵션 프리선택 (SINGLE 그룹당 메뉴별 최대 1)

### 4. 주문·주간 무료

```mermaid
erDiagram
  User ||--o{ Order : places
  Order ||--|{ OrderItem : lines
  OrderItem ||--o{ OrderItemOption : opts
  Order ||--o| WeeklyFreeDrinkUsage : weekly

  Order {
    string id PK
    string user_id FK
    enum status
    enum pay_method
    int total_price
    string call_name
    string reason
  }

  OrderItem {
    string id PK
    string order_id FK
    string menu_id FK
    int quantity
    int unit_price
    int free_quantity
    int item_total
    enum pricing_source
  }

  WeeklyFreeDrinkUsage {
    string id PK
    string user_id FK
    datetime week_start
    string order_id UK
  }
```

- 현금: DB Order는 **소켓 confirm 이후**에만 insert
- 게스트 호출명: `Order.call_name`

### 5. 포인트

```mermaid
erDiagram
  User ||--o{ PointCharge : charges
  User ||--o{ PointHistory : ledger
  Order ||--o{ PointHistory : ref
  PointCharge ||--o{ PointHistory : ref

  PointCharge {
    string id PK
    string user_id FK
    string keeper_id FK
    int amount
    enum status
    string reason
  }

  PointHistory {
    string id PK
    string user_id FK
    enum direction
    int amount
    int balance_after
    enum ref_type
    string order_id FK
    string point_charge_id FK
  }
```

- `ref_type`: `ORDER` | `POINT_CHARGE` (판별자). 이중 FK `order_id?`·`point_charge_id?` 중 `ref_type`에 맞는 하나만 채움
- 직접 충전 = `PointCharge`(APPROVED) + History(`POINT_CHARGE`, `point_charge_id` 연결)

### 6. 설정·프로모션·파일

```mermaid
erDiagram
  CafeSetting {
    string id PK
    bool is_all_free
    string updated_by_id
  }

  Promotion {
    string id PK
    enum type
    enum scope
    string menu_id FK
    int amount_off
    bool is_enabled
    datetime starts_at
    datetime ends_at
  }

  Menu ||--o{ Promotion : optional

  FileObject {
    string id PK
    string stored_name UK
    string original_name
    string mime_type
    int size
  }
```

- `CafeSetting` 애플리케이션 레벨 싱글톤 1행
- Promotion 활성 여부는 주문 계산 시 기간·`is_enabled`로 평가 (동시 활성 `AMOUNT_OFF`는 합산)
- `FileObject`는 **예배자료·찬양팀 코드악보**가 참조 (교회 영역). 카페 메뉴 이미지는 `Menu.image_url` 문자열이며 `FileObject` 미참조

---

## 교회

### 7. 예배자료 · 공지사항

```mermaid
erDiagram
  User ||--o{ WorshipMaterial : uploads
  User ||--o{ Notice : writes
  WorshipMaterial }o--o| FileObject : file

  WorshipMaterial {
    string id PK
    enum service_category
    datetime service_date
    enum source_type
    string youtube_url
    string file_id FK
    bool is_active
  }

  Notice {
    string id PK
    string title
    string content
    bool is_pinned
    bool is_active
  }
```

- 열람: 둘 다 전체 공개
- 관리: `is_media_staff` (공지사항은 `CAFE_KEEPER`도 가능)

### 8. 찬양팀 · 콘티

```mermaid
erDiagram
  Team ||--o{ TeamMember : has
  User ||--o{ TeamMember : is
  Team ||--o{ PraiseSetlist : owns
  PraiseSetlist ||--|{ PraiseSetlistSong : lines
  Song ||--o{ PraiseSetlistSong : used_in
  PraiseSetlistSong }o--o| FileObject : chord_chart

  Team {
    string id PK
    string name
    bool is_active
  }

  TeamMember {
    string id PK
    string team_id FK
    string user_id FK
    enum part
    bool is_leader
    bool is_active
  }

  Song {
    string id PK
    string title
    string original_key
    string artist
    int bpm
    bool is_active
  }

  PraiseSetlist {
    string id PK
    string team_id FK
    string title
    datetime service_date
    string scripture_reference
    string theme
    string leader_note
  }

  PraiseSetlistSong {
    string id PK
    string setlist_id FK
    string song_id FK
    int order
    string performance_key
    string tempo_note
    string repeat_note
    string chord_chart_file_id FK
  }
```

- `Song`은 전역 라이브러리 — 특정 `Team`에 종속되지 않고 여러 팀·여러 콘티에서 재사용
- 열람: `PraiseSetlist`·`PraiseSetlistSong`은 `team_id` 소속 `TeamMember`만. `Song`은 아무 팀 소속이면 열람 가능
- 관리: `TeamMember.is_leader`인 사용자만 (해당 `team_id` 범위)

### 9. 칭찬 게시판 (2차 확장)

```mermaid
erDiagram
  User ||--o{ PraiseBoardPost : writes

  PraiseBoardPost {
    string id PK
    string title
    string content
    string author_id FK
    bool is_pinned
    bool is_active
  }
```

- 작성: 로그인한 성도 누구나(교회 계정 보유자). 열람도 로그인 필요(비로그인 비공개)
- 수정·삭제: 작성자 본인, 또는 모더레이션 목적으로 `is_media_staff`\|`is_clergy`
- 하드 삭제 없음. `is_active = false`로 숨김
- 댓글·좋아요는 1차 범위 밖(정책 §교회 결정로그 C19)

### 10. 예배 편성표 (2차 확장)

```mermaid
erDiagram
  Team ||--o{ ServiceLineup : owns
  User ||--o{ ServiceLineup : creates
  ServiceLineup ||--|{ ServiceLineupAssignment : assigns
  User ||--o{ ServiceLineupAssignment : assigned

  ServiceLineup {
    string id PK
    string team_id FK
    datetime service_date
    enum status
    string note
    string created_by_id FK
  }

  ServiceLineupAssignment {
    string id PK
    string lineup_id FK
    string user_id FK
    enum part
  }
```

- `PraiseSetlist`(콘티: 곡·순서·키)와 별개 모델. `(team_id, service_date)`로만 느슨하게 연결(FK 아님) — 콘티 없이 편성만 먼저 짤 수 있음
- `@@unique([team_id, service_date])`: 팀당 하루 1개 편성표
- 관리: 해당 팀 팀장만 CRUD. 열람: 해당 팀원만(콘티와 동일한 `TeamMemberGuard`/`TeamLeaderGuard` 패턴)
- `ServiceLineupAssignment.part`는 그날 한정 배정 — 팀원 고정 파트(`TeamMember.part`)와 다를 수 있음

### 11. 코드악보 실시간 주석 — 연습 모드 (2차 확장)

```mermaid
erDiagram
  FileObject ||--o{ ChordChartAnnotation : annotated_by
  User ||--o{ ChordChartAnnotation : draws

  ChordChartAnnotation {
    string id PK
    string file_id FK
    int page_number
    enum type
    string author_id FK
    string color
    json path
    float x
    float y
    string text
    bool is_active
  }
```

- `file_id`(코드악보 `FileObject`) 기준으로 영속 저장 — 콘티(`PraiseSetlist`)나 특정 `PraiseSetlistSong`이 아니라 **파일 자체**에 묶인다. 같은 파일을 다음 주 연습에서 다시 열어도 주석이 그대로 남는 이유
- `type=STROKE`(자유 드로잉)와 `type=NOTE`(텍스트 핀) 두 종류를 한 테이블에서 판별자로 구분
- 그리는 도중의 실시간 스트로크·커서 공유는 **DB에 저장하지 않고 Socket.IO로만 브로드캐스트** — 완성된 스트로크·메모만 여기에 insert됨(기술스펙 §5.4)
- 열람·작성: 해당 콘티가 속한 팀의 `TeamMember(is_active=true)`만(콘티 열람과 동일 권한). 삭제: 작성자 본인 또는 해당 팀 팀장
- 3차 확장에서 성가대 합창악보(`ChoirSetlistPiece.score_file_id`)에도 동일하게 재사용 — `file_id` 기준이라 팀 유형과 무관

### 12. 예배자료 분리 · 주보 (3차 확장)

```mermaid
erDiagram
  User ||--o{ WorshipMaterial : uploads
  User ||--o{ Bulletin : uploads
  WorshipMaterial }o--o| FileObject : may_use
  Bulletin }o--|| FileObject : file

  WorshipMaterial {
    string id PK
    enum material_type
    enum service_category
    datetime service_date
    enum source_type
    string youtube_url
    string file_id FK
  }

  Bulletin {
    string id PK
    string title
    datetime service_date
    string file_id FK
    bool is_active
  }
```

- `WorshipMaterial.material_type`(SERMON/SPECIAL)으로 설교영상·특별집회영상 화면 계열 분리 — 모델은 하나(둘 다 유튜브/파일 영상)
- `Bulletin`(주보)은 별도 모델 — 주간 발행 이미지/PDF, 설교자·시리즈 개념 없음. 열람 전체공개(C23)

### 13. 전교인 자료실 (3차 확장)

```mermaid
erDiagram
  User ||--o{ ResourceFile : uploads
  ResourceFile }o--|| FileObject : file

  ResourceFile {
    string id PK
    string title
    string description
    string category
    string file_id FK
    int download_count
    bool is_active
  }
```

- 찬양팀 코드악보·성가대 악보와 **완전 별개** — 전교인 공개 다운로드 자료(C24). 열람 공개, 등록 `is_media_staff`

### 14. 사진 갤러리 (3차 확장)

```mermaid
erDiagram
  User ||--o{ Gallery : creates
  Gallery ||--o{ Photo : contains
  Photo }o--|| FileObject : image

  Gallery {
    string id PK
    string name
    string cover_photo_id
    bool is_active
  }

  Photo {
    string id PK
    string gallery_id FK
    string file_id FK
    string caption
    int display_order
  }
```

- 앨범(`Gallery`)은 관리자가 자유 생성(C25) — 현행 교회앨범·새가족앨범이 각각 `Gallery` 인스턴스. 열람 공개, 생성·업로드 `is_media_staff`

### 15. 찬양사역 — 성가대 (3차 확장)

```mermaid
erDiagram
  Choir ||--o{ ChoirMember : has
  User ||--o{ ChoirMember : is
  Choir ||--o{ ChoirSetlist : owns
  ChoirSetlist ||--|{ ChoirSetlistPiece : lines
  Song ||--o{ ChoirSetlistPiece : used_in
  ChoirSetlistPiece }o--o| FileObject : score
  Choir ||--o{ ChoirLineup : owns
  ChoirLineup ||--|{ ChoirLineupAssignment : assigns
  User ||--o{ ChoirLineupAssignment : assigned

  Choir {
    string id PK
    string name
    bool is_active
  }

  ChoirMember {
    string id PK
    string choir_id FK
    string user_id FK
    enum voice_part
    bool is_leader
    bool is_active
  }

  ChoirSetlist {
    string id PK
    string choir_id FK
    string title
    datetime service_date
    string created_by_id FK
  }

  ChoirLineup {
    string id PK
    string choir_id FK
    datetime service_date
    enum status
  }
```

- 찬양팀(`Team`)과 **별도 모델**(C27) — 성부(SATB)·합창 악보·지휘/반주로 필드가 달라 분리. 구조 패턴(콘티·편성)은 찬양팀과 대칭
- `Song` 전역 라이브러리와 연습 모드 악보 주석(`ChordChartAnnotation`)은 찬양팀과 공유
- 관리: 성가대 팀장(`ChoirMember.is_leader`)만 CRUD. 열람: 해당 `ChoirMember`만(찬양팀과 동일 패턴)
