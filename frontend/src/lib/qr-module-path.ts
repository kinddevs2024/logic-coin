/** Use one path for data dots. Keep the locator patterns as unbroken rings. */
export function qrModulePath(matrix: readonly (readonly number[])[]): string {
  const size = matrix.length;
  const eye = (x: number, y: number) => (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
  // Starting at QR version 2, the last alignment pattern is centred at (size - 7, size - 7).
  const alignment = (x: number, y: number) => size >= 25 && Math.abs(x - size + 7) <= 2 && Math.abs(y - size + 7) <= 2;
  const paths: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!matrix[y]?.[x] || eye(x, y) || alignment(x, y)) continue;
      paths.push(`M${x}.5 ${y}.02a.48 .48 0 1 1 0 .96a.48 .48 0 1 1 0 -.96z`);
    }
  }
  return paths.join("");
}
