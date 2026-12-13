/**
 * Hands an image to the phone's share sheet (Instagram, WhatsApp, …) – or saves it when sharing is not possible.
 * - Android/iOS app: the file goes to the app's cache folder and from there into the system share sheet.
 * - Browser: Web Share with files where supported (most phones), otherwise a normal download.
 * The image never leaves the device unless the user picks an app in the share sheet.
 */
export type ShareResult = 'shared' | 'saved' | 'cancelled';

const isNative = () =>
  !!(
    globalThis as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor?.isNativePlatform?.();

export const SHARE_TEXT = 'Meine Woche mit heben – Fitness & Lifestyle App';

function toBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

export async function shareImage(blob: Blob, fileName: string, text = SHARE_TEXT): Promise<ShareResult> {
  if (isNative()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({
      path: fileName,
      data: await toBase64(blob),
      directory: Directory.Cache,
    });
    try {
      await Share.share({
        title: 'heben',
        text,
        files: [uri],
        dialogTitle: 'Teilen',
      });
      return 'shared';
    } catch (e) {
      if (/cancel/i.test(String((e as Error)?.message ?? e))) return 'cancelled';
      throw e;
    }
  }
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (isAbort(e)) return 'cancelled';
      // some browsers refuse files at the last moment → fall back to saving
    }
  }
  saveImage(blob, fileName);
  return 'saved';
}

/** Plain download (browser) – the image lands in Downloads / Fotos. */
export function saveImage(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
