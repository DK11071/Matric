/**
 * Matric depends on three external services that are added one at a time:
 * Neon (accounts and data), an AI provider (material selection) and Stripe
 * (checkout). Until a service is implemented, its server-side entry point
 * throws NotConnectedError. Routes and actions turn that into a clear message
 * instead of pretending the request worked.
 */
export type Integration = "auth" | "ai" | "payments";

const USER_MESSAGES: Record<Integration, string> = {
  auth: "Accounts aren't switched on yet, so you can't sign up or log in at the moment.",
  ai: "Material selection isn't switched on yet, so this brief can't be run at the moment.",
  payments: "Checkout isn't switched on yet, so plans can't be purchased at the moment.",
};

export class NotConnectedError extends Error {
  readonly integration: Integration;

  constructor(integration: Integration) {
    super(`The ${integration} integration is not connected.`);
    this.name = "NotConnectedError";
    this.integration = integration;
  }

  get userMessage(): string {
    return USER_MESSAGES[this.integration];
  }
}

export function notConnectedMessage(integration: Integration): string {
  return USER_MESSAGES[integration];
}
