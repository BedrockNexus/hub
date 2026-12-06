import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal/legal-page'

export const metadata: Metadata = {
	title: 'Privacy Policy',
	description:
		'Learn how Bedrock Nexus collects, uses, stores, and protects account, content, and usage information.',
	alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
	return (
		<LegalPage
			description="This policy explains what information Bedrock Nexus handles when you browse the site, create an account, or publish community content."
			lastUpdated="December 6, 2026"
			title="Privacy Policy"
		>
			<h2>Information we collect</h2>
			<p>
				We may collect the following information when you use Bedrock
				Nexus:
			</p>
			<ul>
				<li>
					Account information such as your name, username, email
					address, profile image, and authentication-provider
					identifiers.
				</li>
				<li>
					Optional profile information, including your bio, Minecraft
					username, social links, website, location, and profile
					media.
				</li>
				<li>
					Content you submit, including servers, projects,
					organizations, reviews, descriptions, galleries, and
					downloadable files.
				</li>
				<li>
					What you follow, which is public as a follower count; your
					private library; collections, which are shown according to
					the visibility you choose; and your notifications and
					notification settings, kept for 90 days.
				</li>
				<li>
					Server connection and ownership-verification information,
					including hostnames, ports, verification methods, and
					temporary verification proofs.
				</li>
				<li>
					Usage information such as page views, copied server
					addresses, downloads, outbound link clicks, shares, and
					referring pages.
				</li>
				<li>
					Technical information needed to operate and secure the
					service, such as session data, request timestamps, and
					diagnostic logs.
				</li>
			</ul>

			<h2>How we use information</h2>
			<p>We use information to:</p>
			<ul>
				<li>
					Provide accounts, organizations, publishing, and downloads.
				</li>
				<li>
					Verify server ownership and maintain live server status.
				</li>
				<li>Moderate content and communicate review decisions.</li>
				<li>Show public download, review, and follower counts.</li>
				<li>
					Tell you about new releases and listings from what you
					follow, on the site and, only if you turn it on, in a daily
					or weekly email digest you can stop from any digest.
				</li>
				<li>Prevent abuse, enforce limits, and protect the service.</li>
				<li>Send account verification and password-reset messages.</li>
				<li>
					Improve reliability, accessibility, and user experience.
				</li>
			</ul>

			<h2>Public information</h2>
			<p>
				Published profiles, organizations, servers, projects, reviews,
				public collections, and associated media are public. Follower
				counts are public; who follows whom is not shown. Public
				information may be indexed by search engines and shared by other
				users. Draft and review-stage content is limited to authorized
				owners, organization members, and moderators.
			</p>

			<h2>Service providers</h2>
			<p>
				We use infrastructure providers for application hosting,
				database services, object storage, authentication, and
				transactional email. These providers process information only as
				needed to deliver their services to Bedrock Nexus. We do not
				sell personal information or use it for third-party behavioral
				advertising.
			</p>

			<h2>Retention and deletion</h2>
			<p>
				We retain account and published content while it is needed to
				provide the service. Temporary verification proofs and
				unattached uploads are removed on shorter operational schedules.
				Security, moderation, and diagnostic records may be retained
				where reasonably necessary to prevent abuse or meet legal
				obligations.
			</p>
			<p>
				You can update profile information and request account deletion
				from your account settings. Public copies cached by search
				engines or third parties may remain outside our control after
				deletion.
			</p>

			<h2>Your choices</h2>
			<p>
				You may choose which optional profile fields to publish,
				disconnect supported authentication providers, manage active
				sessions, and delete your account. Browser controls can be used
				to manage cookies, although disabling essential cookies may
				prevent sign-in.
			</p>

			<h2>Cookies and local storage</h2>
			<p>
				Bedrock Nexus uses essential cookies and similar browser storage
				to keep accounts secure, maintain sign-in sessions, support
				organization access, and remember interface preferences such as
				theme and dashboard state. These technologies are necessary for
				requested account and creator features to work correctly.
			</p>
			<h2>Analytics and counts</h2>
			<p>
				On public pages (the home page, add-ons, resource packs,
				plugins, servers, creators, organizations, server software,
				trending, picks, tools and the collections directory) we send
				usage events to our own analytics service, OpenPanel, which we
				host ourselves. An event holds the page address without its
				query string, the referring site&apos;s domain only, the length
				of a catalog search but not its words, and download button
				clicks. It sets no cookies. Account, sign-in, dashboard,
				moderation and admin pages, user profiles and individual
				collections are not tracked, and analytics never records
				sessions.
			</p>
			<p>
				We count page views and server address copies for each listing
				and show daily totals to its owner. Each counts once per visitor
				per day, told apart by a salted hash of the IP address; the
				address itself is not stored. Visits by the listing&apos;s own
				editors are not counted.
			</p>
			<p>
				When you download a release, we record the release, whether the
				request came from the website or the API, and a requester key:
				your account ID if you are signed in, otherwise a salted hash of
				your IP address. We use it to count at most one download per
				person per release per day and to limit abuse, and delete these
				records after 400 days. The download is also reported to
				OpenPanel with that key hashed again. We do not use advertising
				cookies or sell browsing data.
			</p>
			<p>
				Most browsers let you inspect, block, or delete cookies and
				local storage. Blocking essential storage may prevent
				registration, sign-in, account settings, organizations, and
				creator dashboards from working.
			</p>

			<h2>Error monitoring</h2>
			<p>
				When something breaks on the site, in the API, or in the Bedrock
				Nexus app, an error report is sent to Sentry, the error
				monitoring service we use, which stores it in the United States.
				A report holds the error, the page or request it happened on,
				browser or device details, and timing data for a small share of
				page loads. Reports never include your account details or
				cookies. Sentry receives your IP address as part of the
				connection but is set to discard it rather than store it.
			</p>
			<p>
				If a page hits an error, Sentry also keeps a short replay of
				what happened in that tab just before it, so we can reproduce
				the problem. All text and form inputs in a replay are masked and
				images are blocked. Sessions without an error are never
				recorded. We use these reports only to find and fix problems.
			</p>

			<h2>Children</h2>
			<p>
				Bedrock Nexus is not directed to children under 13. Users must
				meet the minimum age required in their country and obtain
				parental or guardian consent where required.
			</p>

			<h2>Changes and contact</h2>
			<p>
				We may update this policy as the service changes. The updated
				date at the top of this page will identify the latest version.
				Privacy questions or requests can be sent through the official
				Bedrock Nexus support and community links shown in the site
				footer.
			</p>
		</LegalPage>
	)
}
