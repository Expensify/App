/** Adapts table selections for array-based actions without rebuilding the array on unrelated renders. */
function useSelectedKeysArray<TKey>(selectedKeys: ReadonlySet<TKey>): TKey[] {
    return Array.from(selectedKeys);
}

export default useSelectedKeysArray;
