# Publish the exact archives that passed compatibility checks

Rebuilding between validation and publication could ship different files. The [publish workflow](../../.github/workflows/publish.yml) releases the checked archives from `main` through npm trusted publishing with GitHub Actions OIDC, then checks the registry integrity and tag.

The [release owner](../../RELEASING.md) chooses the package and whether to publish. A rehearsal stops before publication. Release candidates use `next` so ordinary installs keep the stable version on `latest`.
