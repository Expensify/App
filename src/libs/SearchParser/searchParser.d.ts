/**
 * Types for the parser that `npm run generate-search-parser` generates from searchParser.peggy. The declarations
 * TypeScript would derive from the generated JavaScript make every parameter required.
 */
type ParseOptions = {
    startRule?: string;
    // Makes `parse` return the parser state instead of throwing on input it can't fully parse.
    peg$library?: boolean;
};

declare function parse(input: string, options?: ParseOptions): unknown;
declare const StartRules: string[];
declare class SyntaxError extends Error {}

export {parse, StartRules, SyntaxError};
