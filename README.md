# Tacoma Rescue Mission mobile app

## Capstone reports

- [Sprint 1](sprint%201.pdf)
- [Sprint 2](Sprint2.pdf)
- [Sprint 3](Sprint%203.pdf)
- [Sprint 4](Sprint%204.pdf)
- [Sprint 5](Sprint%205.pdf)

The active Expo/React Native app reads public stories, homepage banners, pages, and events directly from `trm.org`.

## What the app does

The bottom navigation has five tabs:

- **Home** shows a featured article, the rotating banners from the TRM website, and Contact Us and Need Help links.
- **Explore** opens a paginated article list and guided sections for What We Do, Get Involved, and About. WordPress pages open in native detail screens; external destinations such as Careers open in an in-app browser.
- **Events** shows upcoming and recent past events. Search matches event titles and venues, and List, Month, and Day controls filter by date. Event cards open their listings on `trm.org` in the in-app browser.
- **Volunteer** offers links for new and returning volunteers, group volunteering, and court-ordered community service. These destinations open in the in-app browser; the former shift calendar is no longer in the tab.
- **Donate** offers Donate Here and Donation Portal links, both opened in the in-app browser. The portal is for signing in to an existing donation account.

Articles and WordPress pages render their content in the app. Their website links open in the in-app browser.

## Updating WordPress content in the app

Use **Publish** or **Update** in the [TRM WordPress dashboard](https://www.trm.org/wp-admin/) and keep app content public. Reopen the app to check a Home change, reopen an article or page to load its latest content, or pull down to refresh Events.

| Where it appears | Where to edit | Good to know |
| --- | --- | --- |
| **Home carousel** | Under **Pages**, edit the existing carousel on [Home (`home-2`, page 17355)](https://www.trm.org/wp-admin/post.php?post=17355&action=edit). Edit the slide images, links, and order, then update the page. | The app reads that specific page and relies on the current theme’s carousel markup. Replacing the homepage or rebuilding the carousel may require an app update. Home refreshes the banners on return after five minutes. Use 16:9 artwork, add alt text, and upload replacements with new filenames to avoid cached images. |
| **Home → Featured Article** and **Explore → Browse articles** | Under **Posts**, edit or add a post in **Client stories**. Set its title, body, author, publication date, and **Featured image**. [Post settings](https://wordpress.org/documentation/article/page-post-settings-sidebar/) | Home features the newest public post in Client stories by publication date. Editing an older post leaves it in place. Posts filed only under **Updates** stay on the website. [Article source](frontend/src/services/wordpress.js) |
| **Home → Contact Us and Need Help?** and **Explore → About, What We Do, and Get Involved** | Under **Pages**, edit the existing page’s title, text, images, or links. The [app site map](frontend/src/services/siteMap.js) lists all 25 page labels and their WordPress slugs (the URL names). | The app loads each page by slug. Changing a slug, adding a menu entry, or renaming an app menu label requires a site-map change. The app renders the page body with its own styles and scripts disabled. Use simple blocks and link to the live page for forms or widgets. The extra **Call** button on Emergency Services is [set in the app](frontend/src/screens/PageDetailScreen.jsx). |
| **Events calendar, event cards, and website listings** | Under **Events**, add or edit a public listing in The Events Calendar. Set the title, description, start/end date and time, time zone, venue/address, featured image, and cost. [Event editor guide](https://docs.nexcess.com/software/the-events-calendar/create-event/) | The app groups entries by start date. Check all-day and multi-day entries on a phone. Put cancellations or postponements in the title or description so they appear on app cards. For older or busy dates, use the full [website calendar](https://www.trm.org/events/). |
| **Volunteer cards and pages** | Under **Pages**, edit [Group Volunteer Opportunities](https://www.trm.org/group-volunteer-opportunities/) or [Court-Ordered Community Service](https://www.trm.org/communityservice/). All four card photos come from the TRM WordPress Media Library. | Keep the current media files and URLs available. Changing a card photo, label, description, or destination requires editing the [Volunteer screen](frontend/src/screens/VolunteerScreen.js). Volunteer account sign-in and shifts are managed in VolunteerHub. |
| **Donate → Donate Here** | Edit the [Donate page](https://www.trm.org/donate/) under **Pages**. Manage the donation form and donor portal in Fundraise Up. | The app opens the page with a specific form ID in its URL. Changing the page URL or form ID requires checking the [Donate screen link](frontend/src/screens/DonationScreen.jsx). |
| **Explore → Good Neighbor Village** | Edit [Good Neighbor Village](https://www.gnvlife.org/) in its own WordPress dashboard. | The app opens that site at a fixed URL. Careers goes directly to Paylocity. [Explore links](frontend/src/screens/ExploreScreen.js) |

If a linked page is blank in the web version of the app, open its public URL in a browser tab. Some sites block being displayed inside another page. The Home banners already open a new tab on web.

## Start the app

Install Node.js 24 LTS (24.3 or newer), then run from this directory:

```powershell
npm install
npm --prefix frontend install
npm start
```

Expo prints a QR code for Expo Go. Install the SDK 58 version of [Expo Go](https://expo.dev/go) on your phone and scan the code. Press `a` for an Android emulator or `w` for the web build.

The checked-in `frontend/ios` and `frontend/android` projects contain native files from an earlier SDK. Regenerate or migrate them before using `expo run:ios`, `expo run:android`, or EAS Build.

The active app requires internet access to `https://www.trm.org`. It does not need a local backend or API credentials. To use a WordPress fixture or staging service, set `EXPO_PUBLIC_WP_API_BASE_URL` to its `/wp-json/wp/v2` URL. Set `EXPO_PUBLIC_EVENTS_API_URL` to the full Events Calendar endpoint when needed.

## Tests

```powershell
npm --prefix frontend test -- --watch=false
```

`npm test` also runs the legacy backend suite. The old browser and load test setup is described in [PERFORMANCE_TESTING.md](PERFORMANCE_TESTING.md); those scenarios target the legacy API and need updating before they can measure the direct API app.

To run both suites from the repository root, install the backend dependencies first with `npm --prefix backend install`, then run `npm test`. The frontend tests use mocked network calls and do not need a running backend or API credentials. See [frontend/TESTING.md](frontend/TESTING.md) for test details.

## Legacy backend

`backend/` remains in the repository for older app builds that call the deployed Render API. The current screens do not call it. For legacy development, install its dependencies with `npm --prefix backend install`, then start it with `npm run backend` or run it alongside Expo with `npm run start:legacy`. Keep the deployed service running while installed builds that reference it remain supported.

The old VolunteerHub shift calendar (`frontend/src/components/CalendarView.js`) uses credentialed routes on that backend, but the active Volunteer tab opens VolunteerHub directly. Never put `VOLUNTEERHUB_API_KEY` or WordPress administrator credentials in Expo environment variables or frontend code. If the credentialed calendar or WordPress account authentication returns, it will need a protected server integration.

## Inactive features

The Saved tab and save actions are disconnected from the active app. Their implementation remains in `frontend/src/screens/BookmarksScreen.js` and `frontend/src/context/SavedResourcesContext.js`, with dedicated tests in `frontend/__tests__/BookmarksScreen.test.js`. Existing saved items are left in local device storage for a possible future restoration.

`frontend/src/screens/LoginScreen.js` and the optional authentication integration in `wordpress-plugin/` are also outside the active navigation. See [wordpress-plugin/README.md](wordpress-plugin/README.md) for the plugin's separate setup instructions.
