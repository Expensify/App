import ONYXKEYS from '@src/ONYXKEYS';

type UseOnyxOptions = {selector?: (value: unknown) => unknown};

type ActualOnyx = {useOnyx: (key: string, options?: UseOnyxOptions) => unknown};

/**
 * Builds a `react-native-onyx` module whose `useOnyx` serves the live personal details list from `getPersonalDetails`
 * and reads every other key from the real store. Use it as the factory of `jest.mock('react-native-onyx', ...)`.
 *
 * Pass `getOnyxData` when the component under test reads a key through the unwrapped `useOnyx` rather than
 * `@hooks/useOnyx`, as `useReportWorkspaceIcon` does for the policy row. Those keys are served from the same map the
 * wrapper's mock uses, so the test still needs no Onyx seeding.
 */
function mockOnyxWithLivePersonalDetails(getPersonalDetails: () => unknown, getOnyxData?: () => Record<string, unknown>) {
    const actualOnyx = jest.requireActual<ActualOnyx>('react-native-onyx');
    return {
        __esModule: true,
        ...actualOnyx,
        useOnyx: (key: string, options?: UseOnyxOptions) => {
            if (key === ONYXKEYS.PERSONAL_DETAILS_LIST) {
                const personalDetails = getPersonalDetails();
                return [options?.selector ? options.selector(personalDetails) : personalDetails, {status: 'loaded'}];
            }
            const onyxData = getOnyxData?.();
            if (onyxData && key in onyxData) {
                const value = onyxData[key];
                return [options?.selector ? options.selector(value) : value, {status: 'loaded'}];
            }
            return actualOnyx.useOnyx(key, options);
        },
    };
}

export default mockOnyxWithLivePersonalDetails;
