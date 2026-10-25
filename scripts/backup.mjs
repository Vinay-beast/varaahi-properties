import {spawnSync} from 'node:child_process';import {mkdir,writeFile,readFile} from 'node:fs/promises';import {createHash,randomUUID} from 'node:crypto';import {join} from 'node:path';
const dir=join('backups',new Date().toISOString().replace(/[:.]/g,'-'));await mkdir(dir,{recursive:true});
function command(args){const r=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});if(r.status!==0)throw new Error('Backup command failed: '+args.slice(0,3).join(' '));return r.stdout;}
const database=join(dir,'database.sql');command(['d1','export','DB','--remote','--output',database]);
const tables=JSON.parse(command(['d1','execute','DB','--remote','--command',"SELECT name FROM sqlite_master WHERE type='table' AND name='content_media'",'--json']))[0].results;
const mediaQuery='SELECT file_key,thumb_key,mime_type FROM property_media WHERE ready=1'+(tables.length?' UNION ALL SELECT file_key,thumb_key,mime_type FROM content_media WHERE ready=1':'');
const rows=JSON.parse(command(['d1','execute','DB','--remote','--command',mediaQuery,'--json']))[0].results;
const manifest=[];
for(const row of rows){for(const key of [row.file_key,row.thumb_key].filter(Boolean)){
 if(!/^[a-z0-9/-]+\.(webp|pdf)$/.test(key))throw new Error('Unsafe media key');const file=join(dir,key.replaceAll('/','_'));command(['r2','object','get',`varaahi-properties-media/${key}`,'--remote','--file',file]);const bytes=await readFile(file);manifest.push({key,file,mime:row.mime_type,sha256:createHash('sha256').update(bytes).digest('hex')});
}}
await writeFile(join(dir,'media-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const restore=spawnSync('python',['-c',"import sqlite3,sys,json; d=sqlite3.connect(':memory:'); d.executescript(open(sys.argv[1],encoding='utf-8').read()); assert d.execute('PRAGMA integrity_check').fetchone()[0]=='ok'; assert not d.execute('PRAGMA foreign_key_check').fetchall(); print(json.dumps({t:d.execute('SELECT COUNT(*) FROM '+t).fetchone()[0] for t in ['properties','property_media','enquiries','site_settings']}))",database],{encoding:'utf8'});
if(restore.status!==0)throw new Error('Export restore verification failed');
// Isolated private object verifies the upload/download recovery commands without changing live media.
const fixture=join(dir,'recovery-check.txt'),roundtrip=join(dir,'recovery-check-restored.txt'),key=`_recovery-check/${randomUUID()}.txt`;
await writeFile(fixture,'Varaahi backup recovery verification\n');
try{command(['r2','object','put',`varaahi-properties-media/${key}`,'--remote','--file',fixture,'--content-type','text/plain']);command(['r2','object','get',`varaahi-properties-media/${key}`,'--remote','--file',roundtrip]);if(!(await readFile(fixture)).equals(await readFile(roundtrip)))throw new Error('R2 recovery checksum mismatch');}finally{command(['r2','object','delete',`varaahi-properties-media/${key}`,'--remote']);}
await writeFile('docs/backup-verification.json',JSON.stringify({time:new Date().toISOString(),databaseExport:true,sqliteRestoreIntegrity:'ok',foreignKeys:'ok',rowCounts:JSON.parse(restore.stdout),mediaObjectsBackedUp:manifest.length,r2RecoveryRoundTrip:'passed',automaticSchedule:false},null,2)+'\n');
console.log('Database export, SQLite restore, and R2 recovery roundtrip verified. Private backup: '+dir);
