require("dotenv").config();

const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("node:path");

const required = [
  "DISCORD_CLIENT_ID",
  "DISCORD_CLIENT_SECRET",
  "DISCORD_REDIRECT_URI",
  "DISCORD_BOT_TOKEN",
  "GUILD_ID",
  "SESSION_SECRET"
];

for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();
const PORT = Number(process.env.PORT || 3000);
const API = "https://discord.com/api/v10";

app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "https://cdn.discordapp.com", "data:"]
    }
  }
}));
app.use(express.json({ limit: "20kb" }));
app.use(session({
  name: "rls_owner_session",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 8
  }
}));

app.use("/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
app.use("/api", rateLimit({ windowMs: 60 * 1000, limit: 90 }));

function requireOwner(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ ok: false, error: "LOGIN_REQUIRED" });
  }
  if (req.session.user.id !== req.session.guildOwnerId) {
    return res.status(403).json({ ok: false, error: "OWNER_ONLY" });
  }
  next();
}

app.get("/auth/discord", (req, res) => {
  const state = require("node:crypto").randomBytes(24).toString("hex");
  req.session.oauthState = state;

  const url = new URL("https://discord.com/oauth2/authorize");
  url.searchParams.set("client_id", process.env.DISCORD_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", process.env.DISCORD_REDIRECT_URI);
  url.searchParams.set("scope", "identify");
  url.searchParams.set("state", state);
  res.redirect(url.toString());
});

app.get("/auth/callback", async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!code || !state || !req.session.oauthState || state !== req.session.oauthState) {
      return res.status(400).send("Invalid OAuth login state. Please try again.");
    }
    delete req.session.oauthState;

    const tokenResponse = await fetch(`${API}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: process.env.DISCORD_REDIRECT_URI
      })
    });
    if (!tokenResponse.ok) throw new Error("Discord token exchange failed");
    const tokenData = await tokenResponse.json();

    const userResponse = await fetch(`${API}/users/@me`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    if (!userResponse.ok) throw new Error("Could not read Discord user");
    const user = await userResponse.json();

    const guildResponse = await fetch(`${API}/guilds/${process.env.GUILD_ID}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
    });
    if (!guildResponse.ok) throw new Error("Bot cannot read the configured Discord server");
    const guild = await guildResponse.json();

    req.session.user = {
      id: user.id,
      username: user.global_name || user.username,
      avatar: user.avatar
        ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
        : null
    };
    req.session.guildOwnerId = guild.owner_id;

    req.session.save(err => {
      if (err) return res.status(500).send("Could not create login session.");
      if (user.id !== guild.owner_id) {
        return res.redirect("/?access=denied");
      }
      res.redirect("/");
    });
  } catch (err) {
    console.error("Discord OAuth error:", err.message);
    res.status(500).send("Discord login failed. Check the dashboard environment variables.");
  }
});

app.get("/api/me", requireOwner, (req, res) => {
  res.json({ ok: true, user: req.session.user, access: "SERVER OWNER" });
});

app.post("/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("rls_owner_session");
    res.json({ ok: true });
  });
});

app.use(express.static(path.join(__dirname, "public")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`REAL LIFE SMP dashboard listening on port ${PORT}`);
});
