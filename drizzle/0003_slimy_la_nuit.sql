ALTER TABLE `mail_items` ADD `ornament_kind` text DEFAULT 'gift' NOT NULL;--> statement-breakpoint
ALTER TABLE `mail_items` ADD `x` real DEFAULT 0.5 NOT NULL;--> statement-breakpoint
ALTER TABLE `mail_items` ADD `y` real DEFAULT 0.5 NOT NULL;--> statement-breakpoint
ALTER TABLE `mail_items` ADD `rotation` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `mail_items` ADD `open_at` text;