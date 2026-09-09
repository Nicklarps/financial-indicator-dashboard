CREATE TABLE `macroIndicators` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(80) NOT NULL,
	`label` varchar(160) NOT NULL,
	`geography` varchar(40) NOT NULL,
	`category` varchar(60) NOT NULL,
	`unit` varchar(40) NOT NULL,
	`frequency` varchar(30) NOT NULL,
	`interpretation` text NOT NULL,
	`sourceName` varchar(160) NOT NULL,
	`sourceUrl` text NOT NULL,
	`providerUrl` text NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `macroIndicators_id` PRIMARY KEY(`id`),
	CONSTRAINT `macroIndicators_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `macroObservations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`indicatorId` int NOT NULL,
	`period` varchar(30) NOT NULL,
	`releasePeriod` varchar(30),
	`value` varchar(40) NOT NULL,
	`previousValue` varchar(40),
	`releaseDate` timestamp,
	`sourceUrl` text NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'live',
	`note` text,
	`fetchedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `macroObservations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `refreshRuns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`status` varchar(30) NOT NULL,
	`indicatorsChecked` int NOT NULL DEFAULT 0,
	`observationsSaved` int NOT NULL DEFAULT 0,
	`message` text,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `refreshRuns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `updateNotifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`indicatorId` int NOT NULL,
	`geography` varchar(40) NOT NULL,
	`indicatorKey` varchar(80) NOT NULL,
	`indicatorLabel` varchar(160) NOT NULL,
	`category` varchar(60) NOT NULL,
	`period` varchar(30) NOT NULL,
	`value` varchar(40) NOT NULL,
	`previousValue` varchar(40),
	`changeLabel` varchar(60),
	`direction` varchar(20),
	`urgency` varchar(20) DEFAULT 'routine',
	`summary` text NOT NULL,
	`implication` text,
	`sourceName` varchar(160) NOT NULL,
	`sourceUrl` text NOT NULL,
	`isFresh` int DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `updateNotifications_id` PRIMARY KEY(`id`)
);
