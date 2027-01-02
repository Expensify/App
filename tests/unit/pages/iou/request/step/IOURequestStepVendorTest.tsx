import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';

import {setMoneyRequestVendor} from '@libs/actions/IOU/MoneyRequest';
import {updateMoneyRequestVendor} from '@libs/actions/IOU/UpdateMoneyRequest';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, Transaction} from '@src/types/onyx';
import type PolicyVendors from '@src/types/onyx/PolicyVendor';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

// Vendors the page reads from the policyVendors_ Onyx collection; set per test before rendering.
const mockState: {
    policyVendors?: PolicyVendors;
    canCreateVendor?: boolean;
    shouldShowNotFoundPage?: boolean;
    threeDotsMenuItems?: Array<{onSelected: () => void}>;
} = {};

// The page is wrapped in data-fetching HOCs and a transition wrapper; make them pass-through so we can render the
// inner component directly and inspect the props it hands to SelectionList.
jest.mock('@pages/iou/request/step/withWritableReportOrNotFound', () => (Component: ComponentType) => Component);
jest.mock('@pages/iou/request/step/withFullTransactionOrNotFound', () => (Component: ComponentType) => Component);
jest.mock(
    '@pages/iou/request/step/StepScreenWrapper',
    () =>
        ({
            children,
            shouldShowNotFoundPage,
            threeDotsMenuItems,
        }: {
            children: React.ReactNode | ((props: {didScreenTransitionEnd: boolean}) => React.ReactNode);
            shouldShowNotFoundPage?: boolean;
            threeDotsMenuItems?: Array<{onSelected: () => void}>;
        }) => {
            mockState.shouldShowNotFoundPage = shouldShowNotFoundPage;
            mockState.threeDotsMenuItems = threeDotsMenuItems;
            return typeof children === 'function' ? children({didScreenTransitionEnd: true}) : children;
        },
);

jest.mock('@components/SelectionList', () => jest.fn(() => null));

jest.mock('@hooks/useDynamicBackPath', () => ({
    __esModule: true,
    default: () => 'r/1',
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: () => ({Telescope: 1}),
    useMemoizedLazyExpensifyIcons: () => ({Plus: 1}),
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => true}),
}));

jest.mock('@hooks/useDelegateAccountID', () => ({
    __esModule: true,
    default: () => undefined,
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));

// Return the mocked vendors for the policyVendors_ collection and nothing for the other reads.
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => (typeof key === 'string' && key.startsWith('policyVendors_') ? [mockState.policyVendors] : [undefined]),
}));

jest.mock('@hooks/useShowNotFoundPageInIOUStep', () => ({
    __esModule: true,
    default: () => false,
}));

jest.mock('@hooks/usePolicyForTransaction', () => ({
    __esModule: true,
    default: () => ({policy: {id: '1'}}),
}));

// Only the vendor helpers the page uses are mocked; sortVendors sorts by name like the real one.
jest.mock('@libs/PolicyUtils', () => ({
    canCreatePolicyVendor: () => !!mockState.canCreateVendor,
    findVendorByName: () => undefined,
    getVendorCreationIntegrationName: () => 'QuickBooks Online',
    hasVendorFeature: () => true,
    getVendorEmptyState: () => ({title: '', subtitle: ''}),
    sortVendors: (vendors: Array<{name: string}>) => [...vendors].sort((a, b) => a.name.localeCompare(b.name)),
}));

jest.mock('@libs/actions/Policy/Vendor', () => ({
    createPolicyVendor: jest.fn(),
    isOptimisticVendorID: (vendorID: string) => vendorID.startsWith('optimistic_vendor_'),
    openPolicyVendorsPage: jest.fn(),
}));

jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    setMoneyRequestVendor: jest.fn(),
}));

jest.mock('@libs/actions/IOU/UpdateMoneyRequest', () => ({
    updateMoneyRequestVendor: jest.fn(),
}));

jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => ({
    __esModule: true,
    default: (suffix: string) => `edit/submit/vendor/t1/r1/${suffix}`,
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn(), navigate: jest.fn()},
}));

const DynamicIOURequestStepVendor = require<{
    default: ComponentType<{report: Report; route: {params: {action: string; iouType: string; transactionID: string; reportActionID: string}}; transaction?: Transaction}>;
}>('@pages/iou/request/step/DynamicIOURequestStepVendor').default;

const getListProps = () => {
    const props = jest.mocked(SelectionList).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('SelectionList was not rendered');
    }
    return props;
};

const buildPolicyVendors = (count: number): PolicyVendors =>
    Array.from({length: count}).reduce<PolicyVendors>((acc, _unused, index) => {
        const id = `v${String(index + 1).padStart(2, '0')}`;
        acc[id] = {externalID: id, name: `Vendor ${String(index + 1).padStart(2, '0')}`, enabled: true};
        return acc;
    }, {});

const buildTransaction = (currentVendorID?: string) =>
    createMock<Transaction>({transactionID: 't1', reimbursable: false, comment: currentVendorID ? {vendor: {externalID: currentVendorID}} : undefined});

const pickerElement = (transaction?: Transaction) => (
    <DynamicIOURequestStepVendor
        report={createMock<Report>({reportID: 'r1', policyID: '1'})}
        route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 't1', reportActionID: 'ra1'}}}
        transaction={transaction}
    />
);

const renderPicker = (currentVendorID?: string) => render(pickerElement(buildTransaction(currentVendorID)));

describe('DynamicIOURequestStepVendor', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockState.policyVendors = undefined;
        mockState.canCreateVendor = false;
        mockState.shouldShowNotFoundPage = undefined;
        mockState.threeDotsMenuItems = undefined;
    });

    it('pins the currently selected vendor to the top of a long list, above the "None" row', () => {
        // Given a long list (>= item-limit threshold) whose selected vendor sits in the middle
        mockState.policyVendors = buildPolicyVendors(13);

        // When the picker opens with vendor 07 selected
        renderPicker('v07');

        // Then the selected vendor is pinned to the very top, with the "None" clear row directly below it
        const {data} = getListProps();
        expect(data.at(0)?.keyForList).toBe('v07');
        expect(data.at(1)?.keyForList).toBe('clear-vendor');
        // ...and the rest keep their alphabetical order
        expect(data.at(2)?.keyForList).toBe('v01');
    });

    it('pins the saved vendor once the transaction loads asynchronously (deep-link / fresh session)', () => {
        // Given the picker renders in a fresh/deep-linked session before the transaction (and its saved vendor) has loaded
        mockState.policyVendors = buildPolicyVendors(13);
        const {rerender} = render(pickerElement(undefined));
        // Nothing is pinned yet because there is no saved vendor to anchor on
        expect(getListProps().data.at(0)?.keyForList).toBe('v01');

        // When the transaction arrives with vendor 07 saved
        rerender(pickerElement(buildTransaction('v07')));

        // Then the saved vendor is pinned to the top without needing to close and reopen the picker
        const {data} = getListProps();
        expect(data.at(0)?.keyForList).toBe('v07');
        expect(data.at(1)?.keyForList).toBe('clear-vendor');
    });

    it('keeps the selected vendor pinned at the top of the search results', () => {
        // Given a long list that opened with vendor 07 selected (pinned to the top)
        mockState.policyVendors = buildPolicyVendors(13);
        renderPicker('v07');

        // When a search matches the selected vendor along with others
        act(() => {
            getListProps().textInputOptions?.onChangeText?.('Vendor 0');
        });

        // Then the selected vendor stays first in the filtered results (pinning happens before filtering)...
        const {data} = getListProps();
        expect(data.at(0)?.keyForList).toBe('v07');
        // ...and the "None" clear row is hidden while searching
        expect(data.some((item) => item.keyForList === 'clear-vendor')).toBe(false);
    });

    it('does not set an initial focus key, so staging a selection never auto-scrolls the list', () => {
        // Given a long list with a mid-list selection
        mockState.policyVendors = buildPolicyVendors(13);

        // When the picker opens
        renderPicker('v07');

        // Then no focus key is passed (the selection is already pinned to the top) and mount-scroll is disabled,
        // so tapping a row to stage it does not scroll the list to the tapped item
        const {initiallyFocusedItemKey, shouldScrollToFocusedIndexOnMount} = getListProps();
        expect(initiallyFocusedItemKey).toBeUndefined();
        expect(shouldScrollToFocusedIndexOnMount).toBe(false);
    });

    it('does not reorder a list below the item-limit threshold', () => {
        // Given a short list (< item-limit threshold) with a mid-list selection
        mockState.policyVendors = buildPolicyVendors(5);

        // When the picker opens with vendor 03 selected
        renderPicker('v03');

        // Then the natural order is kept: the "None" row stays on top and the selected vendor stays in place
        const {data} = getListProps();
        expect(data.at(0)?.keyForList).toBe('clear-vendor');
        expect(data.at(1)?.keyForList).toBe('v01');
        expect(data.find((item) => item.isSelected)?.keyForList).toBe('v03');
    });

    it('keeps the "None" row on top of a short list even when the selected vendor sorts first alphabetically', () => {
        // Given a short list (< item-limit threshold) whose selected vendor is already the first one alphabetically
        mockState.policyVendors = buildPolicyVendors(5);

        // When the picker opens with vendor 01 (the alphabetically first vendor) selected
        renderPicker('v01');

        // Then nothing is pinned on a short list, so the "None" row stays at the very top, above the selected vendor
        const {data} = getListProps();
        expect(data.at(0)?.keyForList).toBe('clear-vendor');
        expect(data.at(1)?.keyForList).toBe('v01');
    });

    it('hides the "None" row while searching', () => {
        // Given an open picker with a selected vendor
        mockState.policyVendors = buildPolicyVendors(13);
        renderPicker('v07');

        // When the user searches for a single specific vendor
        act(() => {
            getListProps().textInputOptions?.onChangeText?.('Vendor 09');
        });

        // Then only the matching vendor shows and the "None" clear row is filtered out
        const {data} = getListProps();
        expect(data.map((item) => item.keyForList)).toEqual(['v09']);
    });

    it('navigates to the Add vendor child route when the header + button is pressed', () => {
        // Given vendor creation is enabled for the workspace
        mockState.policyVendors = buildPolicyVendors(3);
        mockState.canCreateVendor = true;
        renderPicker('v01');

        // When the user taps the header + button
        mockState.threeDotsMenuItems?.at(0)?.onSelected();

        // Then navigation pushes the dedicated Add vendor dynamic child route
        expect(Navigation.navigate).toHaveBeenCalledWith(`edit/submit/vendor/t1/r1/${DYNAMIC_ROUTES.MONEY_REQUEST_STEP_VENDOR_CREATE.path}`);
    });

    it('shows Not Found for tracked and unreported self-DM expenses while allowing workspace expenses', () => {
        // Given a workspace with vendor matching enabled
        mockState.policyVendors = buildPolicyVendors(3);

        // When the picker opens for a normal workspace expense
        renderPicker('v01');

        // Then the picker is accessible
        expect(mockState.shouldShowNotFoundPage).toBe(false);

        // When the picker opens for an unreported self-DM expense
        render(
            <DynamicIOURequestStepVendor
                report={createMock<Report>({reportID: 'self-dm-thread'})}
                route={{params: {action: CONST.IOU.ACTION.EDIT, iouType: CONST.IOU.TYPE.TRACK, transactionID: 't1', reportActionID: 'ra1'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: CONST.REPORT.UNREPORTED_REPORT_ID, reimbursable: false})}
            />,
        );

        // Then the picker shows Not Found instead of allowing vendor editing or creation
        expect(mockState.shouldShowNotFoundPage).toBe(true);
    });

    it('writes the selected vendor to the draft under CREATE without calling UpdateMoneyRequestVendor', () => {
        // Given an enabled workspace vendor list opened during manual expense creation
        mockState.policyVendors = buildPolicyVendors(3);
        render(
            <DynamicIOURequestStepVendor
                report={createMock<Report>({reportID: 'r1', policyID: '1'})}
                route={{params: {action: CONST.IOU.ACTION.CREATE, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: 't1', reportActionID: 'ra1'}}}
                transaction={createMock<Transaction>({transactionID: 't1', reportID: 'r1', reimbursable: true})}
            />,
        );

        // When the user selects an enabled vendor and saves it
        const targetVendor = getListProps().data.find((item) => item.keyForList === 'v02');
        expect(targetVendor).toBeDefined();
        act(() => {
            if (!targetVendor) {
                return;
            }
            getListProps().onSelectRow(targetVendor);
        });
        act(() => {
            getListProps().confirmButtonOptions?.onConfirm?.();
        });

        // Then the draft vendor is updated locally and no saved-expense UpdateMoneyRequestVendor request is sent
        expect(setMoneyRequestVendor).toHaveBeenCalledWith('t1', 'v02', 'Vendor 02');
        expect(updateMoneyRequestVendor).not.toHaveBeenCalled();
    });
});
