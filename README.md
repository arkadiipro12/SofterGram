# Chatty

A realtime messaging app built with MongoDB, Express, React, Socket.IO, Tailwind CSS, DaisyUI, and Zustand.

## Features

- Username-and-password registration and login.
- Unique usernames with case-insensitive normalization.
- Realtime direct messages and online presence.
- Image messages and profile photos through Cloudinary.
- Telegram-inspired chat layout with searchable contacts.
- Light and dark chat themes.

## Requirements

- Node.js 20 or newer.
- A MongoDB connection string.
- A Cloudinary account for image uploads.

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
```

For a deployment where the frontend is hosted separately, set `CLIENT_URL` to its exact origin. Multiple comma-separated origins are supported. Keep the JWT secret and Cloudinary credentials private.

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

The frontend runs on Vite's local development address and the API runs on port 5001.

## Production build

From the repository root:

```bash
npm run build
npm start
```

The production backend serves the built frontend from the same origin.

## Username migration

On backend startup, the app runs an idempotent MongoDB migration before opening the HTTP server. Existing users are migrated from the old email field to usernames by using the email local-part. This preserves usernames previously stored as `username@mygram.local`; conflicting names receive a numeric suffix. User IDs, message links, and password hashes are preserved. Old demo-seed plaintext passwords are upgraded to bcrypt hashes.

**Back up MongoDB before deploying this version.** After migration, registration and login use `username` and `password`; email is no longer used by the app.
