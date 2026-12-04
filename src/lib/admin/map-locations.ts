export type MapBranch = {
  id: string;
  business_id: string;
  name: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
};
export function hasValidCoordinates(branch: Pick<MapBranch, "latitude" | "longitude">): boolean {
  return (
    typeof branch.latitude === "number" &&
    Number.isFinite(branch.latitude) &&
    Math.abs(branch.latitude) <= 90 &&
    typeof branch.longitude === "number" &&
    Number.isFinite(branch.longitude) &&
    Math.abs(branch.longitude) <= 180
  );
}
export function branchMapState(branch: { status: string }, count: number) {
  return branch.status !== "activo" ? "inactiva" : count > 0 ? "con_placas" : "sin_placas";
}
export function isTestBranch(
  branch: { name: string; business_id: string },
  businesses: { id: string; name: string }[],
) {
  return (
    branch.name === "Nuestra casa" &&
    businesses.some((b) => b.id === branch.business_id && b.name === "Casa Aqua")
  );
}
export function branchFeatures(branches: MapBranch[], devices: { branch_id: string | null }[]) {
  return {
    type: "FeatureCollection" as const,
    features: branches.filter(hasValidCoordinates).map((branch) => {
      const count = devices.filter((d) => d.branch_id === branch.id).length;
      return {
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [branch.longitude ?? 0, branch.latitude ?? 0],
        },
        properties: { branchId: branch.id, count, status: branchMapState(branch, count) },
      };
    }),
  };
}
