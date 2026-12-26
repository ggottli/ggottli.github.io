import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync('engine.js', 'utf8');
const body = ['start', 'flip', 'dest', 'applyStep', 'maxUse', 'legalSteps'].map((name) => {
  const i = src.indexOf('  function ' + name + '(');
  if (i < 0) throw Error(name);
  return src.slice(i, src.indexOf('\n  }', i) + 4);
});
body.push(src.slice(src.indexOf('  const maxPt'), src.indexOf('  const pips')));
writeFileSync(
  'supabase/functions/backgammon/rules.js',
  '// Generated from engine.js by node tools/rules.mjs\n' +
    body.join('\n') +
    '\nexport {start,flip,legalSteps};\n',
);
