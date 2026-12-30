import retryDynamicImport from '@src/utils/retryDynamicImport';

// Jest resolves the bare path to the file native loads, not to the web one
describe('retryDynamicImport on native', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('resolves with the imported module', async () => {
        // Given an import that succeeds
        const importedModule = {default: 'translations'};

        // When it goes through the native implementation
        const result = retryDynamicImport(() => Promise.resolve(importedModule), 'locale:en');

        // Then the caller gets the module, because native adds nothing to a successful import
        await expect(result).resolves.toBe(importedModule);
    });

    it.each([new Error('failed'), 'failed'])('logs and rejects with an Error without retrying when the import fails with %p', async (failure) => {
        // Given a failing import, which native cannot retry because it has no sessionStorage to count attempts in
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        const moduleImport = jest.fn().mockRejectedValue(failure);

        // When it goes through the native implementation
        const result = retryDynamicImport(moduleImport, 'locale:en');

        // Then the caller can surface an Error, and the failure is logged after a single attempt
        await expect(result).rejects.toEqual(new Error('failed'));
        expect(moduleImport).toHaveBeenCalledTimes(1);
        expect(consoleError).toHaveBeenCalledWith(expect.any(String), failure);
    });
});
