// Generate a one-time SQL seed without putting the owner's password in source control.
// Usage: node seed-owner.mjs < seed-password.txt > seed-owner.sql
import {randomBytes, pbkdf2Sync, randomUUID} from 'node:crypto';

let password = '';
for await (const chunk of process.stdin) password += chunk;
password = password.trimEnd();
if (!password || password.length > 128) throw Error('Expected owner password on stdin.');
const salt = randomBytes(16).toString('hex');
const hash = pbkdf2Sync(password, Buffer.from(salt,'hex'), 100000, 32, 'sha256').toString('hex');
const encoded = `pbkdf2:100000:${salt}:${hash}`;
process.stdout.write(`INSERT INTO users (id,username,password_hash,can_sync,created_at) VALUES ('${randomUUID()}','0000','${encoded}',1,${Date.now()}) ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash,can_sync=1;\n`);
