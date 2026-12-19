/**
 * --jitless turns WebAssembly off. jest-runtime 30 uses es-module-lexer's WASM build (hasEsmSyntax), so under --jitless
 * this swaps it for the package's pure-JS build (`es-module-lexer/js`), wrapped to keep the initSync/init API.
 * Loaded with `node --require` before Jest; does nothing when WebAssembly exists.
 */
const Module = require('module');
const path = require('path');

if (typeof WebAssembly === 'undefined') {
    const shimPath = path.join(__dirname, 'esModuleLexerNoWasm.cjs');
    const originalResolve = Module._resolveFilename;
    Module._resolveFilename = function resolveFilename(request, ...rest) {
        if (request === 'es-module-lexer') {
            return shimPath;
        }
        return originalResolve.call(this, request, ...rest);
    };
}
