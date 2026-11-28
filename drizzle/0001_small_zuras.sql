CREATE TABLE `community_qts` (
	`id` text PRIMARY KEY NOT NULL,
	`day_key` text NOT NULL,
	`author_id` text NOT NULL,
	`verse_reference` text NOT NULL,
	`summary` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`author_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_qts_day_key_unique` ON `community_qts` (`day_key`);--> statement-breakpoint
CREATE TABLE `qt_likes` (
	`id` text PRIMARY KEY NOT NULL,
	`qt_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`qt_id`) REFERENCES `community_qts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `qt_likes_qt_user_unique` ON `qt_likes` (`qt_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `qt_likes_qt_created_idx` ON `qt_likes` (`qt_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `mail_items` ADD `stationery` text DEFAULT 'cream' NOT NULL;