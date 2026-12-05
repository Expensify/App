const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');

const appRequire = createRequire(path.resolve('package.json'));
const {TraceMap, decodedMappings, originalPositionFor} = appRequire('@jridgewell/trace-mapping');
const thresholds = [0, 30];
const maxSources = 32;
const minimumAnchors = 24;

function summarizeSymbolication(file) {
    const map = new TraceMap(readFileSync(file, 'utf8'));
    const sources = map.resolvedSources
        .map((source, index) => ({source, index}))
        .filter(({source}) => source.includes('/src/') && !source.includes('/node_modules/'))
        .sort((a, b) => (a.source < b.source ? -1 : Number(a.source > b.source)));
    const count = Math.min(maxSources, sources.length);
    const samples = new Map();
    for (let i = 0; i < count; i += 1) {
        const {index} = sources[Math.floor((i * sources.length) / count)];
        samples.set(index, new Array(thresholds.length).fill(null));
    }
    const lines = decodedMappings(map);
    for (let line = 0; line < lines.length; line += 1) {
        for (const [column, source, originalLine, originalColumn, name] of lines[line]) {
            const matches = samples.get(source);
            if (!matches) {
                continue;
            }
            for (let i = 0; i < thresholds.length; i += 1) {
                const anchor = matches[i];
                if (originalLine < thresholds[i] || (anchor && (originalLine > anchor.originalLine || (originalLine === anchor.originalLine && originalColumn >= anchor.originalColumn)))) {
                    continue;
                }
                matches[i] = {line: line + 1, column, originalLine, originalColumn, name};
            }
        }
    }

    const symbolicated = [];
    for (const [source, matches] of samples) {
        for (const match of matches.filter(Boolean)) {
            const location = originalPositionFor(map, {line: match.line, column: match.column});
            const expectedName = match.name === undefined ? null : map.names[match.name];
            if (location.source !== map.resolvedSources[source] || location.line !== match.originalLine + 1 || location.column !== match.originalColumn || location.name !== expectedName) {
                throw new Error('A Hermes offset did not resolve to its expected original location');
            }
            symbolicated.push([location.source, location.line, location.column, location.name]);
        }
    }
    if (symbolicated.length < minimumAnchors) {
        throw new Error(`Only ${symbolicated.length} App offsets could be compared`);
    }
    const sha256 = createHash('sha256').update(JSON.stringify(symbolicated)).digest('hex');
    return {count: symbolicated.length, sha256};
}

console.log(JSON.stringify(summarizeSymbolication(process.argv[2])));
