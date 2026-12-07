CREATE TABLE `ai_memories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category` text DEFAULT 'preference' NOT NULL,
	`fact` text NOT NULL,
	`confidence` integer DEFAULT 85 NOT NULL,
	`source` text DEFAULT 'chat' NOT NULL,
	`mentions` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
