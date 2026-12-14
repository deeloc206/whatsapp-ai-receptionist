# WhatsApp AI Receptionist

An AI assistant that answers a clinic's WhatsApp, books appointments in Google Calendar, sends reminders and hands the chat to staff when needed.

**Live demo:** https://deeloc206.github.io/whatsapp-ai-receptionist/ (press **▶ Play the demo** for a 30-second walkthrough, then try it yourself)

> Demo project with sample data (a fictional dental clinic). The live demo uses a built-in rules engine so it works without API keys; the production version is the n8n workflow in `n8n/` with Claude or OpenAI.

## The problem
Small clinics lose bookings when WhatsApp messages arrive after hours or while staff are busy, and the team answers the same questions about prices, hours and location all day.

## What it does
- Answers prices, hours and directions from a settings sheet the clinic edits
- Offers real free slots from Google Calendar, books and confirms
- Logs every enquiry and booking to Google Sheets
- Reminds the patient 24 h and 2 h before the visit
- Replies in the patient's language (English, Russian, Romanian)
- Guardrails: no medical advice, stays on topic, hands over to a person when unsure or asked
- Alerts the owner on WhatsApp if a workflow fails

## How it works
```mermaid
flowchart LR
  P[Patient on WhatsApp] --> W[Meta webhook]
  W --> N[n8n workflow]
  N --> S[(Settings sheet)]
  N --> A[Claude agent + memory per phone]
  A <--> C[(Google Calendar)]
  A --> L[(Bookings sheet)]
  A -->|reply| P
  A -->|unsure / asked| H[Staff on WhatsApp]
  R[Reminders every 15 min] --> L
  R -->|24 h and 2 h before| P
```

## Stack
n8n · WhatsApp Cloud API (official) · Claude or OpenAI · Google Calendar · Google Sheets

## Repository
| Path | What |
|---|---|
| `index.html`, `app.js`, `engine.js`, `guide.js`, `guide.css` | Live demo page with the guided walkthrough (static, GitHub Pages) |
| `n8n/whatsapp-receptionist.json` | Main workflow: webhook, AI agent, calendar and sheet tools, handoff |
| `n8n/reminders.json` | Reminder workflow |
| `n8n/error-alert.json` | Error alert to WhatsApp |
| `n8n/settings-sheet-template.csv` | Clinic settings tab |

## Run the demo locally
Open `index.html` in a browser, or run `npx serve .` and open the printed address.

## Deploy the automation
1. Meta for Developers: create an app with WhatsApp Cloud API; note the phone number ID and a permanent token.
2. n8n environment variables: `WA_PHONE_NUMBER_ID`, `WA_VERIFY_TOKEN`, `STAFF_PHONE`, `CLINIC_SHEET_ID`, `CLINIC_CALENDAR_ID`.
3. Credentials: Header Auth (`Authorization: Bearer <token>`), Google Sheets, Google Calendar, Anthropic (or swap in OpenAI).
4. Import the three workflows, set `error-alert` as the error workflow, activate, and register `/webhook/whatsapp` in the Meta app.
5. Reminders outside the 24-hour window must use an approved WhatsApp template.

The workflows are templates checked for structure; connect your own credentials and test before going live.

## License
MIT
