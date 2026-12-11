---
name: travel-help-spotnana-sync
description: Monthly check that Expensify's Travel help articles still match the Spotnana help center articles they are based on. Finds Spotnana articles whose "Modified on" line changed, compares them with the matching Expensify article section, and opens draft PRs for factual differences. Use when asked to run the Travel docs sync or check Travel help docs against Spotnana.
---

# Travel help docs: Spotnana sync

Expensify Travel is a whitelabeled Spotnana product. Many Expensify Travel help articles are based on Spotnana help center articles. This skill finds Spotnana changes and drafts updates to the matching Expensify articles. A person reviews and merges every PR.

## Source of truth

`docs/Travel-topic-index.md` holds two things:

1. The topic tables. Each row links one Expensify article section (Canonical location) to zero or more Spotnana articles (Spotnana doc(s)), with a Product value and optional *(Medium)* or *(Low)* confidence marker.
2. The "Spotnana article tracking" table. It stores, per Spotnana article ID, the exact "Modified on" text last reviewed and how it was captured (Snapshot: *Live*, *Manual*, or *Stored copy, date*).

Read both before doing anything else. Only fetch Spotnana URLs that appear in the index or on a Spotnana folder page you fetched.

## Rules

- Never use Spotnana's search page, scrapers, curl, or scripts to reach Spotnana. Use WebFetch. If WebFetch refuses a URL, fetch the Spotnana folder page that lists the article, or run a WebSearch restricted to spotnana.freshdesk.com, then fetch the result. If it is still refused, report the article as unreachable.
- Never copy Spotnana text into Expensify articles. Rewrite in Expensify's voice and terminology and follow the existing help-site conventions (read docs/HELP_AUTHORING_GUIDELINES.md, docs/HELPSITE_NAMING_CONVENTIONS.md, and any CLAUDE.md or AGENTS.md before editing).
- Expensify Travel does not support every Spotnana feature. Do not add steps or settings for features the Expensify article does not already cover unless the topic row clearly calls for it.
- Open draft PRs only: create every PR with `gh pr create --draft`. Never mark one ready, never merge, never push to main.
- Base branch: before doing anything, note the branch you started on. Create each sync branch from it and open each PR against it (`--base <starting branch>`), not against the repo's default branch. Normally that is `main`. When the skill is run from a feature branch as a test, the PRs target that feature branch, so they show only the sync changes.
- Commits must be signed the way the repo requires; do not work around signing rules.
- Edit only the Expensify article sections and the tracking table rows that the finding touches.

## Step 1: Read the current "Modified on" line for every tracked article

For each article ID in the tracking table, fetch its URL and extract the line near the top that reads `Created by …, Modified on …`. Record it exactly as shown, with no reformatting and no added year.

Classify each article:

- **Unchanged**: the line is identical to the stored text, the fetch was live, and the stored Snapshot is *Live* or *Manual*.
- **Changed**: the line differs from the stored text and the fetch was live.
- **Unconfirmed**: the fetch result carries a "stored copy" or retrieved_at note (the tool returned a saved copy, not the live page), or the stored Snapshot is *Stored copy*. A saved copy can hide recent edits, so never report these as unchanged. List them for a person to check by hand.
- **Missing or moved**: 404, redirect to a different article, no "Modified on" line, or a title that no longer matches. Flag these for review. Articles are identified by ID, so a changed slug or title alone is not a problem, but record the new title.

## Step 2: Check for new Spotnana articles

Fetch the folder pages below, following pagination (`/page/2?url_locale=en` and so on), and list any article ID that is not in the tracking table. Report them as unmapped candidates. Do not open PRs for them.

Help for Travelers folders: 72000015155, 72000015156, 72000568805, 72000568806, 72000568807, 72000568808, 72000569841, 72000568809, 72000568810, 72000568811, 72000569767, 72000570171, 72000570451, 72000572071

Guides for Administrators folders: 72000568813, 72000566601, 72000568812, 72000568819, 72000568818, 72000570450, 72000568817, 72000568815, 72000570817, 72000568816, 72000568814

Folder URL format: `https://spotnana.freshdesk.com/en/support/solutions/folders/<folder id>`

## Step 3: Review each changed article against the Expensify section

The index stores dates, not old text, so there is no diff of what changed on Spotnana's side. Instead, for each topic row that lists a Changed article:

1. Read the full current Spotnana article.
2. Open the Expensify article from the row's Canonical location (map `help.expensify.com/articles/travel/...` to `docs/articles/travel/....md` and use the `#anchor` to find the section).
3. Compare them for factual differences that affect Expensify users: steps, menu and field names that appear in the Travel product, settings and their effects, limits, eligibility, and fees.
4. Ignore differences in wording, structure, screenshots, and anything Expensify-specific (workspace setup, Expensify Card, Consolidated Travel Billing, how bookings become expenses).

Row handling:

- **Spotnana doc(s) = None**: skip.
- **Unmarked or *(Medium)***: draft the edit. For *(Medium)* rows, say in the PR that the mapping needs a human check.
- **Low**: do not open a PR. List the row and what changed in the report.
- Topics with several Spotnana articles: review each Changed one, and compare the whole row together.

If a difference is real but you are not sure it applies to Expensify Travel, do not edit. Put it in the PR description as a question.

## Step 4: Open draft PRs

One draft PR per folder under `docs/articles/travel/` that has at least one article to change. Group by the folder of the Expensify article file, taken from the row's Canonical location (`help.expensify.com/articles/travel/<folder>/...` is `docs/articles/travel/<folder>/...md`). Do not group by the section headings in the index; they do not match the folders (for example, Central Billing is in `company-setup`, not in a payments folder). The folders are: `booking-travel`, `company-setup`, `consolidated-travel-billing`, `event-management`, `getting-started`, `managing-trips`, `travel-analytics`, and `travel-policy`. Files in `getting-started/setting-up-your-profile` belong to the `getting-started` PR. Folders with nothing to change get no PR. Use the repo's PR template. Then:

- Branch name: `travel-spotnana-sync-<YYYY-MM>-<folder>`, for example `travel-spotnana-sync-2026-12-company-setup`.
- Title: `[Travel help] Align <folder> articles with Spotnana changes`
- Body must include a summary line (how many articles changed in this folder), then one subsection per Expensify article edited, each with: the topic row, each Spotnana article ID with link, the stored and current "Modified on" text, the factual differences found, what you edited, and what you did not edit and why. End with a reviewer checklist (verify in the Travel product, confirm terminology, confirm the feature is supported in Expensify Travel, confirm any *(Medium)* mappings).
- Keep edits to different articles in separate commits within the PR, so a reviewer can drop one article without losing the rest.
- In the same PR, update the tracking table rows for the Spotnana articles reviewed for that folder: set Modified on to the current text and Snapshot to *Live*. The table only updates when the PR is merged, so if a PR is closed instead, the next run flags those articles again. If one article in the PR is dropped during review, the reviewer should also revert its tracking row.
- A Spotnana article can be used by articles in more than one folder. Put its tracking row update in the PR for the first folder (in the order listed above) that uses it, and mention it in the later PRs as already covered.
- If a folder has Changed articles that need no Expensify edit, include their tracking row updates in that folder's PR when it has other edits. If no folder PR is needed for them, put them in a single "tracking only" draft PR.
- Do not touch tracking rows for Unconfirmed or Missing articles.

## Step 5: Report

End with a short report:

- Counts: Unchanged, Changed, Unconfirmed, Missing or moved, New unmapped.
- A table of PRs opened (folder, articles edited, Spotnana IDs, PR link).
- Low-confidence rows with changes (no PR).
- Unconfirmed articles that need a manual check, with the stored text and what the tool returned.
- Missing or moved articles and new unmapped articles.

If more than half the articles come back Unconfirmed, say so first and do not open any PRs. The baseline is not usable until a person re-checks those articles.

Exception: if the person running the skill explicitly says to treat *Stored copy* baselines as valid for this run, compare the live "Modified on" line with the stored text for those rows too, and classify a difference as Changed. This is useful for a first sync, where the stored dates may be weeks old. In that case, say in every PR description that the baseline was a stored copy and give its date, so the reviewer knows the article may have changed before the date shown. Only do this for rows where the current fetch is live. If the current fetch is also a saved copy, the row stays Unconfirmed.
