import {act, cleanup, fireEvent, render, screen, within} from '@testing-library/react-native';

import getAddressInputKeys from '@components/DynamicForm/utils/getAddressInputKeys';
import {getPages} from '@components/DynamicForm/utils/paginate';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as API from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import InternationalDepositAccount from '@pages/settings/Wallet/InternationalDepositAccount';

import {createWiseBankAccount} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {WiseVerificationOfPayee} from '@src/types/form/InternationalBankAccountForm';
import type {Policy} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import wiseBankAccountFieldsGB from '../../../../data/wise/wiseBankAccountFieldsGB';
import createMock from '../../../../utils/createMock';
import getOnyxValue from '../../../../utils/getOnyxValue';
import * as TestHelper from '../../../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string, param?: unknown) => (typeof param === 'string' ? `${key} ${param}` : key)})));

// Picking the default workspace needs the user's login and their role on each workspace, so tests set it directly
let mockDefaultExpensePolicy: Policy | undefined;
jest.mock('@hooks/useDefaultExpensePolicy', () => () => mockDefaultExpensePolicy);
// The terms label is HTML, whose renderer needs an engine this screen stack does not provide
jest.mock('@components/RenderHTML', () => () => null);

// The real dropdown opens an anchored list that needs the app's currency list, so these tests get its row plus a button per currency they pick
jest.mock('@components/FormDropdownField/CurrencyDropdownAdapter', () => {
    const {Pressable, Text, View} = jest.requireActual<Record<string, React.ComponentType<Record<string, unknown>>>>('react-native');
    return ({label, disabled, onInputChange}: {label: string; disabled?: boolean; onInputChange?: (value: string) => void}) => (
        <View>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                disabled={disabled}
                accessibilityState={{disabled}}
            />
            {['GBP', 'EUR'].map((currencyCode) => (
                <Pressable
                    key={currencyCode}
                    accessibilityRole="button"
                    onPress={() => onInputChange?.(currencyCode)}
                >
                    <Text>{`pick-${currencyCode}`}</Text>
                </Pressable>
            ))}
        </View>
    );
});

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

// The flow names its pages by the schema's keys in lower case, so a page opens only under that name
const FIRST_PAGE_NAME = getPages(wiseBankAccountFieldsGB.schema).at(0)?.key;
const HOLDER_PAGE_NAME = getPages(wiseBankAccountFieldsGB.schema).at(1)?.key;

/** Mounts the screen right away, as navigation does, without waiting for what Onyx has queued */
function mountScreen(subPage?: string, backTo?: Route, action?: 'edit') {
    render(
        <OnyxListItemProvider>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator initialRouteName={SCREENS.SETTINGS.ADD_BANK_ACCOUNT}>
                    <Stack.Screen
                        name={SCREENS.SETTINGS.ADD_BANK_ACCOUNT}
                        component={InternationalDepositAccount}
                        initialParams={{subPage, backTo, action}}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </OnyxListItemProvider>,
    );
}

async function renderScreen(subPage?: string, backTo?: Route, action?: 'edit') {
    await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.WISE_REIMBURSEMENTS]);
    mountScreen(subPage, backTo, action);
    await waitForBatchedUpdatesWithAct();
}

describe('WiseDepositAccountContent', () => {
    let navigateSpy: jest.SpyInstance;

    beforeAll(() => {
        // Registered as the app does, so the tests see the form only in memory
        Onyx.init({keys: ONYXKEYS, ramOnlyKeys: [ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS]});
    });

    beforeEach(async () => {
        await Onyx.clear();
        mockDefaultExpensePolicy = undefined;
        global.fetch = TestHelper.getGlobalFetchMock();
        // The flow moves between its pages by route, which this single screen stack cannot follow
        navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
    });

    afterEach(() => {
        navigateSpy.mockRestore();
        jest.useRealTimers();
    });

    it("keeps the user's currency pick while the server still holds the old one", async () => {
        // Given the GBP form the server sent, which seeds the currency select
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await renderScreen();
        expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT))?.currency).toBe('GBP');

        // When the user picks USD and the new form has not arrived yet
        await Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {currency: 'USD'});
        await waitForBatchedUpdatesWithAct();

        // Then the pick stays, instead of being written back to the server's GBP
        expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT))?.currency).toBe('USD');

        // When the server sends a form for another currency
        await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {currency: 'EUR'});
        await waitForBatchedUpdatesWithAct();

        // Then the new server choice seeds the select again
        expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT))?.currency).toBe('EUR');
    });

    it("keeps the user's currency pick on the next page after a refresh that failed", async () => {
        // Given the GBP form the server sent, and a USD pick the failed refresh left in the draft
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {currency: 'USD'});

        // When the next page opens, which mounts a new screen
        await renderScreen('accountHolderDetails');

        // Then the pick stays, since the server sent nothing new
        expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT))?.currency).toBe('USD');
    });

    it('sends the user to the ABA form when they pick Australia and their default workspace pays with ABA files', async () => {
        // Given a default workspace that pays via ABA
        mockDefaultExpensePolicy = createMock<Policy>({id: '1', reimbursement: {countries: {[CONST.COUNTRY.AU]: {bankAccountID: 1, additionalData: {isForABA: true}}}}});
        await Onyx.set(ONYXKEYS.COUNTRY, CONST.COUNTRY.AU);
        await renderScreen();

        // When the user selects Australia as the country
        fireEvent.press(screen.getByText('common.next'));
        await waitForBatchedUpdatesWithAct();

        // Then they get sent to the ABA form
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_ABA_BANK_ACCOUNT.getRoute());
        expect(TestHelper.getFetchMockCalls(READ_COMMANDS.GET_WISE_BANK_ACCOUNT_FIELDS)).toHaveLength(0);
    });

    it('waits for the workspace details before sending a user who picked Australia on', async () => {
        // Given a default workspace that pays via ABA, whose details are still loading when the user picks Australia
        mockDefaultExpensePolicy = createMock<Policy>({id: '1', reimbursement: {countries: {[CONST.COUNTRY.AU]: {bankAccountID: 1, additionalData: {isForABA: true}}}}});
        const mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;
        mockFetch.pause();
        await Onyx.set(ONYXKEYS.COUNTRY, CONST.COUNTRY.AU);
        await renderScreen();

        // When the user presses Next before the details arrive
        fireEvent.press(screen.getByText('common.next'));
        await waitForBatchedUpdatesWithAct();

        // Then they stay on the country list, since without the details they would land in Wise's form
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_ABA_BANK_ACCOUNT.getRoute());
        expect(TestHelper.getFetchMockCalls(READ_COMMANDS.GET_WISE_BANK_ACCOUNT_FIELDS)).toHaveLength(0);

        // When the details arrive and the user presses Next again
        await mockFetch.resume();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('common.next'));
        await waitForBatchedUpdatesWithAct();

        // Then they go to the ABA form
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_ABA_BANK_ACCOUNT.getRoute());
    });

    it('returns to the country list when the URL points at a form page with no form', async () => {
        // Given no form, as after a reload, since the form is only kept in memory
        // When a form page opens
        await renderScreen('accountDetails');

        // Then the URL is replaced with the country list it shows
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(undefined), {forceReplace: true});
    });

    it('stays on the URL while the form for a page is loading', async () => {
        // Given a form page whose form is still being fetched
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {isLoading: true});

        // When the screen opens
        await renderScreen('accountDetails');

        // Then it waits for the form instead of sending the user back to the country list
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(undefined), {forceReplace: true});
    });

    it('does not open the flow again when the user leaves it while a form page is loading', async () => {
        // Given a form page whose first form is still being fetched, with the loader's go back button shown
        jest.useFakeTimers({advanceTimers: true});
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {isLoading: true});
        await renderScreen('accountDetails');
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.ACTIVITY_INDICATOR_TIMEOUT);
        });

        // When the user leaves the flow, which clears the form while the screen is still closing
        fireEvent.press(screen.getByText('common.goBack'));
        await waitForBatchedUpdatesWithAct();

        // Then the screen goes back only, without replacing the URL with the country list again
        expect(goBackSpy).toHaveBeenCalledTimes(1);
        expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(undefined), {forceReplace: true});
        goBackSpy.mockRestore();
    });

    it('returns to the country list when the user goes back from the first form page', async () => {
        // Given the first page of the GBP form
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await renderScreen('accountDetails');

        // When the user goes back
        fireEvent.press(screen.getByLabelText('common.back'));
        await waitForBatchedUpdatesWithAct();

        // Then the form is dropped but the picked country is kept, so the country list starts on it, and the URL is replaced with the country list
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS)).toEqual({country: 'GB'});
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(undefined), {forceReplace: true});
    });

    describe('after the bank account is added', () => {
        let goBackSpy: jest.SpyInstance;

        beforeEach(() => {
            // The flow leaves by going back, which this single screen stack cannot follow
            goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        });

        afterEach(() => {
            goBackSpy.mockRestore();
        });

        async function renderAddedAccount(backTo?: Route) {
            await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
            await Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {accountNumber: '87654321'});
            await renderScreen(CONST.DYNAMIC_FORM.CONFIRMATION_PAGE_KEY, backTo);

            // The server answered the submit from the confirmation page with a success
            createWiseBankAccount('GB', 'GBP', {accountNumber: '87654321'});
            await waitForBatchedUpdatesWithAct();
        }

        it('shows that the bank account was added, so the user knows the submit went through', async () => {
            // Given the user submitted the form
            // When the server reports the account was created
            await renderAddedAccount();

            // Then the success screen replaces the confirmation page
            expect(screen.getByText('addPersonalBankAccountPage.bankAccountAddedTitle')).toBeOnTheScreen();
        });

        it('returns to the wallet and drops the bank details when the user continues', async () => {
            // Given the success screen
            await renderAddedAccount();

            // When the user continues
            fireEvent.press(screen.getByText('common.continue'));
            await waitForBatchedUpdatesWithAct();

            // Then the flow closes, so a new visit starts from the country list without the old bank details or a success left over
            expect(goBackSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET);
            expect(await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT)).toBeUndefined();
            expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM))?.isSuccess).toBeFalsy();
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS)).toBeUndefined();
        });

        it('returns to the report the user came from when they continue', async () => {
            // Given the flow opened from a report
            await renderAddedAccount(ROUTES.REPORT_WITH_ID.getRoute('123'));

            // When the user continues
            fireEvent.press(screen.getByText('common.continue'));
            await waitForBatchedUpdatesWithAct();

            // Then they are back on that report
            expect(goBackSpy).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('123'));
        });

        it('returns to the wallet instead of the purpose page when the user continues', async () => {
            // Given the flow opened from the bank account purpose page
            await renderAddedAccount(ROUTES.SETTINGS_BANK_ACCOUNT_PURPOSE);

            // When the user continues
            fireEvent.press(screen.getByText('common.continue'));
            await waitForBatchedUpdatesWithAct();

            // Then they land on the wallet with the new account, since the purpose question is already answered
            expect(goBackSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET);
        });

        it('goes on with the payment that asked for a bank account when the user continues', async () => {
            // Given the flow opened from a payment, which saves where to go on once the account exists
            await Onyx.set(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {onSuccessFallbackRoute: ROUTES.ENABLE_PAYMENTS});
            await renderAddedAccount(ROUTES.REPORT_WITH_ID.getRoute('123'));

            // When the user continues
            fireEvent.press(screen.getByText('common.continue'));
            await waitForBatchedUpdatesWithAct();

            // Then the payment goes on, and its saved route is dropped so a later visit does not follow it
            expect(goBackSpy).toHaveBeenCalledWith(ROUTES.ENABLE_PAYMENTS);
            expect(goBackSpy).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('123'));
            expect(await getOnyxValue(ONYXKEYS.PERSONAL_BANK_ACCOUNT)).toBeUndefined();
        });

        it('drops the sensitive answers when the user continues, since the success screen replaces the form before it can drop them', async () => {
            // Given a sensitive answer kept in memory while the user filled in the form
            await Onyx.merge(ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS, {[ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM]: {accountNumber: '87654321'}});
            await renderAddedAccount();

            // When the user continues from the success screen
            fireEvent.press(screen.getByText('common.continue'));
            await waitForBatchedUpdatesWithAct();

            // Then the account number of the created account is no longer kept in memory
            expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS))?.[ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM]).toBeUndefined();
        });

        it('starts over on the next visit when the user closed the success screen without continuing', async () => {
            // Given a success, its form and its answers left behind, as when the user swipes the success screen away instead of pressing Continue
            await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
            await Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {accountNumber: '87654321'});
            await Onyx.merge(ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS, {[ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM]: {accountNumber: '87654321'}});
            createWiseBankAccount('GB', 'GBP', {accountNumber: '87654321'});
            await waitForBatchedUpdatesWithAct();

            // When the user opens the flow again
            await renderScreen();

            // Then the old success is not shown, and the created account's answers and form are dropped so the user starts from the country list
            expect(screen.queryByText('addPersonalBankAccountPage.bankAccountAddedTitle')).not.toBeOnTheScreen();
            expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM))?.isSuccess).toBeFalsy();
            expect(await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT)).toBeUndefined();
            expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS))?.[ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM]).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS)).toBeUndefined();
        });
    });

    it('keeps what the user typed on the page while the form refreshes', async () => {
        // Given the first page of the GBP form with a sort code typed but not saved yet
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await renderScreen(FIRST_PAGE_NAME);
        fireEvent.changeText(screen.getByLabelText('Sort code', {exact: false}), '403020');

        // When an answer that keeps the bank account, such as the holder's country, asks the server for a new form, and it arrives
        await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {isLoading: true});
        await waitForBatchedUpdatesWithAct();
        const isPageShownWhileLoading = !!screen.queryByLabelText('Sort code', {exact: false});
        await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {isLoading: false});
        await waitForBatchedUpdatesWithAct();

        // Then the page stays on screen the whole time, so the typed sort code is still there instead of the form starting over
        expect(isPageShownWhileLoading).toBe(true);
        expect(screen.getByLabelText('Sort code', {exact: false}).props.value).toBe('403020');
    });

    describe('when the user changes the currency', () => {
        /** Picks a currency in the picker, which reports the pick as the real list does */
        async function pickCurrency(currencyCode: string) {
            fireEvent.press(screen.getByText(`pick-${currencyCode}`));
            await waitForBatchedUpdatesWithAct();
        }

        beforeEach(async () => {
            // Given the bank details page of the GBP form, with the bank details and the holder's name already answered
            await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
            await Onyx.set(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {currency: 'GBP', accountNumber: '12345678', sortCode: '403020', accountHolderName: 'Jane Doe'});
        });

        it('clears every answer, since the new currency can mean another account', async () => {
            await renderScreen(FIRST_PAGE_NAME);

            // When the user picks EUR
            await pickCurrency('EUR');

            // Then only the new currency is kept, so an answer typed for the GBP account never comes back on the new form
            expect(await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT)).toEqual({currency: 'EUR'});
            // And the page on screen is emptied as well, not only the saved draft
            expect(screen.getByLabelText('Sort code', {exact: false}).props.value).toBe('');
        });

        it('keeps the answers when the user picks the currency that is already selected', async () => {
            await renderScreen(FIRST_PAGE_NAME);

            // When the user opens the picker and picks GBP again
            await pickCurrency('GBP');

            // Then nothing is cleared, since the account did not change
            expect(await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT)).toMatchObject({sortCode: '403020', accountHolderName: 'Jane Doe'});
        });

        it('leaves edit mode, so the user fills in the new form before confirming again', async () => {
            // Given the bank details page opened from the confirmation page to edit it
            await renderScreen(FIRST_PAGE_NAME, undefined, 'edit');

            // When the user picks EUR
            await pickCurrency('EUR');

            // Then the same page opens outside edit mode, so its button goes on to the holder page instead of back to a confirmation page with every answer gone
            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(undefined, FIRST_PAGE_NAME), {forceReplace: true});
        });

        describe('and the refresh fails', () => {
            /** Fails the refresh the pick sent, as the server's failure data would */
            async function failRefresh() {
                await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {isLoading: false, errors: {refreshError: 'The form could not be refreshed'}});
                await waitForBatchedUpdatesWithAct();
            }

            /** The requests for a form the screen sent, read from what reached the network */
            function getFieldsRequests() {
                return TestHelper.getFetchMockCalls(READ_COMMANDS.GET_WISE_BANK_ACCOUNT_FIELDS).map(([, init]) => (init?.body instanceof FormData ? Object.fromEntries(init.body) : {}));
            }

            it('asks for the new currency form again when the user tries again', async () => {
                await renderScreen(FIRST_PAGE_NAME);

                // Given a pick of EUR whose refresh failed, which left the form on GBP
                await pickCurrency('EUR');
                await failRefresh();
                const requestCountBeforeRetry = getFieldsRequests().length;

                // When the user presses Try again next to the error, since picking EUR again would do nothing
                fireEvent.press(screen.getByText('common.tryAgain'), {preventDefault: jest.fn()});
                await waitForBatchedUpdatesWithAct();

                // Then the EUR form is asked for again with only the currency, since a new currency starts the form over
                const requests = getFieldsRequests();
                expect(requests).toHaveLength(requestCountBeforeRetry + 1);
                expect(requests.at(-1)).toMatchObject({country: 'GB', currency: 'EUR'});
                const inputs = requests.at(-1)?.inputs;
                expect(typeof inputs === 'string' ? JSON.parse(inputs) : undefined).toEqual({currency: 'EUR'});
            });

            it('asks for the form again from a screen opened after the failure', async () => {
                await renderScreen(FIRST_PAGE_NAME);

                // Given a pick of EUR whose refresh failed
                await pickCurrency('EUR');
                await failRefresh();

                // And a new screen in its place, as when a pick from the confirmation page replaces the screen or Back shows an earlier one, which never sent that refresh
                cleanup();
                await renderScreen(FIRST_PAGE_NAME);
                const requestCountBeforeRetry = getFieldsRequests().length;

                // When the user presses Try again there
                fireEvent.press(screen.getByText('common.tryAgain'), {preventDefault: jest.fn()});
                await waitForBatchedUpdatesWithAct();

                // Then the EUR form the failed refresh asked for is asked for again, read from the draft rather than from what the screen sent
                const requests = getFieldsRequests();
                expect(requests).toHaveLength(requestCountBeforeRetry + 1);
                expect(requests.at(-1)).toMatchObject({country: 'GB', currency: 'EUR'});
            });

            it('asks for the new currency form again after a pick from the confirmation page', async () => {
                // Given the bank details page opened from the confirmation page, whose pick replaces the screen with the page outside edit mode
                await renderScreen(FIRST_PAGE_NAME, undefined, 'edit');

                // And a pick of EUR whose refresh failed, with the new screen mounted as soon as the pick navigates, before Onyx applies what the pick queued
                fireEvent.press(screen.getByText('pick-EUR'));
                cleanup();
                mountScreen(FIRST_PAGE_NAME);
                await waitForBatchedUpdatesWithAct();
                await failRefresh();
                const requestCountBeforeRetry = getFieldsRequests().length;

                // When the user presses Try again
                fireEvent.press(screen.getByText('common.tryAgain'), {preventDefault: jest.fn()});
                await waitForBatchedUpdatesWithAct();

                // Then the EUR form is asked for again, since the new screen keeps the pick instead of the server's GBP
                const requests = getFieldsRequests();
                expect(requests).toHaveLength(requestCountBeforeRetry + 1);
                expect(requests.at(-1)).toMatchObject({country: 'GB', currency: 'EUR'});
            });

            it('sends the answers the user has now when the user tries again', async () => {
                await renderScreen(FIRST_PAGE_NAME);

                // Given a pick of GBP, which keeps the answers, whose refresh failed
                await pickCurrency('GBP');
                await failRefresh();
                const requestCountBeforeRetry = getFieldsRequests().length;

                // And a holder's name the user changed after the failure
                await Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {accountHolderName: 'John Doe'});
                await waitForBatchedUpdatesWithAct();

                // When the user presses Try again
                fireEvent.press(screen.getByText('common.tryAgain'), {preventDefault: jest.fn()});
                await waitForBatchedUpdatesWithAct();

                // Then the refresh is sent again with the current answers, so the new form matches what the user has answered
                const requests = getFieldsRequests();
                expect(requests).toHaveLength(requestCountBeforeRetry + 1);
                const inputs = requests.at(-1)?.inputs;
                expect(typeof inputs === 'string' ? JSON.parse(inputs) : undefined).toMatchObject({currency: 'GBP', sortCode: '403020', accountHolderName: 'John Doe'});
            });

            it('sends one request when the user taps Try again twice before the error clears', async () => {
                await renderScreen(FIRST_PAGE_NAME);

                // Given a failed refresh with Try again shown
                await pickCurrency('GBP');
                await failRefresh();
                const requestCountBeforeRetry = getFieldsRequests().length;

                // When the user taps Try again twice in a row, before the request clears the error on screen
                const retryButton = screen.getByText('common.tryAgain');
                fireEvent.press(retryButton, {preventDefault: jest.fn()});
                fireEvent.press(retryButton, {preventDefault: jest.fn()});
                await waitForBatchedUpdatesWithAct();

                // Then only one refresh is sent, so two answers cannot race to replace the form
                expect(getFieldsRequests()).toHaveLength(requestCountBeforeRetry + 1);
            });

            it('keeps the user on the page until the form is refreshed', async () => {
                await renderScreen(FIRST_PAGE_NAME);

                // Given a pick of GBP whose refresh failed, which left fields that do not match the pick
                await pickCurrency('GBP');
                await failRefresh();

                // Then Next is disabled, so the user cannot go on with the old fields
                expect(screen.getByRole('button', {name: 'common.next'})).toBeDisabled();

                // When the user tries again and the refresh goes through
                fireEvent.press(screen.getByText('common.tryAgain'), {preventDefault: jest.fn()});
                await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {isLoading: false, errors: null});
                await waitForBatchedUpdatesWithAct();

                // Then Next is enabled again
                expect(screen.getByRole('button', {name: 'common.next'})).not.toBeDisabled();
            });

            it('hides Try again offline, since the request could not be answered', async () => {
                await renderScreen(FIRST_PAGE_NAME);

                // Given a failed refresh with Try again shown
                await pickCurrency('GBP');
                await failRefresh();

                // When the connection drops
                await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
                await waitForBatchedUpdatesWithAct();

                // Then Try again is gone while the error stays, as the fields that refresh cannot be changed, so the form never waits on a request that cannot get through
                expect(screen.queryByText('common.tryAgain')).not.toBeOnTheScreen();
                expect(screen.getByText('The form could not be refreshed')).toBeOnTheScreen();

                // When the connection comes back
                await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
                await waitForBatchedUpdatesWithAct();

                // Then the user can try again
                expect(screen.getByText('common.tryAgain')).toBeOnTheScreen();
            });
        });
    });

    it('locks the currency offline while the bank details stay editable', async () => {
        // Given the first page of the GBP form
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await renderScreen(FIRST_PAGE_NAME);

        // When the connection drops
        await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        await waitForBatchedUpdatesWithAct();

        // Then the currency cannot change, since a new currency asks the server for a new form that would only wait in the queue
        expect(screen.getByRole('button', {name: /common\.currency/})).toBeDisabled();

        // And the user can still type the sort code and go on, since only Confirm sends the answers
        expect(screen.getByLabelText('Sort code', {exact: false})).not.toBeDisabled();
        expect(screen.getByRole('button', {name: 'common.next'})).not.toBeDisabled();

        // When the connection comes back
        await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        await waitForBatchedUpdatesWithAct();

        // Then the currency can be changed again
        expect(screen.getByRole('button', {name: /common\.currency/})).not.toBeDisabled();
    });

    it('shows a failed refresh on the form page and hides it on the next attempt', async () => {
        // Given the first page of the GBP form
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await renderScreen(FIRST_PAGE_NAME);

        // When the refresh fails
        await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {errors: {refreshError: 'The form could not be refreshed'}});
        await waitForBatchedUpdatesWithAct();

        // Then the user sees why the fields did not change, on the page they are on, next to Try again
        expect(screen.getByText('The form could not be refreshed', {exact: false})).toBeOnTheScreen();

        // When the user tries again, which clears the error while the request runs
        await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, {isLoading: true, errors: null});
        await waitForBatchedUpdatesWithAct();

        // Then the old error is gone
        expect(screen.queryByText('The form could not be refreshed', {exact: false})).not.toBeOnTheScreen();
    });

    it('opens the new form instead of the success screen after a success from an earlier visit', async () => {
        // Given a success the device kept from an earlier visit, while the form itself was only in memory, as after a reload
        createWiseBankAccount('GB', 'GBP', {accountNumber: '87654321'});
        await waitForBatchedUpdatesWithAct();
        await Onyx.set(ONYXKEYS.COUNTRY, 'GB');
        await renderScreen();

        // When the user confirms a country and its form arrives
        fireEvent.press(screen.getByText('common.next'));
        await waitForBatchedUpdatesWithAct();
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await waitForBatchedUpdatesWithAct();

        // Then the user fills in the new form, rather than being told an account they have not sent yet was added
        expect(screen.queryByText('addPersonalBankAccountPage.bankAccountAddedTitle')).not.toBeOnTheScreen();
        expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM))?.isSuccess).toBeFalsy();
    });

    it('opens the US bank account flow instead of asking Wise for a form when the user picks the United States', async () => {
        // Given a verified user on the country list with the United States picked
        await Onyx.set(ONYXKEYS.ACCOUNT, {validated: true});
        await Onyx.set(ONYXKEYS.COUNTRY, CONST.COUNTRY.US);
        await renderScreen();

        // When the user confirms the country
        fireEvent.press(screen.getByText('common.next'));
        await waitForBatchedUpdatesWithAct();

        // Then the existing US flow opens, since US accounts are added with Plaid or by hand, and Wise is never asked for a form
        expect(navigateSpy).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.ADD_US_BANK_ACCOUNT_ENTRY_POINT.path, ROUTES.SETTINGS_WALLET));
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS)).toBeUndefined();
    });

    it('asks a user who is not verified for the magic code before the US bank account flow', async () => {
        // Given a user who has not verified their account, on the country list with the United States picked
        await Onyx.set(ONYXKEYS.ACCOUNT, {validated: false});
        await Onyx.set(ONYXKEYS.COUNTRY, CONST.COUNTRY.US);
        await renderScreen();

        // When the user confirms the country
        fireEvent.press(screen.getByText('common.next'));
        await waitForBatchedUpdatesWithAct();

        // Then the code check opens first, since the US flow adds a bank account only for a verified user, and Wise is still not asked for a form
        expect(navigateSpy).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.VERIFY_ACCOUNT.path));
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS)).toBeUndefined();
    });

    it('returns to the wallet instead of the purpose page when the user leaves the country list', async () => {
        // Given the country list, opened from the bank account purpose page
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderScreen(undefined, ROUTES.SETTINGS_BANK_ACCOUNT_PURPOSE);

        // When the user leaves the flow
        fireEvent.press(screen.getByLabelText('common.back'));
        await waitForBatchedUpdatesWithAct();

        // Then they land on the wallet, as the Corpay flow does, since the purpose page was only a step on the way in
        expect(goBackSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET);
        goBackSpy.mockRestore();
    });

    describe("when the bank's name check needs the user's acceptance", () => {
        const addressKeys = getAddressInputKeys('address');
        const NAME_ON_ACCOUNT = 'Todd A Clyde';
        function getCreateRequests() {
            return TestHelper.getFetchMockCalls(WRITE_COMMANDS.CREATE_WISE_BANK_ACCOUNT).map(([, init]) => (init?.body instanceof FormData ? Object.fromEntries(init.body) : {}));
        }

        function mockNameCheck(verificationOfPayee: WiseVerificationOfPayee) {
            global.fetch = TestHelper.getGlobalFetchMock({
                json: () =>
                    Promise.resolve(
                        getCreateRequests().at(-1)?.confirmVerificationOfPayee
                            ? {jsonCode: 200}
                            : {jsonCode: 400, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM, value: {verificationOfPayee}}]},
                    ),
            });
        }

        async function openConfirmationPage() {
            await renderScreen(CONST.DYNAMIC_FORM.CONFIRMATION_PAGE_KEY);
            fireEvent.press(screen.getByRole('checkbox'));
        }

        async function pressConfirm() {
            fireEvent.press(screen.getByRole('button', {name: 'common.confirm'}));
            await waitForBatchedUpdatesWithAct();
        }

        async function saveHolderPage(accountHolderName?: string) {
            cleanup();
            await renderScreen(HOLDER_PAGE_NAME, undefined, 'edit');
            if (accountHolderName) {
                fireEvent.changeText(screen.getByLabelText('Account holder full name', {exact: false}), accountHolderName);
            }
            await pressConfirm();
            cleanup();
            await openConfirmationPage();
        }

        beforeEach(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
            await Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {
                currency: 'GBP',
                accountNumber: '12345678',
                sortCode: '403020',
                accountHolderName: 'Todd Clyde',
                [addressKeys.street]: '1 High Street',
                [addressKeys.city]: 'London',
                [addressKeys.zipCode]: 'SW1A 1AA',
                [addressKeys.country]: 'GB',
            });
        });

        it('flags the checked answer with the name the bank holds', async () => {
            // Given a bank that holds the account under another name
            mockNameCheck({status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: true});
            await openConfirmationPage();

            // When the user confirms
            await pressConfirm();

            // Then the holder's row shows the bank's name, without the generic failure or a request to fix the form
            expect(within(screen.getByTestId('accountHolderName')).getByText(`addPersonalBankAccount.nameCheckMismatch ${NAME_ON_ACCOUNT}`)).toBeOnTheScreen();
            expect(screen.queryByText('walletPage.addBankAccountFailure')).not.toBeOnTheScreen();
            expect(screen.queryByText('common.fixTheErrors')).not.toBeOnTheScreen();
        });

        it('adds the account when the user confirms the same answers again', async () => {
            // Given a name check the user may accept
            mockNameCheck({status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: true});
            await openConfirmationPage();
            await pressConfirm();

            // When the user confirms again
            await pressConfirm();

            // Then only the second request accepts the check, and the account is added
            expect(getCreateRequests()).toHaveLength(2);
            expect(getCreateRequests().at(0)).not.toHaveProperty('confirmVerificationOfPayee');
            expect(getCreateRequests().at(1)).toMatchObject({confirmVerificationOfPayee: 'true', inputs: getCreateRequests().at(0)?.inputs});
            expect(screen.getByText('addPersonalBankAccountPage.bankAccountAddedTitle')).toBeOnTheScreen();
        });

        it('checks the answers again when the user changes one', async () => {
            // Given a name check the user may accept
            mockNameCheck({status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: true});
            await openConfirmationPage();
            await pressConfirm();

            // When the user fixes the name
            await saveHolderPage(NAME_ON_ACCOUNT);

            // Then the old result no longer shows
            expect(screen.queryByText(`addPersonalBankAccount.nameCheckMismatch ${NAME_ON_ACCOUNT}`)).not.toBeOnTheScreen();

            // And the next Confirm drops it and sends the new answers without accepting anything
            global.fetch = TestHelper.getGlobalFetchMock();
            await pressConfirm();
            expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM))?.verificationOfPayee).toBeUndefined();
            expect(getCreateRequests()).toHaveLength(1);
            expect(getCreateRequests().at(0)).not.toHaveProperty('confirmVerificationOfPayee');
            const inputs = getCreateRequests().at(0)?.inputs;
            expect(typeof inputs === 'string' ? JSON.parse(inputs) : undefined).toMatchObject({accountHolderName: NAME_ON_ACCOUNT});
        });

        it('keeps the result when the user saves a page without changing it', async () => {
            // Given a name check the user may accept
            mockNameCheck({status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: true});
            await openConfirmationPage();
            await pressConfirm();

            // When the user opens the holder page and saves it as it is
            await saveHolderPage();

            // Then the row is still flagged, and Confirm accepts the check
            expect(screen.getByText(`addPersonalBankAccount.nameCheckMismatch ${NAME_ON_ACCOUNT}`)).toBeOnTheScreen();
            await pressConfirm();
            expect(getCreateRequests().at(1)).toMatchObject({confirmVerificationOfPayee: 'true'});
        });

        it("shows the name the bank holds on the flagged answer's page while the user fixes it", async () => {
            // Given a flagged holder name
            mockNameCheck({status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: true});
            await openConfirmationPage();
            await pressConfirm();

            // When the user opens the holder page and starts typing another name
            cleanup();
            await renderScreen(HOLDER_PAGE_NAME, undefined, 'edit');
            expect(screen.getByText(`addPersonalBankAccount.nameCheckMismatch ${NAME_ON_ACCOUNT}`)).toBeOnTheScreen();
            fireEvent.changeText(screen.getByLabelText('Account holder full name', {exact: false}), 'Todd A');
            await waitForBatchedUpdatesWithAct();

            // Then the bank's name stays under the input, since it is what they are typing towards
            expect(screen.getByText(`addPersonalBankAccount.nameCheckMismatch ${NAME_ON_ACCOUNT}`)).toBeOnTheScreen();
        });

        it("hides the bank's name on the flagged answer's page once another answer changes", async () => {
            // Given a flagged holder name
            mockNameCheck({status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: true});
            await openConfirmationPage();
            await pressConfirm();

            // When the user changes the sort code, which can mean another account
            cleanup();
            await renderScreen(FIRST_PAGE_NAME, undefined, 'edit');
            fireEvent.changeText(screen.getByLabelText('Sort code', {exact: false}), '403021');
            await pressConfirm();
            cleanup();
            await renderScreen(HOLDER_PAGE_NAME, undefined, 'edit');

            // Then the holder page no longer shows a name the bank gave for the earlier details
            expect(screen.queryByText(`addPersonalBankAccount.nameCheckMismatch ${NAME_ON_ACCOUNT}`)).not.toBeOnTheScreen();
        });

        it('shows the result as the form error when it names no answer', async () => {
            // Given a result without a field or a name
            mockNameCheck({status: 'FAILURE', field: '', nameOnAccount: '', canConfirm: true});
            await openConfirmationPage();

            // When the user confirms
            await pressConfirm();

            // Then the message replaces the generic failure above Confirm, and no row is flagged
            expect(screen.getByText('addPersonalBankAccount.nameCheckUnmatched')).toBeOnTheScreen();
            expect(within(screen.getByTestId('accountHolderName')).queryByText('addPersonalBankAccount.nameCheckUnmatched')).not.toBeOnTheScreen();
            expect(screen.queryByText('walletPage.addBankAccountFailure')).not.toBeOnTheScreen();
        });

        it('does not accept a result the user may not confirm', async () => {
            // Given a name check the user has to fix
            mockNameCheck({status: 'FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: false});
            await openConfirmationPage();
            await pressConfirm();

            // When the user confirms again
            await pressConfirm();

            // Then the row stays flagged and nothing is accepted
            expect(getCreateRequests()).toHaveLength(2);
            expect(getCreateRequests().at(1)).not.toHaveProperty('confirmVerificationOfPayee');
            expect(screen.getByText(`addPersonalBankAccount.nameCheckMismatch ${NAME_ON_ACCOUNT}`)).toBeOnTheScreen();
        });

        it('drops the result when the user leaves the flow', async () => {
            // Given a flagged row
            const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
            mockNameCheck({status: 'PARTIAL_FAILURE', field: 'accountHolderName', nameOnAccount: NAME_ON_ACCOUNT, canConfirm: true});
            await openConfirmationPage();
            await pressConfirm();

            // When the user adds the account and continues
            await pressConfirm();
            fireEvent.press(screen.getByText('common.continue'));
            await waitForBatchedUpdatesWithAct();

            // Then nothing of the check is left for the next account
            expect((await getOnyxValue(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM))?.verificationOfPayee).toBeUndefined();
            goBackSpy.mockRestore();
        });
    });

    it('asks for the Terms of Service before it sends the bank account', async () => {
        // Given the confirmation page of the GBP form with every answer filled, since the flow sends only a complete form
        const writeSpy = jest.spyOn(API, 'write');
        const addressKeys = getAddressInputKeys('address');
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS, wiseBankAccountFieldsGB);
        await Onyx.merge(ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT, {
            currency: 'GBP',
            accountNumber: '12345678',
            sortCode: '403020',
            accountHolderName: 'Todd Clyde',
            [addressKeys.street]: '1 High Street',
            [addressKeys.city]: 'London',
            [addressKeys.zipCode]: 'SW1A 1AA',
            [addressKeys.country]: 'GB',
        });
        await renderScreen(CONST.DYNAMIC_FORM.CONFIRMATION_PAGE_KEY);

        // Then the subtitle points the user at the terms box under the answers
        expect(screen.getByText('addPersonalBankAccount.confirmationStepSubHeader')).toBeOnTheScreen();

        // When the user presses Confirm without ticking the terms
        fireEvent.press(screen.getByRole('button', {name: 'common.confirm'}));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is sent, since the user has not accepted the terms yet
        expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_WISE_BANK_ACCOUNT, expect.anything(), expect.anything());
        expect(screen.getByText('common.error.acceptTerms')).toBeOnTheScreen();

        // When the user ticks the terms, which drops the error, and presses Confirm again
        fireEvent.press(screen.getByRole('checkbox'));
        expect(screen.queryByText('common.error.acceptTerms')).toBeNull();
        fireEvent.press(screen.getByRole('button', {name: 'common.confirm'}));
        await waitForBatchedUpdatesWithAct();

        // Then the bank account is sent
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_WISE_BANK_ACCOUNT, expect.anything(), expect.anything());
        writeSpy.mockRestore();
    });
});
