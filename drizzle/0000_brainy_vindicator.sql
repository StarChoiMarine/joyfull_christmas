CREATE TABLE `decorations` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`created_by` text,
	`kind` text NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	`rotation` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `decorations_owner_created_idx` ON `decorations` (`owner_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `mail_items` (
	`id` text PRIMARY KEY NOT NULL,
	`recipient_id` text NOT NULL,
	`sender_id` text,
	`sender_name` text NOT NULL,
	`kind` text NOT NULL,
	`body` text NOT NULL,
	`verse_reference` text,
	`read_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`recipient_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sender_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `mail_items_recipient_created_idx` ON `mail_items` (`recipient_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `prayer_reactions` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`reactor_id` text NOT NULL,
	`day_key` text NOT NULL,
	`reacted_at` text NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `prayer_topics`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reactor_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `prayer_reactions_daily_unique` ON `prayer_reactions` (`topic_id`,`reactor_id`,`day_key`);--> statement-breakpoint
CREATE INDEX `prayer_reactions_topic_time_idx` ON `prayer_reactions` (`topic_id`,`reacted_at`);--> statement-breakpoint
CREATE TABLE `prayer_topics` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`body` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `prayer_topics_owner_status_idx` ON `prayer_topics` (`owner_id`,`status`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`room_slug` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_room_slug_unique` ON `profiles` (`room_slug`);