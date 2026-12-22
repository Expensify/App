import {act, renderHook} from '@testing-library/react-native';

import useRowLongPressMenu from '@components/Search/primitives/useRowLongPressMenu';
import type {SearchListItem, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import {turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';

import CONST from '@src/CONST';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const mockToggle = jest.fn();
jest.mock('@components/Search/SearchContext', () => ({
    useSearchRowSelectionActions: () => ({toggle: mockToggle}),
}));

jest.mock('@libs/actions/MobileSelectionMode', () => ({
    turnOnMobileSelectionMode: jest.fn(),
}));

const mockRoute = {key: 'search-route'};
jest.mock('@react-navigation/native', () => ({
    useRoute: () => mockRoute,
}));

const mockGetCurrentRoute = jest.fn<{key: string} | undefined, []>();
jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {current: {getCurrentRoute: () => mockGetCurrentRoute()}},
}));

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test fixtures are intentionally partial rows
const ITEM = {keyForList: 'row1'} as unknown as SearchListItem;
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test fixtures are intentionally partial rows
const ITEM_TRANSACTIONS = [{keyForList: 'transaction1'}] as unknown as TransactionListItemType[];

type HookParams = Parameters<typeof useRowLongPressMenu>[0];

function renderLongPressMenu(params: Partial<HookParams> = {}) {
    return renderHook(() => useRowLongPressMenu({isSmallScreenWidth: true, isMobileSelectionModeEnabled: false, ...params}));
}

async function longPress(onLongPressRow: (item: SearchListItem, itemTransactions?: TransactionListItemType[]) => void, item: SearchListItem = ITEM) {
    await act(async () => {
        onLongPressRow(item, ITEM_TRANSACTIONS);
        await waitForBatchedUpdates();
    });
}

describe('useRowLongPressMenu', () => {
    beforeEach(() => {
        mockToggle.mockClear();
        jest.mocked(turnOnMobileSelectionMode).mockClear();
        mockGetCurrentRoute.mockReturnValue(mockRoute);
    });

    it('turns on selection mode and selects the pressed row straight away', async () => {
        // Given a narrow Search list that is not in selection mode yet
        const {result} = renderLongPressMenu();

        // When the user long presses a row
        await longPress(result.current.onLongPressRow);

        // Then selection mode turns on and the pressed row is selected with its transactions, because a long press is the request to select
        expect(turnOnMobileSelectionMode).toHaveBeenCalledTimes(1);
        expect(mockToggle).toHaveBeenCalledTimes(1);
        expect(mockToggle).toHaveBeenCalledWith(ITEM, ITEM_TRANSACTIONS);
    });

    it('only toggles the row when selection mode is already on', async () => {
        // Given a list already in selection mode
        const {result} = renderLongPressMenu({isMobileSelectionModeEnabled: true});

        // When the user long presses a row
        await longPress(result.current.onLongPressRow);

        // Then the row is toggled and selection mode is not turned on again, because it is already on
        expect(mockToggle).toHaveBeenCalledWith(ITEM, ITEM_TRANSACTIONS);
        expect(turnOnMobileSelectionMode).not.toHaveBeenCalled();
    });

    it.each([
        ['long press is suppressed for the view', {shouldPreventLongPressRow: true}, ITEM],
        ['the layout is wide', {isSmallScreenWidth: false}, ITEM],
        ['the row is disabled', {}, {...ITEM, isDisabled: true}],
        ['the row checkbox is disabled', {}, {...ITEM, isDisabledCheckbox: true}],
        ['the row is pending delete', {}, {...ITEM, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}],
    ] as Array<[string, Partial<HookParams>, SearchListItem]>)('selects nothing when %s', async (_, params, item) => {
        // Given a row or view that does not allow selecting by long press
        const {result} = renderLongPressMenu(params);

        // When the user long presses the row
        await longPress(result.current.onLongPressRow, item);

        // Then selection mode stays off and nothing is selected
        expect(turnOnMobileSelectionMode).not.toHaveBeenCalled();
        expect(mockToggle).not.toHaveBeenCalled();
    });

    it('selects nothing when the Search screen is not the focused route', async () => {
        // Given another screen on top of the Search list
        mockGetCurrentRoute.mockReturnValue({key: 'another-route'});
        const {result} = renderLongPressMenu();

        // When a long press reaches the list underneath
        await longPress(result.current.onLongPressRow);

        // Then nothing is selected, so a hidden list cannot steal the gesture
        expect(turnOnMobileSelectionMode).not.toHaveBeenCalled();
        expect(mockToggle).not.toHaveBeenCalled();
    });
});
