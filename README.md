# Harbor

Harbor is an open-source, provider-agnostic email infrastructure designed for AI agents. It unifies multiple email accounts through IMAP and SMTP, exposing them through a single Model Context Protocol (MCP) server.

## Objectives

- Provide a universal interface for email management.
- Support multiple email accounts and providers simultaneously.
- Eliminate dependency on provider-specific integrations.
- Enable interoperability across MCP-compatible agents.
- Remain modular, extensible, self-hostable, and open source.

## Features

- Multi-account management.
- Unified inbox and cross-account search.
- Email reading, sending, replying, and forwarding.
- Attachment management.
- Folder and mailbox management.
- Automatic sender account selection.
- Password, application password, and OAuth 2.0 authentication.
- Support for custom IMAP and SMTP servers.
- Local and remote MCP server deployments.

## Architecture

Harbor acts as an abstraction layer between AI agents and email providers. Agents interact with a consistent set of MCP tools, while Harbor handles authentication, connections, account selection, and protocol-specific operations.

The architecture should remain independent of MCP internally, allowing future integrations through REST APIs, SDKs, CLI tools, or graphical interfaces.

## Technology Stack

- TypeScript
- Cloudflare Workers and Durable Objects (SQLite)
- MCP SDK
- ImapFlow
- Nodemailer
- MailParser
- Zod
- Hono
- `@dotm4x/ui` for the dashboard

## Engineering Principles

- Modular, provider-agnostic architecture.
- Strong type safety.
- Secure credential storage.
- Explicit permissions for sensitive operations.
- Minimal dependencies.
- Consistent and descriptive APIs.
- No vendor lock-in.
- Self-hosting as a first-class capability.

## Identity

Name: Harbor

Tagline: Every mailbox. One interface.

Description: Open-source email infrastructure for agents.

## Development

Harbor is a single-user tool deployed to your own Cloudflare account. A Worker serves the dashboard and the MCP endpoint. One Durable Object (`HarborDO`) holds the SQLite database with accounts, encrypted credentials, API keys, settings, and the audit log.

```text
packages/core   domain services, ports, schemas, and security primitives
packages/mail   ImapFlow and Nodemailer transport adapter
apps/worker     Hono API, HarborDO, MCP endpoint, and static assets
apps/web        React dashboard built with @dotm4x/ui
```

Requirements: Node.js 22 and pnpm 12.18.0.

```sh
pnpm install
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
# edit apps/worker/.dev.vars and set HARBOR_PASSWORD and HARBOR_SECRET
pnpm --filter @harbor/web build
pnpm --filter @harbor/worker dev
```

Mail server settings are auto-detected from the email address: Thunderbird's ISPDB, the provider behind the domain's MX records, domain autoconfig files, DNS SRV records, and `imap.` / `smtp.` host names as a last resort. The settings can still be edited manually.

Open `http://localhost:8787` and sign in with `HARBOR_PASSWORD`. If you change `HARBOR_SECRET`, stored mailbox passwords can no longer be decrypted and must be saved again.

For frontend hot reload, run `pnpm --filter @harbor/web dev` and open `http://localhost:5173`; Vite proxies `/api` and `/mcp` to the Worker on port 8787.

### MCP

Open **Connect** in the dashboard to create an API key or authorize an MCP client through OAuth (clients that support OAuth can point at the MCP URL and complete the login and consent screen). For API key authentication, configure an MCP client with:

- URL: `https://<your-worker>/mcp` (or `http://localhost:8787/mcp` locally)
- Header: `Authorization: Bearer <api-key>`

API keys carry explicit scopes: `read`, `send`, `draft`, `organize`, and `delete`.

### Deploy

```sh
wrangler secret put HARBOR_PASSWORD --config apps/worker/wrangler.jsonc
wrangler secret put HARBOR_SECRET --config apps/worker/wrangler.jsonc
pnpm --filter @harbor/web build
pnpm --filter @harbor/worker deploy
```

`main` is protected and requires a pull request with passing checks. Work on `develop`.
