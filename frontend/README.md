# Frontend — Scoops Concierge

Vanilla JS chat UI + Stripe Payment Element. No build step.

## Setup

1. Copy `config.example.js` to `config.js`:
   ```bash
   cp config.example.js config.js
   ```
2. Edit `config.js`:
   - `apiUrl` — your deployed API Gateway URL (e.g. `https://abc123.execute-api.us-east-1.amazonaws.com`)
   - `stripePublishableKey` — your Stripe `pk_test_...` key

## Run locally

```bash
node server.js
# open http://localhost:8080
```

## How it works

- User chats with Scoops (Claude on Bedrock, via Lambda).
- When the assistant calls `create_checkout`, the backend response includes a `checkout` object with a Stripe `client_secret`.
- Frontend mounts a Stripe Payment Element with that `client_secret`, user enters a test card (`4242 4242 4242 4242`), and clicks Pay.
