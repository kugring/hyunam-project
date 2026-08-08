-- CreateTable
CREATE TABLE `users` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `nickname` VARCHAR(100) NULL,
    `email` VARCHAR(320) NULL,
    `phone_number` VARCHAR(30) NULL,
    `position_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `users_position_id_deleted_at_idx`(`position_id`, `deleted_at`),
    INDEX `users_name_deleted_at_idx`(`name`, `deleted_at`),
    INDEX `users_email_deleted_at_idx`(`email`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_oauth_accounts` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT NOT NULL,
    `provider` ENUM('KAKAO', 'NAVER', 'GOOGLE') NOT NULL,
    `provider_account_id` VARCHAR(255) NOT NULL,
    `provider_email` VARCHAR(320) NULL,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `user_oauth_accounts_user_id_deleted_at_idx`(`user_id`, `deleted_at`),
    INDEX `user_oauth_accounts_provider_provider_account_id_deleted_at_idx`(`provider`, `provider_account_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_sessions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT NOT NULL,
    `refresh_token_hash` VARCHAR(255) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `last_used_at` DATETIME(3) NULL,
    `user_agent` VARCHAR(500) NULL,
    `ip_address` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `user_sessions_user_id_deleted_at_expires_at_idx`(`user_id`, `deleted_at`, `expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `church_positions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `authority_level` INTEGER NOT NULL,
    `display_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `church_positions_code_key`(`code`),
    INDEX `church_positions_authority_level_deleted_at_idx`(`authority_level`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_permission_grants` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `grantee_user_id` BIGINT NOT NULL,
    `permission_code` VARCHAR(80) NOT NULL,
    `scope_type` ENUM('GLOBAL', 'TEAM', 'WORSHIP', 'DEPARTMENT', 'OTHER', 'RESOURCE') NOT NULL,
    `scope_id` BIGINT NULL,
    `can_delegate` BOOLEAN NOT NULL DEFAULT false,
    `grant_source` ENUM('MANUAL', 'ORG_LEADER') NOT NULL DEFAULT 'MANUAL',
    `granted_by_user_id` BIGINT NOT NULL,
    `reason` VARCHAR(500) NULL,
    `revoked_by_user_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `user_permission_grants_grantee_user_id_permission_code_scope_idx`(`grantee_user_id`, `permission_code`, `scope_type`, `scope_id`, `deleted_at`),
    INDEX `user_permission_grants_granted_by_user_id_idx`(`granted_by_user_id`),
    INDEX `user_permission_grants_revoked_by_user_id_idx`(`revoked_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `actor_user_id` BIGINT NULL,
    `action` VARCHAR(100) NOT NULL,
    `target_type` VARCHAR(100) NOT NULL,
    `target_id` BIGINT NULL,
    `metadata` JSON NULL,
    `occurred_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `audit_logs_actor_user_id_occurred_at_idx`(`actor_user_id`, `occurred_at`),
    INDEX `audit_logs_target_type_target_id_occurred_at_idx`(`target_type`, `target_id`, `occurred_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `teams` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `team_type` ENUM('WORSHIP', 'DEPARTMENT', 'OTHER') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `teams_team_type_deleted_at_idx`(`team_type`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `worship_teams` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `team_id` BIGINT NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `worship_teams_team_id_deleted_at_idx`(`team_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `worship_team_members` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `worship_team_id` BIGINT NOT NULL,
    `user_id` BIGINT NOT NULL,
    `default_session_role_id` BIGINT NULL,
    `is_leader` BOOLEAN NOT NULL DEFAULT false,
    `joined_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `worship_team_members_worship_team_id_user_id_deleted_at_idx`(`worship_team_id`, `user_id`, `deleted_at`),
    INDEX `worship_team_members_user_id_deleted_at_idx`(`user_id`, `deleted_at`),
    INDEX `worship_team_members_default_session_role_id_idx`(`default_session_role_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `session_roles` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `worship_team_id` BIGINT NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `category` ENUM('LEAD', 'INSTRUMENT', 'VOCAL', 'TECH', 'OTHER') NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `session_roles_worship_team_id_sort_order_deleted_at_idx`(`worship_team_id`, `sort_order`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `praises` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `worship_team_id` BIGINT NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `scheduled_at` DATETIME(3) NOT NULL,
    `theme` VARCHAR(200) NULL,
    `scripture_reference` VARCHAR(150) NULL,
    `sermon_note` TEXT NULL,
    `word_set_by_user_id` BIGINT NULL,
    `word_set_at` DATETIME(3) NULL,
    `created_by_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `praises_worship_team_id_scheduled_at_deleted_at_idx`(`worship_team_id`, `scheduled_at`, `deleted_at`),
    INDEX `praises_created_by_id_idx`(`created_by_id`),
    INDEX `praises_word_set_by_user_id_idx`(`word_set_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `set_lists` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `praise_id` BIGINT NULL,
    `worship_team_id` BIGINT NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `note` TEXT NULL,
    `created_by_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `set_lists_praise_id_deleted_at_idx`(`praise_id`, `deleted_at`),
    INDEX `set_lists_worship_team_id_deleted_at_idx`(`worship_team_id`, `deleted_at`),
    INDEX `set_lists_created_by_id_idx`(`created_by_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cues` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `set_list_id` BIGINT NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `kind` ENUM('TRACK', 'MOMENT') NOT NULL,
    `song_id` BIGINT NULL,
    `rendition_id` BIGINT NULL,
    `performance_key` VARCHAR(20) NULL,
    `moment_type` ENUM('SPEECH', 'PRAYER', 'SHARING', 'SCRIPTURE', 'SECTION', 'FREE') NULL,
    `content` TEXT NULL,
    `assigned_user_id` BIGINT NULL,
    `exit_type` ENUM('STOP', 'SEGUE', 'FADE', 'MODULATE', 'FREE') NOT NULL DEFAULT 'STOP',
    `exit_key` VARCHAR(20) NULL,
    `exit_note` VARCHAR(200) NULL,
    `duration_seconds` INTEGER NULL,
    `note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cues_set_list_id_sort_order_deleted_at_idx`(`set_list_id`, `sort_order`, `deleted_at`),
    INDEX `cues_song_id_deleted_at_idx`(`song_id`, `deleted_at`),
    INDEX `cues_rendition_id_idx`(`rendition_id`),
    INDEX `cues_assigned_user_id_idx`(`assigned_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `track_steps` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `cue_id` BIGINT NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `part_id` BIGINT NULL,
    `label` VARCHAR(60) NULL,
    `repeat_count` INTEGER NOT NULL DEFAULT 1,
    `note` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `track_steps_cue_id_sort_order_deleted_at_idx`(`cue_id`, `sort_order`, `deleted_at`),
    INDEX `track_steps_part_id_idx`(`part_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lineups` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `praise_id` BIGINT NOT NULL,
    `status` ENUM('DRAFT', 'CONFIRMED') NOT NULL,
    `note` TEXT NULL,
    `created_by_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `lineups_praise_id_deleted_at_idx`(`praise_id`, `deleted_at`),
    INDEX `lineups_created_by_id_idx`(`created_by_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lineup_slots` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `lineup_id` BIGINT NOT NULL,
    `session_role_id` BIGINT NOT NULL,
    `user_id` BIGINT NULL,
    `note` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `lineup_slots_lineup_id_session_role_id_deleted_at_idx`(`lineup_id`, `session_role_id`, `deleted_at`),
    INDEX `lineup_slots_user_id_deleted_at_idx`(`user_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `availabilities` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `worship_team_id` BIGINT NOT NULL,
    `user_id` BIGINT NOT NULL,
    `target_date` DATE NOT NULL,
    `status` ENUM('AVAILABLE', 'UNAVAILABLE', 'MAYBE') NOT NULL,
    `note` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `availabilities_worship_team_id_target_date_deleted_at_idx`(`worship_team_id`, `target_date`, `deleted_at`),
    INDEX `availabilities_user_id_target_date_deleted_at_idx`(`user_id`, `target_date`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `praise_comments` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `praise_id` BIGINT NOT NULL,
    `author_user_id` BIGINT NOT NULL,
    `content` TEXT NOT NULL,
    `song_id` BIGINT NULL,
    `parent_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `praise_comments_praise_id_deleted_at_idx`(`praise_id`, `deleted_at`),
    INDEX `praise_comments_song_id_deleted_at_idx`(`song_id`, `deleted_at`),
    INDEX `praise_comments_author_user_id_idx`(`author_user_id`),
    INDEX `praise_comments_parent_id_idx`(`parent_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `songs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `primary_title` VARCHAR(200) NOT NULL,
    `note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `songs_primary_title_deleted_at_idx`(`primary_title`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `song_aliases` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `song_id` BIGINT NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `song_aliases_song_id_sort_order_deleted_at_idx`(`song_id`, `sort_order`, `deleted_at`),
    INDEX `song_aliases_title_deleted_at_idx`(`title`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `renditions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `song_id` BIGINT NOT NULL,
    `artist` VARCHAR(150) NULL,
    `original_key` VARCHAR(20) NULL,
    `duration_seconds` INTEGER NULL,
    `youtube_url` VARCHAR(500) NULL,
    `source_note` VARCHAR(200) NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `renditions_song_id_deleted_at_idx`(`song_id`, `deleted_at`),
    INDEX `renditions_song_id_is_primary_deleted_at_idx`(`song_id`, `is_primary`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rendition_scores` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `rendition_id` BIGINT NOT NULL,
    `file_id` BIGINT NOT NULL,
    `key` VARCHAR(20) NULL,
    `page_count` INTEGER NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `rendition_scores_rendition_id_sort_order_deleted_at_idx`(`rendition_id`, `sort_order`, `deleted_at`),
    INDEX `rendition_scores_file_id_idx`(`file_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `parts` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `rendition_id` BIGINT NOT NULL,
    `code` ENUM('INTRO', 'A', 'B', 'C', 'D', 'BRIDGE', 'INTERLUDE', 'OUTRO', 'FREE') NOT NULL,
    `label` VARCHAR(60) NULL,
    `sort_order` INTEGER NOT NULL,
    `note` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `parts_rendition_id_sort_order_deleted_at_idx`(`rendition_id`, `sort_order`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tags` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(60) NOT NULL,
    `kind` ENUM('GENRE', 'MOOD', 'USE') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `tags_kind_name_deleted_at_idx`(`kind`, `name`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `song_tags` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `song_id` BIGINT NOT NULL,
    `tag_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `song_tags_song_id_tag_id_deleted_at_idx`(`song_id`, `tag_id`, `deleted_at`),
    INDEX `song_tags_tag_id_deleted_at_idx`(`tag_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departments` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `team_id` BIGINT NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `category` ENUM('AGENCY', 'CHURCH_SCHOOL', 'MISSION', 'OTHER') NOT NULL,
    `description` TEXT NULL,
    `contact` VARCHAR(200) NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `departments_team_id_deleted_at_idx`(`team_id`, `deleted_at`),
    INDEX `departments_category_sort_order_deleted_at_idx`(`category`, `sort_order`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `department_members` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `department_id` BIGINT NOT NULL,
    `user_id` BIGINT NOT NULL,
    `role` VARCHAR(100) NULL,
    `is_leader` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `department_members_department_id_user_id_deleted_at_idx`(`department_id`, `user_id`, `deleted_at`),
    INDEX `department_members_user_id_deleted_at_idx`(`user_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `others` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `team_id` BIGINT NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `others_team_id_deleted_at_idx`(`team_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `other_members` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `other_id` BIGINT NOT NULL,
    `user_id` BIGINT NOT NULL,
    `role` VARCHAR(100) NULL,
    `is_leader` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `other_members_other_id_user_id_deleted_at_idx`(`other_id`, `user_id`, `deleted_at`),
    INDEX `other_members_user_id_deleted_at_idx`(`user_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_accounts` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `account_type` ENUM('USER', 'TEAM') NOT NULL,
    `user_id` BIGINT NULL,
    `team_id` BIGINT NULL,
    `display_name` VARCHAR(150) NOT NULL,
    `pin_hash` VARCHAR(255) NOT NULL,
    `pin_lookup` CHAR(64) NOT NULL,
    `pin_change_required` BOOLEAN NOT NULL DEFAULT true,
    `is_keeper` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_accounts_user_id_deleted_at_idx`(`user_id`, `deleted_at`),
    INDEX `cafe_accounts_team_id_deleted_at_idx`(`team_id`, `deleted_at`),
    INDEX `cafe_accounts_pin_lookup_deleted_at_idx`(`pin_lookup`, `deleted_at`),
    INDEX `cafe_accounts_is_keeper_deleted_at_idx`(`is_keeper`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_wallets` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `cafe_account_id` BIGINT NOT NULL,
    `customer_ledger_account_id` BIGINT NOT NULL,
    `balance` BIGINT NOT NULL DEFAULT 0,
    `version` BIGINT NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `cafe_wallets_cafe_account_id_key`(`cafe_account_id`),
    UNIQUE INDEX `cafe_wallets_customer_ledger_account_id_key`(`customer_ledger_account_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_ledger_accounts` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `account_type` ENUM('CUSTOMER_WALLET', 'POINT_ISSUANCE', 'SALES_CLEARING', 'ADJUSTMENT') NOT NULL,
    `cafe_wallet_id` BIGINT NULL,
    `name` VARCHAR(150) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `cafe_ledger_accounts_cafe_wallet_id_key`(`cafe_wallet_id`),
    INDEX `cafe_ledger_accounts_cafe_wallet_id_deleted_at_idx`(`cafe_wallet_id`, `deleted_at`),
    INDEX `cafe_ledger_accounts_account_type_deleted_at_idx`(`account_type`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_ledger_transactions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `transaction_type` ENUM('POINT_CHARGE', 'ORDER_PAYMENT', 'ORDER_CANCELLATION', 'ORDER_REFUND', 'MANUAL_ADJUSTMENT', 'REVERSAL') NOT NULL,
    `source_type` VARCHAR(80) NOT NULL,
    `source_id` BIGINT NOT NULL,
    `idempotency_key` VARCHAR(120) NOT NULL,
    `reversal_of_transaction_id` BIGINT NULL,
    `actor_user_id` BIGINT NULL,
    `actor_cafe_account_id` BIGINT NULL,
    `metadata` JSON NULL,
    `occurred_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `cafe_ledger_transactions_idempotency_key_key`(`idempotency_key`),
    UNIQUE INDEX `cafe_ledger_transactions_reversal_of_transaction_id_key`(`reversal_of_transaction_id`),
    INDEX `cafe_ledger_transactions_source_type_source_id_idx`(`source_type`, `source_id`),
    INDEX `cafe_ledger_transactions_reversal_of_transaction_id_idx`(`reversal_of_transaction_id`),
    INDEX `cafe_ledger_transactions_actor_user_id_idx`(`actor_user_id`),
    INDEX `cafe_ledger_transactions_actor_cafe_account_id_idx`(`actor_cafe_account_id`),
    INDEX `cafe_ledger_transactions_occurred_at_idx`(`occurred_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_ledger_entries` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `ledger_transaction_id` BIGINT NOT NULL,
    `ledger_account_id` BIGINT NOT NULL,
    `direction` ENUM('DEBIT', 'CREDIT') NOT NULL,
    `amount` BIGINT NOT NULL,
    `balance_after` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_ledger_entries_ledger_transaction_id_idx`(`ledger_transaction_id`),
    INDEX `cafe_ledger_entries_ledger_account_id_created_at_idx`(`ledger_account_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `point_charge_requests` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `cafe_account_id` BIGINT NOT NULL,
    `amount` BIGINT NOT NULL,
    `status` ENUM('WAITING', 'COMPLETED', 'CANCELLED', 'EXPIRED') NOT NULL,
    `requested_by_user_id` BIGINT NULL,
    `resolved_by_user_id` BIGINT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `resolved_at` DATETIME(3) NULL,
    `idempotency_key` VARCHAR(120) NOT NULL,
    `idempotency_fingerprint` CHAR(64) NOT NULL,
    `resolution_idempotency_key` VARCHAR(120) NULL,
    `resolution_idempotency_fingerprint` CHAR(64) NULL,
    `ledger_transaction_id` BIGINT NULL,
    `note` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `point_charge_requests_idempotency_key_key`(`idempotency_key`),
    UNIQUE INDEX `point_charge_requests_resolution_idempotency_key_key`(`resolution_idempotency_key`),
    UNIQUE INDEX `point_charge_requests_ledger_transaction_id_key`(`ledger_transaction_id`),
    INDEX `point_charge_requests_cafe_account_id_status_expires_at_idx`(`cafe_account_id`, `status`, `expires_at`),
    INDEX `point_charge_requests_requested_by_user_id_idx`(`requested_by_user_id`),
    INDEX `point_charge_requests_resolved_by_user_id_idx`(`resolved_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_categories` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `menu_categories_sort_order_deleted_at_idx`(`sort_order`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_menus` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `category_id` BIGINT NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `base_price` BIGINT NOT NULL,
    `description` TEXT NULL,
    `image_file_id` BIGINT NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_menus_category_id_sort_order_deleted_at_idx`(`category_id`, `sort_order`, `deleted_at`),
    INDEX `cafe_menus_image_file_id_idx`(`image_file_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `option_groups` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `required` BOOLEAN NOT NULL,
    `min_select` INTEGER NOT NULL,
    `max_select` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `option_groups_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_options` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `option_group_id` BIGINT NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `additional_price` BIGINT NOT NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_options_option_group_id_sort_order_deleted_at_idx`(`option_group_id`, `sort_order`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_menu_option_groups` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `menu_id` BIGINT NOT NULL,
    `option_group_id` BIGINT NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_menu_option_groups_menu_id_option_group_id_deleted_at_idx`(`menu_id`, `option_group_id`, `deleted_at`),
    INDEX `cafe_menu_option_groups_option_group_id_deleted_at_idx`(`option_group_id`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `promotions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `promotion_type` VARCHAR(80) NOT NULL,
    `conditions` JSON NOT NULL,
    `benefit` JSON NOT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `ends_at` DATETIME(3) NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `promotions_starts_at_ends_at_priority_deleted_at_idx`(`starts_at`, `ends_at`, `priority`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_settings` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(100) NOT NULL,
    `value` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `cafe_settings_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_order_requests` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `request_number` VARCHAR(40) NOT NULL,
    `call_name` VARCHAR(100) NOT NULL,
    `status` ENUM('WAITING', 'CONFIRMED', 'CANCELLED', 'EXPIRED') NOT NULL,
    `cart_snapshot` JSON NOT NULL,
    `subtotal_amount` BIGINT NOT NULL,
    `discount_amount` BIGINT NOT NULL,
    `total_amount` BIGINT NOT NULL,
    `idempotency_key` VARCHAR(120) NOT NULL,
    `idempotency_fingerprint` CHAR(64) NOT NULL,
    `resolution_idempotency_key` VARCHAR(120) NULL,
    `resolution_idempotency_fingerprint` CHAR(64) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `confirmed_by_user_id` BIGINT NULL,
    `confirmed_at` DATETIME(3) NULL,
    `cafe_order_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `cash_order_requests_request_number_key`(`request_number`),
    UNIQUE INDEX `cash_order_requests_idempotency_key_key`(`idempotency_key`),
    UNIQUE INDEX `cash_order_requests_resolution_idempotency_key_key`(`resolution_idempotency_key`),
    UNIQUE INDEX `cash_order_requests_cafe_order_id_key`(`cafe_order_id`),
    INDEX `cash_order_requests_status_expires_at_idx`(`status`, `expires_at`),
    INDEX `cash_order_requests_confirmed_by_user_id_idx`(`confirmed_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_orders` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_number` VARCHAR(40) NOT NULL,
    `idempotency_key` VARCHAR(120) NOT NULL,
    `idempotency_fingerprint` CHAR(64) NOT NULL,
    `cafe_account_id` BIGINT NULL,
    `call_name` VARCHAR(100) NULL,
    `payment_method` ENUM('POINT', 'CASH') NOT NULL,
    `status` ENUM('WAITING', 'COMPLETED', 'CANCELLED', 'REFUNDED') NOT NULL,
    `subtotal_amount` BIGINT NOT NULL,
    `discount_amount` BIGINT NOT NULL,
    `total_amount` BIGINT NOT NULL,
    `reordered_from_order_id` BIGINT NULL,
    `completed_at` DATETIME(3) NULL,
    `cancelled_at` DATETIME(3) NULL,
    `refunded_at` DATETIME(3) NULL,
    `created_by_user_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `cafe_orders_order_number_key`(`order_number`),
    UNIQUE INDEX `cafe_orders_idempotency_key_key`(`idempotency_key`),
    INDEX `cafe_orders_cafe_account_id_created_at_idx`(`cafe_account_id`, `created_at`),
    INDEX `cafe_orders_status_created_at_idx`(`status`, `created_at`),
    INDEX `cafe_orders_reordered_from_order_id_idx`(`reordered_from_order_id`),
    INDEX `cafe_orders_created_by_user_id_idx`(`created_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_order_items` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT NOT NULL,
    `menu_id` BIGINT NULL,
    `menu_name_snapshot` VARCHAR(150) NOT NULL,
    `menu_category_snapshot` VARCHAR(100) NULL,
    `base_unit_price_snapshot` BIGINT NOT NULL,
    `quantity` INTEGER NOT NULL,
    `gross_amount` BIGINT NOT NULL,
    `discount_amount` BIGINT NOT NULL,
    `net_amount` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_order_items_order_id_idx`(`order_id`),
    INDEX `cafe_order_items_menu_id_idx`(`menu_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_order_item_options` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_item_id` BIGINT NOT NULL,
    `option_id` BIGINT NULL,
    `option_group_name_snapshot` VARCHAR(100) NOT NULL,
    `option_name_snapshot` VARCHAR(100) NOT NULL,
    `option_unit_price_snapshot` BIGINT NOT NULL,
    `quantity` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_order_item_options_order_item_id_idx`(`order_item_id`),
    INDEX `cafe_order_item_options_option_id_idx`(`option_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_order_adjustments` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT NOT NULL,
    `promotion_id` BIGINT NULL,
    `adjustment_type` VARCHAR(80) NOT NULL,
    `promotion_name_snapshot` VARCHAR(150) NULL,
    `amount` BIGINT NOT NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `cafe_order_adjustments_order_id_idx`(`order_id`),
    INDEX `cafe_order_adjustments_promotion_id_idx`(`promotion_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_order_status_histories` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT NOT NULL,
    `from_status` VARCHAR(40) NULL,
    `to_status` VARCHAR(40) NOT NULL,
    `idempotency_key` VARCHAR(120) NULL,
    `idempotency_fingerprint` CHAR(64) NULL,
    `changed_by_user_id` BIGINT NULL,
    `reason` VARCHAR(500) NULL,
    `occurred_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `cafe_order_status_histories_idempotency_key_key`(`idempotency_key`),
    INDEX `cafe_order_status_histories_order_id_occurred_at_idx`(`order_id`, `occurred_at`),
    INDEX `cafe_order_status_histories_changed_by_user_id_idx`(`changed_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `weekly_free_usages` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `cafe_account_id` BIGINT NOT NULL,
    `order_id` BIGINT NOT NULL,
    `week_start` DATE NOT NULL,
    `amount` BIGINT NOT NULL,
    `usage_type` ENUM('APPLIED', 'REVERSED') NOT NULL,
    `reverses_usage_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `weekly_free_usages_cafe_account_id_week_start_usage_type_del_idx`(`cafe_account_id`, `week_start`, `usage_type`, `deleted_at`),
    INDEX `weekly_free_usages_order_id_idx`(`order_id`),
    INDEX `weekly_free_usages_reverses_usage_id_idx`(`reverses_usage_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `file_objects` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `storage_key` VARCHAR(500) NOT NULL,
    `original_name` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(150) NOT NULL,
    `size` BIGINT NOT NULL,
    `checksum` VARCHAR(128) NOT NULL,
    `access_scope` ENUM('PUBLIC', 'POSITION_LEVEL', 'TEAM_MEMBER') NOT NULL,
    `minimum_authority_level` INTEGER NULL,
    `uploaded_by_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `file_objects_storage_key_key`(`storage_key`),
    INDEX `file_objects_uploaded_by_user_id_deleted_at_idx`(`uploaded_by_user_id`, `deleted_at`),
    INDEX `file_objects_access_scope_minimum_authority_level_deleted_at_idx`(`access_scope`, `minimum_authority_level`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notices` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(250) NOT NULL,
    `content` TEXT NOT NULL,
    `is_pinned` BOOLEAN NOT NULL DEFAULT false,
    `created_by_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `notices_is_pinned_created_at_deleted_at_idx`(`is_pinned`, `created_at`, `deleted_at`),
    INDEX `notices_created_by_user_id_idx`(`created_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `community_posts` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(250) NOT NULL,
    `content` TEXT NOT NULL,
    `author_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `community_posts_author_user_id_created_at_deleted_at_idx`(`author_user_id`, `created_at`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bulletins` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(250) NOT NULL,
    `service_date` DATE NOT NULL,
    `file_id` BIGINT NOT NULL,
    `created_by_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `bulletins_service_date_deleted_at_idx`(`service_date`, `deleted_at`),
    INDEX `bulletins_file_id_idx`(`file_id`),
    INDEX `bulletins_created_by_user_id_idx`(`created_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `church_media` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `media_type` ENUM('SERMON', 'SPECIAL_EVENT') NOT NULL,
    `title` VARCHAR(250) NOT NULL,
    `description` TEXT NULL,
    `service_date` DATE NOT NULL,
    `source_type` ENUM('YOUTUBE_LINK', 'FILE') NOT NULL,
    `external_url` VARCHAR(1000) NULL,
    `file_id` BIGINT NULL,
    `created_by_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `church_media_media_type_service_date_deleted_at_idx`(`media_type`, `service_date`, `deleted_at`),
    INDEX `church_media_file_id_idx`(`file_id`),
    INDEX `church_media_created_by_user_id_idx`(`created_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_files` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(250) NOT NULL,
    `description` TEXT NULL,
    `category` VARCHAR(100) NULL,
    `file_id` BIGINT NOT NULL,
    `created_by_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `resource_files_category_deleted_at_idx`(`category`, `deleted_at`),
    INDEX `resource_files_file_id_idx`(`file_id`),
    INDEX `resource_files_created_by_user_id_idx`(`created_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `galleries` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(250) NOT NULL,
    `description` TEXT NULL,
    `cover_photo_id` BIGINT NULL,
    `created_by_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `galleries_cover_photo_id_idx`(`cover_photo_id`),
    INDEX `galleries_created_by_user_id_created_at_deleted_at_idx`(`created_by_user_id`, `created_at`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `photos` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `gallery_id` BIGINT NOT NULL,
    `file_id` BIGINT NOT NULL,
    `caption` VARCHAR(500) NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `photos_gallery_id_sort_order_deleted_at_idx`(`gallery_id`, `sort_order`, `deleted_at`),
    INDEX `photos_file_id_idx`(`file_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_rooms` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `team_id` BIGINT NOT NULL,
    `set_list_id` BIGINT NOT NULL,
    `status` ENUM('OPEN', 'CLOSED', 'ARCHIVED') NOT NULL,
    `opened_by_user_id` BIGINT NOT NULL,
    `opened_at` DATETIME(3) NOT NULL,
    `closed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `practice_rooms_team_id_status_deleted_at_idx`(`team_id`, `status`, `deleted_at`),
    INDEX `practice_rooms_set_list_id_idx`(`set_list_id`),
    INDEX `practice_rooms_opened_by_user_id_idx`(`opened_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_room_items` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `practice_room_id` BIGINT NOT NULL,
    `cue_id` BIGINT NOT NULL,
    `current_version_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `practice_room_items_practice_room_id_deleted_at_idx`(`practice_room_id`, `deleted_at`),
    INDEX `practice_room_items_cue_id_deleted_at_idx`(`cue_id`, `deleted_at`),
    INDEX `practice_room_items_current_version_id_idx`(`current_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_item_versions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `practice_room_item_id` BIGINT NOT NULL,
    `previous_version_id` BIGINT NULL,
    `version_source` ENUM('SETLIST_SNAPSHOT', 'PREVIOUS_PRACTICE', 'SETLIST_SYNC', 'MANUAL_EDIT') NOT NULL,
    `version_number` INTEGER NOT NULL,
    `source_fingerprint` CHAR(64) NOT NULL,
    `source_file_id` BIGINT NULL,
    `title_snapshot` VARCHAR(200) NOT NULL,
    `artist_snapshot` VARCHAR(150) NULL,
    `sort_order` INTEGER NOT NULL,
    `performance_key` VARCHAR(20) NULL,
    `tempo_note` VARCHAR(100) NULL,
    `repeat_note` VARCHAR(200) NULL,
    `item_note` TEXT NULL,
    `created_by_user_id` BIGINT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `practice_item_versions_previous_version_id_idx`(`previous_version_id`),
    INDEX `practice_item_versions_source_file_id_idx`(`source_file_id`),
    INDEX `practice_item_versions_created_by_user_id_idx`(`created_by_user_id`),
    UNIQUE INDEX `uq_practice_item_versions_number`(`practice_room_item_id`, `version_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_annotations` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `practice_item_version_id` BIGINT NOT NULL,
    `page_number` INTEGER NOT NULL,
    `annotation_type` ENUM('STROKE', 'NOTE') NOT NULL,
    `author_user_id` BIGINT NOT NULL,
    `color` VARCHAR(30) NOT NULL,
    `path` JSON NULL,
    `x` DECIMAL(10, 4) NULL,
    `y` DECIMAL(10, 4) NULL,
    `text` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `practice_annotations_practice_item_version_id_page_number_de_idx`(`practice_item_version_id`, `page_number`, `deleted_at`),
    INDEX `practice_annotations_author_user_id_idx`(`author_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_comments` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `practice_room_item_id` BIGINT NOT NULL,
    `author_user_id` BIGINT NOT NULL,
    `content` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `practice_comments_practice_room_item_id_deleted_at_idx`(`practice_room_item_id`, `deleted_at`),
    INDEX `practice_comments_author_user_id_idx`(`author_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_renders` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `practice_item_version_id` BIGINT NOT NULL,
    `file_id` BIGINT NOT NULL,
    `render_type` ENUM('INTERMEDIATE', 'FINAL') NOT NULL,
    `requested_by_user_id` BIGINT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `practice_renders_practice_item_version_id_render_type_delete_idx`(`practice_item_version_id`, `render_type`, `deleted_at`),
    INDEX `practice_renders_file_id_idx`(`file_id`),
    INDEX `practice_renders_requested_by_user_id_idx`(`requested_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `outbox_events` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `aggregate_type` VARCHAR(100) NOT NULL,
    `aggregate_id` BIGINT NOT NULL,
    `event_type` VARCHAR(120) NOT NULL,
    `payload` JSON NOT NULL,
    `published_at` DATETIME(3) NULL,
    `retry_count` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `outbox_events_published_at_retry_count_idx`(`published_at`, `retry_count`),
    INDEX `outbox_events_aggregate_type_aggregate_id_idx`(`aggregate_type`, `aggregate_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_position_id_fkey` FOREIGN KEY (`position_id`) REFERENCES `church_positions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_oauth_accounts` ADD CONSTRAINT `user_oauth_accounts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_sessions` ADD CONSTRAINT `user_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_permission_grants` ADD CONSTRAINT `user_permission_grants_grantee_user_id_fkey` FOREIGN KEY (`grantee_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_permission_grants` ADD CONSTRAINT `user_permission_grants_granted_by_user_id_fkey` FOREIGN KEY (`granted_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_permission_grants` ADD CONSTRAINT `user_permission_grants_revoked_by_user_id_fkey` FOREIGN KEY (`revoked_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_user_id_fkey` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `worship_teams` ADD CONSTRAINT `worship_teams_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `worship_team_members` ADD CONSTRAINT `worship_team_members_worship_team_id_fkey` FOREIGN KEY (`worship_team_id`) REFERENCES `worship_teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `worship_team_members` ADD CONSTRAINT `worship_team_members_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `worship_team_members` ADD CONSTRAINT `worship_team_members_default_session_role_id_fkey` FOREIGN KEY (`default_session_role_id`) REFERENCES `session_roles`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `session_roles` ADD CONSTRAINT `session_roles_worship_team_id_fkey` FOREIGN KEY (`worship_team_id`) REFERENCES `worship_teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `praises` ADD CONSTRAINT `praises_worship_team_id_fkey` FOREIGN KEY (`worship_team_id`) REFERENCES `worship_teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `praises` ADD CONSTRAINT `praises_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `praises` ADD CONSTRAINT `praises_word_set_by_user_id_fkey` FOREIGN KEY (`word_set_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `set_lists` ADD CONSTRAINT `set_lists_praise_id_fkey` FOREIGN KEY (`praise_id`) REFERENCES `praises`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `set_lists` ADD CONSTRAINT `set_lists_worship_team_id_fkey` FOREIGN KEY (`worship_team_id`) REFERENCES `worship_teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `set_lists` ADD CONSTRAINT `set_lists_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cues` ADD CONSTRAINT `cues_set_list_id_fkey` FOREIGN KEY (`set_list_id`) REFERENCES `set_lists`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cues` ADD CONSTRAINT `cues_song_id_fkey` FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cues` ADD CONSTRAINT `cues_rendition_id_fkey` FOREIGN KEY (`rendition_id`) REFERENCES `renditions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cues` ADD CONSTRAINT `cues_assigned_user_id_fkey` FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `track_steps` ADD CONSTRAINT `track_steps_cue_id_fkey` FOREIGN KEY (`cue_id`) REFERENCES `cues`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `track_steps` ADD CONSTRAINT `track_steps_part_id_fkey` FOREIGN KEY (`part_id`) REFERENCES `parts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lineups` ADD CONSTRAINT `lineups_praise_id_fkey` FOREIGN KEY (`praise_id`) REFERENCES `praises`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lineups` ADD CONSTRAINT `lineups_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lineup_slots` ADD CONSTRAINT `lineup_slots_lineup_id_fkey` FOREIGN KEY (`lineup_id`) REFERENCES `lineups`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lineup_slots` ADD CONSTRAINT `lineup_slots_session_role_id_fkey` FOREIGN KEY (`session_role_id`) REFERENCES `session_roles`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lineup_slots` ADD CONSTRAINT `lineup_slots_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `availabilities` ADD CONSTRAINT `availabilities_worship_team_id_fkey` FOREIGN KEY (`worship_team_id`) REFERENCES `worship_teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `availabilities` ADD CONSTRAINT `availabilities_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `praise_comments` ADD CONSTRAINT `praise_comments_praise_id_fkey` FOREIGN KEY (`praise_id`) REFERENCES `praises`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `praise_comments` ADD CONSTRAINT `praise_comments_author_user_id_fkey` FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `praise_comments` ADD CONSTRAINT `praise_comments_song_id_fkey` FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `praise_comments` ADD CONSTRAINT `praise_comments_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `praise_comments`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `song_aliases` ADD CONSTRAINT `song_aliases_song_id_fkey` FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `renditions` ADD CONSTRAINT `renditions_song_id_fkey` FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `rendition_scores` ADD CONSTRAINT `rendition_scores_rendition_id_fkey` FOREIGN KEY (`rendition_id`) REFERENCES `renditions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `rendition_scores` ADD CONSTRAINT `rendition_scores_file_id_fkey` FOREIGN KEY (`file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `parts` ADD CONSTRAINT `parts_rendition_id_fkey` FOREIGN KEY (`rendition_id`) REFERENCES `renditions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `song_tags` ADD CONSTRAINT `song_tags_song_id_fkey` FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `song_tags` ADD CONSTRAINT `song_tags_tag_id_fkey` FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `departments` ADD CONSTRAINT `departments_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `department_members` ADD CONSTRAINT `department_members_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `department_members` ADD CONSTRAINT `department_members_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `others` ADD CONSTRAINT `others_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `other_members` ADD CONSTRAINT `other_members_other_id_fkey` FOREIGN KEY (`other_id`) REFERENCES `others`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `other_members` ADD CONSTRAINT `other_members_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_accounts` ADD CONSTRAINT `cafe_accounts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_accounts` ADD CONSTRAINT `cafe_accounts_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_wallets` ADD CONSTRAINT `cafe_wallets_cafe_account_id_fkey` FOREIGN KEY (`cafe_account_id`) REFERENCES `cafe_accounts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_wallets` ADD CONSTRAINT `cafe_wallets_customer_ledger_account_id_fkey` FOREIGN KEY (`customer_ledger_account_id`) REFERENCES `cafe_ledger_accounts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_ledger_accounts` ADD CONSTRAINT `cafe_ledger_accounts_cafe_wallet_id_fkey` FOREIGN KEY (`cafe_wallet_id`) REFERENCES `cafe_wallets`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_ledger_transactions` ADD CONSTRAINT `cafe_ledger_transactions_reversal_of_transaction_id_fkey` FOREIGN KEY (`reversal_of_transaction_id`) REFERENCES `cafe_ledger_transactions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_ledger_transactions` ADD CONSTRAINT `cafe_ledger_transactions_actor_user_id_fkey` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_ledger_transactions` ADD CONSTRAINT `cafe_ledger_transactions_actor_cafe_account_id_fkey` FOREIGN KEY (`actor_cafe_account_id`) REFERENCES `cafe_accounts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_ledger_entries` ADD CONSTRAINT `cafe_ledger_entries_ledger_transaction_id_fkey` FOREIGN KEY (`ledger_transaction_id`) REFERENCES `cafe_ledger_transactions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_ledger_entries` ADD CONSTRAINT `cafe_ledger_entries_ledger_account_id_fkey` FOREIGN KEY (`ledger_account_id`) REFERENCES `cafe_ledger_accounts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `point_charge_requests` ADD CONSTRAINT `point_charge_requests_cafe_account_id_fkey` FOREIGN KEY (`cafe_account_id`) REFERENCES `cafe_accounts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `point_charge_requests` ADD CONSTRAINT `point_charge_requests_requested_by_user_id_fkey` FOREIGN KEY (`requested_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `point_charge_requests` ADD CONSTRAINT `point_charge_requests_resolved_by_user_id_fkey` FOREIGN KEY (`resolved_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `point_charge_requests` ADD CONSTRAINT `point_charge_requests_ledger_transaction_id_fkey` FOREIGN KEY (`ledger_transaction_id`) REFERENCES `cafe_ledger_transactions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_menus` ADD CONSTRAINT `cafe_menus_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `menu_categories`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_menus` ADD CONSTRAINT `cafe_menus_image_file_id_fkey` FOREIGN KEY (`image_file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_options` ADD CONSTRAINT `cafe_options_option_group_id_fkey` FOREIGN KEY (`option_group_id`) REFERENCES `option_groups`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_menu_option_groups` ADD CONSTRAINT `cafe_menu_option_groups_menu_id_fkey` FOREIGN KEY (`menu_id`) REFERENCES `cafe_menus`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_menu_option_groups` ADD CONSTRAINT `cafe_menu_option_groups_option_group_id_fkey` FOREIGN KEY (`option_group_id`) REFERENCES `option_groups`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_order_requests` ADD CONSTRAINT `cash_order_requests_confirmed_by_user_id_fkey` FOREIGN KEY (`confirmed_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_order_requests` ADD CONSTRAINT `cash_order_requests_cafe_order_id_fkey` FOREIGN KEY (`cafe_order_id`) REFERENCES `cafe_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_orders` ADD CONSTRAINT `cafe_orders_cafe_account_id_fkey` FOREIGN KEY (`cafe_account_id`) REFERENCES `cafe_accounts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_orders` ADD CONSTRAINT `cafe_orders_reordered_from_order_id_fkey` FOREIGN KEY (`reordered_from_order_id`) REFERENCES `cafe_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_orders` ADD CONSTRAINT `cafe_orders_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_items` ADD CONSTRAINT `cafe_order_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `cafe_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_items` ADD CONSTRAINT `cafe_order_items_menu_id_fkey` FOREIGN KEY (`menu_id`) REFERENCES `cafe_menus`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_item_options` ADD CONSTRAINT `cafe_order_item_options_order_item_id_fkey` FOREIGN KEY (`order_item_id`) REFERENCES `cafe_order_items`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_item_options` ADD CONSTRAINT `cafe_order_item_options_option_id_fkey` FOREIGN KEY (`option_id`) REFERENCES `cafe_options`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_adjustments` ADD CONSTRAINT `cafe_order_adjustments_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `cafe_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_adjustments` ADD CONSTRAINT `cafe_order_adjustments_promotion_id_fkey` FOREIGN KEY (`promotion_id`) REFERENCES `promotions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_status_histories` ADD CONSTRAINT `cafe_order_status_histories_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `cafe_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cafe_order_status_histories` ADD CONSTRAINT `cafe_order_status_histories_changed_by_user_id_fkey` FOREIGN KEY (`changed_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `weekly_free_usages` ADD CONSTRAINT `weekly_free_usages_cafe_account_id_fkey` FOREIGN KEY (`cafe_account_id`) REFERENCES `cafe_accounts`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `weekly_free_usages` ADD CONSTRAINT `weekly_free_usages_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `cafe_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `weekly_free_usages` ADD CONSTRAINT `weekly_free_usages_reverses_usage_id_fkey` FOREIGN KEY (`reverses_usage_id`) REFERENCES `weekly_free_usages`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `file_objects` ADD CONSTRAINT `file_objects_uploaded_by_user_id_fkey` FOREIGN KEY (`uploaded_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `notices` ADD CONSTRAINT `notices_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `community_posts` ADD CONSTRAINT `community_posts_author_user_id_fkey` FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `bulletins` ADD CONSTRAINT `bulletins_file_id_fkey` FOREIGN KEY (`file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `bulletins` ADD CONSTRAINT `bulletins_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `church_media` ADD CONSTRAINT `church_media_file_id_fkey` FOREIGN KEY (`file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `church_media` ADD CONSTRAINT `church_media_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `resource_files` ADD CONSTRAINT `resource_files_file_id_fkey` FOREIGN KEY (`file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `resource_files` ADD CONSTRAINT `resource_files_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `galleries` ADD CONSTRAINT `galleries_cover_photo_id_fkey` FOREIGN KEY (`cover_photo_id`) REFERENCES `photos`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `galleries` ADD CONSTRAINT `galleries_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `photos` ADD CONSTRAINT `photos_gallery_id_fkey` FOREIGN KEY (`gallery_id`) REFERENCES `galleries`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `photos` ADD CONSTRAINT `photos_file_id_fkey` FOREIGN KEY (`file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_rooms` ADD CONSTRAINT `practice_rooms_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_rooms` ADD CONSTRAINT `practice_rooms_set_list_id_fkey` FOREIGN KEY (`set_list_id`) REFERENCES `set_lists`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_rooms` ADD CONSTRAINT `practice_rooms_opened_by_user_id_fkey` FOREIGN KEY (`opened_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_room_items` ADD CONSTRAINT `practice_room_items_practice_room_id_fkey` FOREIGN KEY (`practice_room_id`) REFERENCES `practice_rooms`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_room_items` ADD CONSTRAINT `practice_room_items_cue_id_fkey` FOREIGN KEY (`cue_id`) REFERENCES `cues`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_room_items` ADD CONSTRAINT `practice_room_items_current_version_id_fkey` FOREIGN KEY (`current_version_id`) REFERENCES `practice_item_versions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_item_versions` ADD CONSTRAINT `practice_item_versions_practice_room_item_id_fkey` FOREIGN KEY (`practice_room_item_id`) REFERENCES `practice_room_items`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_item_versions` ADD CONSTRAINT `practice_item_versions_previous_version_id_fkey` FOREIGN KEY (`previous_version_id`) REFERENCES `practice_item_versions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_item_versions` ADD CONSTRAINT `practice_item_versions_source_file_id_fkey` FOREIGN KEY (`source_file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_item_versions` ADD CONSTRAINT `practice_item_versions_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_annotations` ADD CONSTRAINT `practice_annotations_practice_item_version_id_fkey` FOREIGN KEY (`practice_item_version_id`) REFERENCES `practice_item_versions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_annotations` ADD CONSTRAINT `practice_annotations_author_user_id_fkey` FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_comments` ADD CONSTRAINT `practice_comments_practice_room_item_id_fkey` FOREIGN KEY (`practice_room_item_id`) REFERENCES `practice_room_items`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_comments` ADD CONSTRAINT `practice_comments_author_user_id_fkey` FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_renders` ADD CONSTRAINT `practice_renders_practice_item_version_id_fkey` FOREIGN KEY (`practice_item_version_id`) REFERENCES `practice_item_versions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_renders` ADD CONSTRAINT `practice_renders_file_id_fkey` FOREIGN KEY (`file_id`) REFERENCES `file_objects`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `practice_renders` ADD CONSTRAINT `practice_renders_requested_by_user_id_fkey` FOREIGN KEY (`requested_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;


-- ManualCheckConstraints
ALTER TABLE `user_permission_grants`
    ADD CONSTRAINT `chk_user_permission_grants_scope` CHECK ((`scope_type` = 'GLOBAL' AND `scope_id` IS NULL) OR (`scope_type` <> 'GLOBAL' AND `scope_id` IS NOT NULL)),
    ADD CONSTRAINT `chk_user_permission_grants_distinct_users` CHECK (`grantee_user_id` <> `granted_by_user_id`);

ALTER TABLE `cafe_accounts`
    ADD CONSTRAINT `chk_cafe_accounts_owner` CHECK ((`account_type` = 'USER' AND `user_id` IS NOT NULL AND `team_id` IS NULL) OR (`account_type` = 'TEAM' AND `team_id` IS NOT NULL AND `user_id` IS NULL)),
    ADD CONSTRAINT `chk_cafe_accounts_keeper` CHECK (`is_keeper` = FALSE OR `account_type` = 'USER');

ALTER TABLE `cafe_ledger_entries`
    ADD CONSTRAINT `chk_cafe_ledger_entries_amount_positive` CHECK (`amount` > 0);

ALTER TABLE `point_charge_requests`
    ADD CONSTRAINT `chk_point_charge_requests_amount` CHECK (`amount` BETWEEN 1000 AND 1000000 AND MOD(`amount`, 100) = 0);

ALTER TABLE `cafe_orders`
    ADD CONSTRAINT `chk_cafe_orders_payment_owner` CHECK ((`payment_method` = 'POINT' AND `cafe_account_id` IS NOT NULL AND `call_name` IS NULL) OR (`payment_method` = 'CASH' AND `cafe_account_id` IS NULL AND `call_name` IS NOT NULL));

ALTER TABLE `church_media`
    ADD CONSTRAINT `chk_church_media_source` CHECK ((`source_type` = 'YOUTUBE_LINK' AND `external_url` IS NOT NULL AND `file_id` IS NULL) OR (`source_type` = 'FILE' AND `file_id` IS NOT NULL AND `external_url` IS NULL));

-- Cue는 곡(TRACK)과 순서(MOMENT)를 한 테이블에 담는다. 채워지는 필드가 kind에 따라 갈리므로
-- cafe_orders의 결제수단 배타성과 같은 모양으로 DB가 지킨다.
ALTER TABLE `cues`
    ADD CONSTRAINT `chk_cues_kind_payload` CHECK ((`kind` = 'TRACK' AND `song_id` IS NOT NULL AND `moment_type` IS NULL AND `content` IS NULL AND `assigned_user_id` IS NULL) OR (`kind` = 'MOMENT' AND `moment_type` IS NOT NULL AND `song_id` IS NULL AND `rendition_id` IS NULL AND `performance_key` IS NULL));

-- TrackStep은 Part를 고르거나 자유 입력(label) 중 하나는 있어야 진행표 한 줄이 성립한다.
ALTER TABLE `track_steps`
    ADD CONSTRAINT `chk_track_steps_part_or_label` CHECK (`part_id` IS NOT NULL OR `label` IS NOT NULL),
    ADD CONSTRAINT `chk_track_steps_repeat_count` CHECK (`repeat_count` >= 1);

-- 성가대 통합(D-1)으로 practice_rooms·practice_room_items의 이중 nullable FK가
-- set_list_id·cue_id NOT NULL이 되어 배타성 CHECK가 필요 없어졌다.

-- ManualActiveUniqueConstraints
ALTER TABLE `user_oauth_accounts`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_user_oauth_accounts_active_provider_account` (`provider`, `provider_account_id`, `active_unique_key`);

ALTER TABLE `user_permission_grants`
    ADD COLUMN `active_grant_scope_id` BIGINT GENERATED ALWAYS AS (COALESCE(`scope_id`, 0)) STORED,
    ADD COLUMN `active_grant_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_user_permission_grants_active_grant` (`grantee_user_id`, `permission_code`, `scope_type`, `active_grant_scope_id`, `grant_source`, `active_grant_key`);

ALTER TABLE `worship_teams`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_worship_teams_active_team` (`team_id`, `active_unique_key`);

ALTER TABLE `departments`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_departments_active_team` (`team_id`, `active_unique_key`);

ALTER TABLE `others`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_others_active_team` (`team_id`, `active_unique_key`);

ALTER TABLE `worship_team_members`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_worship_team_members_active_user` (`worship_team_id`, `user_id`, `active_unique_key`);

ALTER TABLE `session_roles`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_session_roles_active_name` (`worship_team_id`, `name`, `active_unique_key`);

-- praise_id가 NULL이면 재사용 템플릿이다. MySQL은 유일 제약에서 NULL 중복을 허용하므로
-- 이 인덱스 하나가 "템플릿 여러 개 / 예배당 콘티 1개"를 그대로 표현한다.
ALTER TABLE `set_lists`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_set_lists_active_praise` (`praise_id`, `active_unique_key`);

ALTER TABLE `cues`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_cues_active_sort` (`set_list_id`, `sort_order`, `active_unique_key`);

ALTER TABLE `track_steps`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_track_steps_active_sort` (`cue_id`, `sort_order`, `active_unique_key`);

ALTER TABLE `lineups`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_lineups_active_praise` (`praise_id`, `active_unique_key`);

-- user_id가 NULL이면 "아직 미정"이다. NULL 중복이 허용되므로 같은 역할의 빈 자리를
-- 여러 개 둘 수 있고, 사람이 배정되면 그때부터 중복 배정이 막힌다.
ALTER TABLE `lineup_slots`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_lineup_slots_active_role_user` (`lineup_id`, `session_role_id`, `user_id`, `active_unique_key`);

ALTER TABLE `availabilities`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_availabilities_active_user_date` (`worship_team_id`, `user_id`, `target_date`, `active_unique_key`);

ALTER TABLE `song_aliases`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_song_aliases_active_title` (`song_id`, `title`, `active_unique_key`);

ALTER TABLE `rendition_scores`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_rendition_scores_active_sort` (`rendition_id`, `sort_order`, `active_unique_key`);

ALTER TABLE `parts`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_parts_active_sort` (`rendition_id`, `sort_order`, `active_unique_key`);

ALTER TABLE `tags`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_tags_active_name_kind` (`name`, `kind`, `active_unique_key`);

ALTER TABLE `song_tags`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_song_tags_active_pair` (`song_id`, `tag_id`, `active_unique_key`);

ALTER TABLE `department_members`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_department_members_active_user` (`department_id`, `user_id`, `active_unique_key`);

ALTER TABLE `other_members`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_other_members_active_user` (`other_id`, `user_id`, `active_unique_key`);

ALTER TABLE `cafe_accounts`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_cafe_accounts_active_user` (`user_id`, `active_unique_key`),
    ADD UNIQUE INDEX `uq_cafe_accounts_active_team` (`team_id`, `active_unique_key`),
    ADD UNIQUE INDEX `uq_cafe_accounts_active_pin` (`pin_lookup`, `active_unique_key`);

ALTER TABLE `cafe_ledger_accounts`
    ADD COLUMN `active_system_account_type` VARCHAR(32) GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL AND `account_type` <> 'CUSTOMER_WALLET' THEN `account_type` ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_cafe_ledger_accounts_active_system_type` (`active_system_account_type`);

ALTER TABLE `cafe_menu_option_groups`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_cafe_menu_option_groups_active_pair` (`menu_id`, `option_group_id`, `active_unique_key`);

ALTER TABLE `practice_room_items`
    ADD COLUMN `active_unique_key` TINYINT GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED,
    ADD UNIQUE INDEX `uq_practice_room_items_active_cue` (`practice_room_id`, `cue_id`, `active_unique_key`);
