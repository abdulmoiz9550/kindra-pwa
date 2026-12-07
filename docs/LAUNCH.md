# Kindra: official launch (production)

## 1. Two separate environments on Render

| | Production (`kindra.green`) | Test |
|---|---|---|
| Service | the current web service | a new web service from the same repo (branch `master` or a `test` branch) |
| Database | current Supabase project | a **separate** Supabase project (never the production one) |
| `DEMO_MODE` | `false` | `true` |
| `SEED_ON_EMPTY` | `false` | `true` |
| `PUBLIC_BASE_URL` | `https://kindra.green` | the test service URL |

The sample data, test accounts and the word "demo" exist only where `DEMO_MODE=true`.

## 2. Production environment variables (set before the next deploy)

- `DEMO_MODE=false`, `SEED_ON_EMPTY=false`
- `ADMIN_ALIAS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters): the first real admin account.
- New secrets, since every earlier credential counts as exposed:
  - `JWT_SECRET`
  - `BACKUP_KEY`
  - `AURA_DATA_KEY`
  - the Supabase database password (update `DATABASE_URL`)
  - the Gemini key
- `PUBLIC_BASE_URL=https://kindra.green`

On the first start with `DEMO_MODE=false`, the server does the cleanup once, in this order:
1. Makes an encrypted backup.
2. Deletes all sample data and every test account.
3. Creates the admin account above.

It keeps only two settings: the approval of the official figures and the feature switches. The official report (Fuente: VSOPS, reporte del 22 de noviembre de 2026) is loaded again automatically.

The admin then signs in through the normal login (alias or email and password). On that first sign-in, the admin sets up two-step verification.

## 3. Keys still needed

- **Phone confirmation code.** Required for earning Raíces. Needs:
  - WhatsApp Business keys: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`.
  - An approved authentication template named `codigo_verificacion`, or set `WHATSAPP_OTP_TEMPLATE` to the template's name.
- **Invisible bot protection.** Needs a free Cloudflare Turnstile widget in invisible mode: `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. Until both are set, the protection is off.
- **Bienestar contacts.** Enter them in Administración → Configuración. Until then the section stays empty.

## 4. Always on and monitoring

- **Always on:** the server pings itself every 10 minutes. For guaranteed uptime, use a paid Render plan; the free plan still restarts on deploys.
- **Error monitoring:** server and app errors are listed in Administración → Gobierno de datos → Errores. No personal data is stored there.
