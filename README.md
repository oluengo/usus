<p align="center"><img src="icon-192.png" width="96" alt="Usus"></p>

<h1 align="center">Usus</h1>

<p align="center"><b>Calisthenics workout &amp; habit tracker. No accounts, works offline, your data stays on your phone.</b></p>

<p align="center"><a href="https://oluengo.github.io/usus/">Website</a> · <a href="https://oluengo.github.io/usus/app/">Open the app</a> · <a href="https://github.com/oluengo/usus/releases/latest">Download for Android</a> · <a href="https://zapstore.dev/apps/io.github.oluengo.usus">Zapstore</a></p>

<p align="center"><img src="screenshots/cover.jpg" alt="Usus: Today, countdown, Diary and Progress" width="100%"></p>

**Usus** (Latin: *practice, habit*) logs your workouts and habits. Built for calisthenics and home training; it works for any routine of sets and reps. Free, no ads. In Catalan, Spanish and English.

## What it does

- **Routines** with sets, reps or time, per side, added weight, sections, supersets and circuits. Print them or save them as PDF.
- **Train hands-free:** one exercise per screen and a full-screen countdown with sound or vibration.
- **Progression:** after a session, Usus suggests moving to the next exercise or back to the previous one. You decide.
- **Exercise catalogue** *(optional)*: a card for each one, equipment and progression.
- **Guided plan**, or **with AI** *(optional, external)*: routines at your level and a plan that rotates variants in order, with deloads and pauses.
- **Diary** for sleep, steps, weight, activity, meals and notes, a **menu** for 1, 2 or 4 weeks (by your AI or by hand, with a shopping list by week and a history of past menus), and **Progress** with consistency, PRs, effort and habits.
- **Profiles** for several people, optional **cycle** tracking and light, dark and protector themes.
- **Share** workouts, routines and the weekly menu with no servers (link, file or Nostr); import them the same way, or share your AI's reply with Usus. Backups and CSV.
- **Nostr** *(optional)*: a backup encrypted only for you and posting workouts and routines. Sign in with Amber, a bunker, a browser extension or your npub.

<table><tr>
<td width="25%"><img src="screenshots/03-session.jpg" alt="Training"></td>
<td width="25%"><img src="screenshots/14-countdown.jpg" alt="Countdown"></td>
<td width="25%"><img src="screenshots/04-plan.jpg" alt="Plan"></td>
<td width="25%"><img src="screenshots/06-progress.jpg" alt="Progress"></td>
</tr></table>

## Latest version: 3.18.0

- Android: update inside the app. The new-version notice and “Check now” lead to “Update to X”: Usus downloads the APK from GitHub, installs it only if it's signed with the same certificate as yours, and Android asks you to confirm (your data stays). It works even if you installed from Zapstore or Obtainium.
- Permissions: notifications are asked for only when you turn the notice on; “Install unknown apps” only when you tap “Update”. Usus never installs anything by itself.

All versions: [CHANGELOG](CHANGELOG.md) · [Releases](https://github.com/oluengo/usus/releases)

## Install

| | How |
|---|---|
| **Web and PWA** (iPhone, computer, any phone) | Open <https://oluengo.github.io/usus/app/> and install it from the browser (Safari: Share → “Add to Home Screen”; Chrome/Edge: install icon). |
| **Android** | From [Zapstore](https://zapstore.dev/apps/io.github.oluengo.usus), the Nostr app store; or add `https://github.com/oluengo/usus` to [Obtainium](https://github.com/ImranR98/Obtainium) to get updates from GitHub; or the APK from the [latest release](https://github.com/oluengo/usus/releases/latest). |
| **Beta** | Web: <https://oluengo.github.io/usus/beta/>. Android: the [Usus Beta](https://github.com/oluengo/usus/releases/tag/usus-beta) pre-release (in Obtainium, “include pre-releases”). Installs separately, with its own data. |

APK certificate SHA-256 fingerprint: `28:B6:FF:4A:8F:61:F6:88:D4:B4:9D:C7:E8:B7:2D:95:D5:D9:44:45:D2:A2:30:07:1A:FA:72:B1:B2:D0:3E:C8`

The web app and the APK keep separate data: move it with a backup (Settings → Data). Permissions and signing: [ANDROID.md](ANDROID.md).

## Privacy

- Everything is stored **only on your device**. No accounts, servers, analytics, ads or trackers.
- Only what you export or share leaves. Without Nostr or update notices, Usus connects to nothing.
- Android permissions: notifications (session countdown; for update notices, only when you turn them on) and “Install unknown apps” (only when you tap “Update”; Android always asks you to confirm). Details: [PRIVACY.md](PRIVACY.md).
- With Nostr, the backup is encrypted so only you can read it, and Usus never sees your private key.

Details: [PRIVACY.md](PRIVACY.md).

## Development

A single page (`index.html`, built from `src/`) that runs as a PWA and, packaged with Capacitor, as an APK.

- Code: [src/README.md](src/README.md) · Translations: [i18n/README.md](i18n/README.md) · Android: [ANDROID.md](ANDROID.md)

## Support the project

If you find Usus useful:

- **Lightning / zaps:** `oluengo@rizful.com`
- **Bitcoin:** `bc1pnvdct6hfnh67p7dcg2e5mdveyz8jlxuzv4yflkxqccc72qkuc8ls8raspa`
- **Nostr:** [npub1vuf2g6s0mcjr34lhkg2vvtj4x65w29xn28nznw9fhcqcpyr4zc9q6myguj](https://njump.me/npub1vuf2g6s0mcjr34lhkg2vvtj4x65w29xn28nznw9fhcqcpyr4zc9q6myguj)

---

[Changelog](CHANGELOG.md#english) · [Report a problem](https://github.com/oluengo/usus/issues) · [MIT License](LICENSE)

<sub>A logging tool, not medical advice. Built with AI · tested by humans.</sub>
