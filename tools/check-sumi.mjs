// Every line Sumi can say has to have a cat in it. Run by `npm run sumi`, and before every build.
import { build } from 'vite'
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url'
const out = mkdtempSync(join(tmpdir(), 'sumi-')); await build({ logLevel: 'error', configFile: false, build: { ssr: 'tools/sumi-lines.ts', outDir: out, emptyOutDir: true, copyPublicDir: false, rollupOptions: { output: { entryFileNames: 'lines.mjs' } } } })
const { report } = await import(pathToFileURL(join(out, 'lines.mjs')).href), r = report()
for (const b of r.bad) console.error('NO CAT PUN  ' + b); for (const b of r.twice) console.error('SAID TWICE  ' + b); for (const b of r.wrong) console.error('CHECK WRONG ' + b)
console.log(`${r.count} lines of Sumi, ${r.bad.length} without a cat pun`); if (r.bad.length + r.twice.length + r.wrong.length) process.exit(1)
