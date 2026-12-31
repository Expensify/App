// Metro makes `global` the global object. The web program gets this declaration from `@types/node`, which the native program doesn't load.
declare const global: typeof globalThis;
