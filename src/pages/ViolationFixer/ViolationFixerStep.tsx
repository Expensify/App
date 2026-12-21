/**
 * The violation fixer's current card with its footer. It holds the card's unsaved edits, which Next or a swipe right
 * saves. It stays mounted from card to card, so the card behind keeps its views when it moves to the top.
 */
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import Icon from '@components/Icon';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {EXTRA_SCROLL_PADDING} from '@libs/getScrollDeltaToReveal';
import {endSpan} from '@libs/telemetry/activeSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import {scrollTo, useAnimatedRef} from 'react-native-reanimated';

import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';
import type {ViolationFixerCardProps} from './ViolationFixerCard';
import type {ViolationFixerCardStackHandle} from './ViolationFixerCardStack';

import {hasEditableFix, VIOLATION_FIX_TYPE} from './getViolationFixes';
import useSaveAndAdvanceViolationFixerCard from './useSaveAndAdvanceViolationFixerCard';
import useViolationFixerCardData from './useViolationFixerCardData';
import ViolationFixerCard from './ViolationFixerCard';
import ViolationFixerCardStack from './ViolationFixerCardStack';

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
    /** The expense after this one, shown behind the card. Undefined on the last card. */
    nextExpense?: ExpenseIDs;

    /** Place of the card in the queue */
    currentIndex: number;

    /** How many expenses follow this one in the queue, which sets how many cards show behind it */
    expensesAfterCount: number;

    isLastCard: boolean;

    /** Moves past the card once it is saved, dropping the given expenses from the cards still to come */
    onSaved: (settledTransactionIDs: string[]) => void;

    /** Moves past the card once it is ignored, or saved with violations left, dropping the given expenses from the cards still to come */
    onSkipped: (settledTransactionIDs: string[]) => void;
};

type ViolationFixerQueueCardProps = ExpenseIDs & Omit<ViolationFixerCardProps, 'data'>;

/** A card in the stack, which reads its own expense, so it stays the same component as it moves from behind the top card to the top */
function ViolationFixerQueueCard({transactionID, reportID, ...cardProps}: ViolationFixerQueueCardProps) {
    const data = useViolationFixerCardData(transactionID, reportID);
    return (
        <ViolationFixerCard
            data={data}
            {...cardProps}
        />
    );
}

function ViolationFixerStep({transactionID, reportID, nextExpense, currentIndex, expensesAfterCount, isLastCard, onSaved, onSkipped}: ViolationFixerStepProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Info']);
    const data = useViolationFixerCardData(transactionID, reportID);
    // The draft belongs to the card it was made on, so the next card starts from an empty one. Keying the step by the card
    // would reset it too, but would also mount the card behind again when it moves to the top.
    const [cardDraft, setCardDraft] = useState<CardDraft>({transactionID, draft: {}});
    const draft = cardDraft.transactionID === transactionID ? cardDraft.draft : {};
    const cardStackRef = useRef<ViolationFixerCardStackHandle>(null);
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const scrollWithKeyboard = useKeyboardDrivenScroll(scrollViewRef);
    const isComposerFocusedRef = useRef(false);

    // Scrolls the focused field to the top of the card's scroll view as the keyboard opens, so the keyboard can't cover it.
    // Without a touch screen no on-screen keyboard opens, so the card stays where the user clicked.
    const scrollToInput = (inputContainer: ComponentRef<typeof View> | null) => {
        const content = scrollViewRef.current?.getInnerViewRef();
        if (!inputContainer || !content || !canUseTouchScreen()) {
            return;
        }
        inputContainer.measureLayout(content, (x, y) => scrollWithKeyboard(y - EXTRA_SCROLL_PADDING));
    };

    const scrollToComposer = () => {
        if (!isComposerFocusedRef.current) {
            return;
        }
        scrollViewRef.current?.scrollToEnd();
    };
    // The page scrolls back to the top while the card flies off, so the card behind moves up into view rather than jumping
    // there once it is the current card.
    const scrollToTop = () => {
        'worklet';

        scrollTo(scrollViewRef, 0, 0, true);
    };

    // The next card starts with its composer not focused yet.
    const moveToNextCard = () => {
        isComposerFocusedRef.current = false;
    };

    const {saveAndAdvance, ignoreAndAdvance, isResolved, canSave} = useSaveAndAdvanceViolationFixerCard({
        transactionID,
        data,
        draft,
        resetDraft: () => setCardDraft({transactionID, draft: {}}),
        onSaved: (settledTransactionIDs) => {
            moveToNextCard();
            onSaved(settledTransactionIDs);
        },
        onSkipped: (settledTransactionIDs) => {
            moveToNextCard();
            onSkipped(settledTransactionIDs);
        },
    });
    const shouldShowSkipHint = !isResolved && !hasEditableFix(data.fixes);
    const isReadOnly = data.fixes.some((fix) => fix.type === VIOLATION_FIX_TYPE.READ_ONLY);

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
                // The comment composer sits at the end of the card, so while it's focused the view follows the
                // keyboard shrinking the screen and new comments growing the card, and keeps the composer in sight.
                onLayout={scrollToComposer}
                onContentSizeChange={scrollToComposer}
            >
                <ViolationFixerCardStack
                    ref={cardStackRef}
                    topCardIndex={currentIndex}
                    cardsBehindCount={expensesAfterCount}
                    canSwipeRight={canSave}
                    onSwipeRight={saveAndAdvance}
                    onSwipeLeft={ignoreAndAdvance}
                    onTopCardLeave={scrollToTop}
                    topCard={{
                        transactionID,
                        content: (
                            <ViolationFixerQueueCard
                                transactionID={transactionID}
                                reportID={reportID}
                                draft={draft}
                                onDraftChange={updateDraft}
                                onLayout={endOpenSpan}
                                onComposerFocusChange={(isFocused) => {
                                    isComposerFocusedRef.current = isFocused;
                                    scrollToComposer();
                                }}
                                onInputFocus={scrollToInput}
                            />
                        ),
                    }}
                    nextCard={
                        nextExpense && {
                            transactionID: nextExpense.transactionID,
                            content: (
                                <ViolationFixerQueueCard
                                    transactionID={nextExpense.transactionID}
                                    reportID={nextExpense.reportID}
                                    draft={{}}
                                />
                            ),
                        }
                    }
                />
            </ScrollView>
            <FixedFooter style={styles.pt4}>
                {shouldShowSkipHint && (
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentCenter, styles.gap2, styles.mb4]}>
                        <Icon
                            src={icons.Info}
                            fill={theme.icon}
                            width={variables.iconSizeSmall}
                            height={variables.iconSizeSmall}
                        />
                        <Text style={[styles.textLabelSupporting, styles.textAlignCenter, styles.flexShrink1]}>
                            {translate(isReadOnly ? 'violationFixer.adminOnlyHint' : 'violationFixer.openExpenseHint')}
                        </Text>
                    </View>
                )}
                <View style={[styles.flexRow, styles.gap2]}>
                    <Button
                        style={styles.flex1}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={() => cardStackRef.current?.swipe('left')}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.IGNORE_BUTTON}
                    >
                        <Button.Text>{translate('violationFixer.ignoreForNow')}</Button.Text>
                    </Button>
                    <Button
                        style={styles.flex1}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={() => cardStackRef.current?.swipe('right')}
                        isDisabled={!canSave}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.NEXT_BUTTON}
                    >
                        <Button.Text>{translate(isLastCard ? 'common.done' : 'common.next')}</Button.Text>
                    </Button>
                </View>
            </FixedFooter>
        </>
    );
}

export default ViolationFixerStep;
