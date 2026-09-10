CREATE TABLE `calendarRefreshRuns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`status` varchar(30) NOT NULL,
	`eventsFetched` int NOT NULL DEFAULT 0,
	`eventsSaved` int NOT NULL DEFAULT 0,
	`countries` text,
	`errorMessage` text,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `calendarRefreshRuns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `economicCalendarEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`calendarId` varchar(64) NOT NULL,
	`country` varchar(80) NOT NULL,
	`region` varchar(80) NOT NULL,
	`category` varchar(120) NOT NULL,
	`event` varchar(180) NOT NULL,
	`reference` varchar(40),
	`referenceDate` timestamp,
	`eventDate` timestamp NOT NULL,
	`source` varchar(180),
	`sourceUrl` text,
	`actual` varchar(80),
	`previous` varchar(80),
	`forecast` varchar(80),
	`teForecast` varchar(80),
	`providerUrl` text,
	`dateSpan` varchar(20),
	`importance` int,
	`providerLastUpdate` timestamp,
	`revised` varchar(80),
	`currency` varchar(20),
	`unit` varchar(40),
	`ticker` varchar(100),
	`symbol` varchar(100),
	`reconciliationStatus` varchar(30) NOT NULL DEFAULT 'live-preliminary',
	`surpriseLabel` varchar(80),
	`retrievedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `economicCalendarEvents_id` PRIMARY KEY(`id`),
	CONSTRAINT `economicCalendarEvents_calendarId_unique` UNIQUE(`calendarId`)
);
--> statement-breakpoint
ALTER TABLE `macroIndicators` MODIFY COLUMN `geography` varchar(80) NOT NULL;--> statement-breakpoint
ALTER TABLE `macroIndicators` MODIFY COLUMN `unit` varchar(80) NOT NULL;--> statement-breakpoint
ALTER TABLE `macroIndicators` MODIFY COLUMN `frequency` varchar(80) NOT NULL;--> statement-breakpoint
ALTER TABLE `macroObservations` MODIFY COLUMN `period` varchar(60) NOT NULL;--> statement-breakpoint
ALTER TABLE `macroObservations` MODIFY COLUMN `releasePeriod` varchar(60);