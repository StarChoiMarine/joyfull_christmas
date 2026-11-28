CREATE TABLE `account_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_sessions_user_expires_idx` ON `account_sessions` (`user_id`,`expires_at`);--> statement-breakpoint
ALTER TABLE `profiles` ADD `login_id` text;--> statement-breakpoint
ALTER TABLE `profiles` ADD `password_hash` text;--> statement-breakpoint
ALTER TABLE `profiles` ADD `password_salt` text;--> statement-breakpoint
ALTER TABLE `profiles` ADD `must_change_password` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `profiles` ADD `failed_login_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `profiles` ADD `locked_until` text;--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_login_id_unique` ON `profiles` (`login_id`);