/**
 * On-device text recognition for sleep screenshots (Tesseract, German model).
 * All files come from /ocr (copied at build time) – nothing is sent to any server.
 */

/** Scale up small screenshots, convert to high-contrast greyscale and invert dark-mode screenshots. */
export async function prepareImage(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(2400 / bmp.width, Math.max(1, 1400 / bmp.width));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = y;
    sum += y;
  }
  const dark = sum / (d.length / 4) < 110; // dark mode → invert so the text becomes dark on light
  for (let i = 0; i < d.length; i += 4) {
    let y = dark ? 255 - d[i] : d[i];
    y = Math.max(0, Math.min(255, (y - 128) * 1.6 + 128)); // contrast
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export async function recognizeText(file: Blob, onProgress?: (p: number) => void): Promise<string> {
  const canvas = await prepareImage(file);
  const { createWorker, OEM } = await import('tesseract.js');
  const base = new URL(`${import.meta.env.BASE_URL}ocr/`, document.baseURI).href;
  const worker = await createWorker('deu', OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: `${base}core`,
    langPath: `${base}lang`,
    gzip: false, // the model is shipped unpacked (see scripts/copy-ocr.mjs)
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress?.(0.3 + m.progress * 0.7);
      else if (typeof m.progress === 'number') onProgress?.(Math.min(0.3, m.progress * 0.3));
    },
  });
  try {
    const { data } = await worker.recognize(canvas);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
