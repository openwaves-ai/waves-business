/**
 * The mirror's file, and the end of the files it replaced.
 *
 * The app once mirrored the tables it shared with the personal Waves app into
 * `waves.db` (and `baaki.db` before that). Business data now lives in its own
 * schema with its own ids and sequence numbers, so nothing in those files may be
 * read again: a cursor from the shared tables would skip business rows, and a
 * queued personal write would be sent to the business server. The mirror
 * therefore starts empty under a new name and fills from the server, and the old
 * files are deleted rather than moved, because they hold personal groups this
 * app must not keep.
 *
 * Every failure is swallowed: a file that will not go is never opened, and the
 * next launch tries again. The filesystem module is reached for dynamically so
 * the driver's own tests can run in plain Node.
 */

export const DATABASE_NAME = 'waves-business.db';

const OLD_NAMES = ['waves.db', 'baaki.db', 'waves-forecast.db', 'waves-sms-drafts.db'] as const;

// SQLite's own; `-journal` too, for a database that was last closed without WAL.
const SIDECARS = ['', '-wal', '-shm', '-journal'] as const;

let removed: Promise<void> | null = null;

/** Settles once the old database files are gone. Never rejects. */
export function removeOldDatabaseFiles(): Promise<void> {
  removed ??= (async () => {
    try {
      const { Directory, File, Paths } = await import('expo-file-system');
      const directory = new Directory(Paths.document, 'SQLite');
      if (!directory.exists) return;
      for (const name of OLD_NAMES) {
        for (const suffix of SIDECARS) {
          try {
            const old = new File(directory, `${name}${suffix}`);
            if (old.exists) old.delete();
          } catch {
            // One file refusing to go must not keep the rest.
          }
        }
      }
    } catch {
      // No filesystem module, no document directory, nothing to delete.
    }
  })();
  return removed;
}
