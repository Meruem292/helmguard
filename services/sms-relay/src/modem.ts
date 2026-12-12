export interface ModemHealth {
  simReady: boolean;
  rssi: number | null;
}

export interface Sim800lModem {
  checkHealth(): Promise<ModemHealth>;
  sendSms(phoneE164: string, message: string): Promise<{ ok: boolean; reference?: string; error?: string }>;
  close(): Promise<void>;
}

/**
 * Hardware SIM800L driver over UART or USB-TTL serial using standard AT commands.
 */
export class SerialSim800lModem implements Sim800lModem {
  private portPath: string;
  private baudRate: number;

  constructor(portPath: string, baudRate = 9600) {
    this.portPath = portPath;
    this.baudRate = baudRate;
  }

  private async runAtExchange(commands: string[], timeoutMs = 8000): Promise<string> {
    const { SerialPort } = await import("serialport");
    return new Promise((resolve, reject) => {
      const port = new SerialPort({
        path: this.portPath,
        baudRate: this.baudRate,
        autoOpen: false,
      });

      let buffer = "";
      const timer = setTimeout(() => {
        port.close(() => reject(new Error("SIM800L serial timeout")));
      }, timeoutMs);

      port.on("data", (chunk: Buffer) => {
        buffer += chunk.toString("ascii");
      });

      port.open(async (openErr) => {
        if (openErr) {
          clearTimeout(timer);
          reject(openErr);
          return;
        }
        try {
          for (const cmd of commands) {
            await new Promise<void>((res, rej) => {
              port.write(cmd, (err) => (err ? rej(err) : res()));
            });
            await new Promise((r) => setTimeout(r, 350));
          }
          await new Promise((r) => setTimeout(r, 700));
          clearTimeout(timer);
          port.close(() => resolve(buffer));
        } catch (err) {
          clearTimeout(timer);
          port.close(() => reject(err));
        }
      });
    });
  }

  async checkHealth(): Promise<ModemHealth> {
    try {
      const resp = await this.runAtExchange(["AT\r", "AT+CPIN?\r", "AT+CSQ\r"], 5000);
      const simReady = resp.includes("+CPIN: READY");
      const csqMatch = resp.match(/\+CSQ:\s*(\d+),/);
      const rssi = csqMatch ? Number(csqMatch[1]) : null;
      return { simReady, rssi };
    } catch {
      return { simReady: false, rssi: null };
    }
  }

  async sendSms(phoneE164: string, message: string) {
    try {
      const sanitized = message.replace(/[\x00-\x1f]/g, " ").slice(0, 300);
      const resp = await this.runAtExchange(
        [
          "AT\r",
          "AT+CMGF=1\r",
          `AT+CMGS="${phoneE164}"\r`,
          `${sanitized}\x1a`,
        ],
        12000
      );
      if (resp.includes("+CMGS:") || resp.includes("OK")) {
        return { ok: true, reference: resp.trim().slice(0, 64) };
      }
      return { ok: false, error: `SIM800L error response: ${resp.trim().slice(0, 120)}` };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  async close(): Promise<void> {
    // Port is opened and closed per transaction to keep UART resilient against USB resets
  }
}

/**
 * Deterministic mock SIM800L modem for emulator runs, unit tests, and failure-injection drills.
 */
export class MockSim800lModem implements Sim800lModem {
  public sentMessages: Array<{ phoneE164: string; message: string; sentAt: string }> = [];
  public shouldFail = false;
  public failureReason = "SIM800L network registration failed (CMS ERROR 304)";

  async checkHealth(): Promise<ModemHealth> {
    return {
      simReady: !this.shouldFail,
      rssi: this.shouldFail ? 0 : 24,
    };
  }

  async sendSms(phoneE164: string, message: string) {
    if (this.shouldFail) {
      return { ok: false, error: this.failureReason };
    }
    this.sentMessages.push({
      phoneE164,
      message,
      sentAt: new Date().toISOString(),
    });
    return { ok: true, reference: `MOCK-${Date.now()}` };
  }

  async close(): Promise<void> {}
}
