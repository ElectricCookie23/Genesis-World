// The fingerprint (printfn.cjs) of a ready-made age as it is published: a packed file of the Ages panel is unpacked
// and read as the page reads it. readyage.cjs compares it with the world the page's worker grows.
// Usage: npx tsx scripts/checks/ageprint.ts <file.json.gz> [parts to open, with commas]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeSave } from '../../src/sim/portable';
const print = createRequire(import.meta.url)('./printfn.cjs') as (save: unknown, detail?: string[]) => unknown;
import { Simulation } from '../../src/sim/simulation';
import { loadSimulation, saveSimulation } from '../../src/sim/snapshot';
// (as the page does it: the file is loaded into a world, and it is that world which is fingerprinted. A world just
// loaded is not, field for field, the save it was loaded from: some things are worked out afresh on loading.)
const save = decodeSave(gunzipSync(readFileSync(process.argv[2]!)).toString());
const sim = new Simulation(save.seed, save.gridN);
loadSimulation(sim, save);
process.stdout.write(JSON.stringify(print(saveSimulation(sim, 'print'), (process.argv[3] || '').split(',').filter(Boolean))) + '\n', () => process.exit(0));
