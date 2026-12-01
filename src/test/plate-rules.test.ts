import { describe, it, expect } from "vitest";
import {
  allowedPlateMovements,
  isCanonicalPhysicalCode,
  nextPhysicalCode,
  normalizePhysicalCode,
  plateDisplayState,
  platePermanentUrl,
} from "@/lib/admin/rules";
import { parseCsvCells, previewPlateCsv, toPlateLotCsv } from "@/lib/admin/plates";

describe("Physical plate identifiers", () => {
  it("preserves leading zeros and uses the definitive root URL", () => {
    expect(normalizePhysicalCode("000001")).toBe("000001");
    expect(platePermanentUrl("000001", "https://go.nomaa.app")).toBe("https://go.nomaa.app/000001");
  });
  it("supports seven digits through the documented maximum", () => {
    expect(normalizePhysicalCode("1000000")).toBe("1000000");
    expect(normalizePhysicalCode("9999999")).toBe("9999999");
    expect(normalizePhysicalCode("10000000")).toBeNull();
  });
  it("rejects zero, negatives, decimals and non-digits", () => {
    for (const code of ["000000", "0", "-1", "1.5", "AT-000001", "abcdef", ""])
      expect(normalizePhysicalCode(code)).toBeNull();
  });
  it("only resolves canonical codes with leading zeros at the public endpoint", () => {
    expect(isCanonicalPhysicalCode("000001")).toBe(true);
    expect(isCanonicalPhysicalCode("1")).toBe(false);
    expect(isCanonicalPhysicalCode("0000001")).toBe(false);
  });
  it("continues after existing codes without reusing a retired code", () => {
    expect(nextPhysicalCode(["000001", "000009"])).toBe("000010");
    expect(nextPhysicalCode(["9999999"])).toBe("");
  });
});

describe("Plate operating states", () => {
  it("distinguishes reserved, pending, active, inactive and retired plates", () => {
    expect(
      plateDisplayState({ status: "disponible", received_at: null, retired_at: null }, false),
    ).toBe("disponible");
    expect(
      plateDisplayState(
        { status: "disponible", received_at: "2026-11-30T00:00:00Z", retired_at: null },
        false,
      ),
    ).toBe("pendiente");
    expect(plateDisplayState({ status: "activo", received_at: null, retired_at: null }, true)).toBe(
      "activa",
    );
    expect(
      plateDisplayState({ status: "desactivado", received_at: null, retired_at: null }, true),
    ).toBe("inactiva");
    expect(
      plateDisplayState(
        { status: "desactivado", received_at: null, retired_at: "2026-11-30T00:00:00Z" },
        true,
      ),
    ).toBe("baja");
  });
  it("requires a destination before activation and never offers movements for retired plates", () => {
    expect(allowedPlateMovements("disponible", true, false, false)).not.toContain("instalacion");
    expect(allowedPlateMovements("disponible", true, false, true)).toContain("instalacion");
    expect(allowedPlateMovements("desactivado", true, false, true)).toContain("instalacion");
    expect(allowedPlateMovements("activo", true, true, true)).toEqual([]);
  });
});

describe("Manufacturer CSV", () => {
  it("reads quoted CSV cells and CRLF rows", () => {
    expect(parseCsvCells('codigo,url\r\n000001,"https://go.nomaa.app/000001"\r\n')).toEqual([
      ["codigo", "url"],
      ["000001", "https://go.nomaa.app/000001"],
    ]);
  });
  it("validates a seven-digit code and the exact production URL", () => {
    const result = previewPlateCsv("codigo,url\n1000000,https://go.nomaa.app/1000000");
    expect(result.errors).toEqual([]);
    expect(result.codes).toEqual(["1000000"]);
  });
  it("detects duplicates and existing codes before confirmation", () => {
    const result = previewPlateCsv("codigo\n000001\n000002\n000002", ["000001"]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors.some((error) => error.includes("ya existe"))).toBe(true);
    expect(result.errors.some((error) => error.includes("duplicado"))).toBe(true);
  });
  it("rejects missing headers, invalid codes and URLs that do not match the plate", () => {
    expect(previewPlateCsv("url\nhttps://go.nomaa.app/000001").errors[0]).toContain("codigo");
    expect(previewPlateCsv("codigo\n000000").errors[0]).toContain("inválido");
    expect(previewPlateCsv("codigo,url\n000001,https://example.com").errors[0]).toContain(
      "no corresponde",
    );
  });
  it("exports code, permanent URL, state and lot with quoted cells", () => {
    const csv = toPlateLotCsv([{ codigo: "000001", estado: "disponible", lote: "LOTE-001" }]);
    expect(csv).toContain("codigo,url,estado,lote");
    expect(csv).toContain("000001,https://go.nomaa.app/000001,disponible,LOTE-001");
  });
});
