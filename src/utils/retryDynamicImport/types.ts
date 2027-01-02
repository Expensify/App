type RetryDynamicImport = <T>(moduleImport: () => Promise<T>, retryKey: string) => Promise<T>;

export default RetryDynamicImport;
