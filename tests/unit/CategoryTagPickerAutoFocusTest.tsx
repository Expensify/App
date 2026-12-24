import {render} from '@testing-library/react-native';

import CategoryPicker from '@components/CategoryPicker';
import type {CategoryPickerProps} from '@components/CategoryPicker';
import TagPicker from '@components/TagPicker';
import type {TagPickerProps} from '@components/TagPicker';

import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import type Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {setupGlobalFetchMock} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

/**
 * These tests lock in the scoping added by the `shouldAutoFocusSearchInput` prop: the search input's
 * `disableAutoFocus` must stay `true` for the 8 page-level callers (which omit the prop) and only flip
 * to `false` when a caller opts in AND the surface can focus on screen focus (non-touch). We assert the
 * autofocus option passed to the search input, NOT that the input actually receives focus — the real focus path
 * runs through `useFocusEffect` + a `setTimeout` racing the popover animation, which is verified on device.
 */

jest.mock('@libs/API');

const mockSearchInput = jest.fn<null, [{shouldAutoFocus: boolean}]>(() => null);
jest.mock('@components/SelectionList/SelectionListWithSections', () => ({
    Root: ({children}: {children: React.ReactNode}) => children,
    SearchInput: (props: {shouldAutoFocus: boolean}) => mockSearchInput(props),
    SearchStatus: () => null,
    Viewport: () => null,
}));

// Drives the second column of the truth table (touch vs non-touch). No mock for this exists in jest/ or
// tests/__mocks__/, so it is created here.
jest.mock('@libs/canFocusInputOnScreenFocus');
const mockedCanFocusInputOnScreenFocus = jest.mocked(canFocusInputOnScreenFocus);

// `useAutoFocusInput` (still wired into both pickers) pulls in navigation. Stub it like the closest existing
// precedent, tests/unit/BaseSelectionListSectionsTest.tsx, so the effect never runs in jsdom.
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: jest.fn(() => true),
        useFocusEffect: jest.fn(),
        useNavigation: jest.fn(() => ({
            isFocused: jest.fn(() => true),
            addListener: jest.fn(() => jest.fn()),
        })),
    };
});

// The pickers fetch categories/tags on mount. Without a mock, that request throws under Jest and fails whichever test is running.
setupGlobalFetchMock();

const POLICY_ID = 'A1B2C3';

beforeAll(async () => {
    Onyx.init({keys: ONYXKEYS});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Travel: {name: 'Travel', enabled: true}});
});

const renderCategoryPicker = (shouldAutoFocusSearchInput?: boolean) => {
    const props: CategoryPickerProps = {policyID: POLICY_ID, onSubmit: jest.fn(), shouldAutoFocusSearchInput, searchInputThreshold: 1};
    return render(<CategoryPicker {...props} />);
};

const renderTagPicker = (shouldAutoFocusSearchInput?: boolean) => {
    const props: TagPickerProps = {
        policyID: POLICY_ID,
        selectedTag: '',
        tagListName: 'Tag',
        tagListIndex: 0,
        onSubmit: jest.fn(),
        shouldAutoFocusSearchInput,
        additionalTagsToInclude: ['Engineering'],
        searchInputThreshold: 1,
    };
    return render(<TagPicker {...props} />);
};

const pickers = [
    {name: 'CategoryPicker', renderPicker: renderCategoryPicker},
    {name: 'TagPicker', renderPicker: renderTagPicker},
] as const;

// Truth table for `disableAutoFocus: !(shouldAutoFocusSearchInput && canFocusInputOnScreenFocus())`.
const cases = [
    {description: 'omitted (default) + canFocus true → disabled (page-level regression guard)', shouldAutoFocusSearchInput: undefined, canFocus: true, expectedDisableAutoFocus: true},
    {description: 'opted in + canFocus true → enabled (inline-edit popover on desktop)', shouldAutoFocusSearchInput: true, canFocus: true, expectedDisableAutoFocus: false},
    {description: 'opted in + canFocus false → disabled (large-screen touch, e.g. iPad)', shouldAutoFocusSearchInput: true, canFocus: false, expectedDisableAutoFocus: true},
] as const;

describe.each(pickers)('$name shouldAutoFocusSearchInput threading', ({renderPicker}) => {
    beforeEach(() => {
        mockSearchInput.mockClear();
        mockedCanFocusInputOnScreenFocus.mockReset();
    });

    it.each(cases)('$description', async ({shouldAutoFocusSearchInput, canFocus, expectedDisableAutoFocus}) => {
        // Given a surface that either permits autofocus or requires a tap
        mockedCanFocusInputOnScreenFocus.mockReturnValue(canFocus);

        // When an expense picker with searchable options renders
        renderPicker(shouldAutoFocusSearchInput);
        // Flush the pickers' async useOnyx subscriptions so their re-render settles inside act().
        await waitForBatchedUpdatesWithAct();

        // Then the picker only allows autofocus when both the caller and the surface permit it.
        expect(mockSearchInput.mock.lastCall?.[0].shouldAutoFocus).toBe(!expectedDisableAutoFocus);
    });
});
