import {act, render} from '@testing-library/react-native';

import type {SelectorType} from '@components/SelectionScreen';
import SelectionScreen from '@components/SelectionScreen';

import TravelBillingPayableAccountSelectPage from '@pages/workspace/accounting/common/TravelBillingPayableAccountSelectPage';
import TravelBillingVendorSelectPage from '@pages/workspace/accounting/common/TravelBillingVendorSelectPage';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));

const SAVED: SelectorType = {value: 'id-1', keyForList: 'First name', text: 'First name', isSelected: true};
const SECOND: SelectorType = {value: 'id-2', keyForList: 'Second name', text: 'Second name'};
const THIRD: SelectorType = {value: 'id-3', keyForList: 'Third name', text: 'Third name'};
const OPTIONS = [SAVED, SECOND, THIRD];

function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected SelectionScreen to render');
    }
    return props;
}

function select(option: SelectorType) {
    act(() => getScreen().onSelectRow(option));
}

function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}

describe.each([
    ['account', TravelBillingPayableAccountSelectPage],
    ['vendor', TravelBillingVendorSelectPage],
] as const)('Travel billing %s', (name, Page) => {
    const onSelect = jest.fn<void, [SelectorType]>();
    const onBack = jest.fn();
    const onClose = jest.fn();
    const props = {
        policyID: '1',
        displayName: `TravelBilling${name}`,
        data: OPTIONS,
        connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
        emptyStateTitle: 'workspace.qbo.noAccountsFound' as const,
        emptyStateSubtitle: 'workspace.qbo.noAccountsFoundDescription' as const,
        onSelect,
        onBack,
        onClose,
    };

    beforeEach(() => jest.clearAllMocks());

    it('stages successive choices and commits the latest original row only once', () => {
        // Given: list keys are names while persisted values are IDs.
        render(<Page {...props} />);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);

        // When: multiple rows are selected before saving.
        select(SECOND);
        select(THIRD);

        // Then: only the checkmark changes; initial focus and persisted data remain intact.
        expect(onSelect).not.toHaveBeenCalled();
        expect(onBack).not.toHaveBeenCalled();
        expect(
            getScreen()
                .data.filter((row) => row.isSelected)
                .map((row) => row.value),
        ).toEqual([THIRD.value]);
        expect(getScreen().initiallyFocusedOptionKey).toBe(SAVED.keyForList);
        expect(SAVED.isSelected).toBe(true);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(false);
        save();
        save();
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect.mock.calls[0][0]).toBe(THIRD);
    });

    it('disables Save after returning to the persisted choice and discards drafts on Back', () => {
        // Given: the user has staged a different choice.
        const page = render(<Page {...props} />);
        select(SECOND);

        // When: the saved choice is restored, then another draft is abandoned.
        select(SAVED);
        save();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        select(THIRD);
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        render(<Page {...props} />);

        // Then: reopening restores the saved choice without a write.
        expect(onBack).toHaveBeenCalledTimes(1);
        expect(onSelect).not.toHaveBeenCalled();
        expect(getScreen().data.filter((row) => row.isSelected)).toEqual([SAVED]);
    });

    it('handles asynchronous options and no initial selection without choosing a default', () => {
        // Given: integration options have not arrived.
        const page = render(
            <Page
                {...props}
                data={[]}
            />,
        );
        expect(getScreen().confirmButtonOptions?.showButton).toBe(false);

        // When: options without a persisted selection load, then the user chooses one.
        page.rerender(
            <Page
                {...props}
                data={[SECOND, THIRD]}
            />,
        );
        expect(getScreen().data.some((row) => row.isSelected)).toBe(false);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        select(SECOND);
        save();

        // Then: the explicit choice is saved, not an automatically selected first row.
        expect(onSelect.mock.calls[0][0]).toBe(SECOND);
    });

    it.each(['', 'Credit card name'])('preserves the original value %j and refreshed callback', (value) => {
        // Given: a clearing or name-valued row has been staged.
        const option = {...SECOND, value};
        const page = render(
            <Page
                {...props}
                data={[SAVED, option]}
            />,
        );
        select(option);
        const refreshed = {...option, text: 'Updated name'};
        const currentOnSelect = jest.fn<void, [SelectorType]>();

        // When: connection options refresh before saving.
        page.rerender(
            <Page
                {...props}
                data={[SAVED, refreshed]}
                onSelect={currentOnSelect}
            />,
        );
        save();

        // Then: the current original row reaches the current callback unchanged.
        expect(currentOnSelect).toHaveBeenCalledWith(refreshed);
        expect(currentOnSelect.mock.calls[0][0]).toBe(refreshed);
        expect(onSelect).not.toHaveBeenCalled();
    });

    it.each([{remaining: []}, {remaining: [{...SECOND, isDisabled: true}]}, {remaining: [{...SECOND, isInteractive: false}]}])('rejects unavailable drafts: %j', ({remaining}) => {
        // Given: an available option has been staged.
        const page = render(<Page {...props} />);
        select(SECOND);

        // When: it disappears or becomes unselectable before Save.
        page.rerender(
            <Page
                {...props}
                data={[SAVED, ...remaining]}
            />,
        );
        save();

        // Then: stale or unavailable choices cannot be persisted.
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('preserves feedback, restrictions, and close handling', () => {
        // Given: a leaf supplies access restrictions and pending error feedback.
        const errors = {connectionError: 'Connection error'};
        const accessVariants = [CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL];

        // When: the wrapper renders and its error is dismissed.
        render(
            <Page
                {...props}
                pendingAction="update"
                errors={errors}
                accessVariants={accessVariants}
            />,
        );
        act(() => getScreen().onClose?.());

        // Then: staging preserves all existing feedback and navigation callbacks.
        expect(getScreen()).toEqual(expect.objectContaining({pendingAction: 'update', errors, accessVariants, onBackButtonPress: onBack}));
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onSelect).not.toHaveBeenCalled();
    });
});

describe('Travel billing account search', () => {
    const onSelect = jest.fn<void, [SelectorType]>();
    const accountProps = {
        policyID: '1',
        displayName: 'TravelBillingAccountSearch',
        data: OPTIONS,
        connectionName: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
        emptyStateTitle: 'workspace.netsuite.noAccountsFound' as const,
        emptyStateSubtitle: 'workspace.netsuite.noAccountsFoundDescription' as const,
        onSelect,
        onBack: jest.fn(),
        onClose: jest.fn(),
    };

    beforeEach(() => jest.clearAllMocks());

    it('keeps a staged row saveable while a search query hides it', () => {
        // Given: the list is searchable, so data only holds the rows matching the query.
        const page = render(
            <TravelBillingPayableAccountSelectPage
                {...accountProps}
                allData={OPTIONS}
            />,
        );
        select(SECOND);

        // When: the query hides both the saved and the staged row.
        page.rerender(
            <TravelBillingPayableAccountSelectPage
                {...accountProps}
                data={[THIRD]}
                allData={OPTIONS}
            />,
        );

        // Then: Save stays visible and enabled, and commits the hidden staged row.
        expect(getScreen().data.some((row) => row.isSelected)).toBe(false);
        expect(getScreen().confirmButtonOptions?.showButton).toBe(true);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(false);
        save();
        expect(onSelect.mock.calls[0][0]).toBe(SECOND);
    });
});
