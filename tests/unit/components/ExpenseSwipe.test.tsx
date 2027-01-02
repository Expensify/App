import {act, render, screen} from '@testing-library/react-native';

import ExpenseSwipeProvider, {useExpenseSwipeControlsRef} from '@components/ExpenseSwipe/ExpenseSwipeContext';
import ExpenseSwipe from '@components/ExpenseSwipe/index.native';
import type {ExpenseSwipeControls, SiblingExpense} from '@components/ExpenseSwipe/types';
import Text from '@components/Text';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, SearchResults, Transaction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';
import type {PanGestureActiveEvent, PanGestureConfig} from 'react-native-gesture-handler';
import type * as Reanimated from 'react-native-reanimated';

import React, {useImperativeHandle} from 'react';
import {Keyboard} from 'react-native';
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

const mockIsFocused = {value: true};
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useNavigation: () => ({isFocused: () => mockIsFocused.value}),
}));

const WIDTH = 400;
jest.mock('@hooks/useWindowDimensions', () => ({__esModule: true, default: () => ({windowWidth: 400, windowHeight: 800})}));

/** The part of the preview's input the tests below read */
type PreviewProps = {updatedTransaction: Transaction | undefined; parentReportID: string | undefined; transactionThreadReport: Report};

const mockPreviewProps: {current: PreviewProps | undefined} = {current: undefined};
jest.mock('@components/ReportActionItem/MoneyRequestView', () => ({
    __esModule: true,
    default: (props: PreviewProps) => {
        mockPreviewProps.current = props;
        return null;
    },
}));

const mockReportFieldsReportID: {current: string | undefined} = {current: undefined};
jest.mock('@components/ReportActionItem/MoneyReportView', () => ({
    __esModule: true,
    default: ({report}: {report: Report}) => {
        mockReportFieldsReportID.current = report.reportID;
        return null;
    },
}));

const openPreviousExpense = jest.fn();
const openNextExpense = jest.fn();
const cancelOpen = jest.fn();

const NEXT: SiblingExpense = {transactionID: 'next', reportID: 'report', reportActionID: 'nextAction', threadReportID: undefined, open: openNextExpense};
const PREVIOUS: SiblingExpense = {transactionID: 'previous', reportID: 'report', reportActionID: 'previousAction', threadReportID: undefined, open: openPreviousExpense};

function Arrows({controls}: {controls: ExpenseSwipeControls}) {
    const ref = useExpenseSwipeControlsRef();
    useImperativeHandle(ref, () => controls, [controls]);
    return null;
}

function renderSwipe(siblings: Pick<ExpenseSwipeControls, 'previousExpense' | 'nextExpense'>) {
    const controls = {...siblings, cancelOpen};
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

/** Puts the finger down and moves it by a share of the screen width, negative to the left */
async function drag(share: number) {
    act(() => {
        getGesture().onActivate?.(createMock<PanGestureActiveEvent>({translationX: 0}));
        const {onUpdate} = getGesture();
        if (typeof onUpdate !== 'function') {
            throw new Error('Expected the swipe to have an onUpdate callback');
        }
        onUpdate(createMock<PanGestureActiveEvent>({translationX: share * WIDTH}));
    });
    await waitForBatchedUpdatesWithAct();
}

async function release({velocityX = 0, canceled = false}: {velocityX?: number; canceled?: boolean} = {}) {
    act(() => {
        getGesture().onDeactivate?.(createMock<PanGestureEndEvent>({velocityX, canceled}));
    });
    await waitForBatchedUpdatesWithAct();
}

/** Drags by a share of the screen width, negative to the left, and releases at the given speed */
async function swipe(share: number, velocityX = 0) {
    await drag(share);
    await release({velocityX});
}

/** Checks how far the current expense is moved from its place, negative to the left */
function expectContentAt(offset: number) {
    // The component negates the progress, so the content rests at -0
    expect(screen.getByTestId('ExpenseSwipeContent')).toHaveStyle({transform: [{translateX: offset || -0}]});
}

describe('ExpenseSwipe', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsFocused.value = true;
        mockPreviewProps.current = undefined;
        mockReportFieldsReportID.current = undefined;
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('shows and opens the next expense on a swipe to the left', async () => {
        // Given an expense with one on each side
        renderSwipe({previousExpense: PREVIOUS, nextExpense: NEXT});

        // When the finger drags half the screen to the left
        await drag(-0.5);

        // Then the content follows it and the next expense comes in, because it is the one to the right
        expectContentAt(-0.5 * WIDTH);
        expect(mockPreviewProps.current?.transactionThreadReport.parentReportActionID).toBe('nextAction');

        // When the finger is released
        await release();

        // Then the expense that was shown is the one that opens
        expect(openNextExpense).toHaveBeenCalledTimes(1);
        expect(openPreviousExpense).not.toHaveBeenCalled();
    });

    it('shows and opens the previous expense on a swipe to the right', async () => {
        // Given an expense with one on each side
        renderSwipe({previousExpense: PREVIOUS, nextExpense: NEXT});

        // When the finger drags half the screen to the right
        await drag(0.5);

        // Then the content follows it and the previous expense comes in, because it is the one to the left
        expectContentAt(0.5 * WIDTH);
        expect(mockPreviewProps.current?.transactionThreadReport.parentReportActionID).toBe('previousAction');

        // When the finger is released
        await release();

        // Then the expense that was shown is the one that opens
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

    it.each([
        {name: 'a drag that ends early', share: -0.1, end: {}},
        {name: 'a long drag that ends with a flick back', share: -0.5, end: {velocityX: CONST.EXPENSE_SWIPE.MIN_VELOCITY}},
        {name: 'a long drag the system interrupts', share: -0.5, end: {canceled: true}},
    ])('gives the expense back after $name', async ({share, end}) => {
        // Given an expense with one on each side
        renderSwipe({previousExpense: PREVIOUS, nextExpense: NEXT});

        // When the swipe ends without the user asking for the other expense
        await drag(share);
        await release(end);

        // Then nothing opens and the content is back in place, or the screen would be left half empty
        expect(openNextExpense).not.toHaveBeenCalled();
        expect(openPreviousExpense).not.toHaveBeenCalled();
        expectContentAt(0);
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

        // When the finger drags the whole screen to the left
        await drag(-1);

        // Then the content moves only a little, so the edge can be felt
        expectContentAt(-CONST.EXPENSE_SWIPE.BOUNDARY_RESISTANCE * WIDTH);

        // When the finger leaves fast
        await release({velocityX: -CONST.EXPENSE_SWIPE.MIN_VELOCITY});

        // Then nothing opens, because there is no expense on that side
        expect(openPreviousExpense).not.toHaveBeenCalled();
        expectContentAt(0);
    });

    it('leaves a swipe to the right on the first expense to the system', () => {
        // Given the first expense
        renderSwipe({previousExpense: undefined, nextExpense: NEXT});

        // When the finger moves to the right
        // Then the gesture fails instead of starting, because iOS goes back with the same swipe
        expect(getGesture()).toMatchObject({enabled: true, activeOffsetX: -CONST.EXPENSE_SWIPE.ACTIVATION_DISTANCE, failOffsetX: CONST.EXPENSE_SWIPE.ACTIVATION_DISTANCE});
    });

    it('is off for an expense with nothing on either side', () => {
        // Given an expense on its own, which is also what a chat in the same screen looks like
        renderSwipe({previousExpense: undefined, nextExpense: undefined});

        // When the screen is shown
        // Then the gesture is off, so it can't take a touch from the content
        expect(getGesture().enabled).toBe(false);
    });

    it('gives the expense back when the other one does not open in time', async () => {
        // Given a swipe that landed, but whose expense still waits for its data
        renderSwipe({previousExpense: undefined, nextExpense: NEXT});
        await drag(-0.5);
        jest.useFakeTimers();
        act(() => getGesture().onDeactivate?.(createMock<PanGestureEndEvent>({velocityX: 0, canceled: false})));
        await act(async () => {
            await jest.advanceTimersByTimeAsync(0);
        });
        expect(openNextExpense).toHaveBeenCalledTimes(1);
        expect(getGesture().enabled).toBe(false);

        // When the data doesn't arrive in time
        await act(async () => {
            await jest.advanceTimersByTimeAsync(CONST.EXPENSE_SWIPE.MAX_OPEN_WAIT);
        });

        // Then the current expense is back and can be swiped again, and the other one can't open later behind the user's back
        expectContentAt(0);
        expect(getGesture().enabled).toBe(true);
        expect(cancelOpen).toHaveBeenCalledTimes(1);
    });

    it('opens nothing when another screen was opened before the swipe settled', async () => {
        // Given a swipe that is about to land
        renderSwipe({previousExpense: undefined, nextExpense: NEXT});
        await drag(-0.5);

        // When another screen takes the focus first
        mockIsFocused.value = false;
        await release();

        // Then the expense is not opened, because it would replace the report of the screen the user went to
        expect(openNextExpense).not.toHaveBeenCalled();
        expectContentAt(0);
    });

    it('takes the focus off a field only when the other expense opens', async () => {
        // Given an expense with a field that may hold unsaved text
        const dismissSpy = jest.spyOn(Keyboard, 'dismiss');
        renderSwipe({previousExpense: undefined, nextExpense: NEXT});

        // When a swipe is cancelled
        await swipe(-0.1);

        // Then the user can keep typing
        expect(dismissSpy).not.toHaveBeenCalled();

        // When a swipe opens the other expense
        await swipe(-0.5);

        // Then the field loses the focus, because that is what saves its text before the expense is replaced
        expect(dismissSpy).toHaveBeenCalledTimes(1);
    });

    describe('preview', () => {
        const transaction: Transaction = {...createRandomTransaction(1), transactionID: NEXT.transactionID, reportID: 'report'};

        it('gets the original merchant of an expense nobody edited', async () => {
            // Given a next expense whose modified merchant is empty, which is how an unedited expense is stored
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT.transactionID}`, {...transaction, merchant: 'Coffee shop', modifiedMerchant: ''});
            renderSwipe({previousExpense: undefined, nextExpense: NEXT});

            // When the finger starts to pull it in
            await drag(-0.2);

            // Then the preview gets the merchant the opened expense shows, or the field would be blank until the swipe lands
            expect(mockPreviewProps.current?.updatedTransaction?.modifiedMerchant).toBe('Coffee shop');
        });

        it('is drawn from the carousel when only the carousel knows the expense', async () => {
            // Given a next expense that is not in Onyx, which is how Home "Recently added" can open it
            await Onyx.set(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS, {[NEXT.transactionID]: {reportID: 'homeReport', transaction}});
            renderSwipe({previousExpense: undefined, nextExpense: {...NEXT, reportID: undefined, reportActionID: undefined}});

            // When the finger starts to pull it in
            await drag(-0.2);

            // Then the carousel's own copy is used, because a skeleton would hide which expense is coming
            expect(mockPreviewProps.current?.updatedTransaction?.transactionID).toBe(NEXT.transactionID);
            expect(mockPreviewProps.current?.parentReportID).toBe('homeReport');
        });

        it('is drawn from the search results when the expense was never loaded', async () => {
            // Given a next expense that is only in the results of the search the user came from
            const snapshot = createMock<SearchResults>({data: {[`${ONYXKEYS.COLLECTION.TRANSACTION}next` as const]: transaction}});
            await Onyx.set(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH, 1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}1`, snapshot);
            renderSwipe({previousExpense: undefined, nextExpense: NEXT});

            // When the finger starts to pull it in
            await drag(-0.2);

            // Then the copy from the results is used, because a skeleton would hide which expense is coming
            expect(mockPreviewProps.current?.updatedTransaction?.transactionID).toBe(NEXT.transactionID);
        });

        it.each([
            {name: 'shows the report fields of a report with one expense', transactionCount: 1, expected: 'report'},
            {name: 'leaves out the report fields when the expense has its own screen', transactionCount: 2, expected: undefined},
        ])('$name', async ({transactionCount, expected}) => {
            // Given a next expense on a report with that many expenses
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT.transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}report`, {reportID: 'report', transactionCount});
            renderSwipe({previousExpense: undefined, nextExpense: NEXT});

            // When the finger starts to pull it in
            await drag(-0.2);

            // Then the fields are there only when the opened screen has them, or the content would jump when the swipe lands
            expect(mockReportFieldsReportID.current).toBe(expected);
        });
    });
});
