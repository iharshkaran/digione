# Digione Marketplace

React frontend for Digione, a marketplace for digital products from independent studios.

## Run locally

```bash
npm install
npm run dev
```

Create `client/.env` from `.env.example`. Set `VITE_BACKEND_URL` to the backend gateway (default `http://localhost:8000`) and set `VITE_FIREBASE_APIKEY` for Google sign-in.

Email/password signup and password resets use the auth service's Brevo configuration. Set `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, and `FRONTEND_URL` in `backend/services/auth/.env`. For local Vite runs on port 5174, set `FRONTEND_URL=http://localhost:5174` so reset links return to the right app URL.

## Current integration status

- Authentication is connected to the backend: email/password, email OTP verification, Google sign-in, session restore, logout, and password reset.
- Marketplace APIs still use the in-browser mock server while the rest of the backend integration is built feature by feature.
