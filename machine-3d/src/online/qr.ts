import qrcode from 'qrcode-generator';

/** Draws a QR code for `text` into a square of `size` px at (x, y), with a white quiet zone. */
export function drawQr(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  const quiet = 3;
  const cell = size / (n + quiet * 2);
  c.fillStyle = '#ffffff';
  c.fillRect(x, y, size, size);
  c.fillStyle = '#000000';
  for (let r = 0; r < n; r++)
    for (let col = 0; col < n; col++)
      if (q.isDark(r, col)) c.fillRect(Math.floor(x + (col + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
}

/** QR as a PNG data URL (for the HTML panel). */
export function qrDataUrl(text: string, size = 360): string {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  drawQr(cv.getContext('2d')!, text, 0, 0, size);
  return cv.toDataURL('image/png');
}
