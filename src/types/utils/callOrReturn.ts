type Func<T extends unknown[], R> = (...args: T) => R;

function callOrReturn<TArgs extends unknown[], TReturn>(value: TReturn | Func<TArgs, TReturn>, ...args: TArgs): TReturn {
    if (typeof value === 'function') {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Unconstrained TReturn can itself be a function type, so typeof value === 'function' cannot narrow value to Func<TArgs, TReturn>.
        return (value as Func<TArgs, TReturn>)(...args);
    }

    return value;
}

export default callOrReturn;
