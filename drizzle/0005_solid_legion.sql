CREATE TABLE `raport_administrator_scopes` (
	`scope` text PRIMARY KEY NOT NULL,
	`account_key` text NOT NULL,
	CONSTRAINT "administrator_scope" CHECK(scope IN ('mukim','fullday_smp','fullday_sma'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `raport_administrator_scopes_account_key_unique` ON `raport_administrator_scopes` (`account_key`);--> statement-breakpoint
CREATE TABLE `raport_data_updates` (
	`id` text PRIMARY KEY NOT NULL,
	`record` text NOT NULL,
	`created_at` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "raport_data_update_json" CHECK(json_valid(record))
);
--> statement-breakpoint
CREATE TABLE `raport_master_records` (
	`kind` text NOT NULL,
	`id` text NOT NULL,
	`record` text NOT NULL,
	`name_key` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`deleted` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`kind`, `id`),
	CONSTRAINT "master_kind" CHECK(kind IN ('teacher','subject')),
	CONSTRAINT "master_record_json" CHECK(json_valid(record)),
	CONSTRAINT "master_deleted" CHECK(deleted IN (0,1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `master_active_name` ON `raport_master_records` (`kind`,`name_key`) WHERE deleted = 0;--> statement-breakpoint
ALTER TABLE `raport_pin_accounts` ADD `staff_scope` text;