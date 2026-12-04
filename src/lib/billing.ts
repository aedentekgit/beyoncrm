import "server-only";
import { paddleEnabled } from "./paddle";
import { stripeEnabled } from "./integrations";

/** Which payment provider takes money for plan upgrades. Paddle wins when both are set up. */
export function paymentProvider(): "paddle" | "stripe" | null {
  if (paddleEnabled()) return "paddle";
  if (stripeEnabled()) return "stripe";
  return null;
}
