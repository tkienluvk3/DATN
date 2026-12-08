# Customer accounts and Stylist AI

## Database

Run the idempotent setup script after configuring the backend database:

```powershell
node .\scripts\migrate-admin.js
```

This creates the customer Google-account mapping, optional customer measurement profiles, and per-customer Stylist conversation tables in addition to the existing management tables. Customer registration uses the existing `users` table.

Successful member and guest Stylist responses are recorded in `recommendation_logs` for admin activity metrics. Logs keep the selected product IDs and model name, but do not store the user's message or AI reply.

Products can be assigned multiple active styles from the admin product form. The Stylist AI and storefront receive those labels from the `product_styles` relation; maintain the available labels in `/admin/styles`.

The product form also manages size/color variants and their partner-reported quantities. Existing variant rows are retained; set a quantity to `0` when a combination is no longer available. New variants receive a generated SKU to satisfy the unique `product_variants.sku` constraint. The migration setup adds nullable `size` and `color` columns to the existing `product_variants` table.

The same migration command creates `stylist_creators`, `stylist_creator_looks`, and `stylist_creator_look_products`. The admin page at `/admin/creators` manages TikTok profile links, creator-reported measurements, outfits, and links from each outfit to active store products. Only creators marked active with permission status `approved` are included in Stylist AI recommendations. Record the permission source/date in the admin form; use only measurements the creator voluntarily disclosed. The system stores TikTok URLs and outfit metadata, not copies of creator photos or videos.

The migration also adds `products.affiliate_url` and creates `product_affiliate_clicks`. Add an HTTPS affiliate URL in the product form; the product detail purchase button redirects through the backend, which records each outbound click. The Affiliate admin page shows click totals by product. These are outbound clicks, not verified orders or unique visitors; conversion and commission data still depend on reports or callbacks from the affiliate network.

## Environment

- `CUSTOMER_JWT_SECRET`: use a long, random secret dedicated to customer sessions. The existing admin JWT secret is accepted as a compatibility fallback.
- `GOOGLE_CLIENT_ID`: OAuth 2.0 web client ID configured for Google Identity Services.
- `GEMINI_API_KEY`: get an API key from Google AI Studio and keep it secret in the backend environment only.
- `OPENAI_API_KEY`: optional, required only when OpenAI is selected in AI settings.
- `FASHN_API_KEY`: required for the 2D virtual try-on feature. Create a key in the [FASHN API dashboard](https://app.fashn.ai/api); keep it in the backend environment, never in a `VITE_` variable.

The frontend must receive the same public Google client ID as `VITE_GOOGLE_CLIENT_ID`. Add the frontend origin to the OAuth client's authorized JavaScript origins. Never put either AI provider's key in a `VITE_` variable or frontend code.

The default AI provider is Google Gemini (`gemini-3.8-flash`). Run the migration script to apply the default to an existing installation, configure `GEMINI_API_KEY`, then enable the service in the admin AI settings. OpenAI remains available as an alternative when its backend key is configured.

The customer area exposes account details and up to 50 orders belonging to the signed-in customer. Measurements are optional and are only included in a Stylist request when the customer explicitly opts in.

The `/stylist` page's suggestions panel offers 2D virtual try-on for a selected recommendation. The user's photo is uploaded and the selected product's existing catalog image is sent as the garment reference (the FASHN API accepts one garment per generation). The user must explicitly consent before their photo is sent to FASHN's `tryon-v1.6` API. The backend limits uploads to 4 MB per image and 5 generation requests per IP every 15 minutes. FASHN returns the generated image as base64 to reduce the output's availability window. Configure `FASHN_API_KEY` in the backend environment to enable the feature.

Signed-in Stylist conversations are stored per customer and sent to the selected provider after consent. The floating guest chat uses `/api/customer/stylist/guest-chat`, is limited to 8 requests per IP address in a rolling 10-minute window, and is not saved to an account. On `/stylist`, customers can upload their photo and generate a FASHN try-on image for one selected garment from the suggested outfit.

Customer sign-in is at `/dang-nhap`, the account dashboard is at `/tai-khoan`, and the full Stylist workspace is at `/stylist`. Admin sign-in remains separate at `/admin/login`; each backend login endpoint enforces the corresponding account role.
