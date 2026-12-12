import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { MockSim800lModem, SerialSim800lModem, type Sim800lModem } from "./modem.js";
import { SiteBoundSmsRelay } from "./relay.js";

export * from "./modem.js";
export * from "./relay.js";

async function main() {
  const siteId = process.env.SITE_ID;
  if (!siteId) {
    console.error("FATAL: SITE_ID environment variable is required to bind this SIM800L relay to one site.");
    process.exit(1);
  }

  const relayId = process.env.RELAY_ID ?? `relay-${siteId}-01`;
  const mode = process.env.SIM800L_MODE ?? "serial";
  const serialPort = process.env.SERIAL_PORT ?? "/dev/ttyUSB0";
  const baudRate = Number(process.env.SERIAL_BAUD ?? 9600);
  const pollMs = Number(process.env.POLL_INTERVAL_MS ?? 3000);

  if (getApps().length === 0) {
    initializeApp({
      projectId: process.env.GCLOUD_PROJECT ?? process.env.FIREBASE_PROJECT_ID ?? "demo-helmguard",
    });
  }

  const db = getFirestore();
  const modem: Sim800lModem =
    mode === "mock"
      ? new MockSim800lModem()
      : new SerialSim800lModem(serialPort, baudRate);

  const relay = new SiteBoundSmsRelay(db, modem, {
    siteId,
    relayId,
    leaseTtlMs: Number(process.env.LEASE_TTL_MS ?? 60_000),
  });

  console.log(`[Helmguard SIM800L Relay] Bound strictly to siteId=${siteId}, relayId=${relayId}, mode=${mode}`);

  let cycle = 0;
  const tick = async () => {
    try {
      const result = await relay.processOneCycle();
      if (result.processed) {
        console.log(`[SMS Relay ${siteId}] Job ${result.jobId} -> ${result.finalStatus}${result.error ? ` (${result.error})` : ""}`);
      }
      if (cycle % 10 === 0) {
        await relay.publishHeartbeat();
      }
      cycle++;
    } catch (err) {
      console.error(`[SMS Relay ${siteId}] Cycle error:`, (err as Error).message);
    }
  };

  await tick();
  setInterval(tick, pollMs);
}

// Only run CLI loop when invoked directly
if (process.argv[1] && process.argv[1].endsWith("index.js")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
