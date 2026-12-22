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
- Bun
- MCP SDK
- ImapFlow
- Nodemailer
- MailParser
- Zod
- SQLite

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
