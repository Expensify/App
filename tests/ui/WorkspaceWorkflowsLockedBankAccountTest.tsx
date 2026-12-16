import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {setForceOffline} from '@libs/NetworkState';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import WorkspaceWorkflowsPageRevamp from '@pages/workspace/workflows/WorkspaceWorkflowsPageRevamp';

import type * as ReimbursementAccountActionsModule from '@userActions/ReimbursementAccount';
import type * as ReportUserActionsModule from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {BankAccountList, Policy} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');

jest.mock('react-native-render-html', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View: MockView} = require('react-native');
    return {
        RenderHTMLConfigProvider: ({children}: {children: React.ReactNode}) => children,
        RenderHTMLSource: () => <MockView />,
    };
});

jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

const mockNavigateToConciergeChat = jest.fn();
jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof ReportUserActionsModule>('@userActions/Report'),
    navigateToConciergeChat: (...args: unknown[]) => {
        mockNavigateToConciergeChat(...args);
    },
}));

const mockNavigateToBankAccountRoute = jest.fn();
jest.mock('@userActions/ReimbursementAccount', () => ({
    ...jest.requireActual<typeof ReimbursementAccountActionsModule>('@userActions/ReimbursementAccount'),
    navigateToBankAccountRoute: () => {
        mockNavigateToBankAccountRoute();
    },
}));

TestHelper.setupGlobalFetchMock();

const POLICY_ID = 'workflows-locked-bank-account-test';
const CURRENT_USER_LOGIN = 'test@user.com';
const OTHER_REIMBURSER_LOGIN = 'reimburser@user.com';
const BANK_ACCOUNT_ID = 123456;
const CONCIERGE_REPORT_ID = '987654';

type TestNavigatorParamList = WorkspaceSplitNavigatorParamList;

const Stack = createPlatformStackNavigator<TestNavigatorParamList>();

const buildPolicyWithLockedBankAccount = (reimburser: string): Policy =>
    ({
        ...LHNTestUtils.getFakePolicy(POLICY_ID),
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        outputCurrency: 'USD',
        areWorkflowsEnabled: true,
        reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
        achAccount: {
            reimburser,
            bankAccountID: BANK_ACCOUNT_ID,
            accountNumber: '1234567890',
            routingNumber: '011000015',
            bankName: 'Test Bank',
            addressName: 'Test Address',
            state: CONST.BANK_ACCOUNT.STATE.LOCKED,
        },
    }) as Policy;

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.WORKFLOWS}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.WORKFLOWS}
                                component={WorkspaceWorkflowsPageRevamp}
                                // The locked bank account row lives on the Payments tab, so deep-link straight to it.
                                initialParams={{policyID: POLICY_ID, tab: CONST.TAB.WORKFLOWS.PAYMENTS}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

const setUpLockedBankAccount = async (reimburser: string) => {
    await TestHelper.signInWithTestUser(1, CURRENT_USER_LOGIN);
    await act(async () => {
        await Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: CURRENT_USER_LOGIN});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicyWithLockedBankAccount(reimburser));
    });
};

const setUpIncompleteBankAccount = async () => {
    await TestHelper.signInWithTestUser(1, CURRENT_USER_LOGIN);
    await act(async () => {
        await Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: CURRENT_USER_LOGIN});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {...buildPolicyWithLockedBankAccount(CURRENT_USER_LOGIN), owner: CURRENT_USER_LOGIN, achAccount: undefined});
        await Onyx.merge(
            ONYXKEYS.BANK_ACCOUNT_LIST,
            createMock<BankAccountList>({
                [BANK_ACCOUNT_ID]: {
                    methodID: BANK_ACCOUNT_ID,
                    accountData: {
                        bankAccountID: BANK_ACCOUNT_ID,
                        addressName: 'Test Address',
                        state: CONST.BANK_ACCOUNT.STATE.SETUP,
                        additionalData: {policyID: POLICY_ID},
                    },
                },
            }),
        );
    });
};

const getInitiatingBankAccountUnlock = () =>
    new Promise((resolve) => {
        const connection = Onyx.connect({
            key: ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value);
            },
        });
    });

describe('WorkspaceWorkflowsPageRevamp - bank account row', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(
            createMock<ResponsiveLayoutResult>({
                isSmallScreenWidth: false,
                shouldUseNarrowLayout: false,
            }),
        );
    });

    afterEach(async () => {
        setForceOffline(false);
        mockNavigateToConciergeChat.mockClear();
        mockNavigateToBankAccountRoute.mockClear();
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
    });

    it('lets the reimburser request an unlock while offline, because the request is optimistic and queues until reconnect', async () => {
        // Given a Concierge chat and tour progress that differ from the defaults, so a value that never reaches the chat call fails
        await setUpLockedBankAccount(CURRENT_USER_LOGIN);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: true, hasCompletedGuidedSetupFlow: false});
        });
        setForceOffline(true);

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Unlock is independently accessible, outside the bank row's press target.
        const unlockButton = screen.getByRole('button', {name: TestHelper.translateLocal('walletPage.bankAccountStatus.unlock')});
        const bankRow = screen.UNSAFE_getAllByType(MenuItem.SharedBackgroundRoot).find((row) => row.props.sentryLabel === CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.BANK_ACCOUNT);
        expect(bankRow).toBeDefined();
        expect(bankRow?.findAll((node) => node === unlockButton)).toHaveLength(0);

        // When the reimburser presses Unlock while offline
        fireEvent.press(unlockButton);
        await waitForBatchedUpdatesWithAct();

        // Then the stored Concierge chat and tour progress still reach navigateToConciergeChat
        expect(mockNavigateToConciergeChat).toHaveBeenCalledWith(
            expect.objectContaining({conciergeReportID: CONCIERGE_REPORT_ID, isSelfTourViewed: true, hasCompletedGuidedSetupFlow: false}),
        );
        await expect(getInitiatingBankAccountUnlock()).resolves.toEqual(expect.objectContaining({bankAccountIDToUnlock: BANK_ACCOUNT_ID}));

        // When the reimburser presses Unlock again
        fireEvent.press(screen.getByText(TestHelper.translateLocal('walletPage.bankAccountStatus.unlock')));
        await waitForBatchedUpdatesWithAct();

        // Then the saved request time stops a second request, so Concierge isn't opened again
        expect(await screen.findByText(TestHelper.translateLocal('bankAccount.unlockAlreadyRequestedTitle'))).toBeOnTheScreen();
        expect(mockNavigateToConciergeChat).toHaveBeenCalledTimes(1);
    });

    it('does not offer the unlock action offline to someone who is not the reimburser', async () => {
        await setUpLockedBankAccount(OTHER_REIMBURSER_LOGIN);
        setForceOffline(true);

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Only the reimburser can send the unlock request, so nobody else gets an Unlock button to press.
        expect(screen.queryByText(TestHelper.translateLocal('walletPage.bankAccountStatus.unlock'))).not.toBeOnTheScreen();
        await expect(getInitiatingBankAccountUnlock()).resolves.toBeUndefined();
    });

    it('lets the user continue an incomplete bank account setup while online', async () => {
        // Given a workspace whose bank account setup was left incomplete
        await setUpIncompleteBankAccount();

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Finish while online
        fireEvent.press(screen.getByText(TestHelper.translateLocal('walletPage.bankAccountStatus.finish')));
        await waitForBatchedUpdatesWithAct();

        // Then the bank account flow opens so they can continue the setup
        expect(mockNavigateToBankAccountRoute).toHaveBeenCalled();
    });

    it.each([true, false])('does not reconnect an incomplete bank account after toggling Payments off and on (offline: %s)', async (isOffline) => {
        // Given an incomplete bank setup without an ACH account, so the row depends on the bank list association
        await setUpIncompleteBankAccount();
        setForceOffline(isOffline);
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Test Address')).toBeOnTheScreen();
        const toggleName = TestHelper.translateLocal('workflowsPage.makeOrTrackPaymentsDescription');

        // When Payments is disabled and enabled again without refreshing or relinking the bank
        fireEvent.press(screen.getByRole('switch', {name: toggleName}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(TestHelper.translateLocal('workflowsPage.disablePaymentsPrompt'))).toBeOnTheScreen();
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.confirm')));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('Test Address')).not.toBeOnTheScreen();
        fireEvent.press(screen.getByRole('switch', {name: toggleName}));
        await waitForBatchedUpdatesWithAct();

        // Then the stale setup cannot reappear, while the account remains available for explicit relinking
        expect(screen.queryByText('Test Address')).not.toBeOnTheScreen();
        expect(screen.getByText(TestHelper.translateLocal('bankAccount.addBankAccount'))).toBeOnTheScreen();
        const bankAccountList = await Onyx.get(ONYXKEYS.BANK_ACCOUNT_LIST);
        expect(bankAccountList?.[BANK_ACCOUNT_ID]).toBeDefined();
        expect(bankAccountList?.[BANK_ACCOUNT_ID]?.accountData?.additionalData?.policyID).toBeUndefined();
    });

    it('does not open an incomplete bank account offline, because the bank account flow needs a connection', async () => {
        // Given a workspace whose bank account setup was left incomplete, and the user is offline
        await setUpIncompleteBankAccount();
        setForceOffline(true);

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user presses the bank account row and the Finish button
        fireEvent.press(screen.getByText('Test Address'));
        fireEvent.press(screen.getByText(TestHelper.translateLocal('walletPage.bankAccountStatus.finish')));
        await waitForBatchedUpdatesWithAct();

        // Then neither press opens the bank account flow, which would only show the offline blocking view
        expect(mockNavigateToBankAccountRoute).not.toHaveBeenCalled();
    });
});
