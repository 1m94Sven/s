import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const writeFile = vi.fn();
const share = vi.fn();
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile }, Directory: { Cache: 'CACHE' }, Encoding: { UTF8: 'utf8' } }));
vi.mock('@capacitor/share', () => ({ Share: { share } }));
import { lastBackupAt, saveBackup } from '@/lib/backupReminder';

describe('Backup in der installierten App', () => {
  beforeEach(() => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    writeFile.mockReset().mockResolvedValue({ uri: 'file:///cache/b.json' });
    share.mockReset().mockResolvedValue({});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('schreibt die Datei und öffnet das Teilen-Menü', async () => {
    expect(await saveBackup()).toBe(true);
    const f = writeFile.mock.calls[0][0];
    expect(f.path).toMatch(/^heben-backup-.*\.json$/);
    expect(JSON.parse(f.data).app).toBe('forge');
    expect(share.mock.calls[0][0].files).toEqual(['file:///cache/b.json']);
    expect(lastBackupAt()).toBeGreaterThan(0);
  });

  it('zählt einen Abbruch nicht als Backup', async () => {
    share.mockRejectedValue(new Error('Share canceled'));
    expect(await saveBackup()).toBe(false);
    expect(lastBackupAt()).toBeNull();
  });

  it('meldet echte Fehler weiter', async () => {
    writeFile.mockRejectedValue(new Error('disk full'));
    await expect(saveBackup()).rejects.toThrow('disk full');
    expect(lastBackupAt()).toBeNull();
  });
});
