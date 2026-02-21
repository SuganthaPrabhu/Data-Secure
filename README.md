# Data Secure Transmission – End-to-End Encryption MVP

Production-ready MVP for **secure message transmission** using **hybrid encryption (AES-256 + RSA-2048)**. The server never sees decrypted message content.

## Tech Stack

| Layer      | Technology                |
|-----------|----------------------------|
| Backend   | Node.js, Express.js        |
| Database  | Supabase (PostgreSQL)     |
| Frontend  | React (Vite), HTML/CSS     |
| Encryption| AES-256-GCM, RSA-2048 OAEP|

## Prerequisites

You need **Node.js** (v18 or newer), which includes **npm**. If you see *"npm is not recognized"* in the terminal:

1. **Install Node.js**
   - Go to [https://nodejs.org](https://nodejs.org) and download the **LTS** version.
   - Run the installer and ensure **"Add to PATH"** is checked, then finish the setup.
2. **Restart your terminal** (and Cursor/VS Code if the terminal was already open).
3. **Verify** in a new terminal:
   ```bash
   node -v
   npm -v
   ```
   You should see version numbers (e.g. `v20.x.x` and `10.x.x`).
4. Then run `npm install` again in both `backend` and `frontend` folders.

## Project Structure

```
Data Secure/
├── backend/
│   ├── config/           # Supabase client, app config
│   ├── controllers/      # auth, message, user
│   ├── middleware/       # JWT auth
│   ├── routes/           # auth, messages, users
│   ├── services/         # crypto (RSA, AES, key wrap)
│   ├── utils/            # validation
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/       # Auth (token, in-memory private key)
│   │   ├── lib/           # api client, clientCrypto
│   │   ├── pages/        # Register, Login, Dashboard, Send, Inbox
│   │   └── styles/
│   ├── index.html
│   └── package.json
├── supabase/
│   └── schema.sql        # users, messages tables
├── .env.example
└── README.md
```

## Architecture

- **Authentication**: Register creates a user, generates an RSA key pair on the server, stores the **public key** in the DB, and returns the **private key encrypted with the user’s password** (scrypt + AES-256-GCM). The client stores this encrypted blob (e.g. in `localStorage`) and decrypts it in memory when the user logs in with their password.
- **Sending a message**: Server generates a random AES-256 key and IV, encrypts the message with **AES-256-GCM**, encrypts the AES key with the **receiver’s RSA public key** (OAEP), and stores only `encrypted_message`, `encrypted_aes_key`, and `iv` in the database.
- **Receiving**: Client fetches messages (ciphertext only). For each message where the user is the receiver, the client decrypts the **AES key** with their **RSA private key** (in memory), then decrypts the **message** with that AES key. Decryption is **client-side only**; the server never has the private key or plaintext.

## Encryption Flow (Detailed)

### Registration

1. User submits username, email, password.
2. Server hashes password (bcrypt), generates RSA-2048 key pair.
3. Server encrypts private key: `scrypt(password, salt) → key`, then AES-256-GCM encrypt private key PEM with that key and a random IV.
4. Server stores: `users` row with `password_hash`, `public_key`.
5. Server returns: JWT, user info, and `{ encryptedPrivateKey, salt, iv }`.
6. Client stores encrypted private key (e.g. in `localStorage` keyed by user id) and decrypts it into memory with the same password when needed.

### Sending a message

1. Client POSTs `{ receiver_id, message }` (plaintext).
2. Server loads receiver’s `public_key`.
3. Server generates random 32-byte AES key and 16-byte IV.
4. Server encrypts message: AES-256-GCM with that key/IV → `encrypted_message` (ciphertext + 16-byte auth tag).
5. Server encrypts AES key: RSA-OAEP (SHA-256) with receiver’s public key → `encrypted_aes_key`.
6. Server stores `sender_id`, `receiver_id`, `encrypted_message`, `encrypted_aes_key`, `iv` in `messages`. Server never persists plaintext or the raw AES key.

### Receiving / decryption (client-only)

1. Client GETs messages (receives only ciphertext and metadata).
2. For each message where current user is receiver: client uses in-memory **private key** to RSA-decrypt `encrypted_aes_key` → AES key.
3. Client uses that AES key and stored `iv` to AES-GCM decrypt `encrypted_message` → plaintext.
4. Server never has the private key or the decrypted message.

## Setup

### 1. Database (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run the contents of `supabase/schema.sql` to create `users` and `messages`.
3. In **Settings → API**: copy **Project URL** and **service_role** key (keep secret).

### 2. Backend

```bash
cd backend
cp .env.example .env
# Edit .env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET, CORS_ORIGIN
npm install
npm run dev
```

- Default: `http://localhost:5000`.

### 3. Frontend

```bash
cd frontend
cp .env.example .env
# For local dev with backend on :5000, leave VITE_API_URL empty (Vite proxy used).
npm install
npm run dev
```

- Default: `http://localhost:3000` (proxies `/api` to backend).

### 4. Environment variables

**Backend (e.g. `backend/.env`):**

| Variable                   | Description                          |
|---------------------------|--------------------------------------|
| `PORT`                    | Server port (default 5000)           |
| `NODE_ENV`                | `development` / `production`         |
| `JWT_SECRET`              | Long random string (≥32 chars)       |
| `JWT_EXPIRES_IN`          | e.g. `7d`                            |
| `SUPABASE_URL`            | Supabase project URL                 |
| `SUPABASE_SERVICE_ROLE_KEY`| Supabase service role key            |
| `CORS_ORIGIN`             | Frontend origin (e.g. Vercel URL)    |

**Frontend (e.g. `frontend/.env`):**

| Variable        | Description                          |
|-----------------|--------------------------------------|
| `VITE_API_URL`  | Backend API URL (empty in dev = proxy)|

## API Summary

| Method | Path               | Auth   | Description                    |
|--------|--------------------|--------|--------------------------------|
| POST   | /api/auth/register | No     | Register; returns JWT + encrypted private key |
| POST   | /api/auth/login    | No     | Login; returns JWT            |
| GET    | /api/users         | JWT    | List users (id, username)     |
| POST   | /api/messages/send | JWT    | Send message (body: receiver_id, message) |
| GET    | /api/messages      | JWT    | List messages (encrypted payloads) |
| GET    | /api/health        | No     | Health check                  |

## Deployment

### Backend (Render / Railway)

1. Connect repo; set root to `backend` (or run from repo root with `npm run start` from `backend`).
2. Build: `npm install`. Start: `npm start`.
3. Set env: `PORT`, `NODE_ENV=production`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGIN=<frontend URL>`.

### Frontend (Vercel / Netlify)

1. Connect repo; set root to `frontend`.
2. Build: `npm run build`. Output: `dist`.
3. Set `VITE_API_URL` to the deployed backend URL (e.g. `https://your-app.onrender.com`).

### Security checklist

- Use strong `JWT_SECRET` and keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
- In production, set `CORS_ORIGIN` to the exact frontend origin.
- Enforce HTTPS in production.
- Passwords are hashed with bcrypt; private key is encrypted with scrypt + AES-256-GCM before leaving the server.

## Demo note

In **Inbox**, use “Show encrypted (demo)” to see that only `encrypted_message` and `encrypted_aes_key` are stored and transmitted; decryption happens only in the browser.

## License

MIT.
