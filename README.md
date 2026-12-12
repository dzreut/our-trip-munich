<div align="center">

# 🧳 הטיול שלנו · Our Trip

**An interactive, offline-first family travel companion for a winter trip to Munich & the Bavarian Alps**

Hebrew-first (RTL) · phone & tablet · offline-first PWA · family sync across devices

**[▶ Live demo](https://dzreut.github.io/our-trip-munich/)** · [Product spec (Hebrew)](docs/אפיון.md) · [Content appendix (Hebrew)](docs/תוכן.md)

<br>

<img src="docs/screenshots/1-home.png" width="230" alt="Home screen: illustrated banner, day carousel and today's tasks">&nbsp;
<img src="docs/screenshots/2-daily-games.png" width="230" alt="Daily games carousel with age filter">&nbsp;
<img src="docs/screenshots/3-german-flashcards.png" width="230" alt="German flashcards with Hebrew phonetics and text-to-speech">

</div>

---

## The problem

A week abroad with a 10-year-old and a 6-year-old means two very different kids, long drives, queues, holidays when everything is closed, and a parent juggling hotels, routes and opening hours.
I wanted **one place** that turns each day into something the kids look forward to – while giving the parent the logistics she needs, even without a connection.

## What it does

| | |
|---|---|
| 🗓️ **Day by day** | A day carousel drives the whole screen: schedule, tasks, games and practical info all switch to the selected day. |
| ⭐ **Tasks & points** | 20 chronological tasks per day, each with a shared part and a separate part for each child (age-appropriate). Kids tap to complete, earn 1–3 points, and can't double-score. |
| 👧👦 **Per-child view** | A selector (both / Nadav / Shaked) in the tasks header filters tasks, game variants and the points screen. |
| 🎲 **9 daily games** | Content written for each day's location and each child's age: road spotting, German flashcards, word games, imagination challenges, parent-child conversation prompts (with a judgement-free *"pass"*), would-you-rather, color-by-code, memory, and useful German phrases. |
| 🔊 **German pronunciation** | Every German word and phrase has normal and slow playback (Web Speech API, `de-DE`), with a Hebrew phonetic transcription and the stressed syllable in bold. Falls back gracefully when no German voice is installed. |
| 🖼️ **Photo → coloring page** | A parent uploads any photo and gets a color-by-number page (letters, color initials, math exercises or German color names) – processed **entirely on the device**. |
| 🧭 **Practical info** | Opening hours, general info, transport and restaurants for every day, with one-tap Google Maps navigation, place search and website links. A lodging section shows check-in/out, nights, booking and navigation for every hotel. |
| 🛠️ **Parent area** | Give or take points (with a reason), pre-trip points, and a full content editor: tasks, games, days, info, hotels, trips. |

<div align="center">
<img src="docs/screenshots/4-color-by-code.png" width="200" alt="Color by code game">&nbsp;
<img src="docs/screenshots/5-info-drawer.png" width="200" alt="Info drawer with Google Maps links">&nbsp;
<img src="docs/screenshots/7-lodging.png" width="200" alt="Lodging section">&nbsp;
<img src="docs/screenshots/6-mom-area.png" width="200" alt="Parent area with points panel">
</div>

---

## Technical highlights

- **No build step, no framework, no server of my own.** Vanilla HTML/CSS/JS in one `index.html` (~460 KB including every image as embedded WebP). The only external code is the Firebase SDK, loaded on demand – and only on devices that join family sync.
- **Offline-first sync between family devices** (Firebase Firestore). State is split into small units – trip meta, each day, each score, each game state, each photo page – so a save writes only what changed and two devices editing different things never overwrite each other. Writes made with no connection queue in Firestore's persistent cache; edits made before sync even loaded are reconciled on startup against a saved baseline (three-way merge, local wins only where the device actually changed something). Task and game scores use deterministic ids (`task-<task>-<kid>`), so two phones marking the same task offline can't double the points. A device that already earned points before joining keeps them: they're re-mapped onto the family's trip by day date and task title and de-duplicated. Access: anonymous auth + a 12-character family code; [security rules](firestore.rules) allow members only and block listing families. Tested with two live clients, including going offline, changing both sides and reconnecting.
- **Offline-first PWA.** All content, art, games and scoring live in the file; state persists in `localStorage`. A service worker caches the app shell (network-first with a 3 s fallback to cache, so new releases still arrive) and Google Fonts (cache-first), so the app opens with no connection and installs to the home screen.
- **Versioned data migrations.** The saved state carries a schema version (currently v6). Each release ships an idempotent migration (new route, rewritten tasks, a new prep day, rescaled points…) that upgrades data already on the device **without losing a child's earned points**.
- **Client-side image processing** for photo → coloring page:
  k-means++ color clustering → snapping to a 14-crayon palette (each with Hebrew & German names) → 3×3 mode filtering → connected-component labelling → merging of tiny regions → chamfer distance transform to place each label at the point farthest from its borders → run-length encoding for compact storage.
- **SVG color-by-code** with automatic label placement: regions are sampled with `isPointInFill` (accounting for shapes layered on top) and labels go to the deepest interior point.
- **Mobile UX without modals.** Bottom-sheet drawers with drag-to-resize / snap / dismiss, a side-drawer menu, full-screen game views that return you to your exact scroll position, and inline status toasts.
- **RTL done properly.** Hebrew-first layout with correctly isolated LTR German text, logical CSS properties, and an RTL-aware carousel and scroll indicators.
- **Accessibility.** 44 px touch targets, `aria-*` labels and states, keyboard support in games, `prefers-reduced-motion` respected, and safe-area insets for notched phones.
- **Automated QA with Playwright.** Every screen is checked for console errors and for text overflow at 360 px and 390 px, both with the brand font and with wider fallback fonts.

## Architecture

```mermaid
flowchart LR
  subgraph Device["📱 Single shared phone"]
    LS[(localStorage<br/>versioned state)]
    UI[UI render layer<br/>home · schedule · info · points · parent]
    G[Game engine<br/>9 daily + bonus games]
    IMG[Photo → coloring<br/>k-means · CC · distance transform]
    TTS[Web Speech API<br/>de-DE]
  end
  C[(Built-in content<br/>7+1 days · 148 tasks · 67 games)] --> UI
  LS <--> UI
  UI --> G
  UI --> IMG
  G --> TTS
  UI -. links .-> M[Google Maps / websites]
```

**Data model (simplified):** `Trip → Days → { schedule, tasks[], info{5 categories}, bonus games }`, plus `Participants`, `Hotels`, `Scores` (task / game / bonus, signed), `pre-trip points`, daily game state and saved photo pages. Full field-level model in [the spec §3](docs/אפיון.md).

## How it was built

This project was run like a small product:

1. **Spec first.** A detailed Hebrew product spec defined users, permissions, offline requirements, a 10-entity data model and a field-by-field map of every screen area.
2. **Iterative build with an AI pair-programmer.** The code was written with [Claude](https://claude.ai) (Anthropic) in short feedback loops. Each round I reviewed the running app on my phone and gave product direction – e.g. replacing pop-ups with drawers, moving the child selector into the tasks header, opening games full-screen for kids, rescaling points so a 6-year-old can count them.
3. **Content design.** Day-specific tasks and games for two ages, real logistics (opening hours, holiday closures, toll vignettes, routes), and a mid-project route change (adding Salzburg, later swapped for the Zugspitze) propagated through content, hotels, tasks and games.
4. **QA.** An external code review was triaged (what's real vs. what's an artefact of the hosting environment), followed by CSS de-duplication and fallback-font overflow testing.
5. **Living documentation.** The spec and content appendix use stable section IDs and a changelog, so future changes are made section-by-section instead of rewriting the document.

## Run it

No install needed – open [`index.html`](index.html) in any modern browser, or use the [live demo](https://dzreut.github.io/our-trip-munich/).
Best viewed on a phone (or the browser's mobile emulation). Progress is saved on the device, and – once devices join with a family code (parent area → Sync) – shared between them. Open it once online and "Add to Home Screen" – after that it opens offline too.

```
our-trip-munich/
├── index.html            # the entire app
├── sw.js                 # service worker (offline + updates)
├── manifest.webmanifest  # install to home screen
├── firestore.rules       # sync security rules
├── icons/
└── docs/
    ├── אפיון.md          # product spec (Hebrew), with section IDs and changelog
    ├── תוכן.md           # full content appendix: schedule, info, tasks, games
    └── screenshots/
```

---

<div dir="rtl">

## בעברית בקצרה

**"הטיול שלנו"** היא אפליקציה משפחתית לטיול חורף במינכן ובאלפים הבוואריים, לאמא ולשני ילדים בגילאי 10 ו-6.

- **לכל יום:** לו״ז, 20 משימות שצוברות נקודות (עם חלק נפרד לכל ילד), 9 משחקים שמותאמים ליום ולגיל, ומידע תפעולי עם ניווט בלחיצה.
- **גרמנית:** כרטיסיות וביטויים עם השמעה ותעתיק עברי.
- **דף צביעה מתמונה:** כל העיבוד נעשה בתוך הטלפון.
- **אזור אמא:** ניהול נקודות ועריכה מלאה של כל התוכן.
- **טכני:** קובץ HTML אחד, בלי ספריות חיצוניות, עובד גם בלי אינטרנט ושומר את ההתקדמות במכשיר.

האפיון המלא ונספח התוכן נמצאים בתיקייה [`docs`](docs/).

</div>
