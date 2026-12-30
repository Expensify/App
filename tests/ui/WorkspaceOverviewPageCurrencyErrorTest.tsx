import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import WorkspaceOverviewPage from '@pages/workspace/WorkspaceOverviewPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Beta, BankAccountList, ExpensifyCardSettings, Policy} from '@src/types/onyx';
import type {ACHAccount} from '@src/types/onyx/Policy';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

const POLICY_ID = 'overview-currency-error-test';
// Any microsecond timestamp works as the error key, since the page shows the latest error for the field
const ERROR_KEY = 1;
const CURRENCY_ERROR_MESSAGE = 'Unable to change the report currency';
const OWNER_EMAIL = 'test@user.com';
const OWNER_ACCOUNT_ID = 1;

const Stack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();

const setupPolicy = async (policyOverrides: Partial<Policy>) => {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            ...LHNTestUtils.getFakePolicy(POLICY_ID),
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: OWNER_EMAIL,
            outputCurrency: CONST.CURRENCY.USD,
            ...policyOverrides,
        });
    });
};

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.PROFILE}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.PROFILE}
                                component={WorkspaceOverviewPage}
                                initialParams={{policyID: POLICY_ID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

const queryCurrencyError = () => screen.queryByText(CURRENCY_ERROR_MESSAGE);

describe('WorkspaceOverviewPage currency error', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        const wideLayout: ResponsiveLayoutResult = {
            shouldUseNarrowLayout: false,
            isSmallScreenWidth: false,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isLargeScreenWidth: true,
            isExtraLargeScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: false,
            onboardingIsMediumOrLargerScreenWidth: true,
            isInLandscapeMode: false,
        };
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(wideLayout);
        await TestHelper.signInWithTestUser(OWNER_ACCOUNT_ID, OWNER_EMAIL);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('shows the error under the currency row when the server rejects a currency change', async () => {
        // Given a workspace whose currency change was rejected, so updateGeneralSettings' failure data left an error on outputCurrency
        await setupPolicy({errorFields: {outputCurrency: {[ERROR_KEY]: CURRENCY_ERROR_MESSAGE}}});

        // When the admin opens the workspace overview
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the error is shown under the currency row instead of the currency quietly reverting
        expect(queryCurrencyError()).toBeOnTheScreen();
    });

    it('keeps the workspace name as an unlimited heading and opens its editor', async () => {
        // Given an admin viewing a workspace with a long name.
        const name = 'Workspace with a long name that must stay readable';
        await setupPolicy({name});
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the composed name row is pressed. It is a link, so the press also prevents the browser's own navigation.
        const nameRow = screen.getByRole('link', {name: `Workspace name, ${name}`});
        fireEvent.press(nameRow, {nativeEvent: {}, preventDefault: jest.fn()});

        // Then the name retains heading semantics and the original rename destination, which the row also links to so it opens in a new tab.
        expect(nameRow.props.href).toBe(`/${ROUTES.WORKSPACE_OVERVIEW_NAME.getRoute(POLICY_ID)}`);
        expect(screen.getByText(name)).toHaveProp('accessibilityRole', CONST.ROLE.HEADER);
        expect(screen.getByText(name)).toHaveProp('numberOfLines', 0);
        expect(navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_OVERVIEW_NAME.getRoute(POLICY_ID));
        navigate.mockRestore();
    });

    it('shows no currency error when the last currency change succeeded', async () => {
        // Given a workspace with no error left on its currency
        await setupPolicy({});

        // When the admin opens the workspace overview
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then no error appears, so the error above comes from outputCurrency and not from anything else on the page
        expect(queryCurrencyError()).not.toBeOnTheScreen();
    });

    describe('with a USD workspace linked to an EUR account', () => {
        const WORKSPACE_ACCOUNT_ID = 77;
        const BANK_ACCOUNT_ID = 123;
        const CARD_SETTLEMENT_BANK_ACCOUNT_ID = 456;

        const setupLinkedEurAccount = async (betas: Beta[]) => {
            await setupPolicy({
                policyAccountID: WORKSPACE_ACCOUNT_ID,
                achAccount: createMock<ACHAccount>({bankAccountID: BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.OPEN}),
            });
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, betas);
                await Onyx.set(
                    ONYXKEYS.BANK_ACCOUNT_LIST,
                    createMock<BankAccountList>({
                        [BANK_ACCOUNT_ID]: {
                            methodID: BANK_ACCOUNT_ID,
                            bankCurrency: CONST.CURRENCY.EUR,
                            bankCountry: 'DE',
                            accountData: {
                                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                                additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
                            },
                        },
                        [CARD_SETTLEMENT_BANK_ACCOUNT_ID]: {
                            methodID: CARD_SETTLEMENT_BANK_ACCOUNT_ID,
                            bankCurrency: CONST.CURRENCY.USD,
                            bankCountry: 'US',
                            accountData: {
                                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                            },
                        },
                    }),
                );
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${WORKSPACE_ACCOUNT_ID}`,
                    createMock<ExpensifyCardSettings>({[CONST.COUNTRY.US]: {paymentBankAccountID: CARD_SETTLEMENT_BANK_ACCOUNT_ID}}),
                );
            });
        };

        it('names the card settlement account currency in the disabled currency text when the beta is on', async () => {
            // Given the beta is on, the workspace is linked to an EUR account, and a USD card settlement account blocks the currency
            await setupLinkedEurAccount([CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY]);

            // When the admin opens the workspace overview
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Then the text names the USD card settlement account currency, not the EUR reimbursement account
            expect(screen.getByText("The default currency can't be changed because this workspace is linked to a USD bank account.")).toBeOnTheScreen();
        });

        it('names the workspace currency in the disabled currency text when the beta is off', async () => {
            // Given the beta is off and the workspace is linked to an EUR account
            await setupLinkedEurAccount([]);

            // When the admin opens the workspace overview
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Then the text names the USD workspace currency, as on main
            expect(screen.getByText("The default currency can't be changed because this workspace is linked to a USD bank account.")).toBeOnTheScreen();
        });
    });
});
