import SidePanelActions from '@libs/actions/SidePanel';
import {setOnboardingRHPVariant} from '@libs/actions/Welcome';
import {navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue, setDeepLinkToOpenAfterOnboarding} from '@libs/navigateAfterOnboarding';
import Navigation from '@libs/Navigation/Navigation';

import ROUTES from '@src/ROUTES';

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        dismissModal: jest.fn((options?: {afterTransition?: () => void}) => options?.afterTransition?.()),
        navigate: jest.fn(),
        setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
    },
}));

jest.mock('@libs/actions/SidePanel', () => ({
    __esModule: true,
    default: {openSidePanel: jest.fn()},
}));

jest.mock('@libs/actions/Welcome', () => ({
    setOnboardingRHPVariant: jest.fn(),
}));

jest.mock('@libs/actions/Modal', () => ({
    setDisableDismissOnEscape: jest.fn(),
}));

const navigationMock = jest.mocked(Navigation);

describe('navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('navigates to HOME without opening the side panel when policyID is missing', () => {
        navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue(undefined);

        expect(navigationMock.dismissModal).toHaveBeenCalledTimes(1);
        expect(navigationMock.navigate).toHaveBeenCalledTimes(1);
        expect(navigationMock.navigate).toHaveBeenCalledWith(ROUTES.HOME);
        // Without a workspace there is no #admins room to surface in the side panel.
        expect(setOnboardingRHPVariant).not.toHaveBeenCalled();
        expect(SidePanelActions.openSidePanel).not.toHaveBeenCalled();
    });

    it('navigates to the Concierge DM without opening the side panel', () => {
        // Given a user who just created or joined a Submit workspace, from onboarding, the Submit plan welcome modal or the intent=submit link

        // When they are navigated after onboarding
        navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue('test-policy-id', 'concierge-report-id');

        // Then they land on the Concierge DM, where the Submit welcome is posted, because #admins stays hidden until a second member joins
        expect(navigationMock.dismissModal).toHaveBeenCalledTimes(1);
        expect(navigationMock.navigate).toHaveBeenCalledTimes(1);
        expect(navigationMock.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('concierge-report-id'));
        // And no RHP variant points the side panel at #admins
        expect(setOnboardingRHPVariant).not.toHaveBeenCalled();
        expect(SidePanelActions.openSidePanel).not.toHaveBeenCalled();
    });

    it('navigates to the Concierge route when the Concierge DM is not loaded yet', () => {
        // Given a Submit workspace user whose Concierge DM report ID is not in Onyx yet

        // When they are navigated after onboarding
        navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue('test-policy-id', undefined);

        // Then they go to the Concierge route, which finds or creates the Concierge DM
        expect(navigationMock.navigate).toHaveBeenCalledTimes(1);
        expect(navigationMock.navigate).toHaveBeenCalledWith(ROUTES.CONCIERGE);
    });

    it('opens a parked deep link instead of the Concierge DM', () => {
        // Given a route the user asked for before signing up, parked while onboarding owned the screen
        const openDeepLink = jest.fn(() => true);
        setDeepLinkToOpenAfterOnboarding(openDeepLink);

        // When a Submit workspace user is navigated after onboarding
        navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue('test-policy-id', 'concierge-report-id');

        // Then the parked deep link opens and the Concierge landing is skipped, because the user's own destination wins
        expect(openDeepLink).toHaveBeenCalledTimes(1);
        expect(navigationMock.navigate).not.toHaveBeenCalled();
    });
});
