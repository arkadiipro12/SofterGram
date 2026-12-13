# SofterGram

Realtime chat application built with MongoDB, Express, React, Socket.IO, Tailwind CSS, DaisyUI, and Zustand.

## Features

- Username-and-password accounts.
- Optional verified Telegram account linking.
- Realtime direct messages and online presence.
- Image messages and profile photos through Cloudinary.
- Telegram-inspired chat layout with searchable contacts.
- Light and dark themes.
- Secondary SofterGram nicknames with a moderated catalogue and admin tools.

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

# Admin bootstrap. The account is created as @sonia if it does not exist.
ADMIN_USERNAME=sonia
ADMIN_DISPLAY_NAME=Sonia
ADMIN_PASSWORD=use_a_unique_password_at_least_12_characters
```

Set this frontend build variable:

```env
VITE_TELEGRAM_BOT_USERNAME=your_bot_username_without_at
```

In @BotFather, configure the Telegram Login Widget for your deployed website domain using `/setdomain`. The bot token belongs only on the backend and must never be added to a `VITE_*` variable.

If an ordinary account named `sonia` already exists, the admin bootstrap promotes it only when `ADMIN_PASSWORD` matches that account's existing password. Otherwise use a different dedicated `ADMIN_USERNAME`. The admin password is never hard-coded in source code.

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

The backend runs an idempotent MongoDB migration before accepting requests. It derives usernames from the legacy email local-part (including names previously entered as `username@mygram.local`), preserves user IDs/messages/password hashes, and upgrades plaintext demo-seed passwords to bcrypt hashes.

**Back up MongoDB before deploying this version.**

## Telegram account linking

Telegram linking uses Telegram's official Login Widget. Users must explicitly approve the link; SofterGram verifies Telegram's HMAC signature server-side and rejects stale authorization data. Configure both `TELEGRAM_BOT_TOKEN` and `VITE_TELEGRAM_BOT_USERNAME`, then register the production website domain with @BotFather.

Linking Telegram proves the Telegram identity belongs to the user. It does not give SofterGram permission to edit Telegram account usernames.

## Secondary nicknames and marketplace

The current marketplace manages additional **SofterGram** nicknames. They can be issued, granted, revoked, activated, listed, and reserved for purchase. A purchase remains pending until an administrator verifies payment and approves the order. The current version does not collect money or automatically verify TON transactions.

These catalogue nicknames are not Telegram Fragment collectibles or TON NFTs. Real Telegram collectible username purchases and assignment require the user's Telegram authorization, a TON wallet, and verified on-chain settlement. Do not approve a marketplace order until payment has been independently verified.
