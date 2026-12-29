/**
 * Two edges of the local store that hold somebody's unsent work.
 *
 * 1. The database file. Business data has its own schema, so the mirror starts in
 *    a file no earlier build has used, and the files that mirrored the tables
 *    shared with personal Waves are deleted.
 * 2. The web store's retained-work stamp: the owner a held queue belongs to,
 *    which is what stops a shared browser draining one person's queue into
 *    another person's account.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  dirExists: true,
  files: new Map<string, boolean>(),
  deleted: [] as string[],
  failDelete: new Set<string>(),
  throwOnImport: false,
}));

vi.mock('expo-file-system', () => {
  if (fs.throwOnImport) throw new Error('no native module');
  class Directory {
    constructor(
      readonly base: unknown,
      readonly name: string,
    ) {}
    get exists(): boolean {
      return fs.dirExists;
    }
  }
  class File {
    readonly name: string;
    constructor(_dir: Directory, name: string) {
      this.name = name;
    }
    get exists(): boolean {
      return fs.files.get(this.name) ?? false;
    }
    delete(): void {
      if (fs.failDelete.has(this.name)) throw new Error('EBUSY');
      fs.deleted.push(this.name);
      fs.files.delete(this.name);
    }
  }
  return { Directory, File, Paths: { document: 'doc' } };
});

async function freshRemove() {
  vi.resetModules();
  return (await import('@/sync/databaseFile')).removeOldDatabaseFiles;
}

beforeEach(() => {
  fs.dirExists = true;
  fs.files.clear();
  fs.deleted.length = 0;
  fs.failDelete.clear();
  fs.throwOnImport = false;
});

describe('removeOldDatabaseFiles', () => {
  it('opens a file no earlier build has used', async () => {
    expect(await import('@/sync/databaseFile')).toHaveProperty(
      'DATABASE_NAME',
      'waves-business.db',
    );
  });

  it('deletes the shared-table databases with their sidecars, and leaves the new one', async () => {
    for (const name of ['baaki.db', 'waves.db', 'waves.db-wal', 'waves-business.db'])
      fs.files.set(name, true);
    await (
      await freshRemove()
    )();
    expect(fs.deleted.sort()).toEqual(['baaki.db', 'waves.db', 'waves.db-wal']);
    expect(fs.files.get('waves-business.db')).toBe(true);
  });

  it('runs once per launch however often it is asked', async () => {
    const remove = await freshRemove();
    expect(remove()).toBe(remove());
    await remove();
  });

  it('keeps deleting the rest when one file refuses', async () => {
    fs.files.set('waves.db', true);
    fs.files.set('waves.db-wal', true);
    fs.failDelete.add('waves.db');
    await (
      await freshRemove()
    )();
    expect(fs.deleted).toEqual(['waves.db-wal']);
  });

  it('does nothing when there is no SQLite directory yet', async () => {
    fs.dirExists = false;
    fs.files.set('waves.db', true);
    await (
      await freshRemove()
    )();
    expect(fs.deleted).toEqual([]);
  });

  it('never rejects when the filesystem module cannot load', async () => {
    fs.throwOnImport = true;
    const remove = await freshRemove();
    await expect(remove()).resolves.toBeUndefined();
  });
});

describe('web store — retained work', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  async function store() {
    const { createLocalStore } = await import('@/sync/driver.web');
    const s = createLocalStore();
    await s.ready();
    return s;
  }

  it('drops the mirror, keeps the queue, and stamps the owner', async () => {
    const s = await store();
    await s.putRows([{ table: 'expenses', id: 'e1', groupId: 'g1', seq: 1, row: {} }] as never);
    await s.writeCursors({ g1: 1 });
    await s.writeQueue([{ clientMutationId: 'm1' }] as never);

    await s.retainUnsent('alice', '2026-09-01T00:00:00Z');

    expect(await s.readRows()).toEqual([]);
    expect(await s.readCursors()).toEqual({});
    expect(await s.readQueue()).toHaveLength(1);
    expect(await s.readRetained()).toEqual({
      ownerId: 'alice',
      retainedAt: '2026-09-01T00:00:00Z',
    });

    await s.clearRetained();
    expect(await s.readRetained()).toBeNull();
  }, 15_000);

  it('reads a stamp that is not a stamp as nothing held', async () => {
    const s = await store();
    await AsyncStorage.setItem('waves-business:retained', JSON.stringify({ ownerId: 42 }));
    expect(await s.readRetained()).toBeNull();
    await AsyncStorage.setItem('waves-business:retained', '{not json');
    expect(await s.readRetained()).toBeNull();
  });

  it('writes nothing for an empty batch of rows', async () => {
    const s = await store();
    const setItem = vi.spyOn(AsyncStorage, 'setItem');
    await s.putRows([]);
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});
