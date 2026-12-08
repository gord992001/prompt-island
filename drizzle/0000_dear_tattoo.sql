CREATE TABLE `works` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`author` text NOT NULL,
	`title` text NOT NULL,
	`prompt` text NOT NULL,
	`model` text NOT NULL,
	`category` text NOT NULL,
	`image_key` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `works_owner` ON `works` (`owner`);--> statement-breakpoint
CREATE INDEX `works_created` ON `works` (`created_at`);