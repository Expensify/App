import {act, waitFor} from '@testing-library/react-native';

import useCreateFlowDiscardGuard from '@hooks/useCreateFlowDiscardGuard';
import type {DiscardChangesConfirmation} from '@hooks/useDiscardChangesConfirmation/types';
import type UseDiscardChangesConfirmationOptions from '@hooks/useDiscardChangesConfirmation/types';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import {releaseFlowDiscardPromptSuppression} from '@libs/Navigation/helpers/discardPromptState';
import dismissModalAndOpenReportInInboxTab from '@libs/Navigation/helpers/dismissModalAndOpenReportInInboxTab';
import navigateAfterExpenseCreate from '@libs/Navigation/helpers/navigateAfterExpenseCreate';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import Onyx from 'react-native-onyx';

import type * as MockUseConfirmModalUtil from '../utils/mockUseConfirmModal';

import {MockModalActions, mockShowConfirmModal, resetMockConfirmModal, resolveShowConfirmModal} from '../utils/mockUseConfirmModal';
import {clickOutsideRHP, getMoneyRequestStepNames, getRootRouteNames, renderMoneyRequestNavigation} from '../utils/MoneyRequestTestNavigator';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type DiscardHookModule = {default: (options: UseDiscardChangesConfirmationOptions) => DiscardChangesConfirmation};

// The shared mock stubs `usePreventRemove`, which the native hook relies on, so this test uses the real module
jest.mock('@react-navigation/native', () => jest.requireActual<typeof ReactNavigation>('@react-navigation/native'));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@libs/getIsNarrowLayout', () => jest.fn());

jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});

jest.mock('@components/Modal/Global/ModalContext', () => {
    const {createMockModalContextModule} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return createMockModalContextModule();
});

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

// Each scenario runs against the web and the native hook, which the create flow guard picks up through this mock
let mockUseDiscardChangesConfirmation: DiscardHookModule['default'] | undefined;
jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: (options: UseDiscardChangesConfirmationOptions) => mockUseDiscardChangesConfirmation?.(options),
}));

// Jest resolves platform extensions native-first, so each implementation is loaded explicitly
const useWebDiscardChangesConfirmation = jest.requireActual<DiscardHookModule>('@hooks/useDiscardChangesConfirmation/index.ts').default;
const useNativeDiscardChangesConfirmation = jest.requireActual<DiscardHookModule>('@hooks/useDiscardChangesConfirmation/index.native.ts').default;

const TRANSACTION_ID = '1';
const STEP_PARAMS = {action: CONST.IOU.ACTION.CREATE, iouType: CONST.IOU.TYPE.CREATE, transactionID: TRANSACTION_ID, reportID: '1'};
const ALL_STEPS = [SCREENS.MONEY_REQUEST.CREATE, SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION_EDIT, SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TIME_EDIT];

/** The create expense start page, reduced to the guard it puts on the whole flow */
function CreateExpenseStartPage() {
    useCreateFlowDiscardGuard({isEnabled: true, requestType: CONST.IOU.REQUEST_TYPE.MANUAL});
    return null;
}

async function setDraft(draft: Partial<Transaction>) {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            amount: 0,
            comment: {},
            reportID: '1',
            merchant: '',
            ...draft,
        });
    });
}

async function renderFlow() {
    renderMoneyRequestNavigation({
        openSteps: ALL_STEPS,
        stepComponents: {[SCREENS.MONEY_REQUEST.CREATE]: CreateExpenseStartPage},
        stepParams: STEP_PARAMS,
    });
    await waitForBatchedUpdatesWithAct();
}

describe.each([
    ['web', useWebDiscardChangesConfirmation],
    ['native', useNativeDiscardChangesConfirmation],
])('Discarding a create expense flow (%s)', (_, useDiscardChangesConfirmation) => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockUseDiscardChangesConfirmation = useDiscardChangesConfirmation;
        resetMockConfirmModal();
        releaseFlowDiscardPromptSuppression();
        jest.mocked(getIsNarrowLayout).mockReturnValue(true);
        jest.mocked(useResponsiveLayout).mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: true});
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('lets the user go back through the steps without asking', async () => {
        // Given a flow where the user typed an amount, with two later steps open on top of the start page
        await setDraft({amount: 500, isAmountSet: true});
        await renderFlow();

        // When the user goes back from each later step
        act(() => {
            navigationRef.current?.goBack();
        });
        act(() => {
            navigationRef.current?.goBack();
        });

        // Then each step closes without asking, since the start page and its draft stay
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(getMoneyRequestStepNames()).toEqual([SCREENS.MONEY_REQUEST.CREATE]);
    });

    it('asks when the user clicks outside the RHP from a later step, and closes the whole RHP on Discard', async () => {
        // Given a flow where the user typed an amount, covered by later steps
        await setDraft({amount: 500, isAmountSet: true});
        await renderFlow();

        // When the user clicks outside the RHP from the top step
        clickOutsideRHP();

        // Then the start page asks, even though it isn't the screen on top
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        // When the user picks Discard
        resolveShowConfirmModal({action: MockModalActions.CONFIRM});

        // Then the whole RHP closes
        await waitFor(() => expect(getRootRouteNames()).toEqual([NAVIGATORS.TAB_NAVIGATOR]));
    });

    it('keeps every step open when the user cancels', async () => {
        // Given a flow where the user typed an amount, covered by later steps
        await setDraft({amount: 500, isAmountSet: true});
        await renderFlow();

        // When the user presses Esc, which dismisses the RHP, and cancels the prompt
        act(() => {
            Navigation.dismissModal();
        });
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
        });

        // Then the user stays on the same step, with the flow as it was
        expect(getMoneyRequestStepNames()).toEqual(ALL_STEPS);
    });

    it('closes an untouched flow without asking', async () => {
        // Given a flow whose draft only holds the values the flow seeds itself
        await setDraft({});
        await renderFlow();

        // When the user clicks outside the RHP from the top step
        clickOutsideRHP();

        // Then there is nothing to discard, so the RHP closes right away
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        await waitFor(() => expect(getRootRouteNames()).toEqual([NAVIGATORS.TAB_NAVIGATOR]));
    });

    it('closes the flow without asking when a submit dismisses it to open the report', async () => {
        // Given a flow where the user filled in an expense
        await setDraft({amount: 500, isAmountSet: true});
        await renderFlow();

        // When the submit closes the flow through the helper the confirmation step uses after creating the expense
        act(() => {
            dismissModalAndOpenReportInInboxTab(undefined, false, false);
        });

        // Then the RHP closes without asking to discard the expense that was just created
        await waitFor(() => expect(getRootRouteNames()).toEqual([NAVIGATORS.TAB_NAVIGATOR]));
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('closes the flow without asking when the post-create navigation runs', async () => {
        // Given a flow where the user filled in an expense, started from a report rather than global create
        await setDraft({amount: 500, isAmountSet: true});
        await renderFlow();

        // When the default submit hands navigation to the post-create helper
        act(() => {
            navigateAfterExpenseCreate({transactionID: TRANSACTION_ID, isFromGlobalCreate: false, hasMultipleTransactions: false, shouldFlagNewTransactionForChatPreview: false});
        });

        // Then the RHP closes without asking to discard the expense that was just created
        await waitFor(() => expect(getRootRouteNames()).toEqual([NAVIGATORS.TAB_NAVIGATOR]));
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });
});
