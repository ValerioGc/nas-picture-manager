import type { PickedFile, VolumeName } from '@/types/types';

function isVolumeName(value: unknown): value is VolumeName {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as VolumeName).id === 'string' &&
    typeof (value as VolumeName).name === 'string'
  );
}

/** The disks of the application the file was chosen in, none when they cannot be read. */
async function fetchVolumeNames(file: PickedFile, signal?: AbortSignal): Promise<VolumeName[]> {
  try {
    const response = await fetch(new URL('volumes', file.url).href, { signal });
    const names: unknown = response.ok ? await response.json() : [];
    return Array.isArray(names) ? names.filter(isVolumeName) : [];
  } catch {
    return [];
  }
}

/** Folder shown to the user, with the name of the disk in place of its identifier. */
export async function folderLabel(file: PickedFile, signal?: AbortSignal): Promise<string | null> {
  const [disk, ...folders] = file.path.split('/').filter(Boolean).slice(0, -1);
  if (!disk) {
    return null;
  }
  const volume = (await fetchVolumeNames(file, signal)).find(({ id }) => id === disk);
  return [volume?.name, ...folders].filter(Boolean).join(' / ') || null;
}
