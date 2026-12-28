import {test,expect} from 'vitest';
import {migrationInventory} from '../src/migration';
import type {Backup} from '../src/db';
test('migration inventory keeps IDs and revisions without content, tombstones or mutation',()=>{
 const snapshot={format:'whisk-taker-backup',version:4,exportedAt:'2026-01-01',recipes:[{id:'r1',revision:3,schemaVersion:4,updatedAt:'2026-01-01',deletedAt:null,title:'private recipe'},{id:'r2',revision:1,schemaVersion:4,updatedAt:'2026-01-01',deletedAt:'2026-02-01'}],assets:[{id:'a1',revision:1,schemaVersion:4,updatedAt:'2026-01-01',deletedAt:null,data:'private photo'}],collections:[]} as unknown as Backup;
 const before=JSON.stringify(snapshot),inventory=migrationInventory(snapshot);
 expect(inventory.tables.recipes).toEqual([{id:'r1',revision:3,schemaVersion:4,updatedAt:'2026-01-01'}]);
 expect(JSON.stringify(inventory)).not.toContain('private');expect(JSON.stringify(snapshot)).toBe(before);
});
