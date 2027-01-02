import type {ValueOf} from 'type-fest';

const getDefinedKeys = (obj: Record<string, unknown>): string[] => {
    return Object.entries(obj)
        .filter(([, value]) => value !== undefined)
        .map(([key]) => key);
};

const shallowCompare = (obj1?: Record<string, unknown>, obj2?: Record<string, unknown>): boolean => {
    if (!obj1 && !obj2) {
        return true;
    }
    if (obj1 && obj2) {
        const keys1 = getDefinedKeys(obj1);
        const keys2 = getDefinedKeys(obj2);
        return keys1.length === keys2.length && keys1.every((key) => obj1[key] === obj2[key]);
    }
    return false;
};

function filterObject<TObject extends Record<string, unknown>>(obj: TObject, predicate: (key: keyof TObject, value: ValueOf<TObject>) => boolean): TObject {
    return Object.keys(obj)
        .filter((key: keyof TObject) => predicate(key, obj[key]))
        .reduce<TObject>((result, key: keyof TObject) => {
            // eslint-disable-next-line no-param-reassign
            result[key] = obj[key];
            return result;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- filterObject starts reduce with an empty object and copies matching keys into it, so {} cannot statically satisfy generic TObject.
        }, {} as TObject);
}

function getObjectKeys<T extends Record<string, unknown>>(obj: T): Array<keyof T> {
    return Object.keys(obj) as Array<keyof T>;
}

function getObjectValues<T extends Record<string, unknown>>(obj: T): Array<ValueOf<T>> {
    // Needed for functionality
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return Object.values(obj) as Array<ValueOf<T>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasKey<T extends Record<string, unknown>>(obj: T, key: PropertyKey): key is keyof T {
    return key in obj;
}

/** Like hasKey, but ignores inherited names like toString, for keys that come from saved data */
function hasOwnKey<T extends Record<string, unknown>>(obj: T, key: PropertyKey): key is keyof T {
    return Object.hasOwn(obj, key);
}

export {shallowCompare, getObjectValues, filterObject, isRecord, getObjectKeys, hasKey, hasOwnKey};
