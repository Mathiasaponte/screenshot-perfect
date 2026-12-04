import { describe, expect, it } from "vitest";
import {
  branchFeatures,
  branchMapState,
  hasValidCoordinates,
  isTestBranch,
} from "@/lib/admin/map-locations";
const branch = {
  id: "branch",
  business_id: "business",
  name: "Nuestra casa",
  status: "activo",
  latitude: 21.1619,
  longitude: -86.8515,
};
describe("branch geography", () => {
  it("keeps a located branch without plates on the map", () =>
    expect(branchFeatures([branch], []).features).toHaveLength(1));
  it("makes one feature per branch regardless of plate count", () =>
    expect(
      branchFeatures([branch], [{ branch_id: "branch" }, { branch_id: "branch" }]).features,
    ).toHaveLength(1));
  it("preserves longitude-latitude order", () =>
    expect(branchFeatures([branch], []).features[0]?.geometry.coordinates).toEqual([
      -86.8515, 21.1619,
    ]));
  it("allows inclusive coordinate boundaries", () =>
    expect(hasValidCoordinates({ latitude: 90, longitude: -180 })).toBe(true));
  it("rejects invalid latitude", () =>
    expect(hasValidCoordinates({ latitude: 90.01, longitude: 0 })).toBe(false));
  it("rejects invalid longitude", () =>
    expect(hasValidCoordinates({ latitude: 0, longitude: 180.01 })).toBe(false));
  it("rejects missing coordinates", () =>
    expect(hasValidCoordinates({ latitude: null, longitude: 0 })).toBe(false));
  it("rejects nonfinite coordinates", () =>
    expect(hasValidCoordinates({ latitude: NaN, longitude: Infinity })).toBe(false));
  it("active without plates is not inactive", () =>
    expect(branchMapState(branch, 0)).toBe("sin_placas"));
  it("inactive branch remains inactive with plates", () =>
    expect(branchMapState({ status: "inactivo" }, 2)).toBe("inactiva"));
  it("test designation applies only to Nuestra casa under Casa Aqua", () =>
    expect(isTestBranch(branch, [{ id: "business", name: "Casa Aqua" }])).toBe(true));
  it("does not label another branch under Casa Aqua as test", () =>
    expect(
      isTestBranch({ ...branch, name: "Principal" }, [{ id: "business", name: "Casa Aqua" }]),
    ).toBe(false));
  it("does not label Nuestra casa under another business as test", () =>
    expect(isTestBranch(branch, [{ id: "business", name: "Otra empresa" }])).toBe(false));
});
