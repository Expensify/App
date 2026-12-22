import {act, fireEvent, render, screen} from '@testing-library/react-native';

import CategoryPicker from '@components/CategoryPicker';
import type SelectionList from '@components/SelectionList/SelectionListWithSections';
import type {useSelectionListInteractionRefs} from '@components/SelectionList/SelectionListWithSections/SelectionListRoot';
import type {SelectionListViewportProps} from '@components/SelectionList/SelectionListWithSections/SelectionListViewport';
import type {ListItem} from '@components/SelectionList/SelectionListWithSections/types';
import TagPicker from '@components/TagPicker';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';

import type {EventHandler} from '@libs/KeyboardShortcut';
import bindNativeKeyboardShortcut from '@libs/KeyboardShortcut/bindHandlerToKeydownEvent/index.native';
import bindWebKeyboardShortcut from '@libs/KeyboardShortcut/bindHandlerToKeydownEvent/index.web';
import type Navigation from '@libs/Navigation/Navigation';
import * as TagsOptionsListUtils from '@libs/TagsOptionsListUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentProps} from 'react';

import React, {Suspense} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockListCommit = jest.fn<void, [SelectionListViewportProps<ListItem>]>();
const mockInputCommit = jest.fn<void, [string, number, number, (query: string) => void]>();
const mockRenderFlashList = jest.fn(() => null);
let mockPendingFinanceResults: Promise<void> | undefined;
let mockOnViewportCommit: ((props: SelectionListViewportProps<ListItem>) => void) | undefined;
let mockSearchInputNode: HTMLFormElement | undefined;
jest.mock('@components/SelectionList/SelectionListWithSections', () => {
    const ActualSelectionList = jest.requireActual<{default: typeof SelectionList}>('@components/SelectionList/SelectionListWithSections').default;
    const {Viewport: ActualViewport, SearchInput: ActualSearchInput} = ActualSelectionList;
    const {createElement, use, useLayoutEffect, Fragment} = jest.requireActual<typeof React>('react');
    const {useSelectionListInteractionRefs: useInteractionRefs} = jest.requireActual<{useSelectionListInteractionRefs: typeof useSelectionListInteractionRefs}>(
        '@components/SelectionList/SelectionListWithSections/SelectionListRoot',
    );
    const {getTagListSections} = jest.requireMock<typeof TagsOptionsListUtils>('@libs/TagsOptionsListUtils');
    return {
        __esModule: true,
        default: Object.assign(ActualSelectionList, {
            Viewport: TrackedViewport,
            SearchInput: TrackedSearchInput,
        }),
    };

    function TrackedViewport(props: SelectionListViewportProps<ListItem>) {
        if (mockPendingFinanceResults && props.searchQuery === 'Fin') {
            use(mockPendingFinanceResults);
        }
        useLayoutEffect(() => {
            mockListCommit(props);
            mockOnViewportCommit?.(props);
        }, [props]);
        return createElement(ActualViewport<ListItem>, props);
    }

    function TrackedSearchInput(props: ComponentProps<typeof SelectionList.SearchInput>) {
        const {value, onChangeText} = props;
        useLayoutEffect(() => {
            mockInputCommit(value, jest.mocked(getTagListSections).mock.calls.length, mockRenderFlashList.mock.calls.length, onChangeText);
        }, [value, onChangeText]);
        return createElement(Fragment, null, createElement(ActualSearchInput, props), createElement(AttachSearchInputNode));
    }

    function AttachSearchInputNode() {
        const {inputRef} = useInteractionRefs();
        // The native test renderer does not expose a DOM node for the input ref.
        useLayoutEffect(() => {
            if (!mockSearchInputNode) {
                return;
            }
            inputRef.current = mockSearchInputNode;
        });
        return null;
    }
});

jest.mock('@shopify/flash-list', () => ({FlashList: () => mockRenderFlashList()}));
jest.mock('@libs/TagsOptionsListUtils', () => {
    const actual = jest.requireActual<typeof TagsOptionsListUtils>('@libs/TagsOptionsListUtils');
    return {...actual, getTagListSections: jest.fn(actual.getTagListSections)};
});
jest.mock('@hooks/useKeyboardShortcut', () => jest.fn());
jest.mock('@hooks/useLoadPolicyCategories', () => jest.fn(() => ({isLoadingPolicyCategories: false})));
jest.mock('@libs/actions/Policy/Tag', () => ({openPolicyTagsPage: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof Navigation>('@react-navigation/native'),
    useIsFocused: () => true,
    useFocusEffect: jest.fn(),
    useNavigation: () => ({isFocused: () => true, addListener: () => () => {}}),
}));

const SEARCH_INPUT_ID = 'selection-list-text-input';
const POLICY_ID = 'tag-picker-test';

function renderSearchablePicker(onSubmit: jest.Mock, tags = ['Engineering', 'Finance'], inputNode?: HTMLFormElement) {
    mockSearchInputNode = inputNode;
    return render(
        <Suspense fallback={null}>
            <TagPicker
                policyID={undefined}
                selectedTag=""
                tagListName="Department"
                tagListIndex={0}
                onSubmit={onSubmit}
                additionalTagsToInclude={tags}
                searchInputThreshold={2}
            />
        </Suspense>,
    );
}

function getEnterShortcut() {
    const enterShortcut = jest.mocked(useKeyboardShortcut).mock.calls.findLast(([shortcut]) => shortcut === CONST.KEYBOARD_SHORTCUTS.ENTER);
    expect(enterShortcut?.[2]?.isActive).toBe(true);
    return enterShortcut?.[1];
}

function pressEnterShortcut() {
    const enterShortcut = getEnterShortcut();
    act(() => enterShortcut?.(new KeyboardEvent('keydown', {key: 'Enter'})));
}

function submitSearchInput() {
    const input = screen.getByTestId(SEARCH_INPUT_ID);
    const value: unknown = input.props.value;
    fireEvent(input, 'submitEditing', {nativeEvent: {text: typeof value === 'string' ? value : ''}});
}

describe('TagPicker', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockPendingFinanceResults = undefined;
        mockOnViewportCommit = undefined;
        mockSearchInputNode = undefined;
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it.each([
        ['the desktop Enter shortcut', pressEnterShortcut],
        ['the native search submit action', submitSearchInput],
    ])('selects from the latest query with %s', async (_name, submitSearch) => {
        // Given Engineering is the focused result of the current search.
        const onSubmit = jest.fn();
        renderSearchablePicker(onSubmit);
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'Eng');

        // When the user replaces the query and submits after the matching results render.
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'Fin');
        submitSearch();

        // Then only the new match is selected.
        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({keyForList: 'Finance'}));
    });

    it.each([
        ['the desktop Enter shortcut', pressEnterShortcut],
        ['the native search submit action', submitSearchInput],
    ])('ignores %s until the new results render', async (_name, submitSearch) => {
        // Given Engineering is visible and the Finance results cannot finish rendering yet.
        const onSubmit = jest.fn();
        renderSearchablePicker(onSubmit);
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'Eng');
        const {promise, resolve} = Promise.withResolvers<void>();
        mockPendingFinanceResults = promise;
        const filterCalls = jest.mocked(TagsOptionsListUtils.getTagListSections).mock.calls.length;
        const listRenders = mockRenderFlashList.mock.calls.length;

        // When the user types a new query and presses Enter before its results render.
        await act(async () => {
            mockInputCommit.mock.lastCall?.[3]('Fin');
        });
        expect(screen.getByTestId(SEARCH_INPUT_ID)).toHaveProp('value', 'Fin');
        expect(mockInputCommit).toHaveBeenCalledWith('Fin', filterCalls, listRenders, expect.any(Function));
        submitSearch();

        // Then the pending query cannot submit the previous result, and Finance becomes selectable after it renders.
        expect(onSubmit).not.toHaveBeenCalled();
        await act(async () => {
            resolve();
        });
        submitSearch();
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({keyForList: 'Finance'}));
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['hardware Enter', pressEnterShortcut],
        ['native Return', submitSearchInput],
    ])('does not create a category from the previous query on %s', async (_name, submitSearch) => {
        // Given an admin searching a workspace where only Travel currently exists.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Travel: {name: 'Travel', enabled: true}});
        const onCreateCategory = jest.fn();
        const onSubmit = jest.fn();
        render(
            <Suspense fallback={null}>
                <CategoryPicker
                    policyID={POLICY_ID}
                    onSubmit={onSubmit}
                    onCreateCategory={onCreateCategory}
                    searchInputThreshold={1}
                />
            </Suspense>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'Flights');
        expect(mockListCommit.mock.lastCall?.[0].sections.flatMap(({data}) => data)).toEqual([expect.objectContaining({searchText: 'Flights'})]);

        // When they replace that query but submit before the new Create category row can render.
        const {promise, resolve} = Promise.withResolvers<void>();
        mockPendingFinanceResults = promise;
        await act(async () => mockInputCommit.mock.lastCall?.[3]('Fin'));
        expect(screen.getByTestId(SEARCH_INPUT_ID)).toHaveProp('value', 'Fin');
        expect(mockListCommit.mock.lastCall?.[0].searchQuery).toBe('Flights');
        submitSearch();

        // Then no stale action runs, and only the current name can be created once the results commit.
        expect(onSubmit).not.toHaveBeenCalled();
        expect(onCreateCategory).not.toHaveBeenCalled();
        await act(async () => resolve());
        submitSearch();
        expect(onCreateCategory).toHaveBeenCalledTimes(1);
        expect(onCreateCategory).toHaveBeenCalledWith('Fin');
    });

    it.each([
        ['web', bindWebKeyboardShortcut],
        ['native', bindNativeKeyboardShortcut],
    ])('consumes %s hardware Enter before the form shortcut even when no row has focus', async (platform, bindShortcut) => {
        // Given a focused search input, but no focused row in the viewport.
        const onSubmit = jest.fn();
        const onSubmitForm = jest.fn();
        const inputNode = document.createElement('form');
        const blur = jest.spyOn(inputNode, 'blur');
        renderSearchablePicker(onSubmit, undefined, inputNode);
        await waitForBatchedUpdatesWithAct();
        if (platform === 'native') {
            fireEvent(screen.getByTestId(SEARCH_INPUT_ID), 'focus');
        }
        const {promise, resolve} = Promise.withResolvers<void>();
        mockPendingFinanceResults = promise;

        // When the user types and presses Enter before the deferred results commit.
        await act(async () => mockInputCommit.mock.lastCall?.[3]('Fin'));
        const shortcut = jest.mocked(useKeyboardShortcut).mock.calls.findLast(([key]) => key === CONST.KEYBOARD_SHORTCUTS.ENTER);
        const options = shortcut?.[2];
        expect(options?.isActive).toBe(true);
        const handlers: EventHandler[] = [];
        const addHandler = (handler: EventHandler, priority = 0) => handlers.splice(priority, 0, handler);
        const formHandler = {id: 'form', callback: onSubmitForm, captureOnInputs: true, shouldBubble: false, shouldPreventDefault: false, shouldStopPropagation: false, excludedNodes: []};
        addHandler(formHandler, 1);
        addHandler({
            ...formHandler,
            id: 'picker',
            callback: shortcut?.[1] ?? jest.fn(),
            shouldBubble: options?.shouldBubble ?? false,
            shouldPreventDefault: options?.shouldPreventDefault ?? true,
            shouldStopPropagation: options?.shouldStopPropagation ?? false,
            shouldHandleEvent: options?.shouldHandleEvent,
        });
        const keyDown = (event?: KeyboardEvent) => bindShortcut(() => 'Enter', {Enter: handlers}, {input: 'Enter'}, event);
        inputNode.addEventListener('keydown', keyDown);
        const event = new KeyboardEvent('keydown', {key: 'Enter', cancelable: true, bubbles: true});
        if (platform === 'web') {
            act(() => {
                inputNode.dispatchEvent(event);
            });
            expect(event.defaultPrevented).toBe(true);
        } else {
            act(() => keyDown());
        }

        // Then Enter is consumed without submitting the form, selecting a row, or blurring the input.
        expect(onSubmitForm).not.toHaveBeenCalled();
        expect(onSubmit).not.toHaveBeenCalled();
        expect(blur).not.toHaveBeenCalled();
        await act(async () => resolve());
    });

    it('keeps the native search input focused until Return selects a row for the submitted text', async () => {
        // Given the visible results match Engineering and the input has focus.
        const onSubmit = jest.fn();
        const inputNode = document.createElement('form');
        const blur = jest.spyOn(inputNode, 'blur');
        renderSearchablePicker(onSubmit, undefined, inputNode);
        await waitForBatchedUpdatesWithAct();
        const input = screen.getByTestId(SEARCH_INPUT_ID);
        fireEvent(input, 'focus');
        fireEvent.changeText(input, 'Eng');

        // When Return includes new text before React commits it.
        fireEvent(input, 'submitEditing', {nativeEvent: {text: 'Fin'}});
        expect(onSubmit).not.toHaveBeenCalled();
        expect(blur).not.toHaveBeenCalled();

        // Then Return selects and blurs only once the result for that text is ready.
        fireEvent.changeText(input, 'Fin');
        submitSearchInput();
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({keyForList: 'Finance'}));
        expect(blur).toHaveBeenCalledTimes(1);
    });

    it('does not select a stale result when the query has no matches', async () => {
        // Given Engineering is the focused result of the current search.
        const onSubmit = jest.fn();
        renderSearchablePicker(onSubmit);
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'Eng');

        // When the user searches for a nonexistent tag and presses Enter after the empty results render.
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'Unknown');
        submitSearchInput();

        // Then the list shows no matches and does not submit Engineering.
        expect(onSubmit).not.toHaveBeenCalled();
        expect(mockListCommit.mock.lastCall?.[0].sections.flatMap(({data}) => data)).toEqual([]);
    });

    it('uses the new query focus even before the viewport effects run', async () => {
        // Given keyboard focus is on the second row of the old results.
        const onSubmit = jest.fn();
        renderSearchablePicker(onSubmit, ['East Alpha', 'East Beta', 'West Alpha', 'West Beta']);
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'East');
        const arrowDown = jest.mocked(useKeyboardShortcut).mock.calls.findLast(([shortcut]) => shortcut === CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN)?.[1];
        act(() => arrowDown?.(new KeyboardEvent('keydown', {key: 'ArrowDown'})));
        const previousShortcut = getEnterShortcut();
        pressEnterShortcut();
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({keyForList: 'East Beta'}));
        onSubmit.mockClear();

        // When the new results commit and the previous Enter listener runs before passive focus sync.
        mockOnViewportCommit = ({searchQuery}) => {
            if (searchQuery !== 'West') {
                return;
            }
            mockOnViewportCommit = undefined;
            previousShortcut?.(new KeyboardEvent('keydown', {key: 'Enter'}));
        };
        fireEvent.changeText(screen.getByTestId(SEARCH_INPUT_ID), 'West');

        // Then selection uses the first newly focused result, not the old focus index.
        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({keyForList: 'West Alpha'}));
    });

    it('never commits the previous tags when a same-named list takes its index', async () => {
        // Given two lists share the same display name but have different Onyx entry keys.
        const policyTagsKey = `${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const;
        await Onyx.set(policyTagsKey, {
            Department: {name: 'Department', orderWeight: 0, required: false, tags: {Finance: {name: 'Finance', enabled: true}}},
            DepartmentSecond: {name: 'Department', orderWeight: 1, required: false, tags: {Europe: {name: 'Europe', enabled: true}}},
        });
        render(
            <TagPicker
                policyID={POLICY_ID}
                selectedTag=""
                tagListName="Department"
                tagListIndex={0}
                onSubmit={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(mockListCommit.mock.lastCall?.[0].sections.at(0)?.data.at(0)?.keyForList).toBe('Finance');
        mockListCommit.mockClear();

        // When the first list is removed and the other moves into the same index.
        await act(async () => {
            await Onyx.set(policyTagsKey, {
                DepartmentSecond: {name: 'Department', orderWeight: 0, required: false, tags: {Europe: {name: 'Europe', enabled: true}}},
            });
            await waitForBatchedUpdates();
        });

        // Then the first committed viewport already has the replacement's rows.
        expect(mockListCommit.mock.calls.at(0)?.[0].sections.at(0)?.data.at(0)?.keyForList).toBe('Europe');
    });

    it('never commits the previous policy tag list when switching list index', async () => {
        // Given one policy with two different tag lists.
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
            Department: {name: 'Department', orderWeight: 0, required: false, tags: {Finance: {name: 'Finance', enabled: true}}},
            Region: {name: 'Region', orderWeight: 1, required: false, tags: {Europe: {name: 'Europe', enabled: true}}},
        });
        const onSubmit = jest.fn();
        const {rerender} = render(
            <TagPicker
                policyID={POLICY_ID}
                selectedTag=""
                tagListName="Department"
                tagListIndex={0}
                onSubmit={onSubmit}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(mockListCommit.mock.lastCall?.[0].sections.at(0)?.data.at(0)?.keyForList).toBe('Finance');
        mockListCommit.mockClear();

        // When the same mounted picker starts selecting a region.
        rerender(
            <TagPicker
                policyID={POLICY_ID}
                selectedTag=""
                tagListName="Region"
                tagListIndex={1}
                onSubmit={onSubmit}
            />,
        );

        // Then every commit for the new list uses region rows, even before deferral catches up.
        expect(mockListCommit.mock.calls.length).toBeGreaterThan(0);
        expect(mockListCommit.mock.calls.flatMap(([{sections}]) => sections.flatMap(({data}) => data.map(({keyForList}) => keyForList)))).not.toContain('Finance');
        expect(mockListCommit.mock.lastCall?.[0].sections.at(0)?.data.at(0)?.keyForList).toBe('Europe');
    });

    it('keeps the skeleton until the loaded tags can render', async () => {
        // Given an admin opens a lazy-loaded workspace picker that only knows the selected tag.
        const adminEmail = 'picker@test.com';
        await Onyx.merge(ONYXKEYS.SESSION, {email: adminEmail, accountID: 1});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {[adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN}},
        });
        render(
            <TagPicker
                policyID={POLICY_ID}
                selectedTag="Engineering"
                tagListName="Department"
                tagListIndex={0}
                onSubmit={jest.fn()}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(mockListCommit.mock.lastCall?.[0].children).toBeDefined();
        mockListCommit.mockClear();

        // When the policy tags arrive in Onyx.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
                Department: {name: 'Department', orderWeight: 0, required: false, tags: {Finance: {name: 'Finance', enabled: true}}},
            });
            await waitForBatchedUpdates();
        });

        // Then the first non-loading commit already contains a real policy tag.
        const firstLoadedList = mockListCommit.mock.calls.find(([props]) => !props.children)?.[0];
        expect(firstLoadedList?.sections.flatMap(({data}) => data.map(({keyForList}) => keyForList))).toContain('Finance');
    });
});
