CREATE TABLE `monitoringConfigs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`indicatorKey` varchar(80) NOT NULL,
	`geography` varchar(80) NOT NULL,
	`label` varchar(160) NOT NULL,
	`enabled` int NOT NULL DEFAULT 1,
	`windowStart` timestamp,
	`windowEnd` timestamp,
	`cadenceSeconds` int NOT NULL DEFAULT 300,
	`scheduleTaskUid` varchar(80),
	`lastCheckedAt` timestamp,
	`lastDetectedAt` timestamp,
	`lastDetectedPeriod` varchar(60),
	`lastDetectedValue` varchar(80),
	`lastStatus` varchar(30) NOT NULL DEFAULT 'never',
	`lastError` text,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `monitoringConfigs_id` PRIMARY KEY(`id`),
	CONSTRAINT `monitoringConfigs_indicatorKey_unique` UNIQUE(`indicatorKey`)
);
--> statement-breakpoint
CREATE TABLE `monitoringRuns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`indicatorKey` varchar(80) NOT NULL,
	`status` varchar(30) NOT NULL,
	`detected` int NOT NULL DEFAULT 0,
	`period` varchar(60),
	`value` varchar(80),
	`message` text,
	`checkedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `monitoringRuns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `updateReportItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reportId` int NOT NULL,
	`notificationId` int,
	`geography` varchar(80) NOT NULL,
	`indicatorKey` varchar(80) NOT NULL,
	`indicatorLabel` varchar(160) NOT NULL,
	`category` varchar(60) NOT NULL,
	`period` varchar(60) NOT NULL,
	`value` varchar(40) NOT NULL,
	`previousValue` varchar(40),
	`changeLabel` varchar(60),
	`direction` varchar(20),
	`urgency` varchar(20),
	`summary` text NOT NULL,
	`implication` text,
	`sourceName` varchar(160) NOT NULL,
	`sourceUrl` text NOT NULL,
	`effectiveUpdatedAt` timestamp NOT NULL,
	`isSimulation` int NOT NULL DEFAULT 0,
	CONSTRAINT `updateReportItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `updateReports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(180) NOT NULL,
	`geography` varchar(80) NOT NULL DEFAULT 'All',
	`category` varchar(80) NOT NULL DEFAULT 'All',
	`urgency` varchar(30) NOT NULL DEFAULT 'All',
	`windowStart` timestamp NOT NULL,
	`windowEnd` timestamp NOT NULL,
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	`status` varchar(30) NOT NULL DEFAULT 'complete',
	`totalUpdates` int NOT NULL DEFAULT 0,
	`highUrgencyUpdates` int NOT NULL DEFAULT 0,
	`regionsAffected` int NOT NULL DEFAULT 0,
	`latestIndicator` varchar(180),
	`summary` text NOT NULL,
	`payload` text,
	CONSTRAINT `updateReports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `macroObservations` ADD `isSimulation` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `macroObservations` ADD `simulationKey` varchar(120);--> statement-breakpoint
ALTER TABLE `updateNotifications` ADD `isSimulation` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `updateNotifications` ADD `simulationKey` varchar(120);--> statement-breakpoint
ALTER TABLE `updateNotifications` ADD `idempotencyKey` varchar(180);