/**
 * The violation fixer's current card with its footer. It holds the card's unsaved edits, which Next or a swipe right
 * saves. The page renders it keyed by the expense, so moving to the next card starts from an empty draft.
 */
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {endSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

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
    onIgnored: () => void;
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

function ViolationFixerStep({transactionID, reportID, nextExpense, expensesAfterCount, isLastCard, isFirstCard, onSaved, onIgnored}: ViolationFixerStepProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const data = useViolationFixerCardData(transactionID, reportID);
    const [draft, setDraft] = useState<ViolationFixerDraft>({});
    const cardStackRef = useRef<ViolationFixerCardStackHandle>(null);
    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const isComposerFocusedRef = useRef(false);

    const scrollToComposer = () => {
        if (!isComposerFocusedRef.current) {
            return;
        }
        scrollViewRef.current?.scrollToEnd();
    };
    const {saveAndAdvance, isSaving, isResolved, canSave} = useSaveAndAdvanceViolationFixerCard({
        transactionID,
        data,
        draft,
        resetDraft: () => setDraft({}),
        onSaved,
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
                contentContainerStyle={[styles.ph5, styles.pv3]}
                keyboardShouldPersistTaps="handled"
                // The comment composer sits at the end of the card, so while it's focused the view follows the
                // keyboard shrinking the screen and new comments growing the card, and keeps the composer in sight.
                onLayout={scrollToComposer}
                onContentSizeChange={scrollToComposer}
            >
                <ViolationFixerCardStack
                    ref={cardStackRef}
                    cardsBehindCount={expensesAfterCount}
                    canSwipeRight={canSave && !isSaving}
                    onSwipeRight={saveAndAdvance}
                    onSwipeLeft={onIgnored}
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
            <FixedFooter style={styles.pt3}>
                {shouldShowSkipHint && (
                    <Text style={[styles.textLabelSupporting, styles.textAlignCenter, styles.mb3]}>
                        {translate(isReadOnly ? 'violationFixer.adminOnlyHint' : 'violationFixer.openExpenseHint')}
                    </Text>
                )}
                <View style={[styles.flexRow, styles.gap3]}>
                    <Button
                        style={styles.flex1}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={() => cardStackRef.current?.swipe('left')}
                        isDisabled={isSaving}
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
