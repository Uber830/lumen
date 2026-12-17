// One call fills the whole landing: the copy, the figures and the catalog come from the
// same response. Cached for five minutes, the window the API serves it with.

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

import { siteHref } from "./app-url";
import type { SitePayload } from "./types";

const siteContentKey = ["site", "content"] as const;

/** The copy of the site is edited from the database, where the host of the deployment is not
 * known: the links it carries to the sign-in go to the application. */
function withAppLinks<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => withAppLinks(item)) as unknown as T;
  }

  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[key] =
        key === "href" && typeof item === "string" ? siteHref(item) : withAppLinks(item);
    }
    return result as unknown as T;
  }

  return value;
}

function fetchSiteContent(): Promise<SitePayload> {
  return api.get<SitePayload>("/v1/public/site").then((payload) => withAppLinks(payload));
}

export function useSiteContent() {
  return useQuery({
    queryKey: siteContentKey,
    queryFn: fetchSiteContent,
    staleTime: 5 * 60 * 1000,
  });
}
