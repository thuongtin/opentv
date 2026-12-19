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
15 minutes and then downloads the MP4 into the project folder.

## 5. Troubleshooting

| Symptom | Cause | What to do |
| --- | --- | --- |
| `HTTP 401` from the gateway or the provider test | Missing or rotated token | Copy the current token from the Pool view and save the provider again |
| `ECONNREFUSED 127.0.0.1:8317` | Gateway is off or Muse Accounts is not running | Start Muse Accounts and switch the gateway on |
| `Muse protocol: identity_unverified` on chat | The leased account has no verified Muse viewer id. Accounts added without a web sign-in can lack it. The gateway marks it not retryable | Sign the account in again through the web login in Muse Accounts so it records the viewer id, or exclude that account |
| Image fails with `The operation was aborted` | The gateway answers image requests only when the image is ready. It allows 240 s plus queue time | Update OpenTV to a build that waits 6 minutes for images, and check `/v1/pool/status` for a stuck job |
| `QUOTA_DEPLETED`, `VIDEO_WEEKLY_LIMIT`, `VIDEO_ROLLING_LIMIT` | Account limits reached | Wait for the reset or add accounts. Retrying immediately does not help |
| `GEO_BLOCKED`, `CONTENT_MODERATION` | Muse refused the request | Do not retry the same prompt. Change the prompt or the account region |
| Every job lands on the same account, or `NO_ELIGIBLE_ACCOUNT` | The other accounts are excluded, or their page is open in a Muse Accounts window | Check `/v1/pool/status`, then close or switch away from that account's page |
| `TRANSIENT_NETWORK` with `Muse composer did not become ready in hidden view` | The leased account's hidden muse.ai page never loaded its composer, usually a session or network problem with that account. The gateway retries the same account twice before moving on | Open the account in Muse Accounts and sign in again, or exclude it. Retrying the request does not help while the account is broken |
| `RATE_LIMIT_429`, `SERVICE_BUSY`, other `TRANSIENT_NETWORK` | Temporary | Retry after a short wait |

The error codes come from the gateway's failure classifier and are passed
through in the OpenTV job error.

### Tracing one generation across OpenTV and Muse Accounts

Each image or video generation sends one `X-Request-Id` header (`opentv_` plus 32 hex
characters) on every gateway call it makes: create, poll, download and cancel. The
gateway echoes it in its response header, in `error.request_id` and in the Job Journal
record. A failed gateway call names it in the OpenTV error, for example
`Muse Pool /v1/videos failed (HTTP 503, request opentv_...)`, so you can search the
Muse Accounts logs and Job Journal for that id.
