CREATE TABLE `live_voice_sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text DEFAULT 'Live Voice Conversation' NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`started_at` text NOT NULL,
	`ended_at` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `live_voice_turns` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`interrupted` integer DEFAULT false NOT NULL,
	`voice_engine` text DEFAULT 'none' NOT NULL,
	`first_response_ms` integer,
	`first_audio_ms` integer,
	`pending_action_json` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `live_voice_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
