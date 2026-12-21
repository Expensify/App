/** Note on Spend over time saying how much spend dated after today the dashboard leaves out, with a link to those expenses on the Spend page. */
import TextLink from '@components/TextLink';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {buildFutureExpensesQueryString} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsFutureExpenses} from '@src/types/onyx';

import type {LayoutChangeEvent} from 'react-native';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import {VALUE_PLACEHOLDER} from './insightsRollingDigits';
import InsightsRollingSentence from './InsightsRollingSentence';

const NOTE_DURATION = 300;

type InsightsFutureExpensesNoteProps = {
    /** Expenses in the date range dated after `asOfDate`, which the charts leave out */
    futureExpenses: InsightsFutureExpenses | undefined;

    /** Last day the charts count expenses through */
    asOfDate: string | undefined;

    /** Page-level filters, whose date range and workspaces the Spend page is opened with */
    filters: InsightsFilters;

    /** Whether the note is on screen. The note fades out with the last amount it showed when this turns false. */
    shouldShow: boolean;
};

type ShownNote = {
    futureExpenses: InsightsFutureExpenses;
    asOfDate: string;
};

function InsightsFutureExpensesNote({futureExpenses, asOfDate, filters, shouldShow}: InsightsFutureExpensesNoteProps) {
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {cardPaddingHorizontal, cardPaddingBottom} = useLayoutSpacing();
    const isShown = shouldShow && !!asOfDate && !!futureExpenses;
    const [shownNote, setShownNote] = useState<ShownNote | undefined>(isShown ? {futureExpenses, asOfDate} : undefined);
    if (isShown && (shownNote?.futureExpenses !== futureExpenses || shownNote.asOfDate !== asOfDate)) {
        setShownNote({futureExpenses, asOfDate});
    }

    const progress = useSharedValue(isShown ? 1 : 0);
    const contentHeight = useSharedValue(0);
    useEffect(() => {
        progress.set(
            withTiming(isShown ? 1 : 0, {duration: NOTE_DURATION}, (isFinished) => {
                if (!isFinished || isShown) {
                    return;
                }
                // Removes the faded out note, so its link can't be reached with the keyboard
                scheduleOnRN(setShownNote, undefined);
            }),
        );
    }, [isShown, progress]);
    const containerStyle = useAnimatedStyle(() => ({height: progress.get() * contentHeight.get(), opacity: progress.get()}));

    const storeContentHeight = (event: LayoutChangeEvent) => {
        contentHeight.set(event.nativeEvent.layout.height);
    };

    if (!shownNote) {
        return null;
    }

    const openFutureExpenses = () => {
        Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: buildFutureExpensesQueryString(filters, shownNote.asOfDate)}));
    };

    return (
        <Animated.View
            style={[styles.overflowHidden, containerStyle]}
            aria-hidden={!isShown}
            pointerEvents={isShown ? 'auto' : 'none'}
        >
            <View
                style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.flexRow, styles.flexWrap, styles.alignItemsCenter, cardPaddingHorizontal, cardPaddingBottom]}
                onLayout={storeContentHeight}
            >
                <InsightsRollingSentence
                    sentence={translate('insightsPage.futureExpensesNotShown', VALUE_PLACEHOLDER)}
                    text={convertToDisplayString(shownNote.futureExpenses.total, shownNote.futureExpenses.currency)}
                    value={shownNote.futureExpenses.total}
                    variant="label"
                    color={theme.textSupporting}
                />
                <TextLink
                    variant="label"
                    style={styles.ml1}
                    onPress={openFutureExpenses}
                    sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.FUTURE_EXPENSES_VIEW}
                >
                    {translate('common.view')}
                </TextLink>
            </View>
        </Animated.View>
    );
}

export default InsightsFutureExpensesNote;
