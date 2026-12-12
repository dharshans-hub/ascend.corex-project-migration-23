<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.

## Project rules
- App logic lives in `src/elder/` (data, i18n, voice commands, AI client, speech), UI in `src/components/elder/`. Why: routes stay thin.
- No server functions or backend: AI calls go from the browser straight to the Gemini endpoint with the user-supplied key from localStorage. Why: the owner requires a login-free, backend-free app.
- Browser-only APIs (localStorage, speech, geolocation) run in effects or event handlers; Leaflet loads only through `React.lazy` behind `<ClientOnly>`. Why: routes are server-rendered.
- Every user-visible string goes through `t()` in `src/elder/i18n.ts` with en/ta/kn values. Why: language switch must change all labels.

- Reminder and dose-history domain rules stay in `src/elder/reminders.ts`, with device persistence for schedules and history plus open-app timers in `ReminderProvider`. Why: daily status, history, streak and snooze logic are testable without browser APIs.
- A failed Gemini voice call shows its exact error on screen and never speaks a built-in answer; built-in answers are only for when no key is saved, and unparseable Gemini JSON is spoken as its raw reply text. Why: canned replies hid real failures in Tamil, Hindi and Kannada.
- Voice routes: place matching, OSRM/geocoding calls and the Google Maps link live in `src/elder/routes.ts`; the destination travels to the map as the `to` search param and the map screen fetches, draws and speaks the route. Why: any screen can ask for a route by navigating, and the rules stay testable.
- Places to visit: the list, name matching and spoken/AI summaries live in `src/elder/places.ts`; the places screen, map pins, route matching and Gemini instructions all read from it. Why: one list keeps the screen, map and voice answers in agreement.
- SOS escalation rules (contact slots, ladder order ending at 108, per-mode timings, demo/real mode, sample contacts, WhatsApp link) live in `src/elder/sos.ts`; the calling screen and mode toggle are in `src/components/elder/SosCall.tsx`, phone sounds in `src/elder/ringtone.ts` (Web Audio, no files); contacts persist under `elderbuddy_contacts` (Contact 1 mirrored to `elderbuddy_family`) and the mode under `elderbuddy_sos_mode`. Sample contacts exist only in demo mode and never get a `tel:` link. Why: testable rules, no lost contacts, no calls to strangers.
- Saved or fetched JSON is read as `unknown` through `isRecord`/`prop`/`list` in `src/elder/json.ts`, never cast. Why: the lint rules ban `as` casts and bad saved data must not crash the app.
- A "latest value" ref is written in a `useLayoutEffect` right after its `useRef`, never during render and not through a custom hook. Why: the lint rules reject ref writes in render and treat refs from custom hooks as unstable dependencies.
- Live location and Safe Outing rules live in `src/elder/outing.ts`; the GPS watch, monitor state and check-in timers are in `OutingProvider`, which opens SOS through `setDialog("sos")` with `sosInfo` and never writes the app-wide `position`. Why: monitoring survives screen changes and the map's walk simulation is not overwritten.
- Medical ID vault rules live in `src/elder/medical.ts`; `useMedicalVault` saves each change at once, text under `elderbuddy_medical`, photos apart under `elderbuddy_medical_files`. Why: a full device must never lose the written record.
- `MedicalInfo` (written record) and `MedicalFiles` (report photos with title and date) are shared by the `/medical` page and the top-bar `MedicalModal`; every `useMedicalVault` copy reloads on the `<key>:changed` window event, and the modal ends above the emergency bar. Why: one record everywhere, and 108/SOS stay reachable.
- `src/elder/i18n.ts` merges `strings-a.ts`, `strings-b.ts` and `strings-c.ts`; new strings go in the shortest (currently `strings-c.ts`), and a new table is merged in `i18n.ts`. Why: files stay under the 600-line limit.
- `SosDialog` (`SosCall.tsx`) runs both SOS Family and the ambulance (`kind="ambulance"`, opened by `setDialog("call108")`, ladder from `ambulanceLadder` in `sos.ts`); its parts are `SosMode.tsx`, `SosSteps.tsx` and `EmergencyHandoff.tsx`. Why: one timer and escalation path for every emergency call.
- Alert history and the handoff message live in `src/elder/alerts.ts`, saved under `elderbuddy_alerts` by `OutingProvider`. A city-centre stand-in position is demo-only and never goes into a real-mode message. Why: family and paramedics must not receive a made-up location.
