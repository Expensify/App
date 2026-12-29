/** Filter a set without replacing it when every value still qualifies. */
function filterSet<T>(values: ReadonlySet<T>, predicate: (value: T) => boolean): ReadonlySet<T> {
    let filtered: Set<T> | undefined;
    for (const value of values) {
        if (!predicate(value)) {
            filtered ??= new Set(values);
            filtered.delete(value);
        }
    }
    return filtered ?? values;
}

export default filterSet;
