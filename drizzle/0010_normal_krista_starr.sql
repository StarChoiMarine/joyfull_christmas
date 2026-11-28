CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recipient_id` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` text NOT NULL,
	`read_at` text,
	FOREIGN KEY (`recipient_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notifications_recipient_id_idx` ON `notifications` (`recipient_id`,`id`);
--> statement-breakpoint
CREATE TRIGGER `notify_tree_mail`
AFTER INSERT ON `mail_items`
WHEN NEW.sender_id <> NEW.recipient_id
BEGIN
  INSERT INTO `notifications` (recipient_id, kind, created_at)
  VALUES (NEW.recipient_id, 'mail', NEW.created_at);
END;
--> statement-breakpoint
CREATE TRIGGER `notify_prayer_reaction`
AFTER INSERT ON `prayer_reactions`
BEGIN
  INSERT INTO `notifications` (recipient_id, kind, created_at)
  SELECT owner_id, 'prayer', NEW.reacted_at
  FROM `prayer_topics`
  WHERE id = NEW.topic_id AND owner_id <> NEW.reactor_id;
END;
