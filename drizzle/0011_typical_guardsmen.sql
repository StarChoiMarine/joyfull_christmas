CREATE TABLE `room_prayer_reactions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`reactor_id` text NOT NULL,
	`day_key` text NOT NULL,
	`reacted_at` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reactor_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `room_prayer_daily_unique` ON `room_prayer_reactions` (`day_key`,`owner_id`,`reactor_id`);--> statement-breakpoint
CREATE INDEX `community_qts_author_created_idx` ON `community_qts` (`author_id`,`created_at`);
--> statement-breakpoint
CREATE TRIGGER `notify_room_prayer_reaction`
AFTER INSERT ON `room_prayer_reactions`
WHEN NEW.owner_id <> NEW.reactor_id
BEGIN
  INSERT INTO `notifications` (recipient_id, kind, created_at)
  VALUES (NEW.owner_id, 'prayer', NEW.reacted_at);
END;
