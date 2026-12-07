import {act, render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';

import IOURequestStepMerchant from '@pages/iou/request/step/DynamicIOURequestStepMerchant';

import {clearMoneyRequestMerchant} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';

import React from 'react';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@pages/iou/request/step/withWritableReportOrNotFound', () => (Component: React.ComponentType) => Component);
let mockTransaction: Transaction | undefined;
jest.mock(
    '@pages/iou/request/step/withFullTransactionOrNotFound',
    () => (Component: React.ComponentType<{transaction?: Transaction}>) => (props: React.ComponentProps<typeof IOURequestStepMerchant>) => (
        <Component
            {...props}
            transaction={mockTransaction}
        />
    ),
);
jest.mock(
    '@pages/iou/request/step/StepScreenWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/Form/FormProvider', () => jest.fn(({children}: React.PropsWithChildren) => children));
jest.mock('@components/Form/InputWrapper', () => jest.fn(() => null));
jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));
jest.mock('@hooks/useAutoFocusInput', () => ({
    __esModule: true,
    default: () => ({inputCallbackRef: jest.fn(), inputRef: {current: null}}),
}));
jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: () => ({suppressDiscardPrompt: jest.fn()}),
}));
jest.mock('@hooks/useNavigateBackOnSave', () => () => ({navigateBack: jest.fn(), armNavigateBack: jest.fn()}));
jest.mock('@hooks/useRestartOnReceiptFailure', () => jest.fn());
jest.mock('@hooks/useShowNotFoundPageInIOUStep', () => () => false);
jest.mock('@hooks/useUpdateTransactionMerchant', () => () => ({updateMerchant: jest.fn()}));
jest.mock('@userActions/IOU/MoneyRequest', () => ({
    clearMoneyRequestMerchant: jest.fn(),
    setMoneyRequestMerchant: jest.fn(),
}));

const ROUTE = createMock<React.ComponentProps<typeof IOURequestStepMerchant>['route']>({
    key: 'Dynamic_Money_Request_Step_Merchant-test',
    name: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_MERCHANT,
    params: {
        action: CONST.IOU.ACTION.EDIT,
        iouType: CONST.IOU.TYPE.TRACK,
        reportID: 'report-1',
        transactionID: 'txn-1',
    },
});
const NAVIGATION = createMock<React.ComponentProps<typeof IOURequestStepMerchant>['navigation']>({});

async function submitEmptyMerchant(action: typeof CONST.IOU.ACTION.EDIT | typeof CONST.IOU.ACTION.CREATE) {
    render(
        <IOURequestStepMerchant
            route={{...ROUTE, params: {...ROUTE.params, action}}}
            navigation={NAVIGATION}
        />,
    );
    await waitForBatchedUpdatesWithAct();

    const formProps = jest.mocked(FormProvider).mock.calls.at(-1)?.[0];
    await act(async () => formProps?.onSubmit({moneyRequestMerchant: ''}));
}

describe('DynamicIOURequestStepMerchant - saving an empty merchant', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockTransaction = createMock<Transaction>({transactionID: 'txn-1', merchant: CONST.TRANSACTION.DEFAULT_MERCHANT});
    });

    afterEach(() => {
        mockTransaction = undefined;
    });

    it('does not write a draft for a saved expense', async () => {
        // Given a saved expense whose merchant is still the default placeholder
        // When the user saves the merchant page without typing anything
        await submitEmptyMerchant(CONST.IOU.ACTION.EDIT);

        // Then no draft is created for the saved expense, because a leftover draft would be submitted with the next expense
        expect(clearMoneyRequestMerchant).not.toHaveBeenCalled();
    });

    it('still clears the draft merchant while creating an expense', async () => {
        // Given an expense that is being created with the default placeholder merchant
        // When the user saves the merchant page without typing anything
        await submitEmptyMerchant(CONST.IOU.ACTION.CREATE);

        // Then the draft merchant is cleared as before
        expect(clearMoneyRequestMerchant).toHaveBeenCalledWith('txn-1');
    });
});
