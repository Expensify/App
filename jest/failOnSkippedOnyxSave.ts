import detectSkippedOnyxSaves from '@libs/detectSkippedOnyxSaves';

const skippedKeys = new Set<string>();
detectSkippedOnyxSaves((key) => {
    skippedKeys.add(key);
});

afterEach(() => {
    const keys = [...skippedKeys];
    skippedKeys.clear();
    if (keys.length > 0) {
        throw new Error(`Onyx skipped saving ${keys.join(', ')} because the cached value was edited in place. Edit a copy instead.`);
    }
});
