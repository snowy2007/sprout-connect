# Sprout – Smart Food Saver

**Save Food. Save Money. Save Earth.**

Sprout is a full-stack, AI-powered Indian household food inventory, expiry-safety tracker, regional recipe studio, smart shopping planner, and sustainability platform aligned primarily with **UN SDG 12 (Responsible Consumption and Production)** alongside SDG 2, SDG 11, and SDG 13.

## Features
- **Firebase Auth & Shared Households**: Google Sign-In, household creation, invite-code family joining, and role-based member permissions (`owner`, `editor`, `viewer`).
- **Demo Mode**: Instant exploration with realistic Indian household sample data (tomatoes, spinach, coriander, bananas, basmati rice, atta, toor dal, milk, curd, paneer, spices) clearly separated from cloud-saved data.
- **Food Inventory & Expiry Safety**: 13 Indian categories, card and list views, partial consumption logging, and strict separation between quality **Best-Before** dates and safety-critical **Use-By** dates.
- **AI Recipe Studio**: Groq-powered regional Indian recipes (North/South Indian, Karnataka, Tamil, Kerala, Andhra, Bengali, Gujarati, Maharashtrian) prioritizing safe ingredients approaching their dates.
- **Sprout Assistant**: Fast floating and full-page Groq AI kitchen assistant with privacy-controlled pantry context.
- **Smart Scanner**: Food photo identification, grocery receipt OCR, barcode input/camera detection, and voice grocery entry with mandatory date confirmation before saving.
- **Smart Shopping List & Waste Centre**: Personalized grocery recommendations from purchase history + duplicate-check shopping list with one-click move to inventory, plus educational guides for composting, clean-container reuse, recycling, and safe disposal.
- **Sustainability Dashboard, Achievements & Admin Console**: Transparent impact calculations and dynamic environmental milestones/badges from actual activity records, plus a protected admin area for categories, curated recipes, waste guides, and feedback triage.

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   - `GROQ_API_KEY`: Your Groq API key (server-side only; never exposed to the browser).
   - `APP_URL`: Local or deployed URL (e.g. `http://localhost:3000`).
3. Ensure `firebase-applet-config.json` contains your Firebase web configuration and `firestoreDatabaseId`.
4. Start the full-stack development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```

## Deploying Online (Google AI Studio / Cloud Run)

1. Build the production frontend bundle:
   ```bash
   npm run build
   ```
2. Start the production server (serves `dist/` and `/api/ai/*` routes):
   ```bash
   NODE_ENV=production npm start
   ```
3. In Google AI Studio, click **Publish / Deploy** to deploy the container to Cloud Run and obtain a public HTTPS URL.
4. Set `GROQ_API_KEY` in **Settings > Secrets** (never in client code).
5. Ensure your deployed Cloud Run domain is added to **Firebase Console > Authentication > Settings > Authorized Domains** so Google Sign-In works on the public URL.

## Required Authorizations & Cost Considerations
- **Firebase (Auth & Cloud Firestore)**: Provisioned on the Spark/Enterprise free tier with daily read/write/realtime quotas. Upgrading to a paid Blaze plan applies pay-as-you-go pricing only if you exceed free-tier limits.
- **Groq API**: Calls run strictly on the Node.js backend via `https://api.groq.com/openai/v1` using `GROQ_API_KEY`. Standard Groq API rate limits and usage terms apply on your Groq account.
