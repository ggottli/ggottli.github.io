// Run in the authenticated project owner's terminal. Uses the CLI's credential store.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
function cli(args, json = false) {
  const call = spawnSync('npx', ['supabase', ...args, ...(json ? ['--output', 'json'] : [])], {
    encoding: 'utf8',
    stdio: ['inherit', json ? 'pipe' : 'inherit', 'inherit'],
  });
  if (call.status !== 0) throw Error('Supabase command failed: ' + args.slice(0, 2).join(' '));
  if (json) {
    try {
      return JSON.parse(call.stdout);
    } catch {
      throw Error('Expected CLI JSON output');
    }
  }
}
const projects = cli(['projects', 'list'], true);
const matches = (projects.projects ?? projects).filter((p) => p.name.trim().toLowerCase() === 'backgammon');
if (matches.length !== 1)
  throw Error('Expected exactly one Backgammon project. Check npx supabase projects list.');
const p = matches[0],
  ref = p.ref || p.id;
if (ref!=='bwbpreahgjuflhekxwec') throw Error('Invalid project reference');
const orgs = cli(['orgs', 'list'], true);
const org = (orgs.organizations ?? orgs).find((o) =>
  [o.id, o.slug].filter(Boolean).includes(p.organization_id || p.organization_slug),
);
if (!org || !/^gottlieb[ -]+softwares?$/i.test(org.name.trim()))
  throw Error('Expected the Gottlieb Software organization.');
console.log('Connecting to', org.name, p.name, ref);
const target = '--remote=' + ref;
const keys = cli(['projects', 'api-keys', target], true);
const key = (Array.isArray(keys)?keys:keys.keys??keys.data??[])
  .map((k) => k.api_key)
  .find((k) => /^sb_publishable_[A-Za-z0-9_-]{15,}$/.test(k));
if (!key) throw Error('Enable a publishable browser key for Backgammon');
cli(['db', 'push', target, '--dry-run']);
cli(['db', 'push', target, '--yes']);
cli(['config', 'push', target, '--yes']);
cli(['functions', 'deploy', 'backgammon', target, '--use-api', '--no-verify-jwt']);
const url = 'https://' + ref + '.supabase.co';
let status;
for(let attempt=0;attempt<10;attempt++){
 const check=await fetch(url+'/functions/v1/backgammon',{method:'POST',headers:{apikey:key}});
 status=check.status;
 if(status===401)break;
 await new Promise(r=>setTimeout(r,2000));
}
if(status!==401) throw Error('Expected guest access to be denied. Verify the Edge deployment.');
writeFileSync('cloud-config.js', 'const bgCloudConfig = ' + JSON.stringify({ url, key }) + ';\n');
await import('./cache.mjs');
console.log('Backgammon configured. No private key was written.');
