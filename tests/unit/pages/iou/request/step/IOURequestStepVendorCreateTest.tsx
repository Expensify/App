import {render} from '@testing-library/react-native';

import type {FormOnyxValues} from '@components/Form/types';

import {createPolicyVendor} from '@libs/actions/Policy/Vendor';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

const mockState: {
    onBackButtonPress?: () => void;
    onSubmit?: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => void;
    shouldShowNotFoundPage?: boolean;
    canCreateVendor: boolean;
    backPath: string;
} = {
    canCreateVendor: true,
    backPath: 'r/1/vendor?action=edit&iouType=submit&transactionID=t1&reportID=r1',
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
    default: () => mockState.backPath,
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
    getVendorCreationIntegrationName: () => 'QuickBooks Online',
    hasVendorFeature: () => true,
}));
jest.mock('@libs/actions/Policy/Vendor', () => ({
    createPolicyVendor: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn()},
}));

const DynamicIOURequestStepVendorCreate = require<{
    default: ComponentType<{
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
        mockState.backPath = 'r/1/vendor?action=edit&iouType=submit&transactionID=t1&reportID=r1';
    });

    it('returns to the Vendor list on back press and returns to the base expense route on save', () => {
        // Given Add vendor was opened from the dynamic Vendor step on an expense route
        render(
            <DynamicIOURequestStepVendorCreate
                report={createMock<Report>({reportID: 'r1', policyID: '1'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 't1', reportID: 'r1'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: 'r1', reimbursable: false})}
            />,
        );

        // When the user presses header back
        mockState.onBackButtonPress?.();

        // Then navigation returns to the Vendor picker route
        expect(Navigation.goBack).toHaveBeenCalledWith('r/1/vendor?action=edit&iouType=submit&transactionID=t1&reportID=r1');

        // When the user submits a new vendor name
        mockState.onSubmit?.({vendorName: '  Test Courier  '});

        // Then the vendor is created and navigation returns directly to the originating expense route
        expect(createPolicyVendor).toHaveBeenCalledWith(expect.objectContaining({policyID: '1', vendorName: 'Test Courier', transactionID: 't1'}));
        expect(Navigation.goBack).toHaveBeenLastCalledWith('r/1');
    });

    it('preserves a Search expense RHP route on save', () => {
        // Given Add vendor was opened from an expense inside Search RHP
        mockState.backPath = 'search/r/1/vendor?action=edit&iouType=submit&transactionID=t1&reportID=r1';
        render(
            <DynamicIOURequestStepVendorCreate
                report={createMock<Report>({reportID: 'r1', policyID: '1'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 't1', reportID: 'r1'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: 'r1', reimbursable: false})}
            />,
        );

        // When the user submits a new vendor name
        mockState.onSubmit?.({vendorName: 'Test Courier'});

        // Then navigation strips both dynamic suffixes and returns to the Search expense RHP
        expect(Navigation.goBack).toHaveBeenLastCalledWith('search/r/1');
    });

    it('shows Not Found for tracked self-DM expenses', () => {
        // Given an unreported self-DM expense
        render(
            <DynamicIOURequestStepVendorCreate
                report={createMock<Report>({reportID: 'self-dm-thread'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.TRACK, transactionID: 't1', reportID: 'self-dm-thread'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: CONST.REPORT.UNREPORTED_REPORT_ID, reimbursable: false})}
            />,
        );

        // Then the page shows Not Found
        expect(mockState.shouldShowNotFoundPage).toBe(true);
    });
});
