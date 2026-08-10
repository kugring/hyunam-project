-- 설교자와 갤러리 행사 기간.
--
-- init 이후 첫 증분 migration이다. init은 이미 적용됐으므로 고치지 않고 여기에 쌓는다.
--
-- 설교자: 내부 사역자는 users FK로 잇는다(직책이 바뀌면 과거 설교 표기도 따라 맞는다).
-- 초청 강사는 교회 User가 아니라 이름만 적는다 — 로그인도 안 할 외부인에게 계정을
-- 만들어 주면 성도 명단과 권한 판정에 섞인다.
--
-- 갤러리 행사일: 수련회처럼 여러 날에 걸치는 앨범이 있어 기간으로 둔다. 둘 다 비어도
-- 된다 — 언제 찍었는지 모르는 옛 사진도 올릴 수 있어야 한다.
--
-- ON UPDATE NO ACTION: users.id가 autoincrement라 CASCADE가 실행될 일이 없는데,
-- CASCADE로 두면 MySQL이 같은 컬럼의 CHECK와 충돌한다(error 3823).

ALTER TABLE `church_media`
    ADD COLUMN `preacher_user_id` BIGINT NULL,
    ADD COLUMN `preacher_name` VARCHAR(100) NULL;

CREATE INDEX `church_media_preacher_user_id_idx` ON `church_media`(`preacher_user_id`);

ALTER TABLE `church_media`
    ADD CONSTRAINT `church_media_preacher_user_id_fkey` FOREIGN KEY (`preacher_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- 둘 다 채우면 어느 쪽을 보여줄지 모호해진다. 둘 다 비면 설교자 미표기다.
ALTER TABLE `church_media`
    ADD CONSTRAINT `chk_church_media_preacher` CHECK (`preacher_user_id` IS NULL OR `preacher_name` IS NULL);

ALTER TABLE `galleries`
    ADD COLUMN `event_start_date` DATE NULL,
    ADD COLUMN `event_end_date` DATE NULL;

CREATE INDEX `galleries_event_start_date_deleted_at_idx` ON `galleries`(`event_start_date`, `deleted_at`);

-- 끝만 있고 시작이 없는 기간은 말이 안 되고, 끝이 시작보다 앞설 수도 없다.
ALTER TABLE `galleries`
    ADD CONSTRAINT `chk_galleries_event_period` CHECK (`event_end_date` IS NULL OR (`event_start_date` IS NOT NULL AND `event_end_date` >= `event_start_date`));
