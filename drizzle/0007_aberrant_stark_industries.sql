CREATE TABLE `room_customizations` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`items` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
