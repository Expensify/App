import type * as WebCameraModule from '@hooks/useWebCamera.web';

describe('web camera permission preload', () => {
    const originalPermissions = navigator.permissions;

    afterEach(() => {
        Object.defineProperty(navigator, 'permissions', {value: originalPermissions, configurable: true});
    });

    it.each([
        undefined,
        {},
        {
            query: () => {
                throw new Error('unsupported camera query');
            },
        },
        {query: () => Promise.reject(new Error('unsupported camera query'))},
    ])('does not crash scan module initialization for unsupported queries: %p', async (permissions) => {
        // Given missing or failing permission querying before the scan module loads
        Object.defineProperty(navigator, 'permissions', {value: permissions, configurable: true});

        // When the camera hook preloads its permission
        let cameraModule: typeof WebCameraModule | undefined;
        jest.isolateModules(() => {
            cameraModule = jest.requireActual<typeof WebCameraModule>('@hooks/useWebCamera.web');
        });
        await Promise.resolve();

        // Then module initialization completes without a synchronous throw or escaped rejection
        expect(cameraModule?.default).toEqual(expect.any(Function));
    });
});
