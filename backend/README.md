# Wonder Broadcast Backend

Standalone backend for the Wonder Broadcast web app. It provides:

- **RTMP relay** over WebSocket. It receives the browser's composed video/audio, encodes it with `ffmpeg`, and pushes it to an RTMP or RTMPS server such as YouTube, Facebook, or Kick.
- **Google sign in** verification and user sessions for the web app.
- **Postgres/Neon storage** for the signed-in user's name and email only.

## Run locally

```bash
cd backend
npm install
cp .env.example .env
# Fill in the values in .env
npm start
```

The server listens on `http://localhost:8080` by default. The WebSocket endpoint is `ws://localhost:8080/rtmp-relay`.

Health check:

```bash
curl http://localhost:8080/health
```

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth Web Client ID. Must match the frontend's `VITE_GOOGLE_CLIENT_ID`. |
| `DATABASE_URL` | Yes | Neon/Postgres connection string. |
| `SESSION_SECRET` | Yes | Long random secret used to sign session tokens. |
| `ALLOWED_EMAILS` | No | Comma-separated emails or domains (for example `you@gmail.com,@thewonderlandstudio.com`). Empty allows any Google account. Enforced on the server. |
| `CORS_ORIGINS` | No | Comma-separated frontend origins allowed to call `/auth/*`. Defaults to `http://localhost:5173` and `https://thewonderlandstudio.github.io`. |
| `SESSION_TTL_DAYS` | No | Session lifetime in days. Default: `7`. |
| `PORT` | No | Port to listen on. Default: `8080`. |
| `HOST` | No | Host to bind. Default: `0.0.0.0`. |

## Auth flow

1. The frontend signs in with Google Identity Services and receives a Google ID token.
2. It sends the token to `POST /auth/google` with `{ "credential": "<google id token>" }`.
3. The backend verifies the token with Google's auth library, checks `ALLOWED_EMAILS`, and upserts the user into Postgres.
4. The backend returns `{ token, user: { name, email, picture }, expiresAt }`. The token is an HMAC-signed session token; only the user's name and email are stored in the database. The Google profile picture URL is kept in the session token for the avatar and is not stored in Postgres.
5. The frontend keeps that backend session and validates it with `GET /auth/me` using `Authorization: Bearer <token>`.

The `users` table is created automatically on startup:

```sql
CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL
);
```

No passwords, Google tokens, or other credentials are stored in the database.

### API

- `GET /health` — lightweight health check used to wake the free-tier backend.
- `POST /auth/google` — body `{ "credential": "<google id token>" }`. Returns `{ token, user: { name, email, picture }, expiresAt }`.
- `GET /auth/me` — header `Authorization: Bearer <token>`. Returns `{ user: { name, email, picture }, expiresAt }`.
- `OPTIONS /auth/*` — CORS preflight.

## Google Cloud setup

1. Create a Google Cloud project and configure the OAuth consent screen.
2. Create an OAuth 2.0 Client ID for a **Web application**.
3. Add authorized JavaScript origins:
   - `http://localhost:5173`
   - `https://thewonderlandstudio.github.io`
4. Add the client ID to the frontend build (`VITE_GOOGLE_CLIENT_ID`) and backend (`GOOGLE_CLIENT_ID`).

The client secret is not required for ID token verification. Keep it out of the repository.

## Connect the web app to this backend

Set these in the web app build environment:

- `VITE_GOOGLE_CLIENT_ID` — Google OAuth Web Client ID
- `VITE_AUTH_API_URL` — public URL of this backend, for example `https://your-backend.example.com`
- `VITE_RELAY_URL` — optional, uses the same backend for live streaming

For local development:

```bash
# root
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
VITE_AUTH_API_URL=http://localhost:8080
```

## Host it

This folder includes a `Dockerfile`. You can deploy it to Render, Railway, Fly.io, or any Docker host. Set `GOOGLE_CLIENT_ID`, `DATABASE_URL`, and `SESSION_SECRET` in the host's environment variables. Make sure `ffmpeg` is available in the container; the Dockerfile installs it.

The host must allow WebSocket connections on `/rtmp-relay` and HTTPS calls to `/auth/*`.

## Related docs

- [Project README](../README.md)
- [Terms of Service](https://thewonderlandstudio.github.io/wonderBroadcast/terms.html)
- [Privacy Policy](https://thewonderlandstudio.github.io/wonderBroadcast/privacy.html)
