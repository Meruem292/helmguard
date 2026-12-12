# On-Site SIM800L Fall-Only SMS Relay Installation Guide

## Overview

Each construction site runs its own site-bound instance of `@helmguard/sms-relay` on a Raspberry Pi, mini-PC, or local emergency gateway connected to a SIM800L GSM/GPRS module.

Security & Reliability Guarantees:
- Bound strictly to ONE `SITE_ID` at startup (`SITE_ID` is mandatory).
- Claims ONLY `smsJobs` where `siteId == SITE_ID` and `emergencyType == "fall"`.
- Uses Firestore transactions + expiring leases (`leasedBy`, `leaseExpiresAt`) to guarantee zero duplicate SMS sends.
- Reads raw E.164 emergency contact phone numbers exclusively from `sites/{siteId}/private/emergencyContacts` via Firebase Admin SDK (never readable by web clients).
- Never deletes or rolls back an emergency record if GSM delivery fails.

## Hardware Wiring (SIM800L -> Raspberry Pi / USB-TTL)

| SIM800L Pin | Connection | Notes |
|---|---|---|
| `VCC` | Dedicated 4.0V–4.2V 2A buck power supply | Do NOT power SIM800L directly from Pi 3.3V/5V rail (2A TX bursts will brown out the modem) |
| `GND` | Common ground with Raspberry Pi / USB-TTL | Required |
| `TXD` | USB-TTL `RXD` (or Pi `GPIO15 / RXD`) | 3.3V logic level |
| `RXD` | USB-TTL `TXD` (or Pi `GPIO14 / TXD`) | Use voltage divider if adapter is 5V |

## Linux / Raspberry Pi Installation

1. Build the workspace:
   ```bash
   npm install
   npm --workspace @helmguard/contracts run build
   npm --workspace @helmguard/sms-relay run build
   ```

2. Create `/etc/helmguard/sms-relay.env` (permissions `0600`):
   ```env
   GOOGLE_APPLICATION_CREDENTIALS=/etc/helmguard/service-account.json
   FIREBASE_PROJECT_ID=your-helmguard-project
   SITE_ID=site-alpha
   RELAY_ID=relay-site-alpha-pi01
   SIM800L_MODE=serial
   SERIAL_PORT=/dev/ttyUSB0
   SERIAL_BAUD=9600
   POLL_INTERVAL_MS=3000
   LEASE_TTL_MS=60000
   ```

3. Install `systemd` unit `/etc/systemd/system/helmguard-sms-relay.service`:
   ```ini
   [Unit]
   Description=Helmguard Site-Bound SIM800L Fall SMS Relay
   After=network-online.target
   Wants=network-online.target

   [Service]
   Type=simple
   EnvironmentFile=/etc/helmguard/sms-relay.env
   WorkingDirectory=/opt/helmguard/services/sms-relay
   ExecStart=/usr/bin/node /opt/helmguard/services/sms-relay/dist/index.js
   Restart=always
   RestartSec=5

   [Install]
   WantedBy=multi-user.target
   ```

4. Enable and monitor:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now helmguard-sms-relay
   sudo journalctl -u helmguard-sms-relay -f
   ```

## Emulator / Dry-Run Testing

Set `SIM800L_MODE=mock` and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` to exercise full Firestore leasing and heartbeat reporting without physical GSM hardware.
