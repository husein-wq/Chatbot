# Client Support Escalation Bot — Phase 1

Alerts your team in Slack when a client's Google Chat message goes unanswered for 30+ minutes.

## What's here

- `index.js` — the web service (Express)
  - `POST /chat-webhook` — receives every Google Chat event, logs it, and records the last message per space in Firestore
  - `GET /check-escalations` — run every 5 min by Cloud Scheduler; alerts Slack for any client message waiting 30+ min
  - `GET /test-slack` — fires one test alert so you can confirm Slack works before any real Chat events exist
- `lib/firestore.js` — reads/writes the "last message per space" state
- `lib/slack.js` — posts the alert to your Slack channel
- `lib/sender.js` — decides if a message is from a client or your own team
- `config/amMap.js` — placeholder client → account manager mapping (edit this directly for now; gets replaced by the Notion database later)

## Deploying — no terminal required

### 1. Put this code on GitHub

- Go to github.com/new, create a repo (private is fine), skip the README/gitignore options.
- On the empty repo page, click "uploading an existing file," drag in all the files/folders above (keep the folder structure — `lib/` and `config/` as subfolders), commit.

### 2. Deploy to Cloud Run

- Google Cloud Console → **Cloud Run** → **Create Service**.
- Choose **Continuously deploy from a repository** → **Set up with Cloud Build** → connect your GitHub account → select this repo and the `main` branch.
- Build type: leave it on auto-detect (it'll recognize this as Node.js via buildpacks — no Dockerfile needed).
- Service name: e.g. `client-support-bot`. Region: whichever is closest to you.
- **Authentication**: for now, choose "Allow unauthenticated invocations" so Google Chat and Cloud Scheduler can reach it. This can be tightened later once things work.
- Under the **Security** tab: set **Service account** to `chat-support-bot@cleveland-501217-i3.iam.gserviceaccount.com` — this is what lets it read/write Firestore with no key file.
- Under the **Variables & Secrets** tab, add these environment variables (see `.env.example` for the full list):
  - `GOOGLE_CLOUD_PROJECT` = `cleveland-501217-i3`
  - `SLACK_BOT_TOKEN` = your `xoxb-...` token
  - `SLACK_CHANNEL_ID` = your channel ID
  - `ESCALATION_MINUTES` = `30`
  - `COMPANY_EMAIL_DOMAIN` = `realitycheque.co`
- Click **Create**. Wait for the build/deploy to finish, then copy the service URL it gives you (looks like `https://client-support-bot-xxxxx.run.app`).

### 3. Set up Firestore (if you haven't already)

- Console → **Firestore** → **Create Database** → **Native mode** → same region as your Cloud Run service → Create.

### 4. Point Google Chat at your real webhook URL

- Console → **Google Chat API → Configuration**.
- Under Triggers, replace the placeholder URL with `https://your-service-url/chat-webhook` (your real Cloud Run URL from step 2).
- Save.

### 5. Set up the scheduled check

- Console → **Cloud Scheduler** → **Create Job**.
- Frequency: `*/5 * * * *` (every 5 minutes).
- Target type: HTTP. URL: `https://your-service-url/check-escalations`. Method: GET.
- Create.

### 6. Test it

- Visit `https://your-service-url/test-slack` in your browser — you should see a test alert land in your Slack channel within a few seconds. If not, double-check `SLACK_BOT_TOKEN` and `SLACK_CHANNEL_ID`, and that the bot's been invited to the channel.
- Add the Chat app to one real (or test) Space, send a message as if you were a client, and check the Cloud Run logs (Console → Cloud Run → your service → Logs) to confirm `/chat-webhook` is receiving and logging the event correctly.
- To test the 30-minute alert without waiting 30 minutes, temporarily set `ESCALATION_MINUTES=0` in the Variables & Secrets tab, redeploy, send a test client message, then hit `/check-escalations` manually in your browser. Set it back to `30` afterward.

### 7. Roll out

Once one Space is confirmed working end-to-end: add real client → AM mappings to `config/amMap.js` (edit directly on GitHub, Cloud Run will auto-redeploy), then add the Chat app to the rest of your client Spaces.

## Notes / things to double check once live

- `lib/sender.js` classifies a message as "client" vs "internal" by email domain. Google Chat only includes the sender's email in the event if your app has the right access configured — if you see everything getting classified as "client" (including your own team's replies), that's the thing to fix first.
- The Slack alert's space link is a best-effort guess at Google Chat's URL format (`https://chat.google.com/room/{id}`) — verify it actually opens the right Space once you're testing with real data, and adjust in `lib/slack.js` if not.
