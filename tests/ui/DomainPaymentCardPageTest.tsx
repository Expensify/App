import {act, fireEvent, render, screen} from '@testing-library/react-native';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import type * as DomainPaymentCardPageModule from '@pages/domain/Admins/DomainPaymentCardPage';
import DomainPaymentCardPage from '@pages/domain/Admins/DomainPaymentCardPage';

import {setPrimaryContact, toggleConsolidatedDomainBilling} from '@userActions/Domain';
import {addSubscriptionPaymentCard} from '@userActions/PaymentMethods';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {FundList} from '@src/types/onyx';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {PropsWithChildren, ReactNode} from 'react';
import type ReactNative from 'react-native';
import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type MockPaymentCardFormProps = {headerContent: ReactNode; footerContent: ReactNode; addPaymentCard: (values: Record<string, string>) => void};

type PaymentCardFlow = ValueOf<typeof CONST.DOMAIN.PAYMENT_CARD_FLOW>;

const DOMAIN_ACCOUNT_ID = 424242;
const DOMAIN_NAME = 'acme.com';
const DOMAIN_KEY = `${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}` as const;
const DOMAIN_MEMBER_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${DOMAIN_ACCOUNT_ID}` as const;
const PRIMARY_CONTACT_EMAIL = 'owner@acme.com';
const CURRENT_USER_EMAIL = 'admin@acme.com';

const CURRENT_USER_ACCOUNT_ID = 7;
const FUND_ID = 1;

let mockBackPath = '';
const mockCardFormValues = {nameOnCard: 'Test Card', cardNumber: '4242 4242 4242 4242', expirationDate: '12/30', securityCode: '123', addressZipCode: '94105', currency: 'USD'};

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useIsFocused: () => true,
    useFocusEffect: jest.fn(),
    useRoute: () => ({key: 'domain-payment-card', name: 'DomainPaymentCard'}),
}));
jest.mock('@navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));
jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => jest.fn((suffix: string, basePath?: string) => `${basePath}/${suffix}`));
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => mockBackPath));
jest.mock('@hooks/useNavigateToCardAuthenticationOnLink', () => jest.fn());
jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({login: CURRENT_USER_EMAIL})));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@pages/domain/DomainNotFoundPageWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/DelegateNoAccessWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/Header', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    const ComposedHeader = jest.fn(({children}: PropsWithChildren) => children);
    const BackButton = jest.fn(() => null);
    const Title = ({title}: {title: string}) => ReactMock.createElement(Text, null, title);
    Object.assign(ComposedHeader, {BackButton, Title});
    return {__esModule: true, default: ComposedHeader};
});
jest.mock('@components/AddPaymentCard/PaymentCardForm', () => ({headerContent, footerContent, addPaymentCard}: MockPaymentCardFormProps) => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    const submitButton = ReactMock.createElement(Text, {onPress: () => addPaymentCard(mockCardFormValues)}, 'Save card');
    return ReactMock.createElement(ReactMock.Fragment, null, headerContent, submitButton, footerContent) as ReactNode;
});
jest.mock('@userActions/Domain', () => ({setPrimaryContact: jest.fn(), toggleConsolidatedDomainBilling: jest.fn()}));
jest.mock('@userActions/PaymentMethods', () => ({addSubscriptionPaymentCard: jest.fn(), clearPaymentCardFormErrorAndSubmit: jest.fn()}));
// Jest resolves the native variant by default, so the test loads the web page that shows the card form.
jest.mock('@pages/domain/Admins/DomainPaymentCardPage', () => jest.requireActual<typeof DomainPaymentCardPageModule>('@pages/domain/Admins/DomainPaymentCardPage/index.tsx'));

type DomainPaymentCardPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.DYNAMIC_PAYMENT_CARD>;

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The page never reads the navigation prop when rendered outside a navigator.
const navigation = {} as DomainPaymentCardPageProps['navigation'];

async function renderPage(flow: PaymentCardFlow, entryPath: string, isBillingOn: boolean) {
    mockBackPath = entryPath;
    await act(async () => {
        await Onyx.merge(DOMAIN_KEY, {accountID: DOMAIN_ACCOUNT_ID, email: `+@${DOMAIN_NAME}`});
        await Onyx.merge(DOMAIN_MEMBER_KEY, {settings: {technicalContactEmail: PRIMARY_CONTACT_EMAIL, useTechnicalContactBillingCard: isBillingOn}});
    });
    render(
        <DomainPaymentCardPage
            route={{key: 'domain-payment-card', name: SCREENS.DOMAIN.DYNAMIC_PAYMENT_CARD, params: {domainAccountID: DOMAIN_ACCOUNT_ID, flow}}}
            navigation={navigation}
        />,
    );
    await waitForBatchedUpdatesWithAct();
}

async function setCardSetupComplete(setupComplete: boolean) {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.FORMS.ADD_PAYMENT_CARD_FORM, {setupComplete});
    });
    await waitForBatchedUpdatesWithAct();
}

describe('DomainPaymentCardPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('makes the admin the primary contact only after their card setup finishes', async () => {
        // Given an admin who picked themselves as primary contact while billing is on.
        const entryPath = ROUTES.DOMAIN_ADD_PRIMARY_CONTACT.getRoute(DOMAIN_ACCOUNT_ID);
        await renderPage(CONST.DOMAIN.PAYMENT_CARD_FLOW.PRIMARY_CONTACT, entryPath, true);

        // Then the page asks for a card to become the primary contact.
        expect(screen.getByText('domain.admins.addPrimaryContact')).toBeOnTheScreen();
        expect(screen.getByText('domain.admins.primaryContactPaymentCardTitle')).toBeOnTheScreen();

        // When the card is saved but its setup has not finished.
        await setCardSetupComplete(false);

        // Then the primary contact stays the same.
        expect(setPrimaryContact).not.toHaveBeenCalled();

        // When the card setup finishes.
        await setCardSetupComplete(true);

        // Then the admin becomes the primary contact and the success page replaces the card page.
        expect(setPrimaryContact).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, CURRENT_USER_EMAIL, PRIMARY_CONTACT_EMAIL);
        expect(Navigation.navigate).toHaveBeenCalledWith(`${entryPath}/${DYNAMIC_ROUTES.DOMAIN_PAYMENT_CARD_SUCCESS.getRoute(CONST.DOMAIN.PAYMENT_CARD_FLOW.PRIMARY_CONTACT)}`, {
            forceReplace: true,
        });
        expect(toggleConsolidatedDomainBilling).not.toHaveBeenCalled();
    });

    it('turns consolidated domain billing on only after the card setup finishes', async () => {
        // Given a primary contact who turned on the billing switch while billing is off.
        const entryPath = ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(DOMAIN_ACCOUNT_ID);
        await renderPage(CONST.DOMAIN.PAYMENT_CARD_FLOW.CONSOLIDATED_BILLING, entryPath, false);

        // Then the page asks for a card to turn on consolidated domain billing.
        expect(screen.getByText('domain.admins.consolidatedDomainBilling')).toBeOnTheScreen();
        expect(screen.getByText('domain.admins.consolidatedBillingPaymentCardTitle')).toBeOnTheScreen();
        expect(toggleConsolidatedDomainBilling).not.toHaveBeenCalled();

        // When the card setup finishes.
        await setCardSetupComplete(true);

        // Then billing turns on and the success page replaces the card page.
        expect(toggleConsolidatedDomainBilling).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, true);
        expect(Navigation.navigate).toHaveBeenCalledWith(`${entryPath}/${DYNAMIC_ROUTES.DOMAIN_PAYMENT_CARD_SUCCESS.getRoute(CONST.DOMAIN.PAYMENT_CARD_FLOW.CONSOLIDATED_BILLING)}`, {
            forceReplace: true,
        });
        expect(setPrimaryContact).not.toHaveBeenCalled();
    });

    it('does not change the domain when the card setup finished before the page opened', async () => {
        // Given a finished setup left in the card form by an earlier card add, as when its response arrives after that form closes.
        await setCardSetupComplete(true);

        // When a primary contact opens the page to turn on consolidated domain billing.
        const entryPath = ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(DOMAIN_ACCOUNT_ID);
        await renderPage(CONST.DOMAIN.PAYMENT_CARD_FLOW.CONSOLIDATED_BILLING, entryPath, false);

        // Then the page keeps asking for a card and leaves the domain unchanged, because only a setup that finishes while the page is open counts.
        expect(screen.getByText('domain.admins.consolidatedBillingPaymentCardTitle')).toBeOnTheScreen();
        expect(toggleConsolidatedDomainBilling).not.toHaveBeenCalled();
        expect(setPrimaryContact).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('saves the card with the stored account and payment cards', async () => {
        // Given a signed-in admin who already has a payment card, both stored in Onyx
        const fundList = createMock<FundList>({[FUND_ID]: {accountData: {additionalData: {isBillingCard: true}}}});
        await Onyx.multiSet({[ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID}, [ONYXKEYS.FUND_LIST]: fundList});
        await renderPage(CONST.DOMAIN.PAYMENT_CARD_FLOW.CONSOLIDATED_BILLING, ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(DOMAIN_ACCOUNT_ID), false);

        // When the admin submits the card form
        fireEvent.press(screen.getByText('Save card'));
        await waitForBatchedUpdatesWithAct();

        // Then the entered card is saved once, with the account and existing cards the purchase analytics depend on
        expect(addSubscriptionPaymentCard).toHaveBeenCalledTimes(1);
        expect(addSubscriptionPaymentCard).toHaveBeenCalledWith(
            CURRENT_USER_ACCOUNT_ID,
            expect.objectContaining({cardNumber: '4242424242424242', currency: 'USD'}),
            fundList,
            'DomainPaymentCard',
        );
    });

    it('shows no subscription price under the card form', async () => {
        // Given a primary contact who turns on consolidated domain billing without a payment card.
        // When the card page opens.
        await renderPage(CONST.DOMAIN.PAYMENT_CARD_FLOW.CONSOLIDATED_BILLING, ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(DOMAIN_ACCOUNT_ID), false);

        // Then the form shows its security note but no price, because the card pays for workspaces that can be on different plans.
        expect(screen.getByText('subscription.paymentCard.security', {exact: false})).toBeOnTheScreen();
        expect(screen.queryByText(/^subscription\.yourPlan\./)).not.toBeOnTheScreen();
    });
});
