// es-module-lexer API on top of its pure-JS build; see noWasmPreload.cjs.
const {parse} = require('es-module-lexer/js');

module.exports = {init: Promise.resolve(), initSync() {}, parse};
