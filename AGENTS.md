# BridgeWay release instructions

Merging to `main` deploys to production automatically. There is no staging site and no approval step, so treat every merge as a release. See [the release runbook](docs/runbooks/release.md).

1. Push a branch and open a pull request. Wait for the required **Verification gate**.
2. Before merging, check that no other production deploy is running. Merge one pull request at a time and let its deploy finish before the next: a newer commit on `main` stops an older deploy that has not started its rollout.
3. Watch the **Deploy production** run. Then check the live site, `/health/cosmos`, and that each app has one active revision with 100% of traffic.
4. If the live site is unhealthy, use the rollback steps in the runbook. Report the deployed commit and result.

- Do not change production settings in the Azure portal without updating `infra/production-baseline.json` in a pull request. The deploy and the infrastructure watch fail when they differ.
- Keep the security checks, production data, existing NFC links and rollback ability in place.
- Ask before spending more, changing access, or deleting data or secrets.
