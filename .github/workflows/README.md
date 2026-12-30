# [New Expensify](https://new.expensify.com) GitHub Workflows

## Important tip for creating GitHub Workflows
All inputs and outputs to GitHub Actions and any data passed between jobs or workflows is JSON-encoded (AKA, strings). Keep this in mind whenever writing GitHub workflows – you may need to JSON-decode variables to access them accurately. Here's an example of a common way to misuse GitHub Actions data:

```yaml
name: CI
on: pull_request
jobs:
  validate:
    runs-on: blacksmith-2vcpu-ubuntu-2404
    steps:
      - id: myTrueAction
        uses: Expensify/my-action-outputs-true@main

      - id: myFalseAction
        uses: Expensify/my-action-outputs-false@main

      # This correctly outputs `true`, but it's a string
      - run: echo ${{ steps.myTrueAction.outputs.isTrue }}

      # This correctly outputs `false`, but it's a string
      - run: echo ${{ steps.myFalseAction.outputs.isFalse }}

      # This correctly outputs `true`, and it's a boolean
      - run: echo ${{ true == true }}

      # This correctly outputs `false`, and it's a boolean.
      - run: echo ${{ true == false }}

      # Watch out! This seems like it should be true, but it's false!
      # What we have here is `'false' || true`, and since the first half is a string the expression resolves to 'false'
      - run: echo ${{ steps.myFalseAction.outputs.isFalse || github.actor == 'roryabraham' }}
```

We've found that the best way to avoid this pitfall is to always wrap any reference to the output of an action in a call to `fromJSON`. This should force it to resolve to the expected type.

**Note:** Action inputs and outputs aren't the only thing that's JSON-encoded! Any data passed between jobs via a `needs` parameter is also JSON-encoded!

## Fast fetch
Due to the large, ever-growing history of this repo, do not do any full-fetches of the repo:

```yaml
# Bad
- uses: useblacksmith/checkout@c9796daa2a4bdebdab5bd16be2c09a70cd4e1121 # v1
  with:
    fetch-depth: 0

# Good
- uses: useblacksmith/checkout@c9796daa2a4bdebdab5bd16be2c09a70cd4e1121 # v1
```

```sh
# Bad
git fetch origin # This will fetch all history of all branches and tags
git fetch origin main # This will fetch the full history of the main branch, plus all tags

# Good
git -c core.alternateRefsCommand=true fetch origin main --no-tags --depth=1 # This will just fetch the latest commit from main
git -c core.alternateRefsCommand=true fetch origin tag 1.0.0-0 --no-tags --depth=1 # This will fetch the latest commit from the 1.0.0-0 tag and create a local tag to match
git fetch origin tag 1.0.1-0 --no-tags --shallow-exclude=1.0.0-0 # This will fetch all commits from the 1.0.1-0 tag, except for those that are reachable from the 1.0.0-0 tag.
```

`useblacksmith/checkout` borrows git objects from a full mirror of the repo on the runner. Without `core.alternateRefsCommand=true`, a later fetch first reads every ref of that mirror, which takes 15 seconds or more. The setting replaces the command that lists those refs with one that lists nothing. The fetched commits are the same.

Use it for every fetch with `--depth=1`; `tests/tooling/blacksmithCheckoutFetch.test.ts` checks that. A fetch that gets more history can need the mirror's refs, because they let git skip what the mirror already has. With `--shallow-exclude` it depends on how far back the excluded tag is. `cherryPick.yml` uses the setting to go back one patch version, but not to go back to a minor release (`x.y.0-0`): for a production cherry-pick, git would download about 900,000 objects instead of about 50.

## Selective test runs

On pull requests, Jest (`test.yml`) and Reassure (`reassurePerformanceTests.yml`) run only the tests that import a changed file, directly or through other files. Pushes to `main` and deploys run every test.

- Jest picks the tests with `--changedSince=HEAD^1`, the base the PR merges into.
- A change to a file every test loads without importing it (dependencies, Jest and Babel config, setup files, mocks) runs every test. Those paths are in `.github/fullTestRunPaths.yml`.
- Tests that use `fs` or `child_process` always run on PRs, because Jest can't trace the files they read or run.

If you add a file every test loads without importing it, add it to `.github/fullTestRunPaths.yml`.

## Which checkout action to use

- **Linux jobs:** use `useblacksmith/checkout`. Blacksmith's Linux runners grant a sticky disk in ~0.3s, so its persistent "git-mirror" cache makes the clone much faster.
- **macOS jobs:** use upstream `actions/checkout`. Blacksmith's macOS runners have no sticky-disk agent, so the mirror cache can never work there - `useblacksmith/checkout` blocks ~75s on a gRPC probe to `192.168.127.1` before timing out and falling back to a plain clone anyway.

`runs-on` is static per job, so pick the action per job rather than detecting the runner at runtime.

## Security Rules 🔐
1. Do **not** use `pull_request_target` trigger unless an external fork needs access to secrets, or a _write_ `GITHUB_TOKEN`.
1. Do **not ever** write a `pull_request_target` trigger with an explicit PR checkout, e.g. using `useblacksmith/checkout@c9796daa2a4bdebdab5bd16be2c09a70cd4e1121`. This is [discussed further here](https://securitylab.github.com/research/github-actions-preventing-pwn-requests)
1. **Do use** the `pull_request` trigger as it does not send internal secrets and only grants a _read_ `GITHUB_TOKEN`.
1. `.github/workflows/actions.lock` pins every action our workflows use to a commit, including the actions inside composite actions, so a `uses:` line can name a tag like `actions/github-script@v8.0.0` and the code behind it still can't change. When you add or change a `uses:` line, run `gh actions-lock` and commit the updated lockfile. You can install it with `gh extension install github/gh-actions-lock`.
1. When creating secrets, use tightly scoped secrets that only allow access to that specific action's requirement
1. Review all modifications to our workflows with extra scrutiny, it is important to get it correct the first time.
1. Test workflow changes in your own public fork, for example: https://github.com/Andrew-Test-Org/Public-Test-Repo
1. Only trusted users will be allowed write access to the repository, however, it's good to add logic checks in actions to prevent human error.
1. Do not add repo secrets to the environment at the workflow or job level. Only add them to the environment at the step level.

## Further Reading 📖
1. https://securitylab.github.com/research/github-actions-preventing-pwn-requests
1. https://stackoverflow.com/a/62143130/1858217

## Secrets
The GitHub workflows require a large list of secrets to deploy, notify and test the code:
1. `SLACK_WEBHOOK` - Sends Slack notifications via Slack WebHook https://expensify.slack.com/services/B01AX48D7MM
1. `SLACK_RETEST_USER_TOKEN` - Read-only Slack user token with `channels:history` access to `#deployer` and `#retests`, used to link automated retest requests to their Cherry Pick Request threads
1. `OS_BOTIFY_TOKEN` - Personal access token for @OSBotify user in GitHub
1. `CLA_BOTIFY_TOKEN` - Personal access token for @CLABotify user in GitHub
1. `CSC_LINK` - Required to be set for desktop code signing: https://www.electron.build/code-signing.html#travis-appveyor-and-other-ci-servers
1. `CSC_KEY_PASSWORD` - Required to be set for desktop code signing: https://www.electron.build/code-signing.html#travis-appveyor-and-other-ci-servers
1. `APPLE_ID` - Required for notarizing desktop code in `desktop/notarize.js`
1. `APPLE_TEAM_ID` - Required for notarizing desktop code in `desktop/notarize.js`
1. `APPLE_ID_PASSWORD` - Required for notarizing desktop code in `desktop/notarize.js`
1. `CLOUDFLARE_TOKEN` - Purges the help-site Cloudflare cache
1. `APPLE_CONTACT_EMAIL` - Email used for contact between Expensify and Apple for https://appstoreconnect.apple.com/
1. `APPLE_CONTACT_PHONE` - Phone number used for contact between Expensify and Apple for https://appstoreconnect.apple.com/
1. `APPLE_DEMO_EMAIL` - Demo account email used for https://appstoreconnect.apple.com/
1. `APPLE_DEMO_PASSWORD` - Demo account password used for https://appstoreconnect.apple.com/
1. `BROWSERSTACK` - Used to access Browserstack's API

We use 1Password for many secrets and in general use two different actions from 1Password to fetch secrets:

1. `1password/install-cli-action` - This action is used to install 1Password cli `op` and is used to grab **files** using the `op read` command.
1. `1password/load-secrets-action` - This action is used to fetch **strings** from 1Password.

### Important note about Secrets
Secrets are available by default in most workflows. The exception to the rule is callable workflows. If a workflow is triggered by the `workflow_call` event, it will only have access to repo secrets if the workflow that called it passed in the secrets explicitly (for example, using `secrets: inherit`).

Furthermore, secrets are not accessible in actions. If you need to access a secret in an action, _you must declare it as an input and pass it in_. GitHub _should_ still obfuscate the value of the secret in workflow run logs.

## Actions

All these _workflows_ are comprised of atomic _actions_. Most of the time, we can use pre-made and independently maintained actions to create powerful workflows that meet our needs. However, when we want to do something very specific or have a more complex or robust action in mind, we can create our own _actions_.

All our actions are stored in the neighboring directory [`.github/actions`](https://github.com/Expensify/App/tree/main/.github/actions). There are two kinds of actions, [composite actions](https://docs.github.com/en/actions/creating-actions/creating-a-composite-action), and [JavaScript actions](https://docs.github.com/en/actions/creating-actions/creating-a-javascript-action).

All actions must have an "action metadata file" called `action.yml`. This describes the action, gives it a name, and defines its inputs and outputs. For composite actions, it also includes the run steps.

JavaScript actions are modules comprised of three parts:

1. An [action metadata file](https://docs.github.com/en/free-pro-team@latest/actions/creating-actions/creating-a-javascript-action#creating-an-action-metadata-file) called `action.yml`.
1. A Node.js script, whose name matches the module. This is where you can implement the custom logic for your action.
1. A compiled file called index.js. This is a compiled output of the file from (2) and should _NEVER_ be directly modified.

### Why do actions need to be compiled?

From the [GitHub Actions documentation](https://docs.github.com/en/free-pro-team@latest/actions/creating-actions/creating-a-javascript-action#commit-tag-and-push-your-action-to-github):

> GitHub downloads each action run in a workflow during runtime and executes it as a complete package of code before you can use workflow commands like run to interact with the runner machine. This means you must include any package dependencies required to run the JavaScript code. You'll need to check in the toolkit core and github packages to your action's repository.

If you make any changes to an action's implementation, you must always recompile it in order for the changes to take effect. The action metadata file should use the compiled node.js executable script (`index.js`), _not_ the source file.

### How are actions compiled?

In order to bundle actions with their dependencies into a single Node.js executable script, we use [`esbuild`](https://esbuild.github.io/). In order to make this easier, we've added an `npm` script to `package.json`, so you can just run `npm run gh-actions-build`, which runs `.github/scripts/buildActions.ts` via `bun`. If you create a new action, drop its TypeScript source in `.github/actions/javascript/<actionName>/<actionName>.ts` — `buildActions.ts` discovers every such file automatically. Also, be sure that you always run `npm install` before recompiling if you added new dependencies, or they won't be included in the bundled executable. :)

The compiled `index.js` files are real [ECMAScript modules](https://nodejs.org/api/esm.html) (see the `"type": "module"` in [`.github/actions/javascript/package.json`](../actions/javascript/package.json)), not CommonJS. In practice this only matters if you're writing a new action from scratch:

- `@actions/core`, `@actions/github`, and the `@octokit/*` plugin chain are ESM-only as of the major versions this repo uses, so importing them "just works" the same as any other dependency.
- If an action needs its own CLI entry-point guard (i.e. code that should only run when the file is executed directly, not when it's imported elsewhere, like from a test), use `import.meta.main` (Node 24+) instead of `require.main === module`:
  ```ts
  if (import.meta.main) {
      run();
  }
  ```
- Avoid giving a file both an entry guard *and* letting it be imported by another bundled entry point (e.g. a test helper imported by both an action and its unit test) — esbuild flattens every bundled file into one shared module scope, so if two guarded files end up in the same bundle, both guards fire. If a file needs to be both a library (importable, no side effects) and a script (runnable directly), split it into a guard-free library file plus a separate, unconditionally-executing `*-cli.ts`/`*-cli.mts` entry point that only the CLI ever imports (see `scripts/compressSvg.mts` / `scripts/compressSvg-cli.mts` and `scripts/bumpVersion.ts` / `scripts/bumpVersion-cli.ts` for examples of this pattern).

**Note:** If you have a Windows machine, the compiled output will be different than on a Unix machine, which will cause test failures in your PR. So you'll need to run the compilation script on a Mac or Linux machine instead, using whatever means suits you (i.e: another physical device, Docker container, EC2 instance, etc...)

### Important tips about creating GitHub Actions

- When calling your GitHub Action from one of our workflows, use `$/` followed by the action's path from the root of this repo, like so:
  ```yaml
  - name: Generate Version
    uses: $/.github/actions/javascript/bumpVersion
  ```
  A `$/` action always runs from the workflow's own commit, even when the job checks out another ref, and `actions.lock` covers the actions it uses. It runs from a separate copy of the repo with no `node_modules`, so bundle every package it imports, and check out the repo first if the action reads files from it.

- You can't use any dynamic values or environment variables in a `uses` statement
- In general, it is a best practice to minimize any side-effects of each action. Using atomic ("dumb") actions that have a clear and simple purpose will promote reuse and make it easier to understand the workflows that use them.
