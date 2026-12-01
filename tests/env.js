// Loads the browser sources into Node globals, the same way build.sh joins them.
const c = require('../src/core.js'); Object.assign(global, c);
Object.assign(global, require('../src/tuner.js'));
const w = require('../src/wire.js'); Object.assign(global, w);
Object.assign(global, require('../src/wires.js'));
module.exports = global;
