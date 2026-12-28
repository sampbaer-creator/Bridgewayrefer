# Container registry retention and cost

The production registry is Basic and holds both API and web images. The December 28 portal review showed 147 API tags and 148 web tags. Tags can share a manifest or layers; the count is not the amount of billed storage. Check the registry's StorageUsed metric and Cost Management meter details before estimating savings.

Use the read-only inventory:

```bash
ACR_NAME=bridgewayacr3560 KEEP_DAYS=30 KEEP_RECENT=10 bash scripts/audit-registry-retention.sh
```

The script groups aliases by digest and prints only older digests beyond the newest ten per repository. Every result is a **review candidate**, never an authorization to delete. It cannot see untagged manifests or external image consumers.

Before any deletion, independently enumerate every active and inactive Container App revision, every scheduled and manual Container Apps Job, any staging/other subscription consumers, and deployment/rollback pins. Resolve references by digest (including tag aliases) and retain every referenced digest. Keep at least ten recent unique digests per repo and all digests updated within 30 days, even if apparently unused. Do not clean during a deployment. Preserve exact scanned images needed for rollback in a verified equivalent copy or request explicit approval for permanent removal, with exact digest list and consequences. Never use a blanket purge. Basic-tier fixed fees remain even if storage is reduced; no cost reduction is guaranteed until overage is confirmed and post-cleanup billing measured.

For Cloudflare cache optimization, the app deliberately sends no-store for dynamic and authenticated pages. Retain that boundary. Check CDN cache status for hashed `/_next/static/` files and public `/photos/` assets only. Do not cache NFC referral routes, signup, API, dashboard, staff, admin, checkout, authentication, HTML pages or responses that contain user data. Do not change existing security/ingress rules to reduce spend. Validate original and cached asset requests after a release.
