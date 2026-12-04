import type { MetadataRoute } from "next";

/** Search engines may index the marketing site; the app, builder, admin, API and customer CRMs stay out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/build", "/admin", "/api", "/s/", "/f/", "/pay", "/forgot", "/reset", "/verify"] },
  };
}
