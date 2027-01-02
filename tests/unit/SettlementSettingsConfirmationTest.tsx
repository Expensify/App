/** Regression coverage for settlement and inline card settings that require Save. */
import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';
import SettlementAccountSelector from '@components/SettlementAccountSelector';
import WorkspaceExpensifyCardLimitTypePickerModal from '@components/WorkspaceExpensifyCardLimitTypePickerModal';

import CONST from '@src/CONST';
import type {Card} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => () => null);
jest.mock(
    '@components/PopoverWithMeasuredContent',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useEnvironment', () => ({__esModule: true, default: () => ({environmentURL: ''})}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: () => [undefined]}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useResponsiveLayout', () => ({__esModule: true, default: () => ({isInLandscapeMode: false})}));
jest.mock('@hooks/useWindowDimensions', () => ({__esModule: true, default: () => ({windowHeight: 1000})}));

function getList() {
    const props = jest.mocked(SelectionList).mock.lastCall?.[0];
    if (!props) {
        throw new Error('Expected a rendered selection list');
    }
    return props;
}

function choose(key: string) {
    const list = getList();
    const row = list.data.find((item) => item.keyForList === key);
    if (!row) {
        throw new Error(`Missing row ${key}`);
    }
    act(() => list.onSelectRow(row));
}

function save() {
    act(() => getList().confirmButtonOptions?.onConfirm?.());
}

const accounts = [
    {value: 11, keyForList: '11', isSelected: true},
    {value: 22, keyForList: '22'},
    {value: 33, keyForList: '33'},
];

describe('settlement confirmation', () => {
    it('preserves immediate selection for callers that do not opt in', () => {
        // Given an existing immediate caller.
        const onSelect = jest.fn();
        render(
            <SettlementAccountSelector
                listOptions={accounts}
                onSelectAccount={onSelect}
            />,
        );
        // When a different account is chosen.
        choose('22');
        // Then no extra confirmation is imposed on that caller.
        expect(onSelect).toHaveBeenCalledWith(22);
        expect(getList().confirmButtonOptions).toBeUndefined();
    });

    it('stages successive choices and commits the latest account only once', () => {
        // Given a persistent setting with a saved account.
        const onSelect = jest.fn();
        render(
            <SettlementAccountSelector
                shouldRequireConfirmation
                listOptions={accounts}
                onSelectAccount={onSelect}
            />,
        );
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
        // When multiple rows are chosen before Save, followed by duplicate Save presses.
        choose('22');
        choose('33');
        expect(onSelect).not.toHaveBeenCalled();
        save();
        save();
        // Then only the final choice is persisted.
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith(33);
    });

    it('rejects accounts removed before Save and discards drafts when reopened', () => {
        // Given a staged eligible account.
        const onSelect = jest.fn();
        const page = render(
            <SettlementAccountSelector
                shouldRequireConfirmation
                listOptions={accounts}
                onSelectAccount={onSelect}
            />,
        );
        choose('22');
        // When eligibility changes and the editor is subsequently reopened.
        page.rerender(
            <SettlementAccountSelector
                shouldRequireConfirmation
                listOptions={[accounts[0]]}
                onSelectAccount={onSelect}
            />,
        );
        save();
        expect(onSelect).not.toHaveBeenCalled();
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
        page.unmount();
        render(
            <SettlementAccountSelector
                shouldRequireConfirmation
                listOptions={accounts}
                onSelectAccount={onSelect}
            />,
        );
        // Then the saved account, rather than the abandoned draft, is selected.
        expect(getList().data.find((row) => row.isSelected)?.keyForList).toBe('11');
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
    });

    it.each([undefined, 0, -1])('does not permit invalid account value %s', (value) => {
        // Given an account row without a valid backend ID.
        const onSelect = jest.fn();
        render(
            <SettlementAccountSelector
                shouldRequireConfirmation
                listOptions={[...accounts, {value, keyForList: 'invalid'}]}
                onSelectAccount={onSelect}
            />,
        );
        // When a stale row callback attempts to select and save it.
        choose('invalid');
        save();
        // Then both the row and confirmation are disabled, with no write.
        expect(getList().data.find((row) => row.keyForList === 'invalid')?.isDisabled).toBe(true);
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
        expect(onSelect).not.toHaveBeenCalled();
    });
});

describe('inline card limit confirmation', () => {
    it('discards a dismissed draft and invokes the existing change callback only on Save', () => {
        // Given an existing card with a monthly limit.
        const onSelected = jest.fn();
        const onClose = jest.fn();
        const props = {
            card: createMock<Card>({}),
            policy: undefined,
            selectedLimitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
            onSelected,
            onClose,
            anchorPosition: {horizontal: 0, vertical: 0},
        };
        const page = render(
            <WorkspaceExpensifyCardLimitTypePickerModal
                {...props}
                isVisible
            />,
        );
        const otherKey = getList().data.find((row) => !row.isDisabled && !row.isSelected)?.keyForList;
        if (!otherKey) {
            throw new Error('Expected another eligible limit type');
        }
        // When a staged choice is abandoned by dismissing and reopening the popover.
        choose(otherKey);
        expect(onSelected).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        page.rerender(
            <WorkspaceExpensifyCardLimitTypePickerModal
                {...props}
                isVisible={false}
            />,
        );
        page.rerender(
            <WorkspaceExpensifyCardLimitTypePickerModal
                {...props}
                isVisible
            />,
        );
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
        expect(getList().data.find((row) => row.isSelected)?.keyForList).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY);
        choose(otherKey);
        save();
        save();
        // Then Save delegates once to the original warning/mutation owner and closes once.
        expect(onSelected).toHaveBeenCalledTimes(1);
        expect(onSelected).toHaveBeenCalledWith(otherKey);
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
