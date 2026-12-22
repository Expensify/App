/**
 * The violation fixer, opened from Home's "Review X expenses" row: one card per flagged expense, each showing only the
 * fields its violations break, until every card is saved or ignored.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import {cancelSpan} from '@libs/telemetry/activeSpans';

import TodoStackDoneView from '@pages/TodoStack/TodoStackDoneView';
import TodoStackHeader from '@pages/TodoStack/TodoStackHeader';
import TodoStackLoadedThreadsContext from '@pages/TodoStack/TodoStackLoadedThreadsContext';

import CONST from '@src/CONST';

import React, {useEffect, useState} from 'react';

import useViolationFixerQueue from './useViolationFixerQueue';
import ViolationFixerStep from './ViolationFixerStep';

function ViolationFixerPage() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {queue, currentIndex, skippedCount, advance, advanceSkipped} = useViolationFixerQueue();
    const currentExpense = queue?.at(currentIndex);
    const nextExpense = queue?.at(currentIndex + 1);
    const isDone = !!queue && !currentExpense;
    const [loadedThreadReportIDs] = useState(() => new Set<string>());

    // The span ends when the first card lays out; leaving before that, or with nothing to review, drops it.
    useEffect(() => () => cancelSpan(CONST.TELEMETRY.SPAN_OPEN_VIOLATION_FIXER), []);

    const renderContent = () => {
        if (isDone) {
            return (
                <TodoStackDoneView
                    description={skippedCount > 0 ? translate('violationFixer.allDoneSkippedDescription', {count: skippedCount}) : translate('todoStack.allDoneDescription')}
                    closeSentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.DONE_CLOSE_BUTTON}
                />
            );
        }
        if (!queue || !currentExpense) {
            return (
                <ActivityIndicator
                    size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                    style={[styles.flex1, styles.justifyContentCenter]}
                />
            );
        }
        return (
            <ViolationFixerStep
                transactionID={currentExpense.transactionID}
                reportID={currentExpense.reportID}
                nextExpense={nextExpense}
                currentIndex={currentIndex}
                expensesAfterCount={queue.length - currentIndex - 1}
                isLastCard={!nextExpense}
                onSaved={advance}
                onSkipped={advanceSkipped}
            />
        );
    };

    return (
        <ScreenWrapper
            testID="ViolationFixerPage"
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
        >
            {/* The route can be opened by URL, so it shows not found to anyone without the beta. */}
            <FullPageNotFoundView shouldShow={!isBetaEnabled(CONST.BETAS.VIOLATION_FIXER)}>
                <TodoStackHeader
                    title={translate('violationFixer.title')}
                    remainingCount={!!queue && !isDone ? queue.length - currentIndex : undefined}
                />
                <TodoStackLoadedThreadsContext value={loadedThreadReportIDs}>{renderContent()}</TodoStackLoadedThreadsContext>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default ViolationFixerPage;
