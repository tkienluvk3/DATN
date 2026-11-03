# Customer accounts and Stylist AI

## Database

Run the idempotent setup script after configuring the backend database:

```powershell
node .\scripts\migrate-admin.js
```

This creates the customer Google-account mapping, optional customer measurement profiles, and per-customer Stylist conversation tables in addition to the existing management tables. Customer registration uses the existing `users` table.

## Environment

- `CUSTOMER_JWT_SECRET`: use a long, random secret dedicated to customer sessions. The existing admin JWT secret is accepted as a compatibility fallback.
- `GOOGLE_CLIENT_ID`: OAuth 2.0 web client ID configured for Google Identity Services.
- `GEMINI_API_KEY`: get an API key from Google AI Studio and keep it secret in the backend environment only.
- `OPENAI_API_KEY`: optional, required only when OpenAI is selected in AI settings.

The frontend must receive the same public Google client ID as `VITE_GOOGLE_CLIENT_ID`. Add the frontend origin to the OAuth client's authorized JavaScript origins. Never put either AI provider's key in a `VITE_` variable or frontend code.

The default AI provider is Google Gemini (`gemini-3.8-flash`). Run the migration script to apply the default to an existing installation, configure `GEMINI_API_KEY`, then enable the service in the admin AI settings. OpenAI remains available as an alternative when its backend key is configured.

The customer area exposes account details and up to 50 orders belonging to the signed-in customer. Measurements are optional and are only included in a Stylist request when the customer explicitly opts in.

Signed-in Stylist conversations are stored per customer and sent to the selected provider after consent. The floating guest chat uses `/api/customer/stylist/guest-chat`, is limited to 8 requests per IP address in a rolling 10-minute window, and is not saved to an account. Outfit previews use an illustrative local avatar; they are not generated try-on photos.

Customer sign-in is at `/dang-nhap`, the account dashboard is at `/tai-khoan`, and the full Stylist workspace is at `/stylist`. Admin sign-in remains separate at `/admin/login`; each backend login endpoint enforces the corresponding account role.
