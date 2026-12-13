# SofterGram

Realtime chat and username marketplace built with MongoDB, Express, React, Socket.IO, Tailwind CSS, DaisyUI, and Zustand.

## Features

- Username-and-password accounts; the `@` prefix is optional.
- Multiple simultaneously remembered account sessions in one browser, with an account switcher.
- Separate HttpOnly session cookies per account; browser storage contains account labels only, never JWTs.
- Arbitrary non-empty passwords, including passwords longer than bcrypt's 72-byte input limit. New passwords are SHA-256 pre-hashed before bcrypt; existing bcrypt hashes remain compatible and upgrade on successful login.
- Public username marketplace that can be browsed without signing in.
- A new primary account username can claim a currently listed marketplace nickname; the listing is removed and pending marketplace requests are cancelled. Nicknames already reserved by a purchase request cannot be claimed until that request is resolved.
- Optional verified Telegram account linking.
- Realtime direct messages and online presence.
- Image messages and profile photos through Cloudinary.
- Telegram-inspired chat layout with searchable contacts.
- Light and dark themes.
- Secondary SofterGram nicknames with admin tools.

## Requirements

- Node.js 20 or newer.
- MongoDB connection string.
- Cloudinary account for image uploads.

## Environment

Create `backend/.env`:

```env
MONGODB_URI=your_mongodb_connection_string
PORT=5001
JWT_SECRET=use_a_long_random_secret

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Telegram account linking (create a bot with @BotFather)
TELEGRAM_BOT_TOKEN=your_bot_token

# Admin account defaults: username @SofterX, display name Sonia.
ADMIN_USERNAME=softerx
ADMIN_DISPLAY_NAME=Sonia
ADMIN_PASSWORD=use_a_private_random_password
```

Set this frontend build variable:

```env
VITE_TELEGRAM_BOT_USERNAME=your_bot_username_without_at
```

In @BotFather, configure the Telegram Login Widget for your deployed website domain using `/setdomain`. The bot token belongs only on the backend and must never be added to a `VITE_*` variable.

The admin account uses the username `@SofterX` and display name `Sonia` by default. The password is intentionally read from the private server environment rather than hard-coded in source code. Set `ADMIN_PASSWORD` in Render before deploying. A password such as `Sonia` is easy to guess and is not recommended for an administrator account. If a normal account named `softerx` already exists, it is promoted only when `ADMIN_PASSWORD` matches that account's current password.

## Install and run locally

From the repository root:

```bash
npm install --prefix backend
npm install --prefix frontend
npm run dev --prefix backend
```

In another terminal:

```bash
npm run dev --prefix frontend
```

## Production build

```bash
npm run build
npm start
```

Set `CLIENT_URL` to the exact frontend origin when frontend and backend are hosted on different domains.

## Username migration

The backend runs an idempotent MongoDB migration before accepting requests. It derives usernames from the legacy email local-part (including names previously entered as `username@mygram.local`), preserves user IDs/messages/password hashes, and upgrades plaintext demo-seed passwords to legacy bcrypt hashes. Those old password hashes are upgraded to the current scheme on the user's next successful login.

**Back up MongoDB before deploying this version.**

## Multiple accounts

Each logged-in account receives its own HttpOnly cookie named for its account ID. The frontend stores only the account ID, username, full name and avatar for the account switcher; authentication tokens and passwords are never stored in localStorage. Use the account menu in the navigation bar to add, switch, or log out of accounts.

## Telegram account linking

Telegram linking uses Telegram's official Login Widget. Users must explicitly approve the link; SofterGram verifies Telegram's HMAC signature server-side and rejects stale authorization data. Configure both `TELEGRAM_BOT_TOKEN` and `VITE_TELEGRAM_BOT_USERNAME`, then register the production website domain with @BotFather.

Linking Telegram proves the Telegram identity belongs to the user. It does not give SofterGram permission to edit Telegram account usernames.

## Secondary nicknames and marketplace

The current marketplace manages additional **SofterGram** nicknames. It is publicly viewable without an account; signing in is required to request a purchase or manage owned nicknames. Users can activate, list and delist their extra SofterGram nicknames. Admins can issue, grant, revoke and price catalogue entries.

A purchase request reserves a name but does not collect money. An administrator must independently verify payment before approving and assigning the name. The current version does not collect funds or automatically verify TON transactions.

The catalogue nicknames are not Telegram Fragment collectibles or TON NFTs. Fragment is a separate service: it requires connecting the user's Telegram account and TON wallet, and ownership of real collectible usernames is transferred to the connected TON wallet. SofterGram's catalogue does not create or transfer Fragment assets. Visit [Fragment](https://fragment.com) for real Telegram collectible username purchases.
