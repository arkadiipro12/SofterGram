# SofterGram

SofterGram is a realtime messaging app and username marketplace built with MongoDB, Express, React, Socket.IO, Tailwind CSS, DaisyUI, and Zustand.

## Features

- Username-and-password accounts; `@` before a username is optional.
- Multiple simultaneously remembered account sessions in one browser, with an account switcher.
- Separate HttpOnly session cookies per account.
- Optional verified Telegram account linking using Telegram Login Widget.
- Realtime direct messages and online presence.
- Image messages and profile photos through Cloudinary.
- Telegram-inspired chat layout and smooth light/dark appearance switch.
- Public username marketplace.
- Telegram Stars (XTR) checkout for digital username purchases.
- MongoDB sales history written only after Telegram confirms a successful payment.
- Admin controls for username listings, per-item Star prices, default Star price, orders, sales history, and all users.
- Installable Progressive Web App (PWA) for desktop and mobile browsers.

## Requirements

- Node.js 20 or newer.
- MongoDB connection string.
- Cloudinary account for image uploads.
- A Telegram bot created with @BotFather for account linking and Stars payments.

## Environment

Create `backend/.env` or configure the same variables in Render:

```env
MONGODB_URI=your_mongodb_connection_string
PORT=5001
JWT_SECRET=use_a_long_random_secret

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

NODE_ENV=development
CLIENT_URL=http://localhost:5173

TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_WEBHOOK_SECRET=generate_a_private_random_secret
PUBLIC_BACKEND_URL=https://your-backend.onrender.com

# Admin defaults
ADMIN_USERNAME=softerx
ADMIN_DISPLAY_NAME=Sonia
ADMIN_PASSWORD=your_private_admin_password
```

Set this frontend build variable:

```env
VITE_TELEGRAM_BOT_USERNAME=your_bot_username_without_at
```

### Admin account recovery

The server reserves `@softerx` by default and creates/promotes it as an administrator during startup when `ADMIN_PASSWORD` is set. The private Render environment variable is authoritative: if an older SofterGram database already contains `@softerx` as a normal account, startup now promotes that account to admin and resets its password to the configured `ADMIN_PASSWORD`. This recovery does not require the old account password.

To recover admin access:

1. Open Render → your backend service → Environment.
2. Set `ADMIN_USERNAME=softerx`.
3. Set `ADMIN_DISPLAY_NAME=Sonia`.
4. Set `ADMIN_PASSWORD` to the password you want to use for admin login.
5. Save changes and redeploy the backend.
6. Sign out of any old session, then sign in as `SofterX` using the exact `ADMIN_PASSWORD` value. Refresh the site once after login if the admin link was already open.

Do not put the admin password in frontend environment variables or GitHub source code. Use a strong private password of at least 12 characters for a public deployment. If `ADMIN_PASSWORD` is absent, the server deliberately does not create an administrator with a public default password.

### Telegram configuration

1. Create a bot with @BotFather and set its website domain using `/setdomain` for the Telegram Login Widget.
2. Set `TELEGRAM_BOT_TOKEN` on the backend and `VITE_TELEGRAM_BOT_USERNAME` for the frontend build.
3. Set `PUBLIC_BACKEND_URL` to the public HTTPS URL of the backend service.
4. Set `TELEGRAM_WEBHOOK_SECRET` to a private random value containing only letters, numbers, underscores, or hyphens.
5. On backend startup, SofterGram registers `/api/telegram/webhook` with Telegram using the secret token.

Do not put the Telegram bot token in a `VITE_*` variable or frontend source code.

### Telegram Stars checkout

SofterGram sells digital username access, so checkout uses Telegram Stars and the `XTR` currency. When a user requests a nickname, the backend reserves it and creates a Telegram invoice link. Telegram sends a pre-checkout update, then sends a successful-payment update after the user pays. The backend validates the invoice payload, Telegram user ID, currency, amount, and reserved listing before assigning the nickname.

A completed sale is written to the `marketplacesales` MongoDB collection with the username, buyer, seller (if any), Stars amount, Telegram charge ID, and sale timestamp. Duplicate Telegram webhook deliveries do not create duplicate sale records. Invalid or late payments are refunded using Telegram's `refundStarPayment` method.

The Telegram bot receives the Stars payment. This version records seller identity in the sales history, but it does not automatically distribute Stars or cash proceeds to third-party sellers. Do not promise seller payouts until a separate payout/settlement process is implemented.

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

Set `CLIENT_URL` to the exact frontend origin when frontend and backend are hosted on different domains. Set `PUBLIC_BACKEND_URL` to the backend's public HTTPS origin.

## Install SofterGram as an app

SofterGram includes a web app manifest and service worker. After it is deployed over HTTPS:

- **Windows / macOS / Linux:** open the website in Chrome or Edge. Use the install icon in the address bar, or the browser menu → Install SofterGram.
- **Android:** open the website in Chrome → menu → Install app (or Add to Home screen).
- **iPhone / iPad:** open the website in Safari → Share → Add to Home Screen.

This creates an installable PWA shortcut with a standalone app window. It is not yet a separately signed App Store or Google Play native application.

## Username migration

The backend runs an idempotent MongoDB migration before accepting requests. It derives usernames from the legacy email local-part (including names previously entered as `username@mygram.local`), preserves user IDs/messages/password hashes, and upgrades old plaintext demo-seed passwords to a legacy bcrypt hash. Those old password hashes are upgraded to the current password scheme on the user's next successful login.

**Back up MongoDB before deploying this version.**

## Multiple accounts

Each logged-in account receives a separate HttpOnly cookie named for that account ID. The frontend stores only the account ID, username, full name, and avatar for the account switcher; JWTs and passwords are never stored in localStorage. Auth pages remain accessible while signed in so a user can add another account directly.

## Marketplace notes

The marketplace catalogue can be browsed without an account. Signing in and linking Telegram are required to buy with Stars. A purchase is completed only when Telegram confirms payment; a visual button click or a browser redirect does not count as a payment.

Previously created catalogue entries are initialized with a default price of 100 Stars on migration. Admins can adjust each username's price and the default price for new inventory in the admin panel.
