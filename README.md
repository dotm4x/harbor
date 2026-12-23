# Harbor

**Every mailbox. One interface.**

Harbor is open-source, self-hosted email infrastructure for AI agents. It connects the IMAP and
SMTP mailboxes you already use and exposes them through one [Model Context Protocol][mcp] endpoint,
with a small dashboard you run in your own Cloudflare account.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/dotm4x/harbor)
[![Quality](https://github.com/dotm4x/harbor/actions/workflows/quality.yml/badge.svg)](https://github.com/dotm4x/harbor/actions/workflows/quality.yml)
[![Latest release](https://img.shields.io/github/v/release/dotm4x/harbor?style=flat-square)](https://github.com/dotm4x/harbor/releases)
[![MIT license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](./LICENSE)

## Why Harbor

- **One endpoint for every mailbox.** Agents work with the same MCP tools whether a mailbox runs on
  Zoho, Fastmail, Gmail with an app password, or a self-hosted server.
- **Your own infrastructure.** Harbor runs on Cloudflare Workers with a SQLite-backed Durable Object.
  There is no central Harbor service, no account to create, and no mail server to maintain.
- **Permissions you choose.** API keys and OAuth sessions carry explicit scopes: `read`, `send`,
  `draft`, `organize`, and `delete`.
- **OAuth for MCP clients.** Clients that support OAuth 2.1 connect from the MCP URL alone, with
  PKCE, dynamic client registration, a consent screen, refresh-token rotation, and revocable
  sessions.
- **Single-user by design.** One password protects the dashboard. Mailbox passwords are encrypted at
  rest with keys derived from your `HARBOR_SECRET`.
- **Provider-agnostic.** Harbor speaks IMAP and SMTP through ImapFlow and Nodemailer. It never
  depends on a provider-specific API.

## Deploy your own Harbor

Harbor is a single-user tool. Each person (or team) deploys their own instance to their own
Cloudflare account, which becomes their private mail gateway.

### One-click deploy

1. Click **Deploy to Cloudflare** above.
2. Cloudflare copies the repository into your GitHub or GitLab account and shows the Worker setup.
   Review the Worker name, `pnpm build` build command, and `pnpm run deploy` deploy command.
   Provide these secrets when prompted (or add them in the Worker settings after deploying):
   - `HARBOR_PASSWORD` — the password for the dashboard. Choose a strong one.
   - `HARBOR_SECRET` — a random string of at least 16 characters used to encrypt stored mailbox
     passwords and sign dashboard sessions. Generate one with `openssl rand -hex 32`.
3. Cloudflare provisions the `HarborDO` Durable Object, builds the dashboard and Worker, and
   deploys.
4. Open `https://<your-worker>.<your-subdomain>.workers.dev`, sign in, add a mailbox in
   **Mailboxes**, and connect an MCP client in **Connect**.

Changing `HARBOR_SECRET` later makes stored mailbox passwords unreadable and signs out dashboard
sessions; save each mailbox password again after rotating it.

### Workers Builds from a fork

1. Fork this repository (or use **Use this template**) and connect it to Cloudflare under
   **Workers & Pages → Create → Import a repository**.
2. Keep the repository root as the build root. Use `pnpm build` as the build command and
   `pnpm run deploy` as the deploy command.
3. Add `HARBOR_PASSWORD` and `HARBOR_SECRET` to the Worker under **Settings → Variables and
   Secrets**.
4. Every push to your fork's default branch rebuilds and redeploys your instance.

The optional [`deploy.yml`](./.github/workflows/deploy.yml) workflow can deploy a fork from GitHub
Actions by hand when the repository has `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets.

### Deploy from the CLI

Requires [Node.js][node] 22, pnpm 12.18.0, and a Cloudflare account.

```sh
git clone https://github.com/dotm4x/harbor.git
cd harbor
pnpm install
pnpm exec wrangler login
pnpm build
pnpm run deploy
pnpm exec wrangler secret put HARBOR_PASSWORD
pnpm exec wrangler secret put HARBOR_SECRET
```

The deploy uses [`wrangler.jsonc`](./wrangler.jsonc) at the repository root. It serves the dashboard
assets and routes `/api/*`, `/mcp`, `/oauth/*`, and `/.well-known/*` to a single `HarborDO` Durable
Object. Add a custom domain or route in the Cloudflare dashboard or in `wrangler.jsonc` if you want
one. OAuth discovery URLs use the request origin, so they follow `workers.dev` and custom domains
alike.

## Connect an MCP client

Open **Connect** in the dashboard for the MCP URL and both authentication options. The endpoint is
Streamable HTTP at:

```text
https://<your-worker>/mcp
```

### OAuth

Point an MCP client at the MCP URL. When it receives a `401`, the response advertises
`/.well-known/oauth-protected-resource/mcp`, and the client discovers the authorization server
through `/.well-known/oauth-authorization-server` (or `/.well-known/openid-configuration`). The flow
uses dynamic client registration, authorization code with PKCE `S256`, and rotating refresh tokens.

Harbor opens a consent card in your browser. Sign in with `HARBOR_PASSWORD` if needed, review the
client and redirect host, untick any permissions the client does not need, and choose **Allow
access** or **Deny**. Approved sessions can be reviewed and revoked at any time in
**Connect → Sessions**.

### API key

Create an API key in **Connect**, choose its scopes, and copy it when shown. Send it as a bearer
token:

```text
Authorization: Bearer harbor_...
```

API keys and OAuth access tokens are both accepted at `/mcp`, and both can be revoked immediately.

### Scopes

| Scope      | Allows                                                                        |
| ---------- | ----------------------------------------------------------------------------- |
| `read`     | List mailboxes and folders, count, search, and read messages.                 |
| `send`     | Send new messages and replies, with optional attachments.                     |
| `draft`    | Save drafts in the Drafts folder without sending them.                        |
| `organize` | Mark messages read or flagged, move messages, and create or rename folders.   |
| `delete`   | Permanently delete messages, bypassing Trash, after an explicit confirmation. |

### Tools

| Tool              | Scope      | What it does                                                        |
| ----------------- | ---------- | ------------------------------------------------------------------- |
| `list_accounts`   | `read`     | List the configured mailboxes and the default sender.               |
| `count_messages`  | `read`     | Count messages and unseen messages in a folder.                     |
| `list_folders`    | `read`     | List a mailbox's folders.                                           |
| `list_messages`   | `read`     | List recent messages in a folder, newest first.                     |
| `search_messages` | `read`     | Search subject, sender, recipients, and body text in a folder.      |
| `get_message`     | `read`     | Read one message with text, HTML, headers, and attachment metadata. |
| `send_email`      | `send`     | Send a new message or reply from a mailbox.                         |
| `create_draft`    | `draft`    | Save a draft without sending it.                                    |
| `mark_message`    | `organize` | Mark a message read or unread, flagged or unflagged.                |
| `move_message`    | `organize` | Move a message to another folder, including Trash.                  |
| `create_folder`   | `organize` | Create a mail folder.                                               |
| `rename_folder`   | `organize` | Rename a mail folder.                                               |
| `delete_message`  | `delete`   | Permanently delete a message. Requires `confirm: true`.             |

Tools default to your configured default mailbox, folder, and page size when a call does not name
them. `delete_message` bypasses Trash and cannot be undone.

## Dashboard

The dashboard is a React single-page app built with [`@dotm4x/ui`][ui]:

- **Overview** — mailbox, connection, and default-sender status at a glance.
- **Mailboxes** — add, edit, test, activate, and remove IMAP/SMTP mailboxes. Harbor detects server
  settings from the email address (Thunderbird ISPDB, MX-based provider lookup, domain autoconfig
  files, SRV records, and common server hostnames) and still lets you edit every field manually.
- **Connect** — copy the MCP endpoint, create and revoke scoped API keys, and review or revoke OAuth
  sessions.
- **Settings** — choose the default sender, default folder, and default message limit.

Dark and light themes follow your system and can be switched from the header.

## Architecture

```text
packages/core   domain services, ports, schemas, and security primitives
packages/mail   ImapFlow and Nodemailer transport adapter
apps/worker     Hono API, HarborDO, MCP endpoint, OAuth server, and static assets
apps/web        React dashboard built with @dotm4x/ui
```

A Worker serves the static dashboard and forwards `/api/*`, `/mcp`, `/oauth/*`, and
`/.well-known/*` to one SQLite-backed Durable Object (`HarborDO`) identified as `harbor`. The Durable
Object owns the database: mailboxes, encrypted credentials, API keys, OAuth clients, authorization
requests, sessions, tokens, settings, and the audit log. Schema migrations run automatically when
the Durable Object starts.

Mail operations open IMAP and SMTP connections from the Worker to your provider and are stateless
beyond the stored mailboxes. There is no background sync, queue, or push subscription in 0.1.0:
messages are fetched when a tool asks for them.

## Configuration

| Variable          | Required | Purpose                                                                           |
| ----------------- | -------- | --------------------------------------------------------------------------------- |
| `HARBOR_PASSWORD` | Yes      | Dashboard password.                                                               |
| `HARBOR_SECRET`   | Yes      | Secret at least 16 characters long for credential encryption and session signing. |

Both are Worker secrets: set them in the Cloudflare dashboard or with `wrangler secret put`.
Locally they live in `.dev.vars`; copy [`.dev.vars.example`](./.dev.vars.example) and fill it in.

## Security

- Mailbox passwords are encrypted with AES-GCM; the vault key and session HMAC key are derived from
  `HARBOR_SECRET` with HKDF.
- The dashboard session is an expiring, HMAC-signed cookie (`HttpOnly`, `Secure` on HTTPS,
  `SameSite=Lax`).
- State-changing API requests require a same-origin `Origin` header. Login attempts are throttled.
- API keys, OAuth access tokens, and refresh tokens are stored only as SHA-256 hashes.
- OAuth requires PKCE `S256`, validates redirect URIs and requested scopes, rotates refresh tokens
  on use, and lets you revoke any session immediately.
- Harbor is single-user: anyone who knows `HARBOR_PASSWORD` controls every mailbox in the instance.
  Protect that password and keep `HARBOR_SECRET` private.

## Limitations

Harbor 0.1.0 is intentionally small:

- One user and one deployment per instance; there is no signup, multi-tenancy, or per-user
  isolation.
- Mailboxes authenticate with a password or app password over IMAP/SMTP. Provider OAuth for mailbox
  login is not supported yet.
- No background mail sync or push notifications; tools fetch from the server on demand.
- Inbound messages expose attachment metadata, while outbound messages can include attachments.
- Message deletion is permanent and requires `confirm: true`.

## Local development

Requirements: Node.js 22 and pnpm 12.18.0.

```sh
pnpm install
cp .dev.vars.example .dev.vars
# edit .dev.vars and set HARBOR_PASSWORD and HARBOR_SECRET
pnpm build
pnpm dev
```

Open `http://localhost:8787` and sign in with `HARBOR_PASSWORD`. For frontend hot reload, run the
Worker in one terminal and Vite in another:

```sh
pnpm dev
pnpm --filter @harbor/web dev
```

Open `http://localhost:5173`; Vite proxies `/api`, `/mcp`, `/oauth`, and `/.well-known` to the
Worker on port 8787.

Quality checks:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Contributing and releases

See [CONTRIBUTING.md](./CONTRIBUTING.md) for code style, checks, commits, and the release process.
Changes start on `develop`, reach `main` through a pull request, and use [Changesets][changesets] for
versions and [CHANGELOG.md](./CHANGELOG.md). `main` requires passing **Quality checks**.

## License

[MIT](./LICENSE)

[mcp]: https://modelcontextprotocol.io
[node]: https://nodejs.org
[ui]: https://github.com/dotm4x/ui
[changesets]: https://github.com/changesets/changesets
