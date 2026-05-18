# Backend — Scoops Concierge

AWS Lambda + API Gateway. Bedrock (Claude Sonnet 4.5) drives the chat with three Stripe-backed tools.

## Tools the LLM gets

| Tool | Purpose |
|---|---|
| `list_flavors` | List ice cream from Stripe Products (filter by category, vegan_only) |
| `get_flavor` | Detail on one flavor |
| `create_checkout` | Create a Stripe PaymentIntent for the confirmed order — returns `client_secret` |

When `create_checkout` runs, the API response includes a top-level `checkout` field with the `client_secret` the frontend uses to mount the Payment Element.

## Deploy

```bash
cd backend
npm install --prefix src      # install Lambda deps
sam build
sam deploy --guided \
  --parameter-overrides StripeSecretKey=sk_test_...
```

First deploy is interactive (region, stack name, etc.) — accept defaults except set region to `us-east-1`.

## Required AWS setup

- **Bedrock model access** enabled for `us.anthropic.claude-sonnet-4-5-20250929-v1:0` in the us-east-1 console (one-time, via Bedrock → Model access).
- AWS CLI configured with credentials that can create IAM roles + Lambda + API Gateway.
