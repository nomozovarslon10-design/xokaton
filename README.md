# AgroNova AI

AgroNova AI is a responsive agriculture workspace for managing fields, importing measurements, reviewing weather forecasts, planning irrigation, and exporting farm records. The interface distinguishes imported measurements, weather-model estimates, simulated device examples, and unavailable integrations; it does not claim that physical equipment is connected.

## What works

- Local demo sign-in that reads and writes `server/data.json` without Supabase.
- Settings include Uzbek, English, and Russian language options plus light/dark appearance, saved in the current browser. Navigation, settings, and shared headings are localized; some page-specific text remains English.
- Optional Supabase email/password sign-up and sign-in, with a separate private PostgreSQL workspace per account.
- Field and zone management, map pinning/search, and OpenStreetMap display.
- Open-Meteo current conditions, seven-day forecast, and model-estimated soil moisture/temperature for the selected coordinates. These are regional model outputs, not parcel sensor readings.
- CSV import for user-provided field observations and charts/reports based on saved records.
- Irrigation estimates only when an imported soil-moisture reading is present. The displayed calculation is an estimate, not agronomic advice or a valve command.
- AI agronomist requests through a server-side provider key. The assistant is unavailable when no key is configured; it does not generate demo answers.
- Safe irrigation intent records. No physical valve or sensor control is implemented.
- Dashboard premium preview: forecast-based potential water/cost savings and a rule-based autopilot simulation. These are estimates, not measured savings or valve control.
- Agronomist page image preview with a fixed, clearly labeled care-plan example; uploaded images are not sent to a vision model.
- Settings comparison table and Telegram setup link. Subscriptions, bot messaging, and live IoT automation are not connected.

## Requirements

- Node.js 20+ and npm.
- A Supabase project only if cloud account login and cloud farm-data storage are wanted.
- Internet access for Supabase, Open-Meteo and OpenStreetMap.

## Optional: configure Supabase cloud login

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/migrations/202612010001_farm_workspaces.sql`](./supabase/migrations/202612010001_farm_workspaces.sql). This creates the workspace table, row-level security policies, and save function.
3. In Supabase project settings, copy the project URL and the **public anon/publishable key**. Do not use or expose a `service_role` key.
4. Copy `.env.example` to `.env` only if you do not already have a local `.env`, then fill in the same URL/key pairs:

```powershell
Copy-Item .env.example .env
```

Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`. The `VITE_` pair must match the server pair. Keep `.env` private; never paste credentials into chat or commit them.
5. In Supabase Authentication settings, set the local site URL to `http://localhost:5173` and enable email/password sign-in. If email confirmation is on, confirm the address from the email before signing in.

Without these steps, cloud account creation is unavailable. The local demo remains available during development.

## Run locally

```powershell
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and choose **Enter demo workspace**. Vite serves the frontend and proxies `/api` requests to the Express API on port `5001`. Local demo changes are saved in `server/data.json`; the existing file is reused and is not reset when the server starts. To use different ports, configure `PORT` and the Vite proxy in `vite.config.ts`.

The local demo is intended for a trusted development computer and is not multi-user authentication. Production disables this mode. If using Supabase instead, the existing `server/data.json` is not automatically migrated; preserve it and import any needed observations separately.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | No | Supabase project URL used by the API when cloud login is enabled. |
| `SUPABASE_ANON_KEY` | No | Public anon/publishable key used by the API when cloud login is enabled. |
| `VITE_SUPABASE_URL` | No | Same Supabase project URL for browser authentication. |
| `VITE_SUPABASE_ANON_KEY` | No | Same public anon/publishable key for browser authentication. |
| `OPENAI_API_KEY` | No | Server-only API key; enables AI assistant responses. Without it, assistant requests return an explicit unavailable error. |
| `OPENAI_MODEL` | No | Model name for the server-side chat integration; defaults to `gpt-4o-mini`. |
| `PORT` | No | Express API port; defaults to `5001`. |
| `ENABLE_LOCAL_DEMO` | No | Enables the local JSON demo outside production; set `false` to disable. |
| `LOCAL_DEMO_DATA_FILE` | No | Optional override for the local demo JSON path. |

Weather and map display use public services and do not require API keys. Never put private credentials in `VITE_*` variables.

## Deployment

[`render.yaml`](./render.yaml) describes a Render web service, but no cloud resources have been provisioned and the app has not been deployed. Production deployment requires Supabase and its migration; the local JSON demo is disabled in production. Add `OPENAI_API_KEY` there only if hosted AI is wanted. Verify the deployed `/api/health`, account creation, and workspace isolation before inviting users.

## Verification

```powershell
npm test
npm run build
```

## Limitations

- No sensor/MQTT data ingestion, hardware onboarding, live device telemetry, or remote valve control.
- Premium savings and autopilot are simulations only; the savings rate is an editable demo assumption, not a verified tariff or measured reduction.
- Leaf image analysis is not implemented. The preview stays in the browser and the example care guidance is not a diagnosis or pesticide prescription.
- Telegram notifications, paid plan enforcement, and subscription billing are not implemented.
- CSV readings are user-provided and are not independently validated.
- Open-Meteo soil moisture and temperature are model estimates, not soil sensors. Soil fertility/nutrients are not integrated; fertilizer decisions require a soil laboratory analysis.
- Place search gives a location center; users need to place a pin at the actual field location. Parcel boundaries are not surveyed.
- Irrigation estimates use simplified crop-root-depth/soil factors and a forecast-rainfall assumption. They do not model evapotranspiration, irrigation efficiency, local rules, or calibrated root-zone capacity.
- AI is only available after a valid server-side provider key is configured. AI outputs are estimates and do not replace qualified agronomist assessment.
- Public weather and map services can be unavailable or change their responses.
- Deployment, Supabase setup, database migration execution, and production verification remain user/project-owner steps.
