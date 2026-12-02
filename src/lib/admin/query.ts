import { queryOptions } from "@tanstack/react-query";
import { getWorkspace, getAnalyticsReport, getInventoryHistory } from "./admin.functions";
import type { AnalyticsFilters } from "./logistics";
export const workspaceOptions = (days = 30) =>
  queryOptions({
    queryKey: ["workspace", days],
    queryFn: () => getWorkspace({ data: { days } }),
    staleTime: 30_000,
  });
export type Workspace = Awaited<ReturnType<typeof getWorkspace>>;
export const analyticsOptions = (filters: AnalyticsFilters) =>
  queryOptions({
    queryKey: ["analytics", filters],
    queryFn: () => getAnalyticsReport({ data: filters }),
    staleTime: 30_000,
  });
export const inventoryHistoryOptions = (page = 0, device_id: string | null = null) =>
  queryOptions({
    queryKey: ["inventoryHistory", page, device_id],
    queryFn: () => getInventoryHistory({ data: { page, device_id } }),
    staleTime: 30_000,
  });
