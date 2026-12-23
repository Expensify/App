/**
 * A read-only `{reportID: value}` object whose values are computed the first time they are read. Names and statuses
 * are needed only for the reports on screen, so computing them for every report up front would waste the startup.
 *
 * A value is stored on the object itself once read, so later reads are plain property reads. Only a miss goes through
 * the Proxy prototype, which computes the value. The LHN reads thousands of them on every reorder. Enumerating the map
 * lists only the values read so far, so read values by reportID.
 */

/** `isStored` says whether the value just read is the one the part keeps, as opposed to a stand-in it doesn't keep, such as the name of a report while it is being named */
function createLazyReportMap<TValue>(readValue: (reportID: string) => TValue | undefined, isStored: (reportID: string) => boolean): Record<string, TValue> {
    const computeOnMiss = new Proxy<Record<string, TValue>>(
        {},
        {
            get: (_target, key, receiver: Record<string, TValue>) => {
                if (typeof key !== 'string') {
                    return undefined;
                }
                const value = readValue(key);
                if (value !== undefined && isStored(key)) {
                    Object.defineProperty(receiver, key, {value, enumerable: true, configurable: true, writable: false});
                }
                return value;
            },
            has: (_target, key) => typeof key === 'string' && readValue(key) !== undefined,
            set: () => false,
        },
    );
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Object.create returns any; the prototype gives it the map's shape
    return Object.create(computeOnMiss) as Record<string, TValue>;
}

export default createLazyReportMap;
