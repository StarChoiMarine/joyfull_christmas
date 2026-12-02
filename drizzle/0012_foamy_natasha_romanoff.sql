CREATE TABLE `jukebox_recommendations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`video_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `jukebox_recommendations_video_id_unique` ON `jukebox_recommendations` (`video_id`);--> statement-breakpoint
CREATE TABLE `weekly_conti_playlists` (
	`week` text PRIMARY KEY NOT NULL,
	`playlist_id` text NOT NULL
);
