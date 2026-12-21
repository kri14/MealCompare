// Ordered migration registry. Add new files as migrations/NNN_name.ts and append them here; never edit applied ones.
import init001 from './migrations/001_init.js';
export const MIGRATIONS: { name: string; sql: string }[] = [{ name: '001_init', sql: init001 }];
