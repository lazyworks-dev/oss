# GitHub Issues

Track specs and work in [lazyworks-dev/oss](https://github.com/lazyworks-dev/oss/issues). Follow [GitHub delivery](../../CONTRIBUTING.md#github-delivery) for account selection. Before filing, verify `gh repo view --json nameWithOwner` matches this repository.

**PRs as a request surface: no.**

- Publish a ticket with `gh issue create --title "…" --body-file <path>`.
- Fetch it with `gh issue view <n> --json number,title,body,labels,author,createdAt,comments`. If the number identifies a PR, leave it out of issue triage.
- Find candidates with `gh issue list --state open`. Filter by [triage label](triage-labels.md) and change labels with `gh issue edit`.
- Post the resolution with `gh issue comment` before closing with `gh issue close`. Check the state first.

## Wayfinder

Keep the map in one `wayfinder:map` issue. Link tickets as sub-issues and label each by type (`wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling` or `wayfinder:task`). Use `--parent` and `--blocked-by` on creation.

Read sub-issues in map order with `gh api --paginate 'repos/{owner}/{repo}/issues/<map>/sub_issues'`. Take the first open, unassigned ticket with `issue_dependencies_summary.blocked_by == 0`. Claim it with `gh issue edit <n> --add-assignee @me` before other writes. After resolution, link the answer under **Decisions so far** on the map.

If native relationships are unavailable, use a task list on the map and put `Part of #<map>` and `Blocked by: #<n>` on the child. Check each blocker’s state.
