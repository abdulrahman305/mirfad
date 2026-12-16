# Deployment to Plesk

MIRFAD is a server-rendered Next.js application. The recommended deployment path keeps the application, database, and uploaded data on the managed Plesk server.

## Automatic deployment from GitHub

1. In Plesk, open the `mirfad.me` domain and add the repository `abdulrahman305/mirfad` as a remote Git repository.
2. Select the `main` branch, set the repository to deploy into the Node.js application root, and select automatic deployment.
3. In the repository settings in Plesk, copy the generated Webhook URL. Add that URL under **GitHub → Settings → Webhooks** and select **Just the push event**. Keep the URL private; it is a deployment credential.
4. In Plesk's additional deployment actions, run:

   ```sh
   npm ci
   npx prisma generate
   npm run build
   ```

5. Run Plesk's Next.js auto-configuration, enable the Node.js application in production mode, and confirm the generated startup configuration starts the production Next.js server. Confirm the environment variables are configured in Plesk.
6. Push a small reviewed change to `main`. Confirm the Plesk deployment record reports success and the site responds over HTTPS.

Plesk's Git webhook is the trigger for publishing. GitHub Actions is used separately to check each push and pull request; the application is not deployed by GitHub-hosted runners.

## Database and release safety

- Create and verify a PostgreSQL database before starting the app. The Prisma schema does not use MariaDB.
- Take a database backup and review migration impact before running `npx prisma migrate deploy`. Do not automatically migrate a production database as part of every code push.
- Configure `DATABASE_URL`, `AUTH_RATE_LIMIT_SECRET`, `APP_URL`, and the SMTP settings in Plesk's environment settings. Keep values out of Git and deployment logs.
- Email verification and password recovery require working SMTP credentials.
- Run the GitHub Actions checks before merging changes into `main`.

## Current deployment status

The project has been cloned into the Plesk deployment flow, but Plesk has not reported a completed deployment. The hosting control panel became unreachable during setup. Automatic deployment cannot be considered active until the Plesk Git repository and push webhook are configured and a successful deployment is confirmed.

## Availability checks

Use `GET /api/health/live` for process liveness. It returns 200 without
opening a database connection. Use `GET /api/health` for readiness. It
returns 200 after a database query succeeds and 503 on database failure.
Set a timeout on the monitor and treat timeouts as failures. Keep
unready instances out of traffic and investigate database connectivity
before restarting processes. Exclude both endpoints from proxy caches.

After a release, check both endpoints over HTTPS, then open the Arabic
home and login pages and verify sign-in with a designated test account.
A successful database probe alone does not verify migrations or sign-in.
