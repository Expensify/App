import {render} from '@testing-library/react-native';

import type {FormOnyxValues} from '@components/Form/types';

import {createPolicyVendor} from '@libs/actions/Policy/Vendor';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {ComponentType} from 'react';

import {StackActions} from '@react-navigation/native';
import React from 'react';

import createMock from '../../../../../utils/createMock';

const mockState: {
    onBackButtonPress?: () => void;
    onSubmit?: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => void;
    shouldShowNotFoundPage?: boolean;
    canCreateVendor: boolean;
} = {
    canCreateVendor: true,
};

jest.mock('@pages/iou/request/step/withWritableReportOrNotFound', () => (Component: ComponentType) => Component);
jest.mock('@pages/iou/request/step/withFullTransactionOrNotFound', () => (Component: ComponentType) => Component);
jest.mock(
    '@pages/iou/request/step/StepScreenWrapper',
    () =>
        ({children, onBackButtonPress, shouldShowNotFoundPage}: {children: React.ReactNode; onBackButtonPress: () => void; shouldShowNotFoundPage?: boolean}) => {
            mockState.onBackButtonPress = onBackButtonPress;
            mockState.shouldShowNotFoundPage = shouldShowNotFoundPage;
            return children;
        },
);
jest.mock('@pages/workspace/vendors/VendorForm', () => ({
    __esModule: true,
    default: ({onSubmit}: {onSubmit: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => void}) => {
        mockState.onSubmit = onSubmit;
        return null;
    },
}));
jest.mock('@hooks/useDynamicBackPath', () => ({
    __esModule: true,
    default: () => 'edit/submit/vendor/t1/r1',
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => true}),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({email: 'admin@example.com'}),
}));
jest.mock('@hooks/useDelegateAccountID', () => ({
    __esModule: true,
    default: () => undefined,
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [undefined],
}));
jest.mock('@hooks/useShowNotFoundPageInIOUStep', () => ({
    __esModule: true,
    default: () => false,
}));
jest.mock('@hooks/usePolicyForTransaction', () => ({
    __esModule: true,
    default: () => ({policy: {id: '1'}}),
}));
jest.mock('@libs/PolicyUtils', () => ({
    canCreatePolicyVendor: () => mockState.canCreateVendor,
    hasVendorFeature: () => true,
}));
jest.mock('@libs/actions/Policy/Vendor', () => ({
    createPolicyVendor: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn(), dismissModal: jest.fn()},
}));

const DynamicIOURequestStepVendorCreate = require<{
    default: ComponentType<{
        navigation: {
            getState: () => {routes: Array<{key: string}>};
            dispatch: jest.Mock;
            getParent: () => {canGoBack: () => boolean; goBack: jest.Mock} | undefined;
        };
        report: Report;
        route: {params: {action: string; iouType: string; transactionID: string; reportID: string; reportActionID?: string}};
        transaction?: Transaction;
    }>;
}>('@pages/iou/request/step/DynamicIOURequestStepVendorCreate').default;

describe('DynamicIOURequestStepVendorCreate', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockState.onBackButtonPress = undefined;
        mockState.onSubmit = undefined;
        mockState.shouldShowNotFoundPage = undefined;
        mockState.canCreateVendor = true;
    });

    it('returns to the Vendor list using backPath on back press and pops the parent stack on save to preserve an underlying Search expense RHP', () => {
        // Given Add vendor sits on top of Vendor picker inside MoneyRequest with SearchReport as a sibling in RightModalNavigator
        const dispatch = jest.fn();
        const parentGoBack = jest.fn();
        render(
            <DynamicIOURequestStepVendorCreate
                navigation={{
                    getState: () => ({routes: [{key: 'vendor'}, {key: 'add-vendor'}]}),
                    dispatch,
                    getParent: () => ({canGoBack: () => true, goBack: parentGoBack}),
                }}
                report={createMock<Report>({reportID: 'r1', policyID: '1'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 't1', reportID: 'r1'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: 'r1', reimbursable: false})}
            />,
        );

        // When the user presses header back
        mockState.onBackButtonPress?.();

        // Then navigation pops back to the Vendor picker route even after refresh
        expect(Navigation.goBack).toHaveBeenCalledWith('edit/submit/vendor/t1/r1');

        // When the user submits a new vendor name
        mockState.onSubmit?.({vendorName: '  Test Courier  '});

        // Then the vendor is created and the enclosing MoneyRequest stack is popped without dismissing the Search expense RHP
        expect(createPolicyVendor).toHaveBeenCalledWith(expect.objectContaining({policyID: '1', vendorName: 'Test Courier', transactionID: 't1'}));
        expect(parentGoBack).toHaveBeenCalledTimes(1);
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
        expect(dispatch).not.toHaveBeenCalled();
    });

    it('dismisses the modal on save when the parent navigator cannot go back', () => {
        // Given Add vendor sits on top of Vendor picker with no sibling screen in the parent navigator
        const dispatch = jest.fn();
        render(
            <DynamicIOURequestStepVendorCreate
                navigation={{
                    getState: () => ({routes: [{key: 'vendor'}, {key: 'add-vendor'}]}),
                    dispatch,
                    getParent: () => ({canGoBack: () => false, goBack: jest.fn()}),
                }}
                report={createMock<Report>({reportID: 'r1', policyID: '1'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 't1', reportID: 'r1'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: 'r1', reimbursable: false})}
            />,
        );

        // When the user submits a new vendor name
        mockState.onSubmit?.({vendorName: 'Test Courier'});

        // Then the modal is dismissed back to the central pane expense
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(dispatch).not.toHaveBeenCalled();
    });

    it('pops both Add vendor and Vendor picker when another screen sits underneath in the modal stack', () => {
        // Given Add vendor sits above Vendor picker and an underlying confirmation screen in the same stack
        const dispatch = jest.fn();
        render(
            <DynamicIOURequestStepVendorCreate
                navigation={{
                    getState: () => ({routes: [{key: 'confirmation'}, {key: 'vendor'}, {key: 'add-vendor'}]}),
                    dispatch,
                    getParent: () => ({canGoBack: () => true, goBack: jest.fn()}),
                }}
                report={createMock<Report>({reportID: 'r1', policyID: '1'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 't1', reportID: 'r1'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: 'r1', reimbursable: false})}
            />,
        );

        // When the user submits a new vendor name
        mockState.onSubmit?.({vendorName: 'Test Courier'});

        // Then both Add vendor and Vendor picker are popped so the underlying screen remains open
        expect(dispatch).toHaveBeenCalledWith(StackActions.pop(2));
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it('shows Not Found for tracked self-DM expenses', () => {
        // Given an unreported self-DM expense
        render(
            <DynamicIOURequestStepVendorCreate
                navigation={{
                    getState: () => ({routes: [{key: 'add-vendor'}]}),
                    dispatch: jest.fn(),
                    getParent: () => undefined,
                }}
                report={createMock<Report>({reportID: 'self-dm-thread'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.TRACK, transactionID: 't1', reportID: 'self-dm-thread'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: CONST.REPORT.UNREPORTED_REPORT_ID, reimbursable: false})}
            />,
        );

        // Then the page shows Not Found
        expect(mockState.shouldShowNotFoundPage).toBe(true);
    });
});
