import type {
  EmergencySeverity,
  EmergencyType,
  NotificationPolicy,
} from "./schemas.js";

/**
 * Authoritative server-side notification policy resolver.
 * Devices and clients can NEVER choose or escalate notificationPolicy.
 * Only backend-verified MPU6050 fall incidents may generate SIM800L SMS jobs.
 */
export function resolveNotificationPolicy(
  type: EmergencyType
): NotificationPolicy {
  if (type === "fall") {
    return "web_and_sms";
  }
  return "web_only";
}

export function resolveEmergencySeverity(
  type: EmergencyType
): EmergencySeverity {
  switch (type) {
    case "fall":
      return "critical";
    case "geofence_breach":
      return "high";
    case "helmet_removal":
      return "medium";
  }
}

export function canCreateSmsJob(
  type: EmergencyType,
  policy: NotificationPolicy
): boolean {
  return type === "fall" && policy === "web_and_sms";
}
