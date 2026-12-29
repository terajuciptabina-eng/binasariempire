# Binasari Empire

Mobile-first web booking platform for residential and office deep cleaning.

## Features

- Sqft-based instant estimates for residential and office cleaning.
- Optional fixed-price cleaning add-ons.
- Booking form with preferred date, time window and service address.
- Full upfront payment via ToyyibPay.
- Booking is confirmed only after full payment succeeds.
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

1. Create a new Cloudflare D1 database named `binasariempire` for this project.
2. Add the database ID as the GitHub Actions secret `CLOUDFLARE_D1_DATABASE_ID`. The deployment workflow injects it into `wrangler.toml` during deployment.
3. The GitHub Actions deployment applies `schema.sql` to the new D1 database automatically.
4. Set Worker secrets:
   - `TOYYIBPAY_SECRET_KEY` — ToyyibPay user secret key.
   - `TOYYIBPAY_CATEGORY_CODE` — existing ToyyibPay category code.
   - `ADMIN_TOKEN` — long random admin token.
5. The production URL is `https://binasariempire.hellogomogie.com` and is configured in `wrangler.toml`.
6. Add these GitHub Actions repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `TOYYIBPAY_SECRET_KEY`, `TOYYIBPAY_CATEGORY_CODE`, and `BINASARI_ADMIN_TOKEN`. The `Deploy Binasari Empire` workflow runs on pushes to `main` and can also be started manually. It applies the D1 schema, sets encrypted Worker secrets and deploys the site.

New booking references use the `BE-` prefix. The Worker creates a ToyyibPay bill for 100% of the server-calculated booking total. It only marks a booking confirmed after receiving and validating ToyyibPay's callback signature. Never put the ToyyibPay secret or admin token in frontend code.

## Admin

Open `/admin.html` and enter the `ADMIN_TOKEN` Worker secret. The token is held in the current page session only. Admin API endpoints:

- `GET /api/admin/bookings`
- `POST /api/admin/pricing`

## Payment lifecycle

- Booking starts as `pending_payment`.
- Successful, verified ToyyibPay callback changes it to `confirmed` and `deposit_status=paid (full amount received)`.
- No post-service balance is due. Booking confirmation follows successful verification of the full payment.

## Important production checks

- Confirm all service rates, add-on prices, minimum charge, coverage area, business contact details and service slot capacity before launch.
- Configure the ToyyibPay production account and callback URL.
- Add operational booking confirmation notifications (email/WhatsApp) before launch.
- Use a private repository if you do not want the public source code visible.
