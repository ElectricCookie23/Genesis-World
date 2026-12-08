#!/bin/bash
# A pass over the standing page checks that cover the interface's main ways, to be run after a day's changes to
# the interface: each check's last lines are printed, its verdict among them, and its whole report is kept beside
# the pictures as <check>.log (a sweep's faults may stand above its last lines). A little over two hours
# under the software renderer. One page check at a time, and not beside `npm test`.
#   npx vite build --outDir /tmp/genesis-site --emptyOutDir
#   python3 -m http.server 4173 -d /tmp/genesis-site &
#   bash scripts/checks/regress.sh /tmp/genesis-pictures
# A check that ends "THINGS WRONG" is run again by itself for its whole report: feedplace.cjs says so once in a
# while because no great event's card happened to come while it looked ("the check cannot tell"). What it sees
# of a card depends on which cards happen to come; feedshort.cjs puts a card with a long title there by hand.
# Not in this pass, for their length: fieldplay.cjs (the whole mission, 40 to 70 minutes a screen), bookpage.cjs,
# namespage.cjs, chroniclehold.cjs, memorypage.cjs, groundpage.cjs and shipholdpage.cjs (each skips a world to its late ages, a quarter of an hour), animalpage.cjs (a quarter of an hour a size), settingspage.cjs,
# keepsakepage.cjs, goalspage.cjs and lapsepage.cjs (ten minutes each), flightspage.cjs, keeppage.cjs.
# Not of the interface, and to be run after any change to the simulation: dmathpage.cjs (seconds, no server) and
# nodepage.cjs (six minutes; again with MARK=3): one seed is one world in node and in the browser, to the bit.
# After a change to how kinds of animals come into the world also releasepage.cjs (an animal set down is counted at once).
# After a change to the history engine also leftovers.ts (a minute or a few, on a ready-made age file): a country
# that ends takes its open records with it (decisions 302 to 304); and textsweep.ts on the same file: no text
# holds what only code could have put there.
# After a publication, readyage.cjs (ten minutes, no server): a published ready-made age is that world too; and
# livepage.cjs (two minutes, no server): the published site opens, and its ready-made ages open at a press.
out=${1:-/tmp/genesis-regress}
mkdir -p "$out"
cd "$(dirname "$0")/../.."
for c in "offerpage.cjs" "sidepage.cjs" "returnpage.cjs" "emptiedpage.cjs $out" "menuspage.cjs $out" "feedplace.cjs $out" "feedshort.cjs $out" "feedbeside.cjs $out" "placepage.cjs $out" "shoppage.cjs $out" "asidepage.cjs $out" "phonesweep.cjs $out" "campcards.cjs $out" "tourpage.cjs $out" "fieldpoints.cjs $out"; do
  echo "== $c $(date -u +%H:%M)"
  timeout 2400 node scripts/checks/$c > "$out/${c%% *}.log" 2>&1
  tail -4 "$out/${c%% *}.log" | cut -c1-260
done
echo "done $(date -u +%H:%M)"
