/** Export the very same SVG the invite screen renders, including the local logo. */
export async function downloadInvite(root: HTMLElement, slug: string) {
  const source = root.querySelector("svg");
  if (!source) throw new Error("QR");
  const svg = source.cloneNode(true) as SVGSVGElement;
  const xlink = "http://www.w3.org/1999/xlink";
  for (const node of Array.from(svg.querySelectorAll("image"))) {
    const href = node.getAttribute("href") ?? node.getAttributeNS(xlink, "href");
    if (!href || href.startsWith("data:")) continue;
    const url = new URL(href, document.baseURI);
    if (url.origin !== location.origin) throw new Error("Logo origin");
    const response = await fetch(url);
    if (!response.ok) throw new Error("Logo");
    const reader = new FileReader();
    const data = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      response.blob().then(blob => reader.readAsDataURL(blob)).catch(reject);
    });
    node.removeAttributeNS(xlink, "href");
    node.setAttribute("href", data);
  }
  svg.setAttribute("width", "1024");
  svg.setAttribute("height", "1024");
  const image = new Image();
  const xml = new XMLSerializer().serializeToString(svg);
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.drawImage(image, 0, 0, 1024, 1024);
  const anchor = document.createElement("a");
  anchor.download = "Logic-Coin-" + slug + ".png";
  anchor.href = canvas.toDataURL("image/png");
  anchor.click();
}
