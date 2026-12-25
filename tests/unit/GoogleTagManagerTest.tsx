import {act, render} from '@testing-library/react-native';

import {trackExpense} from '@libs/actions/IOU/TrackExpense';
import {addPaymentCard, addSubscriptionPaymentCard} from '@libs/actions/PaymentMethods';
import {createWorkspace} from '@libs/actions/Policy/Policy';
import GoogleTagManager from '@libs/GoogleTagManager';
import OnboardingModalNavigator from '@libs/Navigation/AppNavigator/Navigators/OnboardingModalNavigator';
import navigationRef from '@libs/Navigation/navigationRef';
import {getCardForSubscriptionBilling} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FundList} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import {NavigationContainer} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {getCurrencyDecimalsLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/GoogleTagManager');

// Mock the Overlay since it doesn't work in tests
jest.mock('@libs/Navigation/AppNavigator/Navigators/Overlay');
jest.mock('@src/components/ConfirmedRoute.tsx');

// Mock navigation ref to prevent navigation errors
jest.mock('@libs/Navigation/navigationRef', () => {
    const mockState = {
        routes: [
            {
                name: 'Main',
                state: {
                    routes: [
                        {
                            name: 'Home',
                            params: {},
                        },
                    ],
                    index: 0,
                },
            },
        ],
        index: 0,
    };
    return {
        __esModule: true,
        default: {
            getRootState: jest.fn(() => mockState),
            getState: jest.fn(() => mockState),
            resetRoot: jest.fn(),
            navigate: jest.fn(),
            dispatch: jest.fn(),
            addListener: jest.fn(),
            // isReady=false prevents dismissModal/dismissModalWithReport from executing
            // real navigation side effects during GTM-focused tests.
            isReady: jest.fn(() => false),
            getCurrentRoute: jest.fn(() => ({name: 'Home'})),
        },
    };
});

// Mock react-navigation/native to prevent navigation errors
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useNavigationState: () => true,
        useRoute: jest.fn(),
        useFocusEffect: jest.fn(),
        useIsFocused: () => true,
        useNavigation: () => ({
            navigate: jest.fn(),
            addListener: jest.fn(),
        }),
        createNavigationContainerRef: jest.fn(),
        createNavigatorFactory: jest.fn(() => jest.fn()),
    };
});

// Mock react-navigation/stack to prevent navigation errors
jest.mock('@react-navigation/stack', () => ({
    createStackNavigator: jest.fn(() => {
        const Stack = {
            Navigator: ({children}: {children: React.ReactNode}) => children,
            Screen: ({children}: {children: React.ReactNode}) => children,
        };
        return Stack;
    }),
    CardStyleInterpolators: {
        forHorizontalIOS: jest.fn(),
        forVerticalIOS: jest.fn(),
        forModalPresentationIOS: jest.fn(),
        forFadeFromBottomAndroid: jest.fn(),
        forRevealFromBottomAndroid: jest.fn(),
        forScaleFromCenterAndroid: jest.fn(),
        forNoAnimation: jest.fn(),
    },
    TransitionSpecs: {
        TransitionIOSSpec: {},
    },
}));

// Mock createPlatformStackNavigator
jest.mock('@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator', () => {
    return jest.fn(() => {
        const Stack = {
            Navigator: ({children}: {children: React.ReactNode}) => children,
            Screen: ({children}: {children: React.ReactNode}) => children,
        };
        return Stack;
    });
});

const FUND_LIST: FundList = {
    defaultCard: {
        isDefault: true,
        accountData: {
            cardYear: new Date().getFullYear(),
            cardMonth: new Date().getMonth() + 1,
            additionalData: {
                isBillingCard: true,
            },
        },
    },
};

describe('GoogleTagManagerTest', () => {
    const accountID = 123456;
    const email = 'test@test.com';

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                session: {accountID, email},
            },
        });
    });
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('sign_up', async () => {
        // When we render the OnboardingModal a few times
        const {rerender} = render(
            <NavigationContainer ref={navigationRef}>
                <OnboardingModalNavigator />
            </NavigationContainer>,
        );
        rerender(
            <NavigationContainer ref={navigationRef}>
                <OnboardingModalNavigator />
            </NavigationContainer>,
        );
        rerender(
            <NavigationContainer ref={navigationRef}>
                <OnboardingModalNavigator />
            </NavigationContainer>,
        );

        await waitForBatchedUpdatesWithAct();

        // Then we publish the sign_up event only once
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.SIGN_UP.NAME, accountID, email);
    });

    test('workspace_created', async () => {
        // When we run the createWorkspace action a few times
        createWorkspace({
            conciergeChat: undefined,
            policyName: '',
            introSelected: undefined,
            currentUserAccountIDParam: 123456,
            activePolicy: undefined,
            currentUserEmailParam: 'test@test.com',
            currency: undefined,
            isSelfTourViewed: false,
            hasActiveAdminPolicies: false,
            delegateAccountID: undefined,
            hasOwnedPaidPolicy: false,
        });
        await waitForBatchedUpdatesWithAct();
        createWorkspace({
            conciergeChat: undefined,
            policyName: '',
            currentUserAccountIDParam: 123456,
            activePolicy: undefined,
            currentUserEmailParam: 'test@test.com',
            introSelected: undefined,
            currency: undefined,
            isSelfTourViewed: false,
            hasActiveAdminPolicies: true,
            delegateAccountID: undefined,
            hasOwnedPaidPolicy: false,
        });
        await waitForBatchedUpdatesWithAct();
        createWorkspace({
            conciergeChat: undefined,
            policyName: '',
            currentUserAccountIDParam: 123456,
            activePolicy: undefined,
            currentUserEmailParam: 'test@test.com',
            introSelected: undefined,
            currency: undefined,
            isSelfTourViewed: false,
            hasActiveAdminPolicies: true,
            delegateAccountID: undefined,
            hasOwnedPaidPolicy: false,
        });
        await waitForBatchedUpdatesWithAct();

        // Then we publish a workspace_created event only once
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.WORKSPACE_CREATED.NAME, 123456, email);
    });

    test('workspace_created_sales_eligible', async () => {
        // When we create a first workspace with the "Manage my team" intent, a company of 5+ employees, and a private email domain
        createWorkspace({
            conciergeChat: undefined,
            policyName: '',
            introSelected: undefined,
            currentUserAccountIDParam: 123456,
            activePolicy: undefined,
            currentUserEmailParam: 'test@test.com',
            currency: undefined,
            isSelfTourViewed: false,
            hasActiveAdminPolicies: false,
            hasOwnedPaidPolicy: false,
            engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            companySize: CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM,
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdatesWithAct();

        // Then we publish the sales-eligible workspace_created event
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.WORKSPACE_CREATED_SALES_ELIGIBLE.NAME, 123456, email);
    });

    test('workspace_created - public email domain is not sales eligible', async () => {
        // When we create a first workspace that meets the intent and company size criteria but uses a public email domain
        createWorkspace({
            conciergeChat: undefined,
            policyName: '',
            introSelected: undefined,
            currentUserAccountIDParam: 123456,
            activePolicy: undefined,
            currentUserEmailParam: 'test@gmail.com',
            currency: undefined,
            isSelfTourViewed: false,
            hasActiveAdminPolicies: false,
            hasOwnedPaidPolicy: false,
            engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            companySize: CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM,
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdatesWithAct();

        // Then we publish the standard workspace_created event
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.WORKSPACE_CREATED.NAME, 123456, 'test@gmail.com');
    });

    test('workspace_created - categorizeTrackedExpense', async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, {accountID, email});
        });

        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        trackExpense({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: {},
            isDraftChatReport: false,
            conciergeChat: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            report: {reportID: '123'},
            isDraftPolicy: true,
            action: CONST.IOU.ACTION.CATEGORIZE,
            participantParams: {
                payeeEmail: undefined,
                payeeAccountID: 0,
                participant: {accountID},
            },
            transactionParams: {
                amount: 1000,
                currency: 'USD',
                created: '2024-10-30',
                merchant: 'merchant',
                comment: 'comment',
                category: 'category',
                tag: 'tag',
                taxCode: 'taxCode',
                actionableWhisperReportActionID: 'actionableWhisperReportActionID',
                linkedTrackedExpenseReportAction: {actionName: 'IOU', reportActionID: 'linkedTrackedExpenseReportAction', created: '2024-10-30'},
                linkedTrackedExpenseReportID: 'linkedTrackedExpenseReportID',
            },
            isASAPSubmitBetaEnabled: false,
            currentUser: {accountID, email: 'test@test.com'},
            currentUserPersonalDetails: {accountID, login: 'test@test.com'},
            introSelected: undefined,
            quickAction: undefined,
            recentWaypoints,
            isSelfTourViewed: false,
            currentUserLocalCurrency: undefined,
            delegateAccountID: undefined,
            reportActionsList: undefined,
            rules: undefined,
        });

        await waitForBatchedUpdatesWithAct();

        // Then we publish the standard workspace_created event only once. This path always builds the workspace with the
        // "Track expenses for my business" intent (see TrackExpense.ts), which never meets the sales-eligible criteria, so
        // it can never publish workspace_created_sales_eligible.
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.WORKSPACE_CREATED.NAME, accountID, email);
    });

    test('paid_adoption - addPaymentCard', async () => {
        // When we add a payment card
        addPaymentCard(accountID, {
            expirationDate: '2077-10-30',
            addressZipCode: 'addressZipCode',
            cardNumber: 'cardNumber',
            nameOnCard: 'nameOnCard',
            securityCode: 'securityCode',
        });

        await waitForBatchedUpdatesWithAct();

        // Then we publish a paid_adoption event only once
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.PAID_ADOPTION.NAME, accountID, email);
    });

    test('paid_adoption - addSubscriptionPaymentCard', async () => {
        // When we add a payment card (with no existing billing card)
        addSubscriptionPaymentCard(
            accountID,
            {
                cardNumber: 'cardNumber',
                cardYear: 'cardYear',
                cardMonth: 'cardMonth',
                cardCVV: 'cardCVV',
                addressName: 'addressName',
                addressZip: 'addressZip',
                currency: 'USD',
            },
            undefined,
        );

        await waitForBatchedUpdatesWithAct();

        // Then we publish a paid_adoption event only once
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.PAID_ADOPTION.NAME, accountID, email);
    });

    it('addSubscriptionPaymentCard when changing payment card, will not publish event paid_adoption', async () => {
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.FUND_LIST]: FUND_LIST,
            });
        });

        addSubscriptionPaymentCard(
            accountID,
            {
                cardNumber: 'cardNumber',
                cardYear: 'cardYear',
                cardMonth: 'cardMonth',
                cardCVV: 'cardCVV',
                addressName: 'addressName',
                addressZip: 'addressZip',
                currency: 'USD',
            },
            FUND_LIST,
        );

        await waitForBatchedUpdatesWithAct();

        expect(!!getCardForSubscriptionBilling(FUND_LIST)).toBe(true);
        expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(0);
    });
});
