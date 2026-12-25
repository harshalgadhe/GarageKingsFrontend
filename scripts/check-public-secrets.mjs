import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function publicSecretIssues(text, file='input') {
 const issues=[];
 const rules=[
  ['AWS access key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['private key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['AWS secret assignment',/(?:AWS_SECRET_ACCESS_KEY|aws_secret_access_key)\s*[:=]\s*["']?[A-Za-z0-9/+=]{35,}/],
  ['private browser environment variable',/\bVITE_[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE_KEY|ACCESS_KEY|CREDENTIAL|TOKEN)[A-Z0-9_]*\s*=/],
 ];
 for(const [label,pattern]of rules)if(pattern.test(text))issues.push({file,issue:label});
 return issues;
}
function files(root){
 if(!fs.existsSync(root))return [];
 return fs.statSync(root).isDirectory()?fs.readdirSync(root).flatMap(name=>files(path.join(root,name))):[root];
}
if(process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)){
 const roots=process.argv.includes('--dist')?['dist']:['src','public',...fs.readdirSync('.').filter(x=>/^\.env(?:\.|$)/.test(x))];
 const candidates=roots.flatMap(files).filter(x=>/\.(?:js|jsx|ts|tsx|html|json|map|pem|key|txt)$/.test(x)||path.basename(x).startsWith('.env'));
 const issues=candidates.flatMap(file=>publicSecretIssues(fs.readFileSync(file,'utf8'),file));
 const envIssues=Object.keys(process.env).filter(name=>/^VITE_.*(?:SECRET|PASSWORD|PRIVATE_KEY|ACCESS_KEY|CREDENTIAL|TOKEN)/.test(name)).map(file=>({file,issue:'private browser environment variable'}));
 if(issues.length||envIssues.length){
  for(const issue of [...issues,...envIssues])console.error('Public secret check failed:',issue.file,'—',issue.issue);
  process.exitCode=1;
 }else console.log('Public secret checks passed.');
}
