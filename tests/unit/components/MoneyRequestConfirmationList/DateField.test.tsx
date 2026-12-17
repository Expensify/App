import {fireEvent, render, screen} from '@testing-library/react-native';

import type {DateInputWithPickerProps} from '@components/DatePicker/types';
import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';
import ConfirmationFieldsProvider from '@components/MoneyRequestConfirmationFields/Provider';
import DateField from '@components/MoneyRequestConfirmationList/sections/DateField';

import {updateDistanceRateOnExpenseDateChange} from '@libs/actions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../../utils/collections/transaction';
import createMock from '../../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

let mockActiveTransaction: OnyxTypes.Transaction | undefined;
let mockOnyxValues: Record<string, unknown> = {};

jest.mock('@components/DatePicker', () => {
    const {Pressable, Text} =
        jest.requireActual<Record<'Pressable' | 'Text', React.ComponentType<{children?: React.ReactNode; onPress?: () => void; accessibilityRole?: string}>>>('react-native');
    function MockDatePicker({onInputChange, onPickerVisibilityChange}: Pick<DateInputWithPickerProps, 'onInputChange' | 'onPickerVisibilityChange'>) {
        return (
            <>
                <Pressable
                    onPress={() => {
                        onInputChange?.('2024-02-01');
                    }}
                    accessibilityRole="button"
                >
                    <Text>Pick new date</Text>
                </Pressable>
                <Pressable
                    onPress={() => onPickerVisibilityChange?.(true)}
                    accessibilityRole="button"
                >
                    <Text>Open calendar</Text>
                </Pressable>
                <Pressable
                    onPress={() => onPickerVisibilityChange?.(false)}
                    accessibilityRole="button"
                >
                    <Text>Close calendar</Text>
                </Pressable>
            </>
        );
    }
    return MockDatePicker;
});
jest.mock(
    '@components/MoneyRequestConfirmationList/sections/useTransactionSelector',
    () => (_transactionID: string, selector: (transaction: OnyxTypes.Transaction | undefined) => unknown) => selector(mockActiveTransaction),
);
jest.mock('@hooks/useOnyx', () => (key: string) => [mockOnyxValues[key]]);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, getCurrencySymbol: () => '$'})}));
jest.mock('@hooks/usePolicy', () => () => undefined);
jest.mock('@hooks/usePersonalPolicy', () => () => undefined);
jest.mock('@hooks/usePolicyForMovingExpenses', () => () => ({policyForMovingExpensesID: undefined}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    clearMoneyRequestCreated: jest.fn(),
    setMoneyRequestCreated: jest.fn(),
    updateDistanceRateOnExpenseDateChange: jest.fn(),
}));
jest.mock('@userActions/IOU/Split', () => ({setDraftSplitTransaction: jest.fn()}));

const dateFieldProps: React.ComponentProps<typeof DateField> = {
    shouldDisplayFieldError: false,
    didConfirm: false,
    isReadOnly: false,
    fieldError: undefined,
    transactionID: '1',
    action: CONST.IOU.ACTION.CREATE,
    iouType: CONST.IOU.TYPE.CREATE,
    reportID: '2',
    reportActionID: undefined,
};

describe('DateField create flow', () => {
    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockOnyxValues = {};
    });

    it('passes the transaction draft to updateDistanceRateOnExpenseDateChange when the date changes', async () => {
        // Given a distance expense being created, whose fields live in the transaction draft
        const draftTransaction = createRandomTransaction(1);
        mockActiveTransaction = {
            ...draftTransaction,
            transactionID: '1',
            created: '2024-01-01',
            comment: {
                ...draftTransaction.comment,
                customUnit: {customUnitID: 'unit', customUnitRateID: 'rate'},
            },
        };

        render(
            <ConfirmationFieldsProvider
                transactionID="1"
                reportID="2"
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.CREATE}
                isDistanceRequest
            >
                <DateField {...dateFieldProps} />
            </ConfirmationFieldsProvider>,
        );

        // When the user picks a new date
        fireEvent.press(screen.getByText('Pick new date'));
        await waitForBatchedUpdatesWithAct();

        // Then updateDistanceRateOnExpenseDateChange receives the transaction returned by useTransactionSelector, which is the draft rather than the missing saved transaction
        expect(updateDistanceRateOnExpenseDateChange).toHaveBeenCalledWith(expect.objectContaining({transaction: mockActiveTransaction}));
    });

    it('passes the stored last selected distance rates and rules to updateDistanceRateOnExpenseDateChange', async () => {
        // Given a distance expense being created, with a last selected rate per workspace and a workspace rule stored
        mockActiveTransaction = {...createRandomTransaction(1), transactionID: '1', created: '2024-01-01'};
        const lastSelectedDistanceRates = {policyID: 'rateID'};
        const ruleKey = `${ONYXKEYS.COLLECTION.RULE}1` as const;
        const rule = createMock<OnyxTypes.Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: 'policyID'});
        await Onyx.multiSet({
            [ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES]: lastSelectedDistanceRates,
            [ruleKey]: rule,
        });
        render(
            <ConfirmationFieldsProvider
                transactionID="1"
                reportID="2"
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.CREATE}
                isDistanceRequest
            >
                <DateField {...dateFieldProps} />
            </ConfirmationFieldsProvider>,
        );

        // When the user picks a new date
        fireEvent.press(screen.getByText('Pick new date'));
        await waitForBatchedUpdatesWithAct();

        // Then the stored last selected rates and rules still reach updateDistanceRateOnExpenseDateChange, so the rate is re-picked for the new date
        expect(updateDistanceRateOnExpenseDateChange).toHaveBeenCalledWith(expect.objectContaining({lastSelectedDistanceRates, rules: {[ruleKey]: rule}}));
    });
});

describe('DateField active field', () => {
    it('reports that the user left the inline inputs when they open the calendar, and not when it closes', () => {
        // Given a new expense whose screen tracks the field the user is on
        mockActiveTransaction = {...createRandomTransaction(1), transactionID: '1', created: '2024-01-01'};
        const onActiveFieldChange = jest.fn<void, Parameters<OnActiveFieldChange>>();
        render(
            <ConfirmationFieldsProvider
                transactionID="1"
                reportID="2"
                action={CONST.IOU.ACTION.CREATE}
                iouType={CONST.IOU.TYPE.CREATE}
                onActiveFieldChange={onActiveFieldChange}
            >
                <DateField {...dateFieldProps} />
            </ConfirmationFieldsProvider>,
        );

        // When the user opens the calendar
        fireEvent.press(screen.getByText('Open calendar'));

        // Then the screen hears the user moved on, so cancelling the discard prompt afterwards doesn't open the keyboard again
        expect(onActiveFieldChange).toHaveBeenCalledTimes(1);
        expect(onActiveFieldChange).toHaveBeenCalledWith();

        // When the calendar closes
        fireEvent.press(screen.getByText('Close calendar'));

        // Then nothing more is reported, because closing the calendar doesn't put the user in another field
        expect(onActiveFieldChange).toHaveBeenCalledTimes(1);
    });
});
