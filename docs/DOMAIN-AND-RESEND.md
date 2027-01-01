# Domain options + Resend verification (Phase 1/9) — research 2027-01-01, no purchase made

Goal: a domain Mohamed owns → verified sending domain in Resend (OTP codes to everyone, mandatory verification fully enforced) + custom site domain (e.g. cars.<domain>).

## Indicative prices found 2027-01-01 (USD/year, before tax/fees, verify at checkout)
- .nl: Porkbun $7.42 register/renewal; Dynadot ~$7.03–7.11; mijn.host $5.28 (comparison sites). .nl fits Netherlands start, trust for NL sellers.
- .com: Porkbun $11.81, Cloudflare at-cost ~$11, Dynadot ~$11.62. Best for Europe-wide brand.
- Recommendation: buy the brand name in .com if available at normal price, else .nl; avoid promo extensions with high renewal. Check exact name availability + renewal price before paying. Enable auto-renew + WHOIS privacy.
- Prefer registrar with easy Cloudflare DNS: buy anywhere, then point nameservers to Cloudflare (free plan) so Pages custom domain + Resend DNS live in one place. Cloudflare Registrar itself requires Cloudflare nameservers and charges at cost, but TLD coverage/price must be checked in dashboard.

## Resend verification steps (after domain bought)
1. Resend dashboard → Domains → Add Domain → enter domain (or sending subdomain, e.g. mail.<domain>; then From must use that subdomain) → choose EU region.
2. Resend shows DNS records (values unique per domain, copy exactly from dashboard):
   - DKIM: TXT `resend._domainkey` = `p=<public key from Resend>`
   - SPF/return-path: TXT `send` = `v=spf1 include:amazonses.com ~all`
   - Bounce MX: MX `send` → `feedback-smtp.<region>.amazonses.com`, priority 10
   (Newer Resend domains may show CNAME records instead — publish exactly what the dashboard shows; in Cloudflare set them DNS-only, grey cloud, never proxied.)
3. Add records in Cloudflare DNS, then Resend → Verify DNS Records. Often verifies within ~15 minutes, DNS can take longer.
4. Add DMARC TXT `_dmarc` = `v=DMARC1; p=none; rua=mailto:dmarc@<domain>` (start p=none, tighten later).
5. Rosco then changes `OTP_FROM_EMAIL` in wrangler.toml to `MecanoCars <noreply@<domain>>`, pushes, redeploys, and tests OTP to a non-owner email. Mandatory verification enforces automatically in verified-domain mode.
6. Connect custom domain in Cloudflare Pages → cars-marketplace → Custom domains; update canonical/sitemap/affiliate promotional URLs after it is live.

Blocker: Mohamed chooses + buys domain (payment is his tap). No domain was bought in this research.
