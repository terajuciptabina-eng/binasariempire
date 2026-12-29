# Eagle Cleaning

Mobile-first web booking platform for residential and office deep cleaning.

## Features

- Sqft-based instant estimates for residential and office cleaning.
- Optional fixed-price cleaning add-ons.
- Booking form with preferred date, time window and service address.
- 50% deposit payment via ToyyibPay.
- Remaining 50% balance due after the cleaning is completed on the same day.
- Cloudflare Worker API, Cloudflare D1 storage and a token-protected admin dashboard.
- Admin pricing and booking views at `/admin.html`.

## Initial pricing (editable)

The initial rates are starter estimates and must be confirmed by the business before accepting live bookings:

| Service | Initial rate |
| --- | ---: |
| Residential deep cleaning | RM0.80 / sqft |
| Office deep cleaning | RM0.65 / sqft |
| Minimum service charge | RM150 |

Add-ons are stored in the D1 `settings` table and can be edited in the admin dashboard. These are not market-verified or a binding price list.

## Cloudflare setup

1. Create a Cloudflare D1 database named `eaglecleaning`.
2. Add the database ID as the GitHub Actions secret `CLOUDFLARE_D1_DATABASE_ID`. The deployment workflow injects it into `wrangler.toml` during deployment.
3. Run `npx wrangler d1 execute eaglecleaning --remote --file=schema.sql`.
4. Set Worker secrets:
   - `TOYYIBPAY_SECRET_KEY` — ToyyibPay user secret key.
   - `TOYYIBPAY_CATEGORY_CODE` — existing ToyyibPay category code.
   - `ADMIN_TOKEN` — long random admin token.
5. Set `PUBLIC_URL` in `wrangler.toml` to the final HTTPS website URL.
6. Add these GitHub Actions repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `TOYYIBPAY_SECRET_KEY`, `TOYYIBPAY_CATEGORY_CODE`, and `EAGLE_ADMIN_TOKEN`. Run the `Deploy Eagle Cleaning` workflow manually from GitHub Actions after adding the secrets. It applies the D1 schema, sets encrypted Worker secrets and deploys the site.

The Worker creates a fixed-amount ToyyibPay bill for exactly 50% of the server-calculated booking total. It only marks a booking confirmed after receiving and validating ToyyibPay's callback signature. Never put the ToyyibPay secret or admin token in frontend code.

## Admin

Open `/admin.html` and enter the `ADMIN_TOKEN` Worker secret. The token is held in the current page session only. Admin API endpoints:

- `GET /api/admin/bookings`
- `POST /api/admin/pricing`

## Payment lifecycle

- Booking starts as `pending_payment`.
- Successful, verified ToyyibPay callback changes it to `confirmed` and `deposit_status=paid`.
- The balance is recorded as due after service completion on the same day. Balance collection and receipt issuance are not yet integrated; admin can see the outstanding balance in each booking record.

## Important production checks

- Confirm all service rates, add-on prices, minimum charge, coverage area, business contact details and service slot capacity before launch.
- Configure the ToyyibPay production account and callback URL.
- Add operational booking confirmation notifications (email/WhatsApp) before launch.
- Use a private repository if you do not want the public source code visible.
