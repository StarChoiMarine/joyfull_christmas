CREATE TABLE `ginito_matches` (
	`id` text PRIMARY KEY NOT NULL,
	`giver_id` text NOT NULL,
	`receiver_id` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`giver_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`receiver_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ginito_matches_giver_unique` ON `ginito_matches` (`giver_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `ginito_matches_receiver_unique` ON `ginito_matches` (`receiver_id`);--> statement-breakpoint
ALTER TABLE `profiles` ADD `is_admin` integer DEFAULT false NOT NULL;