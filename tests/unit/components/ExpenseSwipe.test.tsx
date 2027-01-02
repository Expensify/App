import {act, render, screen} from '@testing-library/react-native';

import ExpenseSwipeProvider, {useExpenseSwipeControlsRef} from '@components/ExpenseSwipe/ExpenseSwipeContext';
import ExpenseSwipe from '@components/ExpenseSwipe/index.native';
import type {ExpenseSwipeControls, SiblingExpense} from '@components/ExpenseSwipe/types';
import Text from '@components/Text';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {PanGestureActiveEvent, PanGestureConfig} from 'react-native-gesture-handler';
import type * as Reanimated from 'react-native-reanimated';

import React, {useImperativeHandle} from 'react';
import {Dimensions} from 'react-native';
import {usePanGesture} from 'react-native-gesture-handler';
import Onyx from 'react-native-onyx';
import {withTiming} from 'react-native-reanimated';

import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

// The gesture is replaced with a stub that keeps its config, so each test can call the callbacks the way a finger would.
jest.mock('react-native-gesture-handler', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-gesture-handler'),
    usePanGesture: jest.fn(() => ({})),
    GestureDetector: ({children}: {children: React.ReactNode}) => children,
}));

// The shared mock leaves clamp empty, and the drag is measured with it.
jest.mock('react-native-reanimated', () => {
    const reanimatedMock = jest.requireActual<typeof Reanimated>('react-native-reanimated/mock');
    return {
        ...reanimatedMock,
        clamp: (value: number, min: number, max: number) => Math.min(Math.max(value, min), max),
        withTiming: jest.fn(reanimatedMock.withTiming),
    };
});

jest.mock('@hooks/useResponsiveLayout', () => ({__esModule: true, default: () => ({isSmallScreenWidth: true, shouldUseNarrowLayout: true})}));

/** The part of the preview's input the tests below read */
type PreviewProps = {updatedTransaction: Transaction | undefined; parentReportID: string | undefined};

const mockPreviewProps: {current: PreviewProps | undefined} = {current: undefined};
jest.mock('@components/ReportActionItem/MoneyRequestView', () => ({
    __esModule: true,
    default: (props: PreviewProps) => {
        mockPreviewProps.current = props;
        return null;
    },
}));

const WIDTH = Dimensions.get('window').width;
const NEXT: SiblingExpense = {transactionID: 'next', reportID: 'report', reportActionID: 'action', threadReportID: undefined};
const PREVIOUS: SiblingExpense = {...NEXT, transactionID: 'previous'};

const openPreviousExpense = jest.fn();
const openNextExpense = jest.fn();

function Arrows({controls}: {controls: ExpenseSwipeControls}) {
    const ref = useExpenseSwipeControlsRef();
    useImperativeHandle(ref, () => controls, [controls]);
    return null;
}

function renderSwipe(siblings: Pick<ExpenseSwipeControls, 'previousExpense' | 'nextExpense'>) {
    const controls = {...siblings, openPreviousExpense, openNextExpense};
    render(
        <ExpenseSwipeProvider>
            <Arrows controls={controls} />
            <ExpenseSwipe>
                <Text>Current expense</Text>
            </ExpenseSwipe>
        </ExpenseSwipeProvider>,
    );
}

function getGesture(): PanGestureConfig {
    const config = jest.mocked(usePanGesture).mock.calls.at(-1)?.[0];
    if (!config) {
        throw new Error('Expected the swipe to pass a config to usePanGesture');
    }
    return config;
}

type PanGestureEndEvent = Parameters<NonNullable<PanGestureConfig['onDeactivate']>>[0];

/** Moves the finger by a share of the screen width, negative to the left */
function drag(share: number) {
    const {onUpdate} = getGesture();
    if (typeof onUpdate !== 'function') {
        throw new Error('Expected the swipe to have an onUpdate callback');
    }
    onUpdate(createMock<PanGestureActiveEvent>({translationX: share * WIDTH}));
}

/** Drags by a share of the screen width, negative to the left, and releases at the given speed */
async function swipe(share: number, velocityX = 0) {
    act(() => {
        getGesture().onActivate?.(createMock<PanGestureActiveEvent>({translationX: 0}));
        drag(share);
    });
    act(() => {
        getGesture().onDeactivate?.(createMock<PanGestureEndEvent>({translationX: share * WIDTH, velocityX, canceled: false}));
    });
    await waitForBatchedUpdatesWithAct();
}

describe('ExpenseSwipe', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockPreviewProps.current = undefined;
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('opens the expense on the side the finger pulls in', async () => {
        // Given an expense with one on each side
        renderSwipe({previousExpense: PREVIOUS, nextExpense: NEXT});

        // When the finger drags half the screen to the left
        await swipe(-0.5);

        // Then the next expense opens, because it comes in from the right
        expect(openNextExpense).toHaveBeenCalledTimes(1);
        expect(openPreviousExpense).not.toHaveBeenCalled();
    });

    it('opens the previous expense on a swipe to the right', async () => {
        // Given an expense with one on each side
        renderSwipe({previousExpense: PREVIOUS, nextExpense: NEXT});

        // When the finger drags half the screen to the right
        await swipe(0.5);

        // Then the previous expense opens
        expect(openPreviousExpense).toHaveBeenCalledTimes(1);
        expect(openNextExpense).not.toHaveBeenCalled();
    });

    it('opens the expense on a short but fast flick', async () => {
        // Given an expense with a next one
        renderSwipe({previousExpense: undefined, nextExpense: NEXT});

        // When the finger covers little distance but leaves fast
        await swipe(-0.1, -CONST.EXPENSE_SWIPE.MIN_VELOCITY);

        // Then it counts as a swipe, because people flick rather than drag across the screen
        expect(openNextExpense).toHaveBeenCalledTimes(1);
    });

    it('stays on the expense when the swipe is cancelled', async () => {
        // Given an expense with one on each side
        renderSwipe({previousExpense: PREVIOUS, nextExpense: NEXT});

        // When the drag ends early, and when a long drag ends with a flick back
        await swipe(-0.1);
        await swipe(-0.5, CONST.EXPENSE_SWIPE.MIN_VELOCITY);

        // Then nothing opens, because both mean the user changed their mind
        expect(openNextExpense).not.toHaveBeenCalled();
        expect(openPreviousExpense).not.toHaveBeenCalled();
        expect(screen.getByText('Current expense')).toBeOnTheScreen();
    });

    it('continues from where the content is when the finger catches it before it settles', async () => {
        // Given a swipe to the next expense that the finger catches when it is halfway in
        renderSwipe({previousExpense: PREVIOUS, nextExpense: NEXT});
        jest.mocked(withTiming).mockImplementationOnce(() => 0.5);
        await swipe(-0.4);
        expect(openNextExpense).not.toHaveBeenCalled();

        // When the finger moves back a little and releases
        await swipe(0.1);

        // Then the next expense still opens, because most of the way in is kept and the content doesn't jump to the finger
        expect(openNextExpense).toHaveBeenCalledTimes(1);
        expect(openPreviousExpense).not.toHaveBeenCalled();
    });

    it('opens nothing past the last expense', async () => {
        // Given the last expense
        renderSwipe({previousExpense: PREVIOUS, nextExpense: undefined});

        // When the finger drags almost the whole screen to the left
        await swipe(-0.9, -CONST.EXPENSE_SWIPE.MIN_VELOCITY);

        // Then nothing opens, because there is no expense on that side
        expect(openNextExpense).not.toHaveBeenCalled();
        expect(openPreviousExpense).not.toHaveBeenCalled();
    });

    it('previews the original merchant of an expense nobody edited', async () => {
        // Given a next expense whose modified merchant is empty, which is how an unedited expense is stored
        const transaction: Transaction = {...createRandomTransaction(1), transactionID: NEXT.transactionID, merchant: 'Coffee shop', modifiedMerchant: ''};
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT.transactionID}`, transaction);
        renderSwipe({previousExpense: undefined, nextExpense: NEXT});

        // When the finger starts to pull it in
        act(() => drag(-0.2));
        await waitForBatchedUpdatesWithAct();

        // Then the preview gets the merchant the opened expense shows, or the field would be blank until the swipe lands
        expect(mockPreviewProps.current?.updatedTransaction?.modifiedMerchant).toBe('Coffee shop');
    });

    it('previews an expense only the carousel knows about', async () => {
        // Given a next expense that is not in Onyx, which is how Home "Recently added" can open it
        const transaction: Transaction = {...createRandomTransaction(1), transactionID: NEXT.transactionID, reportID: 'homeReport'};
        await Onyx.set(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS, {[NEXT.transactionID]: {reportID: 'homeReport', transaction}});
        renderSwipe({previousExpense: undefined, nextExpense: {...NEXT, reportID: undefined, reportActionID: undefined}});

        // When the finger starts to pull it in
        act(() => drag(-0.2));
        await waitForBatchedUpdatesWithAct();

        // Then the preview is drawn from the carousel's own copy, because a skeleton would hide which expense is coming
        expect(mockPreviewProps.current?.updatedTransaction?.transactionID).toBe(NEXT.transactionID);
        expect(mockPreviewProps.current?.parentReportID).toBe('homeReport');
    });
});
