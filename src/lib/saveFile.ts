import { downloadText } from '@/db/repo/backup';

const isNative = () => !!(globalThis as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

/**
 * Saves a text file the user asked for (backup, CSV).
 * The native web view ignores downloads, so the installed app writes the file to its cache and opens the share sheet
 * (Drive, Dateien, Mail …). Returns false when the user closed the sheet – then nothing was saved.
 */
export async function saveTextFile(filename: string, text: string, mime: string): Promise<boolean> {
  if (!isNative()) {
    downloadText(filename, text, mime);
    return true;
  }
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const { uri } = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ title: filename, files: [uri], dialogTitle: 'Datei sichern' });
    return true;
  } catch (e) {
    if (/cancel/i.test(String((e as Error)?.message ?? e))) return false;
    throw e;
  }
}
