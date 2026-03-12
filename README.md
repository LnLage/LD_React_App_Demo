<<<<<<< HEAD
# LD_React_App_Demo
Demo app to exhibit LaunchDarkly's Features
=======
# World Cup Fan Dashboard

A React + Vite app that demonstrates LaunchDarkly workflows end-to-end:

- Release control (`live-match-predictor`)
- Context-based targeting (`country`, `subscription_tier`, `favorite_team`, `beta_tester`)
- A/B experimentation (`stats-layout-variant`)
- AI behavior control through AI Config (`match-recap-ai-config`)

---

## 1) Prerequisites

- Node.js 18+
- A LaunchDarkly account with permission to edit:
  - projects
  - environments
  - feature flags
  - experimentation

---

## 2) Local setup

From repo root:

```bash
npm install
```

Create your environment file in the project root:

```bash
cp .env.example .env
```

Edit `.env`:

```env
VITE_LD_CLIENT_SIDE_ID=your_client_side_id
```

### Environment setup details

- Keep this file at project root (same folder as `package.json`).
- Use your LaunchDarkly **client-side ID** only (not a server-side secret).
- Do not wrap the value in quotes.
- Vite only exposes vars that start with `VITE_` to the browser.
- Restart the dev server after editing `.env` so the key is reloaded.

Example:

```env
VITE_LD_CLIENT_SIDE_ID=69b0ce395c11880a072f99c6
```

If you want to validate it's loaded, check `console` in the app devtools:

```bash
console.log(import.meta.env.VITE_LD_CLIENT_SIDE_ID)
```

or in code path, the app status header should show `Connected` once the key is valid.

Run locally:

```bash
npm run dev
```

Open in browser:

- <http://localhost:5173>

Expected UI checks:

- Header shows LaunchDarkly status
- Status should read `Connected` once app loads with a valid client-side ID
- The top “LaunchDarkly live snapshot” panel should show all three flags

---

## 3) App wiring (what it already uses)

The app is already wired to LaunchDarkly via the React SDK:

- `src/main.jsx`
  - wraps app with `LDProvider`
  - passes initial context and client-side ID
- `src/App.jsx`
  - reads evaluated flags through `useFlags()`
  - gets client methods with `useLDClient()`
  - sends context updates with `identify()`
  - sends custom events via `track()`
- `src/utils/ldFlags.js`
  - normalizes flag payloads (strings/booleans/JSON variants)

---

## 4) Create the three required flags in LaunchDarkly

Use exact keys:

1. `live-match-predictor`
2. `stats-layout-variant`
3. `match-recap-ai-config`

> Important: these are the exact keys expected by the app. Use kebab-case exactly.

### 4.1 `live-match-predictor` (Boolean)

Type: **Boolean**

- Default: `false`
- Variations:
  - `true`
  - `false`

Recommended rules:

1. Rule: `subscription_tier` equals `premium` -> `true` (this is the primary targeting rule used in this setup)
2. Fallthrough: `false` (for premium-only rollout)

If your setup uses fallthrough `true`, the app will reflect that exactly as-is:
- Any context not matching premium rule will still receive `true` from the fallthrough value.
- The app does not override fallthrough behavior; it only renders what LaunchDarkly evaluates.

Create it this way for a clean premium-targeted rollout:

Rule order:

1) `subscription_tier = premium` -> `true`
2) Fallthrough -> `false` (or `true` if you intentionally want all users on by default)

---

### 4.2 `stats-layout-variant` (String)

Type: **String**

- Variations:
  - `table`
  - `cards`
- Fallthrough: `table`

Recommended rollout:

- `table`: 50%
- `cards`: 50%

Optional targeting rule (for premium-only experiment):

- If `subscription_tier` equals `premium` -> return rollout above
- Else: optional fallthrough `table`

---

### 4.3 `match-recap-ai-config` (JSON)

Type: use **JSON** value per variation (or String containing JSON depending on your LD setup).

Suggested variations:

- `casual` / `default`:

```json
{
  "enabled": true,
  "systemPrompt": "You are a friendly match recap assistant with a casual fan tone. Keep it short and energetic.",
  "model": "gpt-4o-mini"
}
```

- `analyst`:

```json
{
  "enabled": true,
  "systemPrompt": "You are a tactical football analyst. Produce a concise, data-driven recap with match context and key turning points.",
  "model": "gpt-4o"
}
```

- Optionally a `disabled` variation:

```json
{
  "enabled": false,
  "systemPrompt": "You are an expert assistant. Keep it concise.",
  "model": "gpt-4o-mini"
}
```

You can switch these via context + rules in the same way as other flags.

---

## 5) Targeting schema in LD (context attributes)

The app sends these context attributes on identify:

- `kind`: `user`
- `key`
- `name`
- `country`
- `subscription_tier`
- `favorite_team`
- `beta_tester`

For rules in your flags, use these exact attribute names.

In LaunchDarkly UI when creating rules:

- Attribute selector -> `subscription_tier`, operator `is`, value `premium`
- Attribute selector -> `country`, operator `is` -> e.g. `US`
- Attribute selector -> `favorite_team`, operator `is` -> e.g. `USA`

---

## 6) Events sent from the app (important for metrics/experiment)

The app currently sends these custom events via `ldClient.track(...)`:

- `login` (on Apply Context)
- `predictor-visible` (once per context segment)
- `view-full-stats` (when clicking View Full Stats in the live match cards)
- `predictor-clicked` (also sent on same action)
- `live-match-predictor-clicked` (alias via event aliasing)

You can use these names directly in experiment metric setup.
`view-full-stats` is the primary conversion signal for the **live match stats** experiment (`stats-layout-variant`).

---

## 7) Set up metrics in LaunchDarkly

1. Go to your environment
2. Open **Analytics → Metrics**
3. Click **Create metric**
4. For experiment conversion on button behavior:
   - Type: **Count** (or **Occurrence** if you only need binary behavior)
   - Event key: `view-full-stats`
   - Metric name: e.g. `Stats CTA click count`
   - Key can be auto-generated or custom
   - Save
   - This metric is intentionally for the live match stats experiment (table vs cards in `stats-layout-variant`).

Recommended additional metrics:

- `predictor-visible` (feature exposure pattern)
- `predictor-clicked` (predictor interaction)

If the app sends `login`, you can also create a metric for repeated context application or retention analysis.

---

## 8) Create the experiment in LaunchDarkly

1. Open `stats-layout-variant` flag
2. Choose **Experiment** mode (if available in your plan/UI)
3. Set two variations:
   - `table`
   - `cards`
4. Keep target segment as you want (for example `subscription_tier = premium`)
5. Attach metric:
   - primary: Count metric on `view-full-stats`
6. Start experiment and generate traffic

How to verify:

- Trigger UI interactions by switching contexts and clicking **View Full Stats**
- Confirm event names appear in LaunchDarkly event stream / experiment results
- Compare variant performance in experiment report

---

## 9) Troubleshooting

- If flags are not changing:
  - confirm correct client-side key in `.env`
  - restart dev server after key changes
  - check browser console for SDK key placeholder warnings
- If targeting rules are not applied:
  - verify attribute names exactly match (`subscription_tier`, not `subscription-tier`)
  - verify you pressed **Apply Context** in the app
  - verify flag rules are enabled and not in draft state
- If events are missing:
  - confirm app interactions are actually firing click handlers
  - check the event key spelling matches metric definition exactly

---

## Notes

- The current recap text is deterministic and derived from the flag config in the front-end.
- For a real model call, replace `generateRecap` in `src/App.jsx` with backend/API-backed inference logic.
- Do not keep any secret server keys in this app; only use a client-side LaunchDarkly ID in `.env`.

---

If you have any questions, please don't hesitate to reach out to me via email.
>>>>>>> 5e8e329 (Add World Cup Fan Dashboard with LaunchDarkly setup)
