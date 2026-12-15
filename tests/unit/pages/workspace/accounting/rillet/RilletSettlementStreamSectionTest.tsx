import {render} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import Switch from '@components/Switch';

import {updateRilletSettlementStreamEnabled} from '@libs/actions/connections/Rillet';
import Navigation from '@libs/Navigation/Navigation';

import RilletSettlementStreamSection from '@pages/workspace/accounting/rillet/advanced/RilletSettlementStreamSection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {RilletBankAccount, RilletSettlementStream} from '@src/types/onyx/Policy';

import type {ReactNode} from 'react';
import type {GestureResponderEvent} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../../../utils/createMock';

const POLICY_ID = '1';
const WORKSPACE_ACCOUNT_ID = 1234;
const CARD_SETTINGS_KEY = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${WORKSPACE_ACCOUNT_ID}` as const;
const GBP_BANK_ACCOUNT: RilletBankAccount = {
    id: 'gbp-bank-1',
    accountCode: '1010',
    name: 'GBP Checking',
    bankName: 'Barclays',
    currency: CONST.CURRENCY.GBP,
    status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
};
const INACTIVE_GBP_BANK_ACCOUNT: RilletBankAccount = {
    id: 'gbp-bank-inactive',
    accountCode: '1011',
    name: 'GBP Closed',
    bankName: 'Barclays',
    currency: CONST.CURRENCY.GBP,
    status: 'INACTIVE',
};
const EUR_BANK_ACCOUNT: RilletBankAccount = {
    id: 'eur-bank-1',
    accountCode: '1020',
    name: 'EUR Checking',
    bankName: 'Deutsche Bank',
    currency: CONST.CURRENCY.EUR,
    status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
};

let mockPolicy: Policy | undefined;

jest.mock('@hooks/usePolicy', () => ({
    __esModule: true,
    default: () => mockPolicy,
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));

jest.mock('@components/Switch', () => jest.fn(() => null));

jest.mock('@components/Text', () => () => null);

jest.mock('@components/MenuItem/presets/MenuItemField', () => jest.fn(({children}: {children?: ReactNode}) => children ?? null));

jest.mock('@components/MenuItem', () => ({
    __esModule: true,
    default: {BrickRoadIndicator: jest.fn(() => null)},
}));

jest.mock('@components/OfflineWithFeedback', () => ({
    __esModule: true,
    default: ({children}: {children: ReactNode}) => children,
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn()},
}));

jest.mock('@libs/actions/connections/Rillet', () => ({
    updateRilletSettlementStreamEnabled: jest.fn(),
    clearRilletErrorField: jest.fn(),
}));

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: jest.fn(() => false)},
}));

function setPolicy(
    stream?: RilletSettlementStream,
    areExpensifyCardsEnabled = true,
    errorFields?: Record<string, Record<string, string>>,
    bankAccounts: RilletBankAccount[] = [GBP_BANK_ACCOUNT],
) {
    mockPolicy = createMock<Policy>({
        id: POLICY_ID,
        policyAccountID: WORKSPACE_ACCOUNT_ID,
        areExpensifyCardsEnabled,
        connections: {
            rillet: {
                config: {
                    sync: {settlementStreams: stream ? {[CONST.RILLET_SETTLEMENT_STREAM.GBP]: stream} : {}},
                    errorFields,
                },
                data: {bankAccounts},
            },
        },
    });
}

function renderGBPSection() {
    render(
        <RilletSettlementStreamSection
            policyID={POLICY_ID}
            currency={CONST.CURRENCY.GBP}
        />,
    );
}

function getSwitchProps() {
    const switchProps = jest.mocked(Switch).mock.calls.at(-1)?.[0];
    if (!switchProps) {
        throw new Error('Expected the stream switch to render');
    }
    return switchProps;
}

describe('RilletSettlementStreamSection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.set(CARD_SETTINGS_KEY, {preferredPolicy: POLICY_ID, GB: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP}});
        setPolicy();
    });

    it('ignores GBP cards on a linked domain when the workspace only has US cards', async () => {
        // Given a US workspace with a linked domain that settles in GBP
        await Onyx.set(CARD_SETTINGS_KEY, {preferredPolicy: POLICY_ID, US: {paymentBankAccountID: 123}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}5678`, {GB: {linkedPolicyIDs: [POLICY_ID], paymentBankAccountID: 456, currency: CONST.CURRENCY.GBP}});

        // When the admin opens the GBP section
        renderGBPSection();

        // Then Rillet offers no GBP settings because it syncs only the workspace feed
        expect(Switch).not.toHaveBeenCalled();
        expect(MenuItemField).not.toHaveBeenCalled();
    });

    it('is hidden when the UK/EU card program does not settle in the stream currency', async () => {
        // Given a workspace whose UK/EU cards settle in EUR and whose GBP stream is off
        await Onyx.set(CARD_SETTINGS_KEY, {preferredPolicy: POLICY_ID, GB: {paymentBankAccountID: 123, currency: CONST.CURRENCY.EUR}});

        // When the GBP section renders
        renderGBPSection();

        // Then nothing is shown, because the workspace has no GBP settlements to sync
        expect(Switch).not.toHaveBeenCalled();
        expect(MenuItemField).not.toHaveBeenCalled();
    });

    it('locks the switch until a bank account is selected', () => {
        // Given a workspace whose UK/EU cards settle in GBP and a stream with no bank account selected
        setPolicy({});

        // When the GBP section renders
        renderGBPSection();

        // Then the switch is off and locked, because the backend refuses to enable a stream without a bank account
        expect(getSwitchProps()).toEqual(expect.objectContaining({isOn: false, disabled: true, showLockIcon: true}));
        expect(getSwitchProps().accessibilityLabel).toContain('workspace.rillet.settlementStream.selectAccountFirst');
        expect(MenuItemField).toHaveBeenCalledTimes(1);
    });

    it('turns the stream on once a bank account is selected', () => {
        // Given a GBP stream that is off and has a selected GBP bank account
        setPolicy({bankAccountID: GBP_BANK_ACCOUNT.id});
        renderGBPSection();
        expect(getSwitchProps().disabled).toBe(false);

        // When the admin flips the switch
        getSwitchProps().onToggle(true);

        // Then the GBP stream is turned on under its backend key, with the old value for rollback
        expect(updateRilletSettlementStreamEnabled).toHaveBeenCalledWith(POLICY_ID, CONST.RILLET_SETTLEMENT_STREAM.GBP, true, false);
    });

    it('stays visible while the stream is on so it can be turned off after Expensify Cards are disabled', () => {
        // Given a GBP stream that is still on in a workspace whose Expensify Cards were disabled
        setPolicy({enabled: true, bankAccountID: GBP_BANK_ACCOUNT.id}, false);

        // When the GBP section renders and the admin flips the switch
        renderGBPSection();
        expect(getSwitchProps()).toEqual(expect.objectContaining({isOn: true, disabled: false, showLockIcon: false}));
        getSwitchProps().onToggle(false);

        // Then the admin can turn off the stream but cannot change its account
        expect(MenuItemField).not.toHaveBeenCalled();
        expect(updateRilletSettlementStreamEnabled).toHaveBeenCalledWith(POLICY_ID, CONST.RILLET_SETTLEMENT_STREAM.GBP, false, true);
    });

    it('opens the bank account picker for the stream currency when pressed', () => {
        // Given a visible GBP section
        renderGBPSection();
        const bankAccountRowProps = jest.mocked(MenuItemField).mock.calls.at(-1)?.[0];

        // When the bank account row is pressed
        bankAccountRowProps?.onPress?.(createMock<GestureResponderEvent>({}));

        // Then it navigates to the GBP settlement stream bank account picker
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_RILLET_SETTLEMENT_STREAM_ACCOUNT.getRoute(POLICY_ID, CONST.CURRENCY.GBP));
    });

    it('keeps an enabled stream unlocked when its saved bank account is missing from Rillet data', () => {
        // Given an enabled GBP stream referencing a bank account that is no longer returned by Rillet
        setPolicy({enabled: true, bankAccountID: 'removed-bank-account'});

        // When the GBP section renders and the admin turns it off
        renderGBPSection();
        expect(getSwitchProps()).toEqual(expect.objectContaining({isOn: true, disabled: false, showLockIcon: false}));
        expect(jest.mocked(MenuItemField).mock.calls.at(-1)?.[0].value).toBeUndefined();
        getSwitchProps().onToggle(false);

        // Then the admin can still disable the stream instead of being locked out
        expect(updateRilletSettlementStreamEnabled).toHaveBeenCalledWith(POLICY_ID, CONST.RILLET_SETTLEMENT_STREAM.GBP, false, true);
    });

    it('shows an error indicator on the bank account row when the bank account setting has an error', () => {
        // Given a visible GBP section whose bank account setting has an error in errorFields
        setPolicy({bankAccountID: GBP_BANK_ACCOUNT.id}, true, {
            [`${CONST.RILLET_CONFIG.SETTLEMENT_STREAM_PREFIX}${CONST.RILLET_SETTLEMENT_STREAM.GBP}_${CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID}`]: {
                errorKey: 'Invalid bank account',
            },
        });

        // When the GBP section renders
        renderGBPSection();

        // Then the brick road indicator renders with error status on the bank account row
        expect(MenuItem.BrickRoadIndicator).toHaveBeenCalledWith(expect.objectContaining({status: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR}), undefined);
    });

    it('keeps a disabled stream locked when its saved bank account is inactive or in another currency', () => {
        // Given a disabled GBP stream whose saved bank account became inactive in Rillet
        setPolicy({bankAccountID: INACTIVE_GBP_BANK_ACCOUNT.id}, true, undefined, [GBP_BANK_ACCOUNT, INACTIVE_GBP_BANK_ACCOUNT, EUR_BANK_ACCOUNT]);

        // When the GBP section renders
        renderGBPSection();

        // Then the switch stays locked so the admin must pick an eligible active GBP account, while still displaying the saved account
        expect(getSwitchProps()).toEqual(expect.objectContaining({isOn: false, disabled: true, showLockIcon: true}));
        expect(getSwitchProps().accessibilityLabel).toContain('workspace.rillet.settlementStream.selectActiveAccount');
        expect(jest.mocked(MenuItemField).mock.calls.at(-1)?.[0].value).toBe('1011 GBP Closed');

        // Given a disabled GBP stream whose saved bank account is denominated in EUR
        setPolicy({bankAccountID: EUR_BANK_ACCOUNT.id}, true, undefined, [GBP_BANK_ACCOUNT, EUR_BANK_ACCOUNT]);

        // When the GBP section renders again
        renderGBPSection();

        // Then the switch also stays locked because the backend rejects a currency mismatch
        expect(getSwitchProps()).toEqual(expect.objectContaining({isOn: false, disabled: true, showLockIcon: true}));
        expect(jest.mocked(MenuItemField).mock.calls.at(-1)?.[0].value).toBe('1020 EUR Checking');
    });

    it('keeps an enabled stream unlocked when its saved bank account becomes inactive', () => {
        // Given an enabled GBP stream whose saved bank account was later marked inactive in Rillet
        setPolicy({enabled: true, bankAccountID: INACTIVE_GBP_BANK_ACCOUNT.id}, true, undefined, [GBP_BANK_ACCOUNT, INACTIVE_GBP_BANK_ACCOUNT]);

        // When the GBP section renders and the admin turns it off
        renderGBPSection();
        expect(getSwitchProps()).toEqual(expect.objectContaining({isOn: true, disabled: false, showLockIcon: false}));
        getSwitchProps().onToggle(false);

        // Then the admin can still disable the stream instead of being locked out
        expect(updateRilletSettlementStreamEnabled).toHaveBeenCalledWith(POLICY_ID, CONST.RILLET_SETTLEMENT_STREAM.GBP, false, true);
    });

    it('assigns distinct currency-specific Sentry labels to GBP and EUR stream controls', async () => {
        // Given a workspace whose older UK/EU card feed has no saved currency so both GBP and EUR sections render
        await Onyx.set(CARD_SETTINGS_KEY, {preferredPolicy: POLICY_ID, GB: {paymentBankAccountID: 123}});

        // When rendering the GBP section and then the EUR section
        render(
            <RilletSettlementStreamSection
                policyID={POLICY_ID}
                currency={CONST.CURRENCY.GBP}
            />,
        );
        const gbpSwitchProps = getSwitchProps();
        const gbpBankRowProps = jest.mocked(MenuItemField).mock.calls.at(-1)?.[0];

        render(
            <RilletSettlementStreamSection
                policyID={POLICY_ID}
                currency={CONST.CURRENCY.EUR}
            />,
        );
        const eurSwitchProps = getSwitchProps();
        const eurBankRowProps = jest.mocked(MenuItemField).mock.calls.at(-1)?.[0];

        // Then GBP and EUR controls emit distinct currency-specific Sentry labels
        expect(gbpSwitchProps.sentryLabel).toBe(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SETTLEMENT_STREAM_SWITCH.GBP);
        expect(gbpBankRowProps?.sentryLabel).toBe(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SETTLEMENT_STREAM_BANK_ACCOUNT.GBP);
        expect(eurSwitchProps.sentryLabel).toBe(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SETTLEMENT_STREAM_SWITCH.EUR);
        expect(eurBankRowProps?.sentryLabel).toBe(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SETTLEMENT_STREAM_BANK_ACCOUNT.EUR);
    });
});
