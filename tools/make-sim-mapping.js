// Regenerates mappings/sim-room.json from the simulated room geometry (js/simroom.js).
// usage: node tools/make-sim-mapping.js
const path = require('path'), fs = require('fs');
const R = require(path.join(__dirname, '..', 'js', 'simroom.js'));
const out = path.join(__dirname, '..', 'mappings', 'sim-room.json');
fs.writeFileSync(out, JSON.stringify(R.buildMapping(), null, 1));
console.log('wrote', out);
