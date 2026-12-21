# VPS audit — 167.104.219.243 (2026-12-21, ~18:50 CET)

> **Status note (later same day):** this is the **pre-deployment snapshot**. The VPS was subsequently hardened and the Kartela stack was deployed on it. See [02-DEPLOYMENT-STATUS.md](02-DEPLOYMENT-STATUS.md) for the current state, credentials locations, verification results and the one remaining Cloudflare TLS setting.

**Access:** root over SSH (password auth) · **Host:** `YTA7552214` · **Provider/geo:** YottaSrc, Istanbul (TR) · **Purpose checked:** is this VPS configured for `kartela.al`?

## Verdict

**No. It is a bare Ubuntu 24.04.4 VM with only SSH running. Nothing is deployed, no web server or TLS exists, and the public domains currently return Cloudflare 521 (origin unreachable). The machine is also not hardened for production (root password login over the public internet, no firewall, no fail2ban, no SSH keys, automatic updates disabled).**

## What is on the box

| Item | State |
|---|---|
| OS / kernel | Ubuntu 24.04.4 LTS, kernel 6.8.0-111-generic, x86_64 KVM |
| Capacity | 4 vCPU (AMD EPYC 7642), 7.6 GiB RAM, 100 GB disk (90 GB free), 1 GiB swap |
| Uptime / boot | Booted 2026-12-21 17:27 UTC; uptime ~25 min at first probe |
| Listening ports | **22/tcp only** (sshd, IPv4 `0.0.0.0:22` and IPv6 `[::]:22`) |
| Installed app stack | **none** — no Docker/Compose, nginx, Caddy, Apache, Node, npm, PostgreSQL, Redis, certbot, cloudflared, fail2ban, ufw |
| App files | `/opt`, `/srv`, `/home`, `/var/www` empty; no `kartela` files/config found; no git repo |
| TLS | No `/etc/letsencrypt`, no certificates in `/etc/ssl/private`, nothing on 443 |
| Backups | No app/DB backups; only stock `/var/backups` |
| Time / NTP | UTC, NTP active; cloud-init disabled |
| Provisioning logs | `/root/exec_recipe.log`, `recipe_-8.log` (qemu-guest-agent setup) — only host provisioning, no app |
| Running services | base Ubuntu only: cron, dbus, fwupd, ModemManager, multipathd, polkit, qemu-guest-agent, rsyslog, ssh, systemd-*, udisks2, unattended-upgrades, upower |

## Public domain state (from outside and from the VPS)

| Target | Result |
|---|---|
| `https://kartela.al` | **521** (Cloudflare: origin down) |
| `https://app.kartela.al` | **521** |
| `https://api.kartela.al/api/v1/health/live` | **521** |
| `http://kartela.al` | 301 → `https://kartela.al/` (Cloudflare) |
| Direct `http://167.104.219.243:80` | connection refused |
| Direct `https://167.104.219.243:443` | connection refused |
| Direct port 22 | open |
| From the VPS, `https://kartela.al` | 521 (same Cloudflare edge failure) |

So this VPS is **not serving `kartela.al`, `app.kartela.al`, or `api.kartela.al`** at the time of audit. If this IP is intended to be the Cloudflare origin (it is the IP documented in the repo), the origin is down because nothing is listening. The earlier `307 → /sq-AL` observed on `kartela.al` at ~17:13 CET is no longer being served; all three hostnames are 521 now.

## Security posture — not production-ready

1. **Root password login is enabled:** `/etc/ssh/sshd_config:33` `PermitRootLogin yes`; `/etc/ssh/sshd_config.d/50-cloud-init.conf:1` `PasswordAuthentication yes`. `KbdInteractiveAuthentication no`, `X11Forwarding yes`, `AllowTcpForwarding yes`, `UsePAM yes`.
2. **No SSH keys installed:** `/root/.ssh/authorized_keys` is 0 bytes; there is no other login-capable user (`root` and `sync` only). The only way in is the root password.
3. **The root password is old and now exposed in chat:** last changed **2025-08-29**, never expires. It was just shared in this conversation; treat it as compromised and rotate it. It is also the only credential protecting the host.
4. **No host firewall:** `ufw` not installed; `nft list ruleset` empty; `iptables -S` and `ip6tables -S` are default `ACCEPT` on INPUT/FORWARD/OUTPUT. Only sshd is listening now, but anything installed later is immediately internet-facing (including Postgres/Redis/backend if Compose publishes/exposes them wrongly).
5. **No fail2ban / brute-force protection:** 32 failed SSH password attempts and 5 invalid-user attempts in the current ~25-minute boot; no fail2ban installed. That is ongoing internet scanning/brute force.
6. **Automatic security updates are disabled:** `/etc/apt/apt.conf.d/20auto-upgrades` has `Update-Package-Lists "0"` and `Unattended-Upgrade "0"`; apt package metadata is from **May 2026** (~7 months stale). Actual current patch level is unverified because `apt list --upgradable` is empty only due to stale lists.
7. **No audit/IDS/log shipping** beyond stock journald/rsyslog; no auditd, no fail2ban, no monitoring agent.
8. **No MFA / no non-root admin / no sudo user.**
9. **Data residency:** host is in Istanbul (TR) per ipinfo; confirm this is acceptable for Albanian healthcare/PHI and document it in the DPA/DPIA before storing real patient data.

## What is good

- Resources are adequate for the Compose stack: 4 vCPU / 8 GiB RAM / 100 GB disk.
- Only SSH is exposed; no unnecessary services.
- NTP is active; clock is synchronized; no reboot-required flag.
- OS is a current Ubuntu LTS (24.04.4).

## If this VPS is meant to host Kartela

**Do not run the repo's `deploy.sh` / `docker-compose.prod.yml` as-is yet.** The repo audit found release blockers in that path:

- `docker-compose.prod.yml:5` runs Postgres as `user: "999:999"`; `postgres:16-alpine` user is UID 70 → fresh Postgres cannot start.
- `deploy.sh` emits `APP_DOMAIN=app.kartela.al` as the auth cookie domain while the API is on `api.kartela.al` → browser cookies rejected; Caddy is HTTP-only while docs require Cloudflare Full (strict).
- CI is down (GitHub billing lock) and the RLS test script/rollout tooling is broken.
- Clinical/security blockers remain in the app itself (prescription finalize no-op, PATIENT fail-open, refund cap, admin deadlock, plan/paywall/PokPay config).

Recommended order:

1. **Harden now:** add an SSH key, create a non-root sudo user, disable root/password SSH, restrict port 22 to trusted IPs (or VPN/Tailscale), install UFW + fail2ban, enable unattended-upgrades, rotate the root password. UFW should allow only 22 (restricted) and 80/443 **from Cloudflare IPs** (or use Cloudflare Tunnel / Authenticated Origin Pulls).
2. **Fix the repo's release blockers first** (see `00-FRESH-AUDIT.md`); at minimum Postgres UID, domain/cookie/TLS, admin bootstrap, plan/PokPay, prescription trigger, patient fail-closed and refund.
3. **Install Docker + Compose, clone to `/opt/kartela`** (after fixing `setup-vps.sh`'s clone bug), create `.env` (chmod 600), start Postgres/Redis, **migrate as owner**, seed a real plan catalog and platform admin, then start the app.
4. **TLS:** either Caddy with real certificates (simplest, HTTPS on 443) or Cloudflare Tunnel/origin certificate; do not leave an HTTP-only origin behind Cloudflare Full (strict). Keep the origin reachable only via Cloudflare.
5. **Ops:** configure encrypted offsite backups + restore drill, monitoring/alerting, cron jobs (reminders, retention, recall, backup, monitor), and set an explicit server/app timezone (`Europe/Tirane` or fix the app's timezone handling).

*This was a read-only audit. No packages were installed, no config was changed, no files were written to the VPS, and no credentials were persisted to disk.*
