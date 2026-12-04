import { Instrument_Sans } from "next/font/google";

/**
 * The admin console's typeface: Instrument Sans, the sans-serif sibling of the Instrument Serif
 * used on the landing page. Self-hosted by Next at build time, so no request goes to Google.
 */
export const adminFont = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});
