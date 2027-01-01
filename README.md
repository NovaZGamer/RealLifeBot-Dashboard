# REAL LIFE SMP Owner Dashboard — Step 1

## Files
- `server.js` — Express backend + Discord OAuth2 + owner-only check
- `public/` — responsive red/black dashboard UI
- `package.json` — dependencies and start command
- `.env.example` — environment variable names (no secrets)

## Local test
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Fill the values privately.
5. In Discord Developer Portal > OAuth2, add the exact redirect URI:
   `https://YOUR-RENDER-SERVICE.onrender.com/auth/callback`
6. Run `npm start`.

## Render
Create a Render Web Service (not Static Site) from this project:
- Build command: `npm install`
- Start command: `npm start`
- Add all variables from `.env.example` in Render Environment.
- Set `DISCORD_REDIRECT_URI` to the deployed service callback URL.
- Keep `DISCORD_CLIENT_SECRET`, `DISCORD_BOT_TOKEN`, and `SESSION_SECRET` only in Render Environment. Never put them in `public/` or GitHub.

## Important
This is Step 1: secure Discord login and the dashboard shell. It does not yet control bot commands. Bot integration and persistent sessions are later steps. Express's default in-memory session store is suitable only for this starter/testing stage; replace it with a persistent store before relying on it long-term.
