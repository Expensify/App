import {act, renderHook, waitFor} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import useOnyx from '@hooks/useOnyx';
import useSignOut from '@hooks/useSignOut';

import {disconnect} from '@libs/actions/Delegate';
import {getGpsPoints, stopGpsTrip} from '@libs/GPSDraftDetailsUtils';
import {getSaveablePendingReceiptRequests, saveReceiptsToGallery} from '@libs/savePendingReceiptsToGallery';

import {signOutAndRedirectToSignIn} from '@userActions/Session';

import ONYXKEYS from '@src/ONYXKEYS';
import {isActingAsDelegateSelector} from '@src/selectors/Account';
import {isTrackingSelector} from '@src/selectors/GPSDraftDetails';
import type GpsDraftDetails from '@src/types/onyx/GpsDraftDetails';

import Onyx from 'react-native-onyx';

const mockShowConfirmModal = jest.fn();
const mockTranslate = jest.fn((key: string) => key);

let mockIsOffline = false;

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: mockTranslate}),
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@userActions/Session', () => ({
    signOutAndRedirectToSignIn: jest.fn(),
}));

jest.mock('@libs/actions/Delegate', () => ({
    disconnect: jest.fn(),
}));

jest.mock('@libs/savePendingReceiptsToGallery', () => ({
    getSaveablePendingReceiptRequests: jest.fn(() => []),
    saveReceiptsToGallery: jest.fn(() => Promise.resolve({savedCount: 0, failedCount: 0, permissionDenied: false})),
}));

jest.mock('@libs/GPSDraftDetailsUtils', () => ({
    getGpsPoints: jest.fn(() => []),
    stopGpsTrip: jest.fn(() => Promise.resolve()),
}));

jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications', () => ({
    stopGpsTripNotification: jest.fn(),
}));

jest.mock('expo-location', () => ({
    Accuracy: {Highest: 6},
    stopLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/const', () => ({
    BACKGROUND_LOCATION_TRACKING_TASK_NAME: 'background-location-tracking',
}));

const mockUseOnyx = jest.mocked(useOnyx);
const mockSignOutAndRedirectToSignIn = jest.mocked(signOutAndRedirectToSignIn);
const mockDelegateDisconnect = jest.mocked(disconnect);
const mockGetSaveablePendingReceiptRequests = jest.mocked(getSaveablePendingReceiptRequests);
const mockSaveReceiptsToGallery = jest.mocked(saveReceiptsToGallery);
const mockStopGpsTrip = jest.mocked(stopGpsTrip);
const mockGetGpsPoints = jest.mocked(getGpsPoints);

type MockOnyxState = {
    isTrackingGPS?: boolean;
    isActingAsDelegate?: boolean;
};

const loadedOnyxMetadata = {status: 'loaded'} as const;

const mockGpsDraftDetails: GpsDraftDetails = {
    gpsPoints: [[{lat: 1, long: 2}]],
    distanceInMeters: 0,
    isTracking: true,
    reportID: '1',
    unit: 'mi',
};

function mockOnyxState({isTrackingGPS = false, isActingAsDelegate = false}: MockOnyxState = {}) {
    mockUseOnyx.mockImplementation((key, options) => {
        if (key === ONYXKEYS.GPS_DRAFT_DETAILS) {
            if (options?.selector === isTrackingSelector) {
                return [isTrackingGPS, loadedOnyxMetadata];
            }
            return [undefined, loadedOnyxMetadata];
        }
        if (key === ONYXKEYS.ACCOUNT) {
            const account = isActingAsDelegate ? {delegatedAccess: {delegate: 'delegate@expensify.com'}} : {};
            if (options?.selector === isActingAsDelegateSelector) {
                return [isActingAsDelegateSelector(account), loadedOnyxMetadata];
            }
            return [account, loadedOnyxMetadata];
        }
        return [undefined, loadedOnyxMetadata];
    });
}

describe('useSignOut', () => {
    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockIsOffline = false;
        mockOnyxState();
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
    });

    it('should sign out immediately when online with no GPS tracking or pending receipts', async () => {
        // Given the user is online with no active GPS trip and no pending receipts
        const {result} = renderHook(() => useSignOut());

        // When they sign out from settings
        await act(async () => {
            await result.current.signOut();
        });

        // Then sign-out proceeds without an extra confirm modal
        expect(mockSignOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('should show generic confirm when shouldAlwaysConfirm is true before signing out', async () => {
        // Given the require-2FA overlay asks the hook to always confirm sign-out
        const {result} = renderHook(() => useSignOut());

        // When signOut is called with shouldAlwaysConfirm
        await act(async () => {
            await result.current.signOut({shouldAlwaysConfirm: true});
        });

        // Then the generic sign-out confirm appears before redirecting
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                prompt: 'initialSettingsPage.signOutConfirmationText',
                confirmText: 'initialSettingsPage.signOut',
            }),
        );
        expect(mockSignOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
    });

    it('should stay in flight until sign-out finishes and ignore a second press', async () => {
        // Given sign-out has started but the redirect has not finished
        let resolveSignOut: () => void = () => {};
        mockSignOutAndRedirectToSignIn.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveSignOut = () => {
                        resolve(undefined);
                    };
                }),
        );
        const {result} = renderHook(() => useSignOut());

        let firstSignOut: Promise<void> | undefined;
        act(() => {
            firstSignOut = result.current.signOut();
        });

        // When they press Sign out again before the first one finishes
        await act(async () => {
            await result.current.signOut();
        });

        // Then the second press is ignored and the first call is still waiting
        expect(mockSignOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();

        let didSettle = false;
        const trackedSignOut = firstSignOut?.finally(() => {
            didSettle = true;
        });
        await act(async () => {
            await Promise.resolve();
        });
        expect(didSettle).toBe(false);

        await act(async () => {
            resolveSignOut();
            await trackedSignOut;
        });
        expect(didSettle).toBe(true);
    });

    it('should ignore a second sign-out while the first confirm is still open', async () => {
        // Given the first sign-out confirm is still waiting for the user
        let resolveModal: (value: {action: string}) => void = () => {};
        mockShowConfirmModal.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveModal = resolve;
                }),
        );
        const {result} = renderHook(() => useSignOut());

        let firstSignOut: Promise<void> | undefined;
        act(() => {
            firstSignOut = result.current.signOut({shouldAlwaysConfirm: true});
        });

        // When they press Sign out again before the first modal closes
        await act(async () => {
            await result.current.signOut({shouldAlwaysConfirm: true});
        });

        // Then only one confirm modal is opened
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveModal({action: ModalActions.CLOSE});
            await firstSignOut;
        });
    });

    it('should show merged save-and-sign-out confirm when offline with pending receipts', async () => {
        // Given the user is offline and has pending receipts to save
        mockIsOffline = true;
        mockGetSaveablePendingReceiptRequests.mockReturnValue([{localPath: 'file:///receipt.jpg', filename: 'receipt.jpg', type: 'image/jpeg'}]);

        const {result} = renderHook(() => useSignOut());

        // When they attempt to sign out
        await act(async () => {
            await result.current.signOut();
        });

        // Then the merged save-and-sign-out modal runs before redirecting
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'initialSettingsPage.saveReceiptsAndSignOutConfirmation.title',
            }),
        );
        expect(mockSaveReceiptsToGallery).toHaveBeenCalledTimes(1);
        expect(mockSignOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
    });

    it('should sign out with the session and credentials stored when sign out is pressed', async () => {
        // Given a signed-in session and its credentials stored in Onyx, with the account stashed before a supportal session
        const session = {authToken: 'authToken', email: 'user@expensify.com', accountID: 1};
        const credentials = {login: 'user@expensify.com', autoGeneratedLogin: 'autoLogin', autoGeneratedPassword: 'autoPassword'};
        const stashedSession = {authToken: 'agentAuthToken', email: 'agent@expensify.com', accountID: 2};
        const stashedCredentials = {login: 'agent@expensify.com', autoGeneratedLogin: 'agentAutoLogin', autoGeneratedPassword: 'agentAutoPassword'};
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: session,
            [ONYXKEYS.CREDENTIALS]: credentials,
            [ONYXKEYS.STASHED_SESSION]: stashedSession,
            [ONYXKEYS.STASHED_CREDENTIALS]: stashedCredentials,
        });
        const {result} = renderHook(() => useSignOut());

        // When they sign out
        await act(async () => {
            await result.current.signOut();
        });

        // Then the session and credentials let LogOut invalidate the autogenerated login that keeps the session alive,
        // and the stashed account is read at sign-out so a supportal agent is returned to it
        expect(mockSignOutAndRedirectToSignIn).toHaveBeenCalledWith(session, credentials, stashedSession, stashedCredentials);
    });

    it('should call signOutImmediately without showing confirm modals', async () => {
        // Given the settings page uses the immediate sign-out escape hatch
        const {result} = renderHook(() => useSignOut());

        // When signOutImmediately is invoked
        act(() => {
            result.current.signOutImmediately();
        });

        // Then redirect happens once the session is read, with no confirm modals
        await waitFor(() => expect(mockSignOutAndRedirectToSignIn).toHaveBeenCalledTimes(1));
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('should disconnect instead of signing out when leaving a delegated account', async () => {
        // Given the user is acting as a copilot delegate while online, with the original account's credentials and session stashed
        mockOnyxState({isActingAsDelegate: true});
        const stashedCredentials = {autoGeneratedLogin: 'owner-login', autoGeneratedPassword: 'owner-password'};
        const stashedSession = {email: 'owner@expensify.com', accountID: 1};
        await Onyx.multiSet({[ONYXKEYS.STASHED_CREDENTIALS]: stashedCredentials, [ONYXKEYS.STASHED_SESSION]: stashedSession});

        const {result} = renderHook(() => useSignOut());

        // When they choose to leave the delegated account
        await act(async () => {
            await result.current.leaveDelegateAccount();
        });

        // Then the leave confirm appears and disconnect runs instead of sign-out, restoring the stashed account
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                prompt: 'delegate.leaveAccountConfirmationText',
                confirmText: 'delegate.leaveAccount',
            }),
        );
        expect(mockDelegateDisconnect).toHaveBeenCalledTimes(1);
        expect(mockDelegateDisconnect).toHaveBeenCalledWith({stashedCredentials, stashedSession});
        expect(mockSignOutAndRedirectToSignIn).not.toHaveBeenCalled();
    });

    it('should show GPS switch-account warning before disconnecting from a delegated account', async () => {
        // Given a copilot is leaving while a GPS trip is in progress
        mockOnyxState({isActingAsDelegate: true, isTrackingGPS: true});

        const {result} = renderHook(() => useSignOut());

        // When they confirm leaving after the ref has the latest GPS draft
        await act(async () => {
            await result.current.leaveDelegateAccount({gpsDraftDetailsRef: {current: mockGpsDraftDetails}});
        });

        // Then points are read from the ref after confirm, and the trip is stopped before disconnect
        expect(mockGetGpsPoints).toHaveBeenCalledWith(mockGpsDraftDetails);
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'gps.switchAccountWarningTripInProgress.title',
            }),
        );
        expect(mockStopGpsTrip).toHaveBeenCalledTimes(1);
        expect(mockDelegateDisconnect).toHaveBeenCalledTimes(1);
        expect(mockSignOutAndRedirectToSignIn).not.toHaveBeenCalled();
    });

    it('should block leaving a delegated account while offline', async () => {
        // Given a copilot is offline and tries to leave the delegated account
        mockIsOffline = true;
        mockOnyxState({isActingAsDelegate: true});

        const {result} = renderHook(() => useSignOut());

        // When leaveDelegateAccount is invoked
        await act(async () => {
            await result.current.leaveDelegateAccount();
        });

        // Then the offline modal appears first and disconnect never runs
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'common.youAppearToBeOffline',
            }),
        );
        expect(mockDelegateDisconnect).not.toHaveBeenCalled();
        expect(mockSignOutAndRedirectToSignIn).not.toHaveBeenCalled();
    });

    it('should expose isActingAsDelegate from account state', () => {
        // Given the account is in delegate mode
        mockOnyxState({isActingAsDelegate: true});

        const {result} = renderHook(() => useSignOut());

        // When the hook is rendered
        // Then callers can branch on isActingAsDelegate
        expect(result.current.isActingAsDelegate).toBe(true);
    });
});
