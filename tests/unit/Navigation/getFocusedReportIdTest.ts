import Navigation from '@libs/Navigation/Navigation';

describe('Navigation.getFocusedReportId', () => {
    let consoleErrorSpy: jest.SpyInstance;

    beforeEach(() => {
        consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
    });

    it('does not log an error when called before the navigation container is ready', () => {
        // Given no NavigationContainer is mounted, like the first render of useRootNavigationState at app start

        // When the selector runs with the undefined state useRootNavigationState passes before the container is ready
        const reportID = Navigation.getFocusedReportId(undefined);

        // Then it returns no report and skips navigationRef.getState(), which would log a console.error that Sentry ships as an error log
        expect(reportID).toBeUndefined();
        expect(consoleErrorSpy).not.toHaveBeenCalled();
    });
});
