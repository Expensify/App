/**
 * The violation fixer, opened from Home's "Review X expenses" row: one card per flagged expense, each showing only the
 * fields its violations break, until every card is saved or ignored.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {cancelSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import React, {useEffect, useState} from 'react';

import useViolationFixerQueue from './useViolationFixerQueue';
import ViolationFixerDoneView from './ViolationFixerDoneView';
import ViolationFixerLoadedThreadsContext from './ViolationFixerLoadedThreadsContext';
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
            return <ViolationFixerDoneView skippedCount={skippedCount} />;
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
                <Header>
                    <Header.BackButton onPress={() => Navigation.goBack()} />
                    <Header.Title title={translate('violationFixer.title')} />
                    {!!queue && !isDone && <Text style={styles.textLabelSupporting}>{translate('violationFixer.expensesLeft', {count: queue.length - currentIndex})}</Text>}
                </Header>
                <ViolationFixerLoadedThreadsContext value={loadedThreadReportIDs}>{renderContent()}</ViolationFixerLoadedThreadsContext>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default ViolationFixerPage;
