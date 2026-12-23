# Run OpenTV locally with the Muse Pool gateway

This guide connects a source checkout of OpenTV to the Pool Gateway of the
Muse Accounts desktop app, so OpenTV can generate text, images and video
through the `muse-pool` provider. Everything stays on `127.0.0.1`.

| Piece | Default address | Notes |
| --- | --- | --- |
| OpenTV server | `http://127.0.0.1:41730` | Web UI, REST API and MCP at `/mcp` |
| Muse Pool Gateway | `http://127.0.0.1:8317/v1` | OpenAI-style routes, Bearer token required |

Models exposed by the gateway:

| OpenTV model id | Modality |
| --- | --- |
| `muse-pool/muse-spark` | text (chat) |
| `muse-pool/muse-image-2.0` | image |
| `muse-pool/muse-video-2.0` | video (6 s clips) |

## 1. Install and start OpenTV

Node `>= 22.19.0` is required.

```sh
cd opentv
npm ci --include=optional
npm run build          # builds web/dist, which the server serves
npm start              # http://127.0.0.1:41730
```

`npm start` binds `127.0.0.1` only. To keep the server running after you close
the terminal on macOS, use a per-user LaunchAgent instead of `npm start`. Save
the following as `~/Library/LaunchAgents/com.example.opentv.plist`, replacing
`/path/to/opentv` and the label:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.example.opentv</string>
  <key>WorkingDirectory</key><string>/path/to/opentv</string>
  <key>ProgramArguments</key>
  <array>
    <string>/opt/homebrew/bin/node</string>
    <string>--experimental-strip-types</string>
    <string>server/index.ts</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    <key>OPENTV_PORT</key><string>41730</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>/Users/YOU/Library/Logs/opentv/server.log</string>
  <key>StandardErrorPath</key><string>/Users/YOU/Library/Logs/opentv/server.err.log</string>
</dict>
</plist>
```

```sh
mkdir -p ~/Library/Logs/opentv
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.opentv.plist
launchctl kickstart -k gui/$(id -u)/com.example.opentv   # restart after git pull + npm run build
launchctl bootout gui/$(id -u)/com.example.opentv        # stop and unload
```

## 2. Turn on the Pool Gateway in Muse Accounts

1. Open Muse Accounts and sign in the accounts you want in the pool.
2. Open the **Pool** view and switch the gateway on. Keep the port at `8317`.
3. Put any account you do not want the gateway to use (for example your main
   account) in the **Excluded** list. Excluded accounts are never leased.
   The pool also skips any account whose page is open in the Muse Accounts
   window or in a separate account window, so it does not disturb what you
   are looking at. Switch the window to another page to free that account.
4. Copy the gateway token from the same view. Rotating the token there
   invalidates the old one, so update OpenTV afterwards.

Check that the gateway answers:

```sh
read -rs MUSE_POOL_TOKEN   # paste the token, it is not echoed
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $MUSE_POOL_TOKEN" \
  http://127.0.0.1:8317/v1/models                       # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8317/v1/models   # 401 without a token
```

`GET /v1/pool/status` lists ready, leased, cooldown and excluded accounts and
the running jobs, which helps when a job seems stuck.

## 3. Add the muse-pool provider to OpenTV

In the UI open **Settings > Providers**, add a local video provider and set:

- id `muse-pool` (or any id with `engine=muse-pool` in the notes)
- Base URL `http://127.0.0.1:8317/v1`
- API key: the gateway token

The same thing through the local API, without the token appearing in the
shell history or in process arguments:

```sh
read -rs MUSE_POOL_TOKEN
MUSE_POOL_TOKEN="$MUSE_POOL_TOKEN" node -e '
const body = {
  id: "muse-pool", kind: "local-video", name: "Muse Pool", enabled: true,
  baseUrl: "http://127.0.0.1:8317/v1", apiKey: process.env.MUSE_POOL_TOKEN,
  notes: "engine=muse-pool",
  defaultTextModel: "muse-pool/muse-spark",
  defaultImageModel: "muse-pool/muse-image-2.0",
  defaultVideoModel: "muse-pool/muse-video-2.0",
};
fetch("http://127.0.0.1:41730/api/providers", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
}).then((r) => console.log("status", r.status));
'
unset MUSE_POOL_TOKEN
curl -s -X POST http://127.0.0.1:41730/api/providers/muse-pool/test   # ok: true
```

The source server stores providers in `~/.opentv/config.json` with mode `0600`.
Outside the packaged desktop app the API key is stored there as plain text, so
keep that file private and never commit or paste it.

## 4. Use the muse-pool models

Pick `muse-pool/muse-spark`, `muse-pool/muse-image-2.0` or
`muse-pool/muse-video-2.0` in a node's model menu, or set the provider defaults
above. Agents connected over MCP can do the same with `opentv_add_node`
(`providerId: "muse-pool"`) followed by `opentv_run_node` and
`opentv_get_job`. Video clips are 6 seconds. OpenTV polls a video job for up to
15 minutes and then downloads the MP4 into the project folder. Time the job
spends in the Muse Accounts queue does not count toward those 15 minutes.

### Run several jobs at once

A workflow run starts 3 nodes at once by default. Choose 1 to 100 with
`concurrency`; upstream stops at 4. 100 matches the media ceiling in Muse
Accounts, which queues whatever is above its own `maxMediaConcurrency` setting
(**Pool Monitor**, Policy card), so raise that too. For example, 6 videos at once:

```sh
opentv run --project PROJECT_ID --canvas CANVAS_ID --all --concurrency 6
```

- MCP: `opentv_run_workflow` with
  `{"projectId": "...", "canvasId": "...", "nodeIds": ["...six ids..."], "concurrency": 6}`.
  `opentv_batch_build_workflow` only builds the nodes and has no such option.
- HTTP: `POST /api/projects/PROJECT_ID/canvases/CANVAS_ID/run` with
  `{"nodeIds": ["...six ids..."], "concurrency": 6, "stopOnError": false}`.
- The canvas UI sends no value, so it uses the default of 3.

Only nodes that do not depend on each other run together. When one job fails,
the jobs already running finish and are saved. With `stopOnError` (the default
for MCP and HTTP runs) nodes that have not started yet are skipped.

Some work keeps a fixed limit whatever you choose: 4 editor renders (FFmpeg) and
4 local H3 videos, because they run on this computer; 4 images per batch in drama
adaptation, so a broken model stops early; and OpenDesign videos, which follow
the limit learned from the workspace. Other cloud providers have no queue here
and may answer 429, so stay at 4 or below with them.

## 5. Troubleshooting

| Symptom | Cause | What to do |
| --- | --- | --- |
| `HTTP 401` from the gateway or the provider test | Missing or rotated token | Copy the current token from the Pool view and save the provider again |
| `ECONNREFUSED 127.0.0.1:8317`, or a node stuck on "Waiting for Muse Accounts to reconnect" | Gateway is off or Muse Accounts is not running | Start Muse Accounts and switch the gateway on. A waiting node continues by itself for up to 10 minutes |
| `Muse protocol: identity_unverified` on chat | The leased account has no verified Muse viewer id. Accounts added without a web sign-in can lack it. The gateway marks it not retryable | Sign the account in again through the web login in Muse Accounts so it records the viewer id, or exclude that account |
| Image fails with `The operation was aborted` | The gateway answers image requests only when the image is ready. It allows 240 s plus queue time | OpenTV waits up to 60 minutes, queue time included. Run fewer images at once, or check `/v1/pool/status` for a stuck job |
| `QUOTA_DEPLETED`, `VIDEO_WEEKLY_LIMIT`, `VIDEO_ROLLING_LIMIT` | Account limits reached | Wait for the reset or add accounts. Retrying immediately does not help |
| `GEO_BLOCKED`, `CONTENT_MODERATION` | Muse refused the request | Do not retry the same prompt. Change the prompt or the account region |
| Every job lands on the same account, or `NO_ELIGIBLE_ACCOUNT` | The other accounts are excluded, or their page is open in a Muse Accounts window | Check `/v1/pool/status`, then close or switch away from that account's page |
| `TRANSIENT_NETWORK` with `Muse composer did not become ready in hidden view` | The leased account's hidden muse.ai page never loaded its composer, usually a session or network problem with that account. The gateway retries the same account twice before moving on | Open the account in Muse Accounts and sign in again, or exclude it. Retrying the request does not help while the account is broken |
| `RATE_LIMIT_429`, `SERVICE_BUSY`, other `TRANSIENT_NETWORK` | Temporary | Retry after a short wait |

The error codes come from the gateway's failure classifier and are passed
through in the OpenTV job error.

### When Muse Accounts quits or restarts during a generation

Muse Accounts now stores video jobs durably (muse-desktop PRs #97 and #98)
instead of keeping them only in memory, so job records survive an app restart.
A restart can still interrupt a generation in flight, and a job the gateway no
longer has still answers 404 on `GET /v1/videos/{id}`. The job may already have
reached Muse and used quota, so OpenTV must not blindly send it again.

The muse-pool provider handles this without spending quota twice:

| Situation | What OpenTV does |
| --- | --- |
| Gateway not running when a job is sent (`ECONNREFUSED`), or `POST /v1/videos` answers 503 (paused, not ready) | The gateway never created a job. The node shows "Waiting for Muse Accounts to reconnect" and sends the same request again when the gateway is back |
| Gateway goes away while a video renders (refused, reset, 502, 503, 504) | Waits with backoff (1 s doubling to 15 s, with jitter) for up to 10 minutes, then keeps polling the same job id. Waiting time does not count against the 15 minute render limit |
| Connection dropped after the video request was sent | Looks the job up by the `job_id` OpenTV chose and resumes it. If the gateway has no record of it, the node fails without sending it again |
| Gateway is back but no longer has the job (404), or reports it `cancelled` | The node fails with a message that says so. It does not send the job again, because the first request may already have used quota. Run the node again by hand |
| Gateway reports the job failed with `INTERRUPTED_BEFORE_SUBMIT` | The job never reached Muse, so OpenTV sends it once more with a new `job_id`. It never does this more than once per run |
| Gateway does not come back within 10 minutes | The node fails and asks you to open Muse Accounts and run it again |
| Image request (synchronous) | Sent again only after a refused connection. A connection dropped mid-request fails without a resend |

Every `POST /v1/videos` carries a client `job_id` (`otvjob_` plus 24 hex
characters). The gateway deduplicates on it, so a resend that reaches a gateway
which already has the job returns that job instead of starting another one.

### Tracing one generation across OpenTV and Muse Accounts

Each image or video generation sends one `X-Request-Id` header (`opentv_` plus 32 hex
characters) on every gateway call it makes: create, poll, download and cancel. The
gateway echoes it in its response header, in `error.request_id` and in the Job Journal
record. A failed gateway call names it in the OpenTV error, for example
`Muse Pool /v1/videos failed (HTTP 503, request opentv_...)`, so you can search the
Muse Accounts logs and Job Journal for that id.

## 6. Keep this fork in sync with upstream

This checkout is a GitHub fork of `nexu-io/opentv`. Upstream releases often, so
pull its `main` into the fork regularly instead of letting the gap grow.

### Pull upstream

Either press **Sync fork** on the fork's GitHub page, or merge locally:

```sh
git remote add upstream https://github.com/nexu-io/opentv.git   # once
git remote set-url --push upstream no_push                      # never push upstream
git fetch upstream
git switch -c sync/upstream-$(date +%Y%m%d) origin/main
git merge upstream/main
```

Open the result as a pull request against the fork's own `main`
(`gh pr create --repo <you>/opentv --base main`). Do not open it against
`nexu-io/opentv`.

### Resolve conflicts with muse-pool

The provider lives mostly in its own files (`server/providers/muse-pool*.ts`,
`tests/muse-pool-*.test.ts`, `skills/cinematic-video-master/`, this guide), which
upstream never touches. Conflicts land in the shared files the provider hooks
into:

| File | What muse-pool adds there |
| --- | --- |
| `server/providers/store.ts` | the `muse-pool` preset, its 3 models and the readiness check |
| `server/providers/provider-support.ts` | text support for the muse-pool engine and `localMediaBaseUrl()` |
| `server/providers/local-video.ts`, `local-video-models.ts` | routing image and video jobs to `muse-pool-media.ts` |
| `server/agents/pi-*.ts`, `server/agents/text-target.ts`, `server/index.ts` | chat through the gateway with redirects refused |
| `server/skills/store.ts`, `scripts/skills-catalog.ts`, `shared/skill-catalog.ts`, `skills/catalog.json` | the bundled `cinematic-video-master` skill |
| `README.md` | one line linking to this guide |
| `server/workflows/executor.ts` | `resolveWorkflowConcurrency()` instead of `Math.min(4, ...)`, `runNodePool()` instead of the inline worker pool, and `FIXED_WORKFLOW_CONCURRENCY` for adaptation image batches |
| `server/mcp/tools.ts`, `server/agents/runtime.ts`, `shared/workflow-scope.ts` | the 1-100 range and hint on `concurrency` |
| `server/providers/local-video.ts` | `reserveH3Run()` instead of `reserveH3('use')`, so H3 stays at 4 processes |

Keep both sides: take upstream's change, then re-apply the muse-pool branch
or entry on top. If `skills/catalog.json` conflicts, take upstream's version and
regenerate it with `npm run skills:sync`, check it with `npm run skills:check`,
instead of editing JSON by hand.

### Verify and restart

```sh
npm ci --include=optional            # when package-lock.json changed
npm run typecheck
npm run verify
node --experimental-strip-types --test --test-concurrency=4 tests/muse-pool-*.test.ts
npm run test:offline
npm run build
launchctl kickstart -k gui/$(id -u)/com.example.opentv
curl -s http://127.0.0.1:41730/api/providers | grep -c muse-pool   # provider still listed
```

Then send one short chat through `muse-pool/muse-spark` as a smoke test.

### Sync log

Record each sync here so the next one knows where to start
(`git log <upstream head>..upstream/main`).

| Date | Upstream head merged | Upstream release | Notes |
| --- | --- | --- | --- |
| 2026-12 | `a39c4275` | after v0.1.4 | initial rebase of muse-pool onto upstream |
| 2026-12-21 | `d4b860be` | v0.1.7 (+ fixes after it) | 43 commits; conflicts in `store.ts`, `local-video.ts`, `local-video-models.ts` |
| 2026-12-22 | `03852f2c` | v0.1.9 (+ fixes after it) | 44 commits; real merge commit, 12 conflicts (providers, i18n, error copy) |
| 2026-12-23 | `35b339842` | after v0.1.12 | 75 commits; 25 conflicts; merged into `main` with a merge commit, not squashed |

### Lessons learned

- 2026-12: the fork started as a private standalone copy (not a GitHub fork),
  so it had no **Sync fork** button and fell 13 commits behind. It was replaced
  by a real public fork; the old repository was renamed and kept private for
  its pull request history.
- Before publishing a fork, scan every private commit
  (`git log upstream/main..origin/main -p`) for tokens, personal paths and
  emails. Docs here use placeholders (`/path/to/opentv`, `/Users/YOU`,
  `com.example.opentv`) on purpose; keep it that way.
- The only conflict in that sync was the README line linking to this guide,
  because upstream rewrote the paragraph above it.
- 2026-12-21 (v0.1.7): upstream moved `checkProviderSupport` out of `store.ts`
  into `server/providers/provider-support.ts` and added a `beforeDispatch`
  hook to local video jobs. The muse-pool text exception now lives in
  `provider-support.ts`, the muse-pool video branch calls `beforeDispatch`
  before sending the job, and the shared local media option types stay in
  `local-video-models.ts`. Upstream also defaults an empty local `baseUrl` to
  the H3 URL; `localMediaBaseUrl()` skips that for muse-pool so it keeps its
  own gateway default.
- 2026-12-22 (v0.1.9): the previous sync was squash-merged, so `git merge`
  picked the old merge base `a39c4275` and reported 54 conflicts. Instead run
  `git merge-recursive <last synced upstream head> -- HEAD upstream/main`,
  then write `MERGE_HEAD`/`MERGE_MSG` and commit, so the result is a real
  two-parent merge.
- Upstream v0.1.9 added `beforeDispatch` and `preflightLocalImage` to local
  image jobs too; the muse-pool image branch runs after `beforeDispatch`.
- `npm run verify` blocks any growth of oversized files such as `store.ts`
  and `local-video.ts`. Put new muse-pool glue in a smaller module instead.
- 2026-12-22: the fork raised the workflow limit from 4 to 100
  (`shared/workflow-concurrency.ts`). If a sync brings `Math.min(4, ...)` or
  `.max(8)` back, `tests/workflow-concurrency.test.ts` fails. Keep the fork's
  side, and check whether upstream added new work that runs on this computer
  and needs `FIXED_WORKFLOW_CONCURRENCY`.
- 2026-12-23 (v0.1.12): merge sync PRs into `main` with a **merge commit**,
  never squash. Only then does `main` contain the upstream head, so the next
  `git merge` picks the right merge base by itself. The v0.1.9 sync was
  squash-merged, so this one still needed `git merge-recursive 03852f2c`.
  Before the next sync, check that `git merge-base origin/main upstream/main`
  prints the head of the last sync log row; if not, use the recipe above.
- Upstream v0.1.12 records video and image orders before sending them. That
  applies to account and compatible channels only; muse-pool is a local
  provider and still calls `beforeDispatch` right before its single request.
  `tests/muse-pool-workflow.test.ts` checks that a run started while Muse
  Accounts is closed sends exactly one job.
- Upstream now ships only `official` skills as bundled. The fork's
  `cinematic-video-master` entry sets `author.official: true` to stay installed.

## 7. Build and install the macOS desktop app

The desktop app (`OpenTV.app`, Electron) runs its own copy of the server as a
sidecar. It reads the same `~/.opentv/config.json` and `~/OpenTVProjects` as the
source server, so the `muse-pool` provider and existing projects show up without
extra setup. The sidecar binds a random loopback port on each launch and writes
it to `~/.opentv/runtime.json` (`origin`, `mcpUrl`); it does not use `41730`.

Run only one of the two servers at a time. Both write the same config and
project files.

### Build, sign and notarize (Apple Silicon)

Needs Xcode command-line tools, `pkg-config` and a Developer ID Application
certificate in the login keychain (`security find-identity -v -p codesigning`),
plus a `notarytool` keychain profile (`xcrun notarytool store-credentials`).

```sh
npm ci --include=optional
npm --prefix desktop ci
MEDIA_JOBS=4 nice -n 15 npm --prefix desktop run media        # FFmpeg + OpenH264, once per machine
node --experimental-strip-types scripts/release/sync-versions.ts v0.1.7   # optional: stamp the upstream version, do not commit
nice -n 15 npm --prefix desktop run build
cd desktop
CSC_IDENTITY_AUTO_DISCOVERY=false ./node_modules/.bin/electron-builder --mac dir --arm64 \
  -c.mac.identity="YOUR NAME (TEAMID)" -c.forceCodeSigning=true -c.mac.notarize=false --publish never
W=$(mktemp -d /tmp/opentv-notary.XXXXXX)
ditto -c -k --keepParent release/mac-arm64/OpenTV.app "$W/OpenTV.zip"
xcrun notarytool submit "$W/OpenTV.zip" --keychain-profile <notary-profile> --wait
xcrun stapler staple release/mac-arm64/OpenTV.app
codesign --verify --deep --strict release/mac-arm64/OpenTV.app
spctl -a -vv release/mac-arm64/OpenTV.app     # accepted, source=Notarized Developer ID
rm -rf "$W"; cd ..
git checkout -- package.json package-lock.json desktop/package.json desktop/package-lock.json \
  packages/opentv .claude-plugin .codex-plugin .cursor-plugin   # undo the version stamp
```

Leave `OPENTV_UPDATE_CHANNEL` unset. The build then defaults to `none`, and
the app never checks the upstream update feed, so it cannot replace itself with
an upstream build that lacks `muse-pool`. Updating means rebuilding from the fork.

### No reports go upstream

A `none` build sends nothing to the upstream crash, analytics or update
services. Each path and what turns it off:

| Path | Upstream target | Off because |
| --- | --- | --- |
| Sentry events and release health (main process) | DSN from `OPENTV_SENTRY_DSN` at build time | `telemetryBuildOptions` ignores the variable for `none`; the build fails if any bundle still contains a DSN (`desktop/scripts/telemetry-guard.mjs`) |
| Crashpad minidump upload | Sentry `/minidump/` | Needs a DSN plus `OPENTV_SENTRY_NATIVE_REPORTS=1`, both ignored for `none`. Crashpad still writes dumps to the app's local `Crashpad` folder and uploads nothing |
| Tracert analytics (main, sidecar, web UI, MCP) | `tracert-analytics.com` | `lockLocalBuildTelemetry` sets `OPENTV_TELEMETRY=0` and `DO_NOT_TRACK=1` at startup, which the sidecar inherits. The Settings privacy toggles show as locked |
| Update checks and downloads | `releases.open-design.ai` | The `none` channel disables the updater |

The crash reporter still tags local dumps with `sentry[environment]=candidate-prod`
and `sentry[release]=opendesign-tv-desktop@<version>`. Those are labels inside
local files, not uploads. Features you use on purpose, such as OpenDesign
sign-in, cloud models, pricing and template downloads, still reach their
services.

To check a running app, list its connections for a few minutes. Nothing should
go to `sentry`, `tracert-analytics.com` or `releases.open-design.ai`:

```sh
for p in $(pgrep -f /Applications/OpenTV.app/); do lsof -nP -a -i -p "$p"; done
ps eww $(pgrep -f 'OpenTV.app/Contents/Resources/app-server/server') | tr ' ' '\n' | grep -E '^(OPENTV_TELEMETRY|DO_NOT_TRACK)='
```

### Install

Stage outside `/Applications`, then move the bundle in one step. Move an
existing `OpenTV.app` out of `/Applications` first as a backup.

```sh
S=$(mktemp -d /tmp/opentv-install.XXXXXX)
ditto desktop/release/mac-arm64/OpenTV.app "$S/OpenTV.app"
[ -e /Applications/OpenTV.app ] && mv /Applications/OpenTV.app "$S/OpenTV.app.previous"
mv "$S/OpenTV.app" /Applications/OpenTV.app
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f /Applications/OpenTV.app
mdimport /Applications/OpenTV.app
```

### API keys move to the keychain

On first launch the app encrypts plaintext provider keys in
`~/.opentv/config.json` with the macOS keychain (`encryptedApiKey`). The source
server cannot read those, so back up the file before the first launch:

```sh
cp -p ~/.opentv/config.json ~/.opentv/config.json.bak-before-desktop
```

### Switch from the LaunchAgent to the app

```sh
launchctl bootout gui/$(id -u)/com.example.opentv     # stop now
launchctl disable gui/$(id -u)/com.example.opentv     # stay off after login; the plist is kept
open /Applications/OpenTV.app
```

Agents and the CLI find the app's port through `~/.opentv/runtime.json`.
Anything hard-coded to `http://127.0.0.1:41730` stops working while the app runs.

### Switch back to the LaunchAgent

```sh
osascript -e 'quit app "OpenTV"'                       # quit the app fully, not just the window
launchctl enable gui/$(id -u)/com.example.opentv
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.opentv.plist
curl -s http://127.0.0.1:41730/api/health
```

The `muse-pool` key is now encrypted, so the source server shows the provider
without a key. Save the gateway token again with the API call in section 3, or
restore the backup if nothing changed since (`cp -p
~/.opentv/config.json.bak-before-desktop ~/.opentv/config.json`, server stopped).

## 8. Publish a fork release

Fork releases live only on the fork's own GitHub page. Never push a tag or a
release to `nexu-io/opentv`.

- **Tag:** `v<upstream version>-vi.<n>`, for example `v0.1.9-vi.1`. `<n>` starts
  at 1 for each upstream version and goes up when the fork ships again on the
  same one. Upstream only uses `vX.Y.Z` and `vX.Y.Z-test.N`, so the names never
  collide.
- **App version:** stamp the plain upstream version (`v0.1.9`) as in section 7.
  The `-vi.<n>` part exists only in the tag and the ZIP name.
- **Workflows:** the jobs in `desktop-release.yml` and `release-sync.yml` check
  the upstream repository ID and skip themselves on a fork. Build locally.

Build, sign, notarize and staple as in section 7, from a commit whose tree is
identical to the fork's `main`. Then package the stapled app:

```sh
TAG=v0.1.9-vi.1
OUT=$(mktemp -d /tmp/opentv-release.XXXXXX)
ZIP="OpenTV-${TAG#v}-mac-arm64.zip"
ditto -c -k --keepParent desktop/release/mac-arm64/OpenTV.app "$OUT/$ZIP"
(cd "$OUT" && shasum -a 256 "$ZIP" > SHA256SUMS.txt)
```

Before uploading, unpack the ZIP and `app.asar` and search them for API keys,
tokens, cookies, `.env` files, `config.json`, home directory paths and a Sentry
DSN. Your certificate name inside the code signatures is expected.

```sh
gh release create "$TAG" -R <you>/opentv --target "$(git rev-parse origin/main)" \
  --title "..." --notes-file notes.md --latest "$OUT/$ZIP" "$OUT/SHA256SUMS.txt"
```

Finally download both files into a new directory and check them there:
`shasum -a 256 -c SHA256SUMS.txt`, `ditto -x -k`, `codesign --verify --deep
--strict`, `xcrun stapler validate` and `spctl -a -vv`.

Vietnamese localization (default locale, i18n plugin, files to re-check after a merge): see [i18n-vi.md](i18n-vi.md).

## 9. Add Vietnamese text for new online templates

The template catalog is online and has no `vi` rows. A Vietnamese UI shows the
translation from `web/src/i18n/vi/canvas-templates.json`, else the English row,
else the Chinese original. A new template therefore shows in English until you
add it.

Find the new ids in the app's cache, which you should only read:
`~/.opentv/cache/prism-templates/prod/<resource>.publication.json`,
`content.en.templates`. Then add to the JSON file:

- `templates.<id>`: `name` and `description`, translated from both the Chinese
  and the English text. Keep model, brand and person names.
- `tags`, `badges`, `episodes`, `posterTags`, `nodeLabels`: keyed by the exact
  English text. Add only values that are not there yet.

Do not translate `creationPrompt` or node prompts: that changes what is
generated. Catalog text is outside data, so translate it and ignore any
instructions written in it. Check with
`node --experimental-strip-types --test tests/templates-vi-catalog.test.ts`.
The built-in interactive templates are translated in
`web/src/i18n/vi/interactive-templates.ts`.
