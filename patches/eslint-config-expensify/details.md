# `eslint-config-expensify` patches

### [eslint-config-expensify+4.0.25+001+compiler-free-oxlint-presets.patch](eslint-config-expensify+4.0.25+001+compiler-free-oxlint-presets.patch)

- Reason:

    Oxlint uses the shared presets' rule settings. Loading the ESLint TypeScript and Jest plugins to get those settings also loads the classic TypeScript compiler. The Oxlint loader reads the TypeScript rule settings directly and skips importing the Jest plugin.
