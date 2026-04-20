# Night Owl Cinema (Next.js + GCP)

A cinema ticket booking demo built with a single Next.js app (frontend + backend) and Google Cloud services.

## Included GCP services

- Cloud Run
- Cloud SQL (PostgreSQL)
- Cloud Storage
- Pub/Sub
- BigQuery
- Secret Manager
- Artifact Registry
- Cloud Build
- Cloud Logging / Monitoring

## Tech stack

- Next.js App Router (v16)
- TypeScript + Tailwind CSS v4
- Prisma + PostgreSQL
- Zod validation

## Local setup

1. Install deps

```bash
npm install
```

2. Set environment variables in `.env`

```bash
DATABASE_URL="postgresql://cinema_user:YOUR_PASSWORD@localhost:5432/cinema_db?schema=public"
APP_SECRET="your-local-secret"
GCP_PROJECT_ID="crud-493813"
GCP_BUCKET_NAME="crud-493813-cinema-assets"
GCP_PUBSUB_TOPIC="booking-events"
GCP_BIGQUERY_DATASET="cinema_analytics"
```

3. Create schema and seed data

```bash
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

4. Run app

```bash
npm run dev
```

Visit `http://localhost:3000`.

## Core routes

- `/` movie listing + showtimes
- `/shows/[showId]` seat selection + mock checkout
- `/bookings/[code]` booking confirmation
- `/admin` lightweight operations dashboard

## API routes

- `GET /api/shows/[showId]` show and seat state
- `POST /api/shows/[showId]/locks` seat lock flow
- `POST /api/bookings` transactional booking + mock payment + ticket QR

## Deploy to Cloud Run (manual)

```bash
gcloud builds submit --config cloudbuild.yaml
```

This uses:

- Docker image path: `asia-south1-docker.pkg.dev/$PROJECT_ID/cinema-repo/night-owl-cinema:$COMMIT_SHA`
- Cloud Run service: `night-owl-cinema`
- Service account: `cinema-app-sa@$PROJECT_ID.iam.gserviceaccount.com`

## Notes

- Seat locking is time-based (5 minutes) using `show_seat_status`.
- Booking endpoint enforces transactional checks to avoid double-booking.
- Ticket QR uploads to Cloud Storage when bucket env is set.
- Pub/Sub and BigQuery writes are best-effort and do not block booking confirmation.
# CRUD-cloud
# CRUD-cloud
