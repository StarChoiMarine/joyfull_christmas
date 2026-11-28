DROP INDEX `community_qts_day_key_unique`;--> statement-breakpoint
CREATE INDEX `community_qts_day_created_idx` ON `community_qts` (`day_key`,`created_at`);