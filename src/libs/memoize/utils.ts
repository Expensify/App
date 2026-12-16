import type TakeFirst from '@src/types/utils/TupleOperations';

import {deepEqual, shallowEqual} from 'fast-equals';

import type {ClientOptions, IsomorphicFn, KeyComparator, Options} from './types';

import DEFAULT_OPTIONS from './const';

function getEqualityComparator<Fn extends IsomorphicFn, MaxArgs extends number, Key>(opts: Options<Fn, MaxArgs, Key>): KeyComparator<Key> {
    // Use the custom equality comparator if it is provided
    if (typeof opts.equality === 'function') {
        return opts.equality;
    }

    if (opts.equality === 'shallow') {
        return shallowEqual;
    }

    return deepEqual;
}

function mergeOptions<Fn extends IsomorphicFn, MaxArgs extends number, Key>(options?: ClientOptions<Fn, MaxArgs, Key>): Options<Fn, MaxArgs, Key> {
    if (!options) {
        return DEFAULT_OPTIONS;
    }
    return {...DEFAULT_OPTIONS, ...options};
}
function truncateArgs<T extends unknown[], MaxArgs extends number = T['length']>(args: T, maxArgs?: MaxArgs): TakeFirst<T, MaxArgs> {
    // Hot paths are declared explicitly to avoid the overhead of the slice method
    let truncatedArgs: unknown[];

    if (maxArgs === undefined) {
        truncatedArgs = args;
    } else if (maxArgs >= args.length) {
        truncatedArgs = args;
    } else if (maxArgs === 0) {
        truncatedArgs = [];
    } else if (maxArgs === 1) {
        truncatedArgs = [args[0]];
    } else if (maxArgs === 2) {
        truncatedArgs = [args[0], args[1]];
    } else if (maxArgs === 3) {
        truncatedArgs = [args[0], args[1], args[2]];
    } else {
        truncatedArgs = args.slice(0, maxArgs);
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- TakeFirst is computed from the generic tuple T, so TypeScript cannot match it to the arguments kept above
    return truncatedArgs as unknown as TakeFirst<T, MaxArgs>;
}

export {mergeOptions, getEqualityComparator, truncateArgs};
