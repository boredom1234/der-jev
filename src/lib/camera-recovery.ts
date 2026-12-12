import { Directory, File, Paths } from 'expo-file-system';

const MARKER_NAME = 'camera-flow.json';
const PICKER_DIR_NAME = 'ImagePicker';
const RECOVERY_WINDOW_MS = 2 * 60 * 1000;

export type CameraRecovery = { uri: string } | 'empty' | null;

export function markCameraStarted(): void {
  try {
    const marker = new File(Paths.cache, MARKER_NAME);
    marker.create({ overwrite: true });
    marker.writeSync(JSON.stringify({ startedAt: Date.now() }));
  } catch (caught) {
    console.warn('Could not write the camera marker', caught);
  }
}

export function clearCameraMarker(): void {
  try {
    const marker = new File(Paths.cache, MARKER_NAME);
    if (marker.exists) {
      marker.delete();
    }
  } catch {
    // An old marker expires on its own.
  }
}

export function findInterruptedCameraPhoto(): CameraRecovery {
  try {
    const marker = new File(Paths.cache, MARKER_NAME);

    if (!marker.exists) {
      return null;
    }

    const startedAt = readStartedAt(marker);

    if (startedAt === null || Date.now() - startedAt > RECOVERY_WINDOW_MS) {
      clearCameraMarker();
      return null;
    }

    const folder = new Directory(Paths.cache, PICKER_DIR_NAME);

    if (!folder.exists) {
      return 'empty';
    }

    const newest = folder
      .list()
      .filter((entry): entry is File => entry instanceof File)
      .filter((file) => file.size > 0 && (file.modificationTime ?? 0) >= startedAt)
      .sort((a, b) => (b.modificationTime ?? 0) - (a.modificationTime ?? 0))[0];

    if (!newest) {
      return 'empty';
    }

    clearCameraMarker();
    return { uri: newest.uri };
  } catch (caught) {
    console.warn('Could not check for an interrupted camera photo', caught);
    return null;
  }
}

function readStartedAt(marker: File): number | null {
  try {
    const parsed = JSON.parse(marker.textSync()) as { startedAt?: unknown };
    const startedAt = parsed.startedAt;

    return typeof startedAt === 'number' && Number.isFinite(startedAt) ? startedAt : null;
  } catch {
    return null;
  }
}
