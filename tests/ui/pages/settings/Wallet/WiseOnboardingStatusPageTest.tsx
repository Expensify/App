import {act, fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import type useEnvironment from '@hooks/useEnvironment';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import WiseOnboardingStatusPage from '@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatusPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import {CommonActions, NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../../../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

const BANK_ACCOUNT_ID = 9053192;
const PRIMARY_BUTTON_TEST_ID = 'confirmation-primary-button';

type OnboardingStatus = ValueOf<typeof CONST.WISE.ONBOARDING_STATUS>;

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/wallet/global-reimbursements/9053192'));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));

let mockIsProduction = false;
jest.mock('@hooks/useEnvironment', () => {
    const actualUseEnvironment = jest.requireActual<{default: typeof useEnvironment}>('@hooks/useEnvironment').default;
    return () => ({...actualUseEnvironment(), isProduction: mockIsProduction});
});

const TESTER_LOGIN = 'tester@applause.expensifail.com';
let mockCurrentUserLogin = TESTER_LOGIN;
jest.mock('@hooks/useCurrentUserPersonalDetails', () => {
    const actualUseCurrentUserPersonalDetails = jest.requireActual<{default: typeof useCurrentUserPersonalDetails}>('@hooks/useCurrentUserPersonalDetails').default;
    return () => ({...actualUseCurrentUserPersonalDetails(), login: mockCurrentUserLogin});
});

function spyOnWrite() {
    return jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
}

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

async function renderPage(onboardingStatus: OnboardingStatus | undefined, kycReviewFormStatus?: string) {
    await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.WISE_REIMBURSEMENTS]);
    await Onyx.set(ONYXKEYS.IS_LOADING_PAYMENT_METHODS, false);
    await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {
        [BANK_ACCOUNT_ID]: {
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: CONST.COUNTRY.US,
            accountData: {bankAccountID: BANK_ACCOUNT_ID, additionalData: onboardingStatus ? {wise: {status: onboardingStatus}} : undefined},
        },
    });
    render(
        <OnyxListItemProvider>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator initialRouteName={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS}>
                    <Stack.Screen
                        name={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS}
                        component={WiseOnboardingStatusPage}
                        initialParams={{bankAccountID: String(BANK_ACCOUNT_ID), status: kycReviewFormStatus}}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('WiseOnboardingStatusPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.restoreAllMocks();
        mockIsProduction = false;
        mockCurrentUserLogin = TESTER_LOGIN;
        await Onyx.clear();
    });

    it.each([
        [CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, 'walletPage.wiseOnboarding.sandbox.skipHostedPage', CONST.WISE.SIMULATION_ONBOARDING_EVENT.SKIP_HOSTED_PAGE],
        [CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, 'common.approve', CONST.WISE.SIMULATION_ONBOARDING_EVENT.APPROVE],
        [CONST.WISE.ONBOARDING_STATUS.IN_REVIEW, 'common.approve', CONST.WISE.SIMULATION_ONBOARDING_EVENT.APPROVE],
        [CONST.WISE.ONBOARDING_STATUS.APPROVED, 'walletPage.wiseOnboarding.sandbox.disconnectDirectDebit', CONST.WISE.SIMULATION_ONBOARDING_EVENT.DISCONNECT_DIRECT_DEBIT],
    ])('asks the Wise sandbox to act on the %s onboarding from the test tool card', async (onboardingStatus, buttonText, simulationEvent) => {
        // Given a tester outside production on a status the sandbox can move on from
        const writeSpy = spyOnWrite();
        await renderPage(onboardingStatus);

        // When the tester presses one of the card's buttons
        fireEvent.press(screen.getByText(buttonText));

        // Then the server asks the sandbox for that event, and the new status arrives later from Wise's webhooks
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SIMULATE_WISE_ONBOARDING_EVENT, {bankAccountID: BANK_ACCOUNT_ID, simulationEvent}, expect.anything());
    });

    it('takes no other press on the test tool card until the server answers', async () => {
        // Given a tester on an onboarding that waits on more info, where the card has two buttons
        const writeSpy = spyOnWrite();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED);

        // When the tester presses one, then presses both again while the server hasn't answered
        fireEvent.press(screen.getByText('walletPage.wiseOnboarding.sandbox.skipHostedPage'));
        await act(() => Onyx.update(writeSpy.mock.calls.at(-1)?.[2]?.optimisticData ?? []));
        fireEvent.press(screen.getByText('walletPage.wiseOnboarding.sandbox.skipHostedPage'));
        fireEvent.press(screen.getByText('common.approve'));

        // Then Wise is asked only once
        expect(writeSpy).toHaveBeenCalledTimes(1);

        // When the server answers
        await act(() => Onyx.update(writeSpy.mock.calls.at(-1)?.[2]?.finallyData ?? []));
        fireEvent.press(screen.getByText('common.approve'));

        // Then the card takes presses again
        expect(writeSpy).toHaveBeenCalledTimes(2);
    });

    it('shows the tester why the onboarding did not move when Wise refuses the event', async () => {
        // Given a tester on an onboarding Wise is reviewing
        const writeSpy = spyOnWrite();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW);

        // When the tester presses Approve on the test tool card and the server refuses it
        fireEvent.press(screen.getByText('common.approve'));
        await act(() => Onyx.update(writeSpy.mock.calls.at(-1)?.[2]?.failureData ?? []));

        // Then the card tells them Wise didn't take the step, since the status itself would never change
        expect(screen.getByText('iou.wiseSandboxPanel.simulationError')).toBeOnTheScreen();
    });

    it.each([CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.WISE.ONBOARDING_STATUS.IN_REVIEW])(
        'hides the Wise sandbox card on production for the %s onboarding',
        async (onboardingStatus) => {
            // Given the app runs on production, where no account goes through the Wise sandbox
            mockIsProduction = true;

            // When the page opens
            await renderPage(onboardingStatus);

            // Then the test tool card is not there
            expect(screen.queryByText('walletPage.wiseOnboarding.sandbox.title')).not.toBeOnTheScreen();
        },
    );

    it.each([CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.WISE.ONBOARDING_STATUS.IN_REVIEW])(
        'hides the Wise sandbox card from a user outside the test domains for the %s onboarding',
        async (onboardingStatus) => {
            // Given a customer signed in outside production, whose email is not an Expensify or Applause test email
            mockCurrentUserLogin = 'owner@customer.com';

            // When the page opens
            await renderPage(onboardingStatus);

            // Then the test tool card is not there, since the server refuses their simulations
            expect(screen.queryByText('walletPage.wiseOnboarding.sandbox.title')).not.toBeOnTheScreen();
        },
    );

    it.each([
        [CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, 'walletPage.wiseOnboarding.moreInfoNeeded.title'],
        [CONST.WISE.ONBOARDING_STATUS.IN_REVIEW, 'walletPage.wiseOnboarding.inReview.heading'],
        [CONST.WISE.ONBOARDING_STATUS.APPROVED, 'walletPage.wiseOnboarding.approved.heading'],
        [CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED, 'walletPage.wiseOnboarding.rejected.heading'],
    ])('shows the content for the %s onboarding status', async (onboardingStatus, heading) => {
        // Given the bank account holds this Wise status
        // When the page opens
        await renderPage(onboardingStatus);

        // Then the page shows the content for that status, since the status the account holds decides it
        expect(screen.getByText(heading)).toBeOnTheScreen();
    });

    it('moves the onboarding to review and drops the param when Wise returns after a finished form', async () => {
        // Given Wise asked for more info, and its form ended with success and sent the user back here
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, 'success');

        // When the page applies the form's outcome
        await waitForBatchedUpdatesWithAct();

        // Then the account shows in review until the server sends Wise's result, and the param leaves the URL so a reload does not apply it again
        const bankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
        expect(bankAccountList?.[BANK_ACCOUNT_ID]?.accountData?.additionalData?.wise?.status).toBe(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
    });

    it('keeps asking for more info and drops the param when Wise returns after a closed form', async () => {
        // Given Wise asked for more info

        // When Wise sends the user back here after the user closed the form
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, 'closed');

        // Then the status stays, so the page still offers the form, and the param leaves the URL
        const bankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
        expect(bankAccountList?.[BANK_ACCOUNT_ID]?.accountData?.additionalData?.wise?.status).toBe(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
        expect(screen.getByText('walletPage.wiseOnboarding.moreInfoNeeded.title')).toBeOnTheScreen();
    });

    it("shows the error page and keeps asking for more info when Wise's form ends in an error", async () => {
        // Given Wise asked for more info

        // When Wise sends the user back here after its form failed on Wise's side
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_ERROR);

        // Then the page says the form failed, while the status stays so the user can try the form again, and the param leaves the URL
        const bankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
        expect(bankAccountList?.[BANK_ACCOUNT_ID]?.accountData?.additionalData?.wise?.status).toBe(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
        expect(screen.getAllByText('walletPage.wiseOnboarding.kycReviewError.title')).not.toHaveLength(0);
        expect(screen.getByText('common.tryAgain')).toBeOnTheScreen();
    });

    it('moves the onboarding to review when a finished form follows an error', async () => {
        // Given Wise's form ended in an error and the page shows it
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_ERROR);

        // When the user retries and Wise sends the user back with success, as the form's mobile screen does over the same page
        act(() => {
            navigationRef.dispatch(CommonActions.setParams({status: CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_SUCCESS}));
        });
        await waitForBatchedUpdatesWithAct();

        // Then the error gives way to the review, since only the last outcome counts
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.kycReviewError.description')).not.toBeOnTheScreen();
    });

    it('keeps the status the server sent when an error redirect opens the page after the onboarding moved on', async () => {
        // Given Wise already approved the business

        // When an old error redirect from Wise's form opens the page again, for example from the browser history
        await renderPage(CONST.WISE.ONBOARDING_STATUS.APPROVED, CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_ERROR);

        // Then the approval shows instead of the error, since only an onboarding waiting for the form can have a failed form
        expect(screen.getByText('walletPage.wiseOnboarding.approved.heading')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.kycReviewError.description')).not.toBeOnTheScreen();
    });

    it('asks for more info instead of an old error when Wise asks again after the onboarding moved on', async () => {
        // Given an old error redirect from Wise's form opened the page while Wise reviewed the business
        await renderPage(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW, CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_ERROR);
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();

        // When Wise later asks for more info while the page is still open
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED}}}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the page shows the new request, since the old error belongs to a form the onboarding already left
        expect(screen.getByText('walletPage.wiseOnboarding.moreInfoNeeded.title')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.kycReviewError.description')).not.toBeOnTheScreen();
    });

    it('keeps the status the server sent when Wise returns after the onboarding moved on', async () => {
        // Given Wise already approved the business

        // When an old redirect from Wise's form opens the page again, for example from the browser history
        await renderPage(CONST.WISE.ONBOARDING_STATUS.APPROVED, 'success');

        // Then the approval stays, since only an onboarding waiting for the form takes its outcome, and the param still leaves the URL
        const bankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
        expect(bankAccountList?.[BANK_ACCOUNT_ID]?.accountData?.additionalData?.wise?.status).toBe(CONST.WISE.ONBOARDING_STATUS.APPROVED);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
    });

    it.each([CONST.WISE.ONBOARDING_STATUS.IN_REVIEW, CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED])('opens Concierge from the %s content', async (onboardingStatus) => {
        // Given the page shows content that points the admin to Concierge
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await renderPage(onboardingStatus);

        // When the user presses Chat with Concierge
        fireEvent.press(screen.getByText('walletPage.wiseOnboarding.inReview.chatWithConcierge'));

        // Then the Concierge chat opens, since it carries the review updates and the rejection reason
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.CONCIERGE);
    });

    it.each([CONST.WISE.ONBOARDING_STATUS.IN_REVIEW, CONST.WISE.ONBOARDING_STATUS.APPROVED, CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED])(
        'closes the flow on the primary button when the onboarding status is %s',
        async (onboardingStatus) => {
            // Given the page opened over the intro, which Wallet opened
            const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
            await renderPage(onboardingStatus);

            // When the user presses Done, or Got it on the rejected content
            fireEvent.press(screen.getByTestId(PRIMARY_BUTTON_TEST_ID));

            // Then the user lands on Wallet, the screen that opened the flow, since nothing is left to do in it
            expect(goBackSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET);
        },
    );

    it('goes back to the screen the flow started from', async () => {
        // Given the page opened over the intro, which Wallet opened
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW);

        // When the user presses the back button
        fireEvent.press(screen.getByLabelText('common.back'));

        // Then the user leaves the intro too rather than reopening the form, since our part of the flow is done
        expect(goBackSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET);
    });
});
