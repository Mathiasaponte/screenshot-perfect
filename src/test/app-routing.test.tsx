import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("reserves existing pages while matching physical codes at the root", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/000001").at(-1)?.routeId).toBe("/$code");
    expect(router.matchRoutes("/1000000").at(-1)?.routeId).toBe("/$code");
    expect(router.matchRoutes("/auth").at(-1)?.routeId).toBe("/auth");
    expect(router.matchRoutes("/admin").at(-1)?.routeId).toBe("/admin/");
    expect(router.matchRoutes("/admin/inicio").at(-1)?.routeId).toBe("/admin/_authenticated/inicio");
    expect(router.matchRoutes("/admin/dispositivos").at(-1)?.routeId).toBe(
      "/admin/_authenticated/dispositivos",
    );
    expect(router.matchRoutes("/dispositivos").at(-1)?.routeId).toBe("/dispositivos");
    expect(router.matchRoutes("/").at(-1)?.routeId).toBe("/");
    expect(router.matchRoutes("/n/6a4df99f17b94141be77aa70795c434f").at(-1)?.routeId).toBe(
      "/n/$code",
    );
  });
});
