import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Ledger, type LedgerState } from './ledger.js';

export class JsonFileStore {
  constructor(public readonly path: string) {}

  async load(): Promise<Ledger> {
    let raw: string;
    try {
      raw = await readFile(this.path, 'utf8');
    } catch (err: any) {
      if (err?.code === 'ENOENT') return new Ledger();
      throw err;
    }
    if (!raw.trim()) return new Ledger();
    const state = JSON.parse(raw) as LedgerState;
    return Ledger.fromJSON(state);
  }

  async save(ledger: Ledger): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });
    const tmp = `${this.path}.tmp-${process.pid}`;
    await writeFile(tmp, JSON.stringify(ledger.toJSON(), null, 2), 'utf8');
    const { rename } = await import('node:fs/promises');
    await rename(tmp, this.path);
  }
}
