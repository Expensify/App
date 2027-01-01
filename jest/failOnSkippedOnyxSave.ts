import detectSkippedOnyxSaves from '@libs/detectSkippedOnyxSaves';

const skippedKeys = new Set<string>();
detectSkippedOnyxSaves((key) => {
    skippedKeys.add(key);
});

afterEach(() => {
    const keys = [...skippedKeys];
    skippedKeys.clear();
    if (keys.length > 0) {
        throw new Error(`${keys.join(', ')} was edited in place, so Onyx saw no change and did not save or broadcast it. Edit a copy instead.`);
    }
});
