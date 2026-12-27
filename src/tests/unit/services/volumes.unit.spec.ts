import { afterEach, describe, expect, it, vi } from 'vitest';
import { folderLabel } from '@/services/volumes';

const DISK = 'u-54ddfcf5-7fbf-4b92-814a-0123456789ab';
const API = 'http://nas.local/apps/nas-file-manager/api';

function picked(path: string) {
  return { name: 'photo.png', path, url: `${API}/downloads?path=${encodeURIComponent(path)}` };
}

function answer(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('folder of a NAS file', () => {
  it('starts with the name of the disk, read from the application that chose the file', async () => {
    const fetchMock = answer([{ id: DISK, name: 'Dati', kind: 'internal' }]);

    expect(await folderLabel(picked(`/${DISK}/Foto/2026/photo.png`))).toBe('Dati / Foto / 2026');
    expect(await folderLabel(picked(`/${DISK}/photo.png`))).toBe('Dati');
    expect(fetchMock).toHaveBeenCalledWith(`${API}/volumes`, { signal: undefined });
  });

  it('never shows the identifier of a disk whose name is not known', async () => {
    for (const body of [[], [{ id: DISK }], { error: 'unavailable' }]) {
      answer(body);
      expect(await folderLabel(picked(`/${DISK}/Foto/photo.png`))).toBe('Foto');
      expect(await folderLabel(picked(`/${DISK}/photo.png`))).toBeNull();
    }
    answer({}, 503);
    expect(await folderLabel(picked(`/${DISK}/Foto/photo.png`))).toBe('Foto');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    expect(await folderLabel(picked(`/${DISK}/Foto/photo.png`))).toBe('Foto');
  });

  it('has nothing to ask for a file outside every disk', async () => {
    const fetchMock = answer([]);
    expect(await folderLabel(picked('/photo.png'))).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
