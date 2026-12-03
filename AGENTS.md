# BridgeWay release instructions

Treat "deploy", "publish", "make it live", and "push to production" as requests to execute the existing production release workflow. Use [the release runbook](docs/runbooks/release.md) and [the staging runbook](docs/runbooks/staging.md).

1. Commit the approved changes, push the release branch, and run the required GitHub verification on its pull request.
2. Merge through the protected pull request once the required checks succeed. Verify the merged commit and resolve the immutable API and web image digests for that commit.
3. Run `deploy-staging.yml` on `main` for those digests. Complete the required sandbox checks and record the successful run ID, commit, and digest pair.
4. Run `deploy-production.yml` on `main` with that staging run and digest pair. The repository owner manually approves the production environment job.
5. Verify the live website and API health. Use the runbook rollback procedure on a failed promotion. Report the deployed commit and production status.

Reuse the separate GitHub environment OIDC identities, Azure resources, and secure provider configuration. Resolve ordinary failures within the authorized release scope. Ask for intervention only when authentication, consent, credentials, additional spending, or a mandatory approval actually blocks progress. Use test-only integrations and synthetic data in staging. Keep security gates, production data, existing NFC links, and rollback capability in place.
