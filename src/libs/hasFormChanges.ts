/** Checks whether any field differs from its initial value. Keys that aren't in the initial values are ignored. */
function normalizeField(value: unknown): unknown {
    return typeof value === 'string' ? value.trim() : value;
}

function hasFormChanges(values: Record<string, unknown> | null | undefined, initialValues: Record<string, unknown>): boolean {
    return Object.keys(initialValues).some((key) => {
        const value = values?.[key];
        if (value === undefined || value === null) {
            return false;
        }
        return normalizeField(value) !== normalizeField(initialValues[key] ?? '');
    });
}

export default hasFormChanges;
