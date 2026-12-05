// The content of the public site.
// One call fills the whole landing: the copy, the figures and the catalog come
// from the same response, so the page never waits on a second request. It is
// cached for five minutes, the window the API serves it with.

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

import type { SitePayload } from "./types";

const siteContentKey = ["site", "content"] as const;

function fetchSiteContent(): Promise<SitePayload> {
  return api.get<SitePayload>("/v1/public/site");
}

export function useSiteContent() {
  return useQuery({
    queryKey: siteContentKey,
    queryFn: fetchSiteContent,
    staleTime: 5 * 60 * 1000,
  });
}
