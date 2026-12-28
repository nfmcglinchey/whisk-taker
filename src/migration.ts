import type {Backup,RecordMeta} from './db';
/** Read-only, versioned local inventory. No tenant binding or uploads happen in Phase 3.1. */
export function migrationInventory(backup:Backup){
 const tables={recipes:backup.recipes,assets:backup.assets,collections:backup.collections,categories:backup.categories??[],groceries:backup.groceries??[],eaters:backup.eaters??[],meals:backup.meals??[],kitchen:backup.kitchen??[]};
 const inventories=Object.fromEntries(Object.entries(tables).map(([name,rows])=>[name,(rows as RecordMeta[]).filter(r=>r.deletedAt===null).map(r=>({id:r.id,revision:r.revision,schemaVersion:r.schemaVersion,updatedAt:r.updatedAt}))]));
 return {format:'whisk-taker-migration-inventory' as const,version:1,backupVersion:backup.version,exportedAt:backup.exportedAt,tables:inventories};
}
