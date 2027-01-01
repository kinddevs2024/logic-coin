import { describe, expect, it } from "vitest";
import { qrModulePath } from "../src/lib/qr-module-path";

describe("branded QR geometry", () => {
  it("keeps adjacent central dots separate, even behind the transparent logo", () => {
    const rows = Array.from({ length: 33 }, () => Array(33).fill(0));
    rows[16][15] = rows[16][16] = 1;
    const path = qrModulePath(rows);
    expect(path.match(/M/g)).toHaveLength(2);
    expect(path.match(/a/g)).toHaveLength(4);
  });
  it.each([21, 25, 33, 41, 57])("leaves only the separate locator rings clear at size %i", size => {
    const all = Array.from({ length: size }, () => Array(size).fill(1));
    const dots = qrModulePath(all).match(/M/g);
    expect(dots).toHaveLength(size * size - 3 * 49 - (size >= 25 ? 25 : 0));
  });
});
