/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as crons from "../crons.js";
import type * as devFriendsSeed from "../devFriendsSeed.js";
import type * as devSeed from "../devSeed.js";
import type * as functions_email from "../functions/email.js";
import type * as functions_moderation_history from "../functions/moderation/history.js";
import type * as functions_moderation_work from "../functions/moderation/work.js";
import type * as functions_plugins_accountDeletion from "../functions/plugins/accountDeletion.js";
import type * as functions_plugins_catalog from "../functions/plugins/catalog.js";
import type * as functions_plugins_categories from "../functions/plugins/categories.js";
import type * as functions_plugins_changeRequests from "../functions/plugins/changeRequests.js";
import type * as functions_plugins_deletion from "../functions/plugins/deletion.js";
import type * as functions_plugins_downloads from "../functions/plugins/downloads.js";
import type * as functions_plugins_gallery from "../functions/plugins/gallery.js";
import type * as functions_plugins_github_actions from "../functions/plugins/github/actions.js";
import type * as functions_plugins_github_installations from "../functions/plugins/github/installations.js";
import type * as functions_plugins_github_lib_app from "../functions/plugins/github/lib/app.js";
import type * as functions_plugins_github_validators from "../functions/plugins/github/validators.js";
import type * as functions_plugins_github_webhookHttp from "../functions/plugins/github/webhookHttp.js";
import type * as functions_plugins_github_webhookPayload from "../functions/plugins/github/webhookPayload.js";
import type * as functions_plugins_github_webhookSignature from "../functions/plugins/github/webhookSignature.js";
import type * as functions_plugins_github_webhooks from "../functions/plugins/github/webhooks.js";
import type * as functions_plugins_icons from "../functions/plugins/icons.js";
import type * as functions_plugins_loaders from "../functions/plugins/loaders.js";
import type * as functions_plugins_moderation from "../functions/plugins/moderation.js";
import type * as functions_plugins_organizations from "../functions/plugins/organizations.js";
import type * as functions_plugins_projects from "../functions/plugins/projects.js";
import type * as functions_plugins_publishing_actions from "../functions/plugins/publishing/actions.js";
import type * as functions_plugins_publishing_model from "../functions/plugins/publishing/model.js";
import type * as functions_plugins_reviews from "../functions/plugins/reviews.js";
import type * as functions_plugins_workflowCatalog from "../functions/plugins/workflowCatalog.js";
import type * as functions_plugins_workflowTemplates from "../functions/plugins/workflowTemplates.js";
import type * as functions_projects_artifactDelivery from "../functions/projects/artifactDelivery.js";
import type * as functions_projects_artifactValidation from "../functions/projects/artifactValidation.js";
import type * as functions_projects_categories from "../functions/projects/categories.js";
import type * as functions_projects_changeRequests from "../functions/projects/changeRequests.js";
import type * as functions_projects_gallery from "../functions/projects/gallery.js";
import type * as functions_projects_index from "../functions/projects/index.js";
import type * as functions_projects_listing from "../functions/projects/listing.js";
import type * as functions_projects_migrations from "../functions/projects/migrations.js";
import type * as functions_projects_projects from "../functions/projects/projects.js";
import type * as functions_projects_releaseReview from "../functions/projects/releaseReview.js";
import type * as functions_projects_reviews from "../functions/projects/reviews.js";
import type * as functions_projects_versions from "../functions/projects/versions.js";
import type * as functions_servers_categories from "../functions/servers/categories.js";
import type * as functions_servers_changeRequests from "../functions/servers/changeRequests.js";
import type * as functions_servers_gallery from "../functions/servers/gallery.js";
import type * as functions_servers_index from "../functions/servers/index.js";
import type * as functions_servers_intelligence from "../functions/servers/intelligence.js";
import type * as functions_servers_listing from "../functions/servers/listing.js";
import type * as functions_servers_migrations from "../functions/servers/migrations.js";
import type * as functions_servers_ping from "../functions/servers/ping.js";
import type * as functions_servers_reviews from "../functions/servers/reviews.js";
import type * as functions_servers_servers from "../functions/servers/servers.js";
import type * as functions_servers_software from "../functions/servers/software.js";
import type * as functions_servers_status from "../functions/servers/status.js";
import type * as functions_servers_verification from "../functions/servers/verification.js";
import type * as functions_site_accountRemoval from "../functions/site/accountRemoval.js";
import type * as functions_site_aggregates from "../functions/site/aggregates.js";
import type * as functions_site_analytics from "../functions/site/analytics.js";
import type * as functions_site_audit from "../functions/site/audit.js";
import type * as functions_site_creatorAnalytics from "../functions/site/creatorAnalytics.js";
import type * as functions_site_creators from "../functions/site/creators.js";
import type * as functions_site_deviceCodes from "../functions/site/deviceCodes.js";
import type * as functions_site_discordAnnouncementDelivery from "../functions/site/discordAnnouncementDelivery.js";
import type * as functions_site_discordAnnouncements from "../functions/site/discordAnnouncements.js";
import type * as functions_site_downloadLog from "../functions/site/downloadLog.js";
import type * as functions_site_engagement from "../functions/site/engagement.js";
import type * as functions_site_gameVersions from "../functions/site/gameVersions.js";
import type * as functions_site_index from "../functions/site/index.js";
import type * as functions_site_migrations from "../functions/site/migrations.js";
import type * as functions_site_organizations from "../functions/site/organizations.js";
import type * as functions_site_picks from "../functions/site/picks.js";
import type * as functions_site_releases from "../functions/site/releases.js";
import type * as functions_site_settings from "../functions/site/settings.js";
import type * as functions_site_siteAnalytics from "../functions/site/siteAnalytics.js";
import type * as functions_site_trending from "../functions/site/trending.js";
import type * as functions_site_users from "../functions/site/users.js";
import type * as functions_social_alerts from "../functions/social/alerts.js";
import type * as functions_social_appLibrary from "../functions/social/appLibrary.js";
import type * as functions_social_cleanup from "../functions/social/cleanup.js";
import type * as functions_social_collections from "../functions/social/collections.js";
import type * as functions_social_digest from "../functions/social/digest.js";
import type * as functions_social_follows from "../functions/social/follows.js";
import type * as functions_social_friends from "../functions/social/friends.js";
import type * as functions_social_library from "../functions/social/library.js";
import type * as functions_social_notifications from "../functions/social/notifications.js";
import type * as functions_storage from "../functions/storage.js";
import type * as http from "../http.js";
import type * as lib_activity from "../lib/activity.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_authProxy from "../lib/authProxy.js";
import type * as lib_backgroundJobs from "../lib/backgroundJobs.js";
import type * as lib_categoryCounts from "../lib/categoryCounts.js";
import type * as lib_changeRequests from "../lib/changeRequests.js";
import type * as lib_contentOwnership from "../lib/contentOwnership.js";
import type * as lib_contentReferences from "../lib/contentReferences.js";
import type * as lib_contentValidation from "../lib/contentValidation.js";
import type * as lib_contentVisibility from "../lib/contentVisibility.js";
import type * as lib_creatorListings from "../lib/creatorListings.js";
import type * as lib_creatorRank from "../lib/creatorRank.js";
import type * as lib_dailyStats from "../lib/dailyStats.js";
import type * as lib_dataUrls from "../lib/dataUrls.js";
import type * as lib_dayKeys from "../lib/dayKeys.js";
import type * as lib_discordAnnouncements from "../lib/discordAnnouncements.js";
import type * as lib_discovery from "../lib/discovery.js";
import type * as lib_downloadAnalytics from "../lib/downloadAnalytics.js";
import type * as lib_downloadEvents from "../lib/downloadEvents.js";
import type * as lib_editorMedia from "../lib/editorMedia.js";
import type * as lib_follows from "../lib/follows.js";
import type * as lib_friends from "../lib/friends.js";
import type * as lib_functions from "../lib/functions.js";
import type * as lib_gallery from "../lib/gallery.js";
import type * as lib_media from "../lib/media.js";
import type * as lib_moderationHistory from "../lib/moderationHistory.js";
import type * as lib_notificationEvents from "../lib/notificationEvents.js";
import type * as lib_notifications from "../lib/notifications.js";
import type * as lib_orgAudit from "../lib/orgAudit.js";
import type * as lib_ownerName from "../lib/ownerName.js";
import type * as lib_ownerPictures from "../lib/ownerPictures.js";
import type * as lib_ownerRecipients from "../lib/ownerRecipients.js";
import type * as lib_permissions from "../lib/permissions.js";
import type * as lib_pluginDescriptions from "../lib/pluginDescriptions.js";
import type * as lib_plugins_access from "../lib/plugins/access.js";
import type * as lib_plugins_aggregates from "../lib/plugins/aggregates.js";
import type * as lib_plugins_authorization from "../lib/plugins/authorization.js";
import type * as lib_plugins_downloadCounts from "../lib/plugins/downloadCounts.js";
import type * as lib_plugins_platform from "../lib/plugins/platform.js";
import type * as lib_plugins_rateLimits from "../lib/plugins/rateLimits.js";
import type * as lib_plugins_searchText from "../lib/plugins/searchText.js";
import type * as lib_plugins_slugs from "../lib/plugins/slugs.js";
import type * as lib_plugins_workflowTemplates from "../lib/plugins/workflowTemplates.js";
import type * as lib_projectPublicIds from "../lib/projectPublicIds.js";
import type * as lib_projectReleases from "../lib/projectReleases.js";
import type * as lib_projectVersionFiles from "../lib/projectVersionFiles.js";
import type * as lib_publicContent from "../lib/publicContent.js";
import type * as lib_r2 from "../lib/r2.js";
import type * as lib_r2Keys from "../lib/r2Keys.js";
import type * as lib_rateLimits from "../lib/rateLimits.js";
import type * as lib_redact from "../lib/redact.js";
import type * as lib_releaseDependencies from "../lib/releaseDependencies.js";
import type * as lib_releaseReviewQueue from "../lib/releaseReviewQueue.js";
import type * as lib_reviewRemoval from "../lib/reviewRemoval.js";
import type * as lib_reviewWork from "../lib/reviewWork.js";
import type * as lib_roles from "../lib/roles.js";
import type * as lib_serverAddress from "../lib/serverAddress.js";
import type * as lib_serverDescriptions from "../lib/serverDescriptions.js";
import type * as lib_serverEvents from "../lib/serverEvents.js";
import type * as lib_serverHealth from "../lib/serverHealth.js";
import type * as lib_siteAggregates from "../lib/siteAggregates.js";
import type * as lib_submissionGallery from "../lib/submissionGallery.js";
import type * as lib_submissions from "../lib/submissions.js";
import type * as lib_targetSummaries from "../lib/targetSummaries.js";
import type * as lib_trending from "../lib/trending.js";
import type * as schemas_moderation from "../schemas/moderation.js";
import type * as schemas_plugins from "../schemas/plugins.js";
import type * as schemas_projects from "../schemas/projects.js";
import type * as schemas_servers from "../schemas/servers.js";
import type * as schemas_site from "../schemas/site.js";
import type * as schemas_social from "../schemas/social.js";
import type * as schemas_submissions from "../schemas/submissions.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  crons: typeof crons;
  devFriendsSeed: typeof devFriendsSeed;
  devSeed: typeof devSeed;
  "functions/email": typeof functions_email;
  "functions/moderation/history": typeof functions_moderation_history;
  "functions/moderation/work": typeof functions_moderation_work;
  "functions/plugins/accountDeletion": typeof functions_plugins_accountDeletion;
  "functions/plugins/catalog": typeof functions_plugins_catalog;
  "functions/plugins/categories": typeof functions_plugins_categories;
  "functions/plugins/changeRequests": typeof functions_plugins_changeRequests;
  "functions/plugins/deletion": typeof functions_plugins_deletion;
  "functions/plugins/downloads": typeof functions_plugins_downloads;
  "functions/plugins/gallery": typeof functions_plugins_gallery;
  "functions/plugins/github/actions": typeof functions_plugins_github_actions;
  "functions/plugins/github/installations": typeof functions_plugins_github_installations;
  "functions/plugins/github/lib/app": typeof functions_plugins_github_lib_app;
  "functions/plugins/github/validators": typeof functions_plugins_github_validators;
  "functions/plugins/github/webhookHttp": typeof functions_plugins_github_webhookHttp;
  "functions/plugins/github/webhookPayload": typeof functions_plugins_github_webhookPayload;
  "functions/plugins/github/webhookSignature": typeof functions_plugins_github_webhookSignature;
  "functions/plugins/github/webhooks": typeof functions_plugins_github_webhooks;
  "functions/plugins/icons": typeof functions_plugins_icons;
  "functions/plugins/loaders": typeof functions_plugins_loaders;
  "functions/plugins/moderation": typeof functions_plugins_moderation;
  "functions/plugins/organizations": typeof functions_plugins_organizations;
  "functions/plugins/projects": typeof functions_plugins_projects;
  "functions/plugins/publishing/actions": typeof functions_plugins_publishing_actions;
  "functions/plugins/publishing/model": typeof functions_plugins_publishing_model;
  "functions/plugins/reviews": typeof functions_plugins_reviews;
  "functions/plugins/workflowCatalog": typeof functions_plugins_workflowCatalog;
  "functions/plugins/workflowTemplates": typeof functions_plugins_workflowTemplates;
  "functions/projects/artifactDelivery": typeof functions_projects_artifactDelivery;
  "functions/projects/artifactValidation": typeof functions_projects_artifactValidation;
  "functions/projects/categories": typeof functions_projects_categories;
  "functions/projects/changeRequests": typeof functions_projects_changeRequests;
  "functions/projects/gallery": typeof functions_projects_gallery;
  "functions/projects/index": typeof functions_projects_index;
  "functions/projects/listing": typeof functions_projects_listing;
  "functions/projects/migrations": typeof functions_projects_migrations;
  "functions/projects/projects": typeof functions_projects_projects;
  "functions/projects/releaseReview": typeof functions_projects_releaseReview;
  "functions/projects/reviews": typeof functions_projects_reviews;
  "functions/projects/versions": typeof functions_projects_versions;
  "functions/servers/categories": typeof functions_servers_categories;
  "functions/servers/changeRequests": typeof functions_servers_changeRequests;
  "functions/servers/gallery": typeof functions_servers_gallery;
  "functions/servers/index": typeof functions_servers_index;
  "functions/servers/intelligence": typeof functions_servers_intelligence;
  "functions/servers/listing": typeof functions_servers_listing;
  "functions/servers/migrations": typeof functions_servers_migrations;
  "functions/servers/ping": typeof functions_servers_ping;
  "functions/servers/reviews": typeof functions_servers_reviews;
  "functions/servers/servers": typeof functions_servers_servers;
  "functions/servers/software": typeof functions_servers_software;
  "functions/servers/status": typeof functions_servers_status;
  "functions/servers/verification": typeof functions_servers_verification;
  "functions/site/accountRemoval": typeof functions_site_accountRemoval;
  "functions/site/aggregates": typeof functions_site_aggregates;
  "functions/site/analytics": typeof functions_site_analytics;
  "functions/site/audit": typeof functions_site_audit;
  "functions/site/creatorAnalytics": typeof functions_site_creatorAnalytics;
  "functions/site/creators": typeof functions_site_creators;
  "functions/site/deviceCodes": typeof functions_site_deviceCodes;
  "functions/site/discordAnnouncementDelivery": typeof functions_site_discordAnnouncementDelivery;
  "functions/site/discordAnnouncements": typeof functions_site_discordAnnouncements;
  "functions/site/downloadLog": typeof functions_site_downloadLog;
  "functions/site/engagement": typeof functions_site_engagement;
  "functions/site/gameVersions": typeof functions_site_gameVersions;
  "functions/site/index": typeof functions_site_index;
  "functions/site/migrations": typeof functions_site_migrations;
  "functions/site/organizations": typeof functions_site_organizations;
  "functions/site/picks": typeof functions_site_picks;
  "functions/site/releases": typeof functions_site_releases;
  "functions/site/settings": typeof functions_site_settings;
  "functions/site/siteAnalytics": typeof functions_site_siteAnalytics;
  "functions/site/trending": typeof functions_site_trending;
  "functions/site/users": typeof functions_site_users;
  "functions/social/alerts": typeof functions_social_alerts;
  "functions/social/appLibrary": typeof functions_social_appLibrary;
  "functions/social/cleanup": typeof functions_social_cleanup;
  "functions/social/collections": typeof functions_social_collections;
  "functions/social/digest": typeof functions_social_digest;
  "functions/social/follows": typeof functions_social_follows;
  "functions/social/friends": typeof functions_social_friends;
  "functions/social/library": typeof functions_social_library;
  "functions/social/notifications": typeof functions_social_notifications;
  "functions/storage": typeof functions_storage;
  http: typeof http;
  "lib/activity": typeof lib_activity;
  "lib/audit": typeof lib_audit;
  "lib/authProxy": typeof lib_authProxy;
  "lib/backgroundJobs": typeof lib_backgroundJobs;
  "lib/categoryCounts": typeof lib_categoryCounts;
  "lib/changeRequests": typeof lib_changeRequests;
  "lib/contentOwnership": typeof lib_contentOwnership;
  "lib/contentReferences": typeof lib_contentReferences;
  "lib/contentValidation": typeof lib_contentValidation;
  "lib/contentVisibility": typeof lib_contentVisibility;
  "lib/creatorListings": typeof lib_creatorListings;
  "lib/creatorRank": typeof lib_creatorRank;
  "lib/dailyStats": typeof lib_dailyStats;
  "lib/dataUrls": typeof lib_dataUrls;
  "lib/dayKeys": typeof lib_dayKeys;
  "lib/discordAnnouncements": typeof lib_discordAnnouncements;
  "lib/discovery": typeof lib_discovery;
  "lib/downloadAnalytics": typeof lib_downloadAnalytics;
  "lib/downloadEvents": typeof lib_downloadEvents;
  "lib/editorMedia": typeof lib_editorMedia;
  "lib/follows": typeof lib_follows;
  "lib/friends": typeof lib_friends;
  "lib/functions": typeof lib_functions;
  "lib/gallery": typeof lib_gallery;
  "lib/media": typeof lib_media;
  "lib/moderationHistory": typeof lib_moderationHistory;
  "lib/notificationEvents": typeof lib_notificationEvents;
  "lib/notifications": typeof lib_notifications;
  "lib/orgAudit": typeof lib_orgAudit;
  "lib/ownerName": typeof lib_ownerName;
  "lib/ownerPictures": typeof lib_ownerPictures;
  "lib/ownerRecipients": typeof lib_ownerRecipients;
  "lib/permissions": typeof lib_permissions;
  "lib/pluginDescriptions": typeof lib_pluginDescriptions;
  "lib/plugins/access": typeof lib_plugins_access;
  "lib/plugins/aggregates": typeof lib_plugins_aggregates;
  "lib/plugins/authorization": typeof lib_plugins_authorization;
  "lib/plugins/downloadCounts": typeof lib_plugins_downloadCounts;
  "lib/plugins/platform": typeof lib_plugins_platform;
  "lib/plugins/rateLimits": typeof lib_plugins_rateLimits;
  "lib/plugins/searchText": typeof lib_plugins_searchText;
  "lib/plugins/slugs": typeof lib_plugins_slugs;
  "lib/plugins/workflowTemplates": typeof lib_plugins_workflowTemplates;
  "lib/projectPublicIds": typeof lib_projectPublicIds;
  "lib/projectReleases": typeof lib_projectReleases;
  "lib/projectVersionFiles": typeof lib_projectVersionFiles;
  "lib/publicContent": typeof lib_publicContent;
  "lib/r2": typeof lib_r2;
  "lib/r2Keys": typeof lib_r2Keys;
  "lib/rateLimits": typeof lib_rateLimits;
  "lib/redact": typeof lib_redact;
  "lib/releaseDependencies": typeof lib_releaseDependencies;
  "lib/releaseReviewQueue": typeof lib_releaseReviewQueue;
  "lib/reviewRemoval": typeof lib_reviewRemoval;
  "lib/reviewWork": typeof lib_reviewWork;
  "lib/roles": typeof lib_roles;
  "lib/serverAddress": typeof lib_serverAddress;
  "lib/serverDescriptions": typeof lib_serverDescriptions;
  "lib/serverEvents": typeof lib_serverEvents;
  "lib/serverHealth": typeof lib_serverHealth;
  "lib/siteAggregates": typeof lib_siteAggregates;
  "lib/submissionGallery": typeof lib_submissionGallery;
  "lib/submissions": typeof lib_submissions;
  "lib/targetSummaries": typeof lib_targetSummaries;
  "lib/trending": typeof lib_trending;
  "schemas/moderation": typeof schemas_moderation;
  "schemas/plugins": typeof schemas_plugins;
  "schemas/projects": typeof schemas_projects;
  "schemas/servers": typeof schemas_servers;
  "schemas/site": typeof schemas_site;
  "schemas/social": typeof schemas_social;
  "schemas/submissions": typeof schemas_submissions;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
  r2: import("@convex-dev/r2/_generated/component.js").ComponentApi<"r2">;
  betterAuth: import("../betterAuth/_generated/component.js").ComponentApi<"betterAuth">;
  presence: import("@convex-dev/presence/_generated/component.js").ComponentApi<"presence">;
  pluginsBySoftware: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"pluginsBySoftware">;
  pluginsByOwner: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"pluginsByOwner">;
  pluginDownloadCounts: import("@convex-dev/sharded-counter/_generated/component.js").ComponentApi<"pluginDownloadCounts">;
  pluginOwnerDownloadCounts: import("@convex-dev/sharded-counter/_generated/component.js").ComponentApi<"pluginOwnerDownloadCounts">;
};
