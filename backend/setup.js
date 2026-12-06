import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const path=new URL('./.env',import.meta.url);
let s=existsSync(path)?readFileSync(path,'utf8'):'';
if(!s.trim()) s=readFileSync(new URL('./.env.example',import.meta.url),'utf8');
if(!/^JWT_SECRET=.{32,}$/m.test(s)){s=s.replace(/^JWT_SECRET=.*$/m,'');s+='\nJWT_SECRET='+randomBytes(48).toString('hex')+'\n';}
writeFileSync(path,s,{mode:0o600}); console.log('Local environment configured.');
