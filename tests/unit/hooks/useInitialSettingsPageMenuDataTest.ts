import {renderHook} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';

import {resetExitSurveyForm} from '@libs/actions/ExitSurvey';
import {closeReactNativeApp} from '@libs/actions/HybridApp';
import {getFreeTrialText} from '@libs/SubscriptionUtils';
import type * as TryNewDotUtils from '@libs/TryNewDotUtils';
import {isTryNewDotLoading} from '@libs/TryNewDotUtils';

import useInitialSettingsPageMenuData from '@pages/settings/useInitialSettingsPageMenuData';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, TryNewDot} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';

const mockHasServerReachedTrialStart = true;

jest.mock('@hooks/useCardFeedErrors', () => () => ({personalCard: {shouldShowRBR: false}}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({convertToDisplayString: jest.fn()})}));
jest.mock('@hooks/useHasServerReachedTrialStart', () => () => mockHasServerReachedTrialStart);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useHasPaymentMethodError', () => () => false);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNonPersonalCardList', () => () => []);
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/usePrivateSubscription', () => () => undefined);
jest.mock('@hooks/useSignOut', () => () => ({signOut: jest.fn(), signOutImmediately: jest.fn()}));
jest.mock('@libs/actions/ExitSurvey', () => ({resetExitSurveyForm: jest.fn()}));
jest.mock('@libs/actions/HybridApp', () => ({closeReactNativeApp: jest.fn()}));
jest.mock('@libs/BankAccountUtils', () => ({hasPartiallySetupBankAccount: jest.fn(), hasPersonalBankAccountMissingInfo: jest.fn(), hasValidationFailedBankAccount: jest.fn()}));
jest.mock('@libs/CardUtils', () => ({
    hasCardPendingDigitalWalletApproval: jest.fn(),
    hasPendingExpensifyCardAction: jest.fn(),
    hasVirtualExpensifyCardMissingPersonalDetails: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/SubscriptionUtils', () => ({getFreeTrialText: jest.fn(), hasSubscriptionRedDotError: jest.fn(), shouldShowSubscriptionExpiringSoonUI: jest.fn()}));
jest.mock('@libs/TryNewDotUtils', () => {
    const actual = jest.requireActual<typeof TryNewDotUtils>('@libs/TryNewDotUtils');
    return {...actual, isTryNewDotLoading: jest.fn(actual.isTryNewDotLoading)};
});
jest.mock('@libs/UserUtils', () => ({
    expensifyLoginsSelector: jest.fn(),
    getProfilePageBrickRoadIndicator: jest.fn(),
    hasDeviceManagementError: jest.fn(),
    hasMissingDisplayName: jest.fn(() => false),
}));
jest.mock('@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveHomeAddress', () => () => ({shouldShowAddHomeAddress: false}));
jest.mock('@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveWiseMoreInfoNeeded', () => () => ({wiseMoreInfoNeededBankAccounts: []}));
jest.mock('@pages/settings/useSettingsNavigationMenuData', () => () => ({accountMenuItemsData: {items: []}, generalMenuItemsData: {items: []}}));
jest.mock('@userActions/Link', () => ({openExternalLink: jest.fn(), openOldDotLink: jest.fn()}));
jest.mock('@userActions/Session', () => ({hasStashedSession: jest.fn(), isSupportAuthToken: jest.fn()}));

describe('Account settings Classic eligibility', () => {
    let tryNewDot: TryNewDot | undefined;
    let isLoadingApp: boolean;

    beforeEach(() => {
        jest.replaceProperty(CONFIG, 'IS_HYBRID_APP', true);
        tryNewDot = undefined;
        isLoadingApp = true;
        jest.mocked(useOnyx).mockImplementation((key) => {
            switch (key) {
                case ONYXKEYS.NVP_TRY_NEW_DOT:
                    return [tryNewDot, {status: 'loaded'}];
                case ONYXKEYS.IS_LOADING_APP:
                    return [isLoadingApp, {status: 'loaded'}];
                default:
                    return [undefined, {status: 'loaded'}];
            }
        });
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    function renderMenu() {
        return renderHook(() => useInitialSettingsPageMenuData());
    }

    function findClassicItem(menu: ReturnType<typeof useInitialSettingsPageMenuData>) {
        return menu.generalMenuItemsData.items.find((item) => item.translationKey === 'exitSurvey.goToExpensifyClassic');
    }

    it('passes unresolved OpenApp loading to the shared check', () => {
        // Given a missing NVP while OpenApp is still pending
        // When Account settings builds its Classic item
        const {result} = renderMenu();

        // Then this caller uses the same loading rule as the exit action
        expect(isTryNewDotLoading).toHaveBeenCalledWith(undefined, false, true);
        expect(findClassicItem(result.current)).toBeUndefined();
    });

    it('keeps the item hidden through reset and blocked-account hydration without tapping', () => {
        // Given an eligible nudged account whose Classic item is initially available
        tryNewDot = createMock<TryNewDot>({nudgeMigration: {timestamp: new Date().toISOString()}});
        isLoadingApp = false;
        const {result, rerender} = renderMenu();
        expect(findClassicItem(result.current)).toBeDefined();

        // When reset clears eligibility and OpenApp later returns a locked nudged account
        tryNewDot = undefined;
        isLoadingApp = true;
        rerender({});
        expect(findClassicItem(result.current)).toBeUndefined();
        tryNewDot = createMock<TryNewDot>({nudgeMigration: {timestamp: new Date().toISOString()}, isLockedToNewApp: true});
        isLoadingApp = false;
        rerender({});

        // Then Classic stays hidden without requiring a tap
        expect(findClassicItem(result.current)).toBeUndefined();
        expect(closeReactNativeApp).not.toHaveBeenCalled();
    });

    it('shows the eligible nudged item and preserves its exit action', () => {
        // Given an eligible nudged account after OpenApp has finished loading
        tryNewDot = createMock<TryNewDot>({nudgeMigration: {timestamp: new Date().toISOString()}});
        isLoadingApp = false;
        const {result} = renderMenu();

        // When the user selects Classic
        const classicItem = findClassicItem(result.current);
        expect(classicItem).toBeDefined();
        classicItem?.action();

        // Then the existing native handoff requests the NVP update
        expect(closeReactNativeApp).toHaveBeenCalledWith({shouldSetNVP: true, isTrackingGPS: false});
    });

    it('retains the migration-nudge gate when OpenApp finishes without an NVP', () => {
        // Given a missing NVP while OpenApp is pending
        const {result, rerender} = renderMenu();

        // When OpenApp finishes without returning the optional migration nudge
        isLoadingApp = false;
        rerender({});

        // Then shared loading resolves but the existing nudge requirement still hides this menu item
        expect(isTryNewDotLoading).toHaveBeenLastCalledWith(undefined, false, false);
        expect(findClassicItem(result.current)).toBeUndefined();
    });

    it('preserves web availability and the existing exit survey action', () => {
        // Given a nudged web account with a mobile-only lock while OpenApp is still loading
        jest.replaceProperty(CONFIG, 'IS_HYBRID_APP', false);
        tryNewDot = createMock<TryNewDot>({nudgeMigration: {timestamp: new Date().toISOString()}, isLockedToNewApp: true});

        // When the user selects the web Classic item
        const {result} = renderMenu();
        const classicItem = findClassicItem(result.current);
        expect(classicItem).toBeDefined();
        classicItem?.action();

        // Then web still enters its exit survey rather than using the native handoff
        expect(resetExitSurveyForm).toHaveBeenCalled();
        expect(closeReactNativeApp).not.toHaveBeenCalled();
    });
});

describe('Account settings policy subscriptions', () => {
    const ownedPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), ownerAccountID: 1};
    let policies: OnyxCollection<Policy>;

    beforeEach(() => {
        policies = {[`${ONYXKEYS.COLLECTION.POLICY}${ownedPolicy.id}`]: ownedPolicy};
        jest.mocked(useOnyx).mockImplementation((key, options) => {
            if (key !== ONYXKEYS.COLLECTION.POLICY) {
                return [undefined, {status: 'loaded'}];
            }
            // `useOnyx` returns undefined, never null, for a missing value
            return [(options?.selector ? options.selector(policies) : policies) ?? undefined, {status: 'loaded'}];
        });
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    /** Runs every selector the hook subscribed to the policy collection with, as `useOnyx` does on every policy write. */
    function selectFromPolicies(nextPolicies: OnyxCollection<Policy>): unknown[] {
        return jest
            .mocked(useOnyx)
            .mock.calls.filter(([key]) => key === ONYXKEYS.COLLECTION.POLICY)
            .map(([, options]) => {
                if (!options?.selector) {
                    throw new Error('Expected the policy collection to be read through a selector');
                }
                return options.selector(nextPolicies);
            });
    }

    it('selects the same value when a policy field the free trial badge does not read changes', () => {
        // Given Settings has subscribed to the policies
        renderHook(() => useInitialSettingsPageMenuData());

        // When the workspace is renamed, as any unrelated policy update does
        const before = selectFromPolicies(policies);
        const after = selectFromPolicies({[`${ONYXKEYS.COLLECTION.POLICY}${ownedPolicy.id}`]: {...ownedPolicy, name: 'Renamed workspace'}});

        // Then the selected value is deep-equal, so useOnyx doesn't render the Settings page
        expect(after).toEqual(before);
    });

    it.each([
        {case: 'owns a paid workspace', ownerAccountID: 1, expected: true},
        {case: 'only belongs to a paid workspace someone else owns', ownerAccountID: 2, expected: false},
    ])('tells the free trial badge whether the user $case', ({ownerAccountID, expected}) => {
        // Given a paid workspace with the given owner
        policies = {[`${ONYXKEYS.COLLECTION.POLICY}${ownedPolicy.id}`]: {...ownedPolicy, ownerAccountID}};

        // When Settings builds its menu
        renderHook(() => useInitialSettingsPageMenuData());

        // Then the badge text only considers the trial for an owner, and is told whether the server has reached the trial start, because the device clock can be behind
        expect(getFreeTrialText).toHaveBeenLastCalledWith(expected, expect.anything(), undefined, undefined, undefined, undefined, mockHasServerReachedTrialStart);
    });
});
