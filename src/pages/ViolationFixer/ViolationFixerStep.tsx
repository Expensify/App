/**
 * The violation fixer's current card with its footer. It holds the card's unsaved edits, which Next or a swipe right
 * saves. The page renders it keyed by the expense, so moving to the next card starts from an empty draft.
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
import {useAnimatedRef} from 'react-native-reanimated';

import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';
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

type ViolationFixerStepProps = ExpenseIDs & {
    /** The expense after this one, shown behind the card. Undefined on the last card. */
    nextExpense?: ExpenseIDs;

    /** How many expenses follow this one in the queue, which sets how many cards show behind it */
    expensesAfterCount: number;

    isLastCard: boolean;

    /** Whether this is the first card shown since the fixer opened, whose layout ends the open span */
    isFirstCard: boolean;

    /** Moves past the card once it is saved, dropping the given expenses from the cards still to come */
    onSaved: (settledTransactionIDs: string[]) => void;

    /** Moves past the card once it is ignored, or saved with violations left, dropping the given expenses from the cards still to come */
    onSkipped: (settledTransactionIDs: string[]) => void;
};

function ViolationFixerPreviewCard({transactionID, reportID}: ExpenseIDs) {
    const data = useViolationFixerCardData(transactionID, reportID);
    return (
        <ViolationFixerCard
            data={data}
            draft={{}}
        />
    );
}

function ViolationFixerStep({transactionID, reportID, nextExpense, expensesAfterCount, isLastCard, isFirstCard, onSaved, onSkipped}: ViolationFixerStepProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Info']);
    const data = useViolationFixerCardData(transactionID, reportID);
    const [draft, setDraft] = useState<ViolationFixerDraft>({});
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
    const {saveAndAdvance, ignoreAndAdvance, isSaving, isLeaving, isResolved, canSave} = useSaveAndAdvanceViolationFixerCard({
        transactionID,
        data,
        draft,
        resetDraft: () => setDraft({}),
        onSaved,
        onSkipped,
    });
    const shouldShowSkipHint = !isResolved && !hasEditableFix(data.fixes);
    const isReadOnly = data.fixes.some((fix) => fix.type === VIOLATION_FIX_TYPE.READ_ONLY);

    const updateDraft = (changes: Partial<ViolationFixerDraft>) => setDraft((previousDraft) => ({...previousDraft, ...changes}));

    const endOpenSpan = () => {
        if (!isFirstCard) {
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
                    cardsBehindCount={expensesAfterCount}
                    canSwipeRight={canSave && !isLeaving}
                    onSwipeRight={saveAndAdvance}
                    onSwipeLeft={ignoreAndAdvance}
                    topCard={
                        <ViolationFixerCard
                            data={data}
                            draft={draft}
                            onDraftChange={updateDraft}
                            onLayout={endOpenSpan}
                            onComposerFocusChange={(isFocused) => {
                                isComposerFocusedRef.current = isFocused;
                                scrollToComposer();
                            }}
                            onInputFocus={scrollToInput}
                        />
                    }
                    nextCard={
                        !!nextExpense && (
                            <ViolationFixerPreviewCard
                                transactionID={nextExpense.transactionID}
                                reportID={nextExpense.reportID}
                            />
                        )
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
                        isDisabled={isLeaving}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.IGNORE_BUTTON}
                    >
                        <Button.Text>{translate('violationFixer.ignoreForNow')}</Button.Text>
                    </Button>
                    <Button
                        style={styles.flex1}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={() => cardStackRef.current?.swipe('right')}
                        isDisabled={!canSave || isLeaving}
                        isLoading={isSaving}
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
