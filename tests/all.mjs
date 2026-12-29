// Runs every test in a hidden browser: node tests/all.mjs            all of them
//                                      node tests/all.mjs cta typing  only these
// SITE=https://… node tests/all.mjs tests a published copy instead of this folder.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), only = process.argv.slice(2); fs.mkdirSync(path.join(here, 'shots'), { recursive: true });
const up = async () => { try { return (await fetch('http://localhost:8770/')).ok; } catch { return false; } };
const server = process.env.SITE || await up() ? null : spawn(process.execPath, [path.join(here, '../tools/serve.mjs')], { stdio: 'ignore' }); for (let i = 0; i < 40 && !process.env.SITE && !await up(); i++) await new Promise(r => setTimeout(r, 100));
const run = f => new Promise(done => { let o = ''; const c = spawn(process.execPath, [path.join(here, f)]); c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', code => done({ f, code, o })); });
let bad = 0;
for (const { f, code, o } of await Promise.all(fs.readdirSync(here).filter(f => f.endsWith('.test.cjs') && (!only.length || only.some(x => f.startsWith(x)))).map(run))) {
  // pictures of the live site that cannot be loaded are not the editor's fault
  const lines = o.split('\n'), wrong = lines.filter(l => /^FAIL|^EXC|^(error|warning) |Error:/.test(l)), good = lines.filter(l => l.startsWith('ok')).length;
  const no = code || wrong.length || !good; if (no) bad++; console.log(`${no ? 'FAILED' : 'passed'}  ${f}  ${good} checks`); for (const l of no && !wrong.length ? lines.slice(-8) : wrong) console.log('        ' + l.slice(0, 400));
}
server?.kill(); process.exit(bad ? 1 : 0);
