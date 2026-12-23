/**
 * The violation fixer's current card with its footer. It holds the card's unsaved edits, which Next or a swipe right
 * saves. It stays mounted from card to card, so the card behind keeps its views when it moves to the top.
 */
import Button from '@components/Button';
import ScrollView from '@components/ScrollView';
import SwipeableCardStack from '@components/SwipeableCardStack';
import type {SwipeableCardStackHandle} from '@components/SwipeableCardStack/types';

import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {EXTRA_SCROLL_PADDING} from '@libs/getScrollDeltaToReveal';
import {endSpan} from '@libs/telemetry/activeSpans';

import TodoStackFooter from '@pages/TodoStack/TodoStackFooter';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {scrollTo, useAnimatedRef} from 'react-native-reanimated';

import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';

import {hasEditableFix, VIOLATION_FIX_TYPE} from './getViolationFixes';
import useBlurComposerOnKeyboardHide from './useBlurComposerOnKeyboardHide';
import useKeepComposerInView from './useKeepComposerInView';
import useSaveAndAdvanceViolationFixerCard from './useSaveAndAdvanceViolationFixerCard';
import useViolationFixerCardData from './useViolationFixerCardData';
import ViolationFixerCard from './ViolationFixerCard';

type ExpenseIDs = {
    transactionID: string;
    reportID: string;
};

/** A draft with the card it was made on */
type CardDraft = {
    transactionID: string;
    draft: ViolationFixerDraft;
};

type ViolationFixerStepProps = ExpenseIDs & {
    /** The expenses after this one in the queue, which show behind the card */
    expensesAfter: ExpenseIDs[];

    /** Place of the card in the queue */
    currentIndex: number;

    /**
     * Moves past the card once it is saved. The settled expenses leave the cards still to come, and the passed over ones still
     * to come move behind the next card.
     */
    onSaved: (settledTransactionIDs: string[], passedOverTransactionIDs: string[]) => void;

    /**
     * Moves past the card once it is ignored, or saved with violations left. The settled expenses leave the cards still to
     * come, and the passed over ones still to come move behind the next card.
     */
    onSkipped: (settledTransactionIDs: string[], passedOverTransactionIDs: string[]) => void;
};

function ViolationFixerStep({transactionID, reportID, expensesAfter, currentIndex, onSaved, onSkipped}: ViolationFixerStepProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const data = useViolationFixerCardData(transactionID, reportID);
    // The draft belongs to the card it was made on, so the next card starts from an empty one. Keying the step by the card
    // would reset it too, but would also mount the card behind again when it moves to the top.
    const [cardDraft, setCardDraft] = useState<CardDraft>({transactionID, draft: {}});
    const draft = cardDraft.transactionID === transactionID ? cardDraft.draft : {};
    const cardStackRef = useRef<SwipeableCardStackHandle>(null);
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const scrollWithKeyboard = useKeyboardDrivenScroll(scrollViewRef);
    const cardEndRef = useAnimatedRef<Animated.View>();
    const isTouchScreen = canUseTouchScreen();
    // The composer's focus belongs to the card it was made on, like the draft
    const [focusedComposerTransactionID, setFocusedComposerTransactionID] = useState<string>();
    const isComposerFocused = focusedComposerTransactionID === transactionID;
    const isWritingOnTouchScreen = isComposerFocused && isTouchScreen;
    const {scrollToComposer, ...scrollViewProps} = useKeepComposerInView({scrollViewRef, cardEndRef, isComposerFocused});
    useBlurComposerOnKeyboardHide(isWritingOnTouchScreen);

    const updateComposerFocus = (isFocused: boolean) => {
        setFocusedComposerTransactionID(isFocused ? transactionID : undefined);
        if (!isFocused) {
            return;
        }
        scrollToComposer();
    };

    // Scrolls the focused field to the top of the card's scroll view as the keyboard opens, so the keyboard can't cover it.
    // Without a touch screen no on-screen keyboard opens, so the card stays where the user clicked.
    const scrollToInput = (inputContainer: ComponentRef<typeof View> | null) => {
        const content = scrollViewRef.current?.getInnerViewRef();
        if (!inputContainer || !content || !isTouchScreen) {
            return;
        }
        inputContainer.measureLayout(content, (x, y) => scrollWithKeyboard(y - EXTRA_SCROLL_PADDING));
    };

    // The page scrolls back to the top while the card flies off, so the card behind moves up into view rather than jumping
    // there once it is the current card.
    const scrollToTop = () => {
        'worklet';

        scrollTo(scrollViewRef, 0, 0, true);
    };

    const {saveAndAdvance, ignoreAndAdvance, isResolved, canSave, passedOverTransactionIDs} = useSaveAndAdvanceViolationFixerCard({
        transactionID,
        data,
        draft,
        resetDraft: () => setCardDraft({transactionID, draft: {}}),
        onSaved,
        onSkipped,
    });
    // The expenses this card takes with it are left out of the stack behind it, so the card that moves up as it flies off
    // is the one that comes next, and nothing is swapped in once the save lands.
    const passedOverTransactionIDSet = new Set(passedOverTransactionIDs);
    const expensesBehind = expensesAfter.filter((expense) => !passedOverTransactionIDSet.has(expense.transactionID));
    const nextExpense = expensesBehind.at(0);
    const shouldShowSkipHint = !isResolved && !hasEditableFix(data.fixes);
    // Any other row can be fixed on the full expense, so the hint says only an admin can help when every row is admin-only.
    const isAdminOnly = data.fixes.every((fix) => fix.type === VIOLATION_FIX_TYPE.READ_ONLY);

    const updateDraft = (changes: Partial<ViolationFixerDraft>) =>
        setCardDraft((previous) => ({transactionID, draft: {...(previous.transactionID === transactionID ? previous.draft : {}), ...changes}}));

    // The first card's layout ends the span that started when the fixer opened.
    const endOpenSpan = () => {
        if (currentIndex !== 0) {
            return;
        }
        endSpan(CONST.TELEMETRY.SPAN_OPEN_VIOLATION_FIXER);
    };

    return (
        <>
            <ScrollView
                ref={scrollViewRef}
                contentContainerStyle={[styles.ph3, styles.pt1]}
                keyboardShouldPersistTaps="handled"
                {...scrollViewProps}
            >
                {/* Not flattened, so the card's end view stays at index 1 */}
                <View collapsable={false}>
                    <SwipeableCardStack
                        ref={cardStackRef}
                        topCardIndex={currentIndex}
                        cardsBehindCount={expensesBehind.length}
                        canSwipeRight={canSave}
                        onSwipeRight={saveAndAdvance}
                        onSwipeLeft={ignoreAndAdvance}
                        onTopCardLeave={scrollToTop}
                        topCard={{
                            id: transactionID,
                            content: (
                                <ViolationFixerCard
                                    transactionID={transactionID}
                                    reportID={reportID}
                                    draft={draft}
                                    onDraftChange={updateDraft}
                                    onLayout={endOpenSpan}
                                    onComposerFocusChange={updateComposerFocus}
                                    onInputFocus={scrollToInput}
                                />
                            ),
                        }}
                        nextCard={
                            nextExpense && {
                                id: nextExpense.transactionID,
                                content: (
                                    <ViolationFixerCard
                                        transactionID={nextExpense.transactionID}
                                        reportID={nextExpense.reportID}
                                        draft={{}}
                                    />
                                ),
                            }
                        }
                    />
                </View>
                <Animated.View
                    ref={cardEndRef}
                    collapsable={false}
                />
            </ScrollView>
            {/* While the user writes on a touch screen, the keyboard takes the footer's room and the composer sits right above it */}
            {!isWritingOnTouchScreen && (
                <TodoStackFooter hint={shouldShowSkipHint ? translate(isAdminOnly ? 'violationFixer.adminOnlyHint' : 'violationFixer.openExpenseHint') : undefined}>
                    <Button
                        style={styles.flex1}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={() => cardStackRef.current?.swipe(CONST.SWIPE_DIRECTION.LEFT)}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.IGNORE_BUTTON}
                    >
                        <Button.Text>{translate('todoStack.ignoreForNow')}</Button.Text>
                    </Button>
                    <Button
                        style={styles.flex1}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={() => cardStackRef.current?.swipe(CONST.SWIPE_DIRECTION.RIGHT)}
                        isDisabled={!canSave}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.NEXT_BUTTON}
                    >
                        <Button.Text>{translate(!nextExpense ? 'common.done' : 'common.next')}</Button.Text>
                    </Button>
                </TodoStackFooter>
            )}
        </>
    );
}

export default ViolationFixerStep;
