import PrevNextButtons from '@components/PrevNextButtons';

import useAvailableHomeTodoReportIDs from '@hooks/useAvailableHomeTodoReportIDs';
import usePlayHomeTodoContentSwap from '@hooks/usePlayHomeTodoContentSwap';
import useThemeStyles from '@hooks/useThemeStyles';

import {isHomeTodoAutoAdvancing, subscribeToHomeTodoContentMoving} from '@libs/HomeTodoReportContentSwap';
import {isHomeTodoPanelMoving, subscribeToHomeTodoPanelMoving} from '@libs/HomeTodoReportTransition';
import openReportInPlace from '@libs/Navigation/helpers/openReportInPlace';

import React, {useSyncExternalStore} from 'react';
import {View} from 'react-native';

import MoneyRequestReportNavigationCounter from './MoneyRequestReportNavigationCounter';

/**
 * Previous and next arrows for the reports of a Home to-do row. They page through the list fixed when the user pressed
 * `Begin` instead of search results, with the same controls the Spend report navigation uses. Like the Spend arrows, they
 * swap the report in place while the RHP stays open, so the user never sees the panel leave. Only what is inside the
 * panel fades and shifts a little, so the user can tell the report changed. The automatic advance after the user acts
 * on a report plays the same swap.
 */

type HomeTodoReportNavigationProps = {
    /** The report open on screen */
    reportID: string;

    /** The reports of the Home to-do row the user is going through */
    reportIDs: string[];

    /** Whether to show the "x of y" counter. A narrow header keeps only the arrows, as the Spend report navigation does. */
    shouldShowCounter: boolean;
};

function HomeTodoReportNavigation({reportID, reportIDs, shouldShowCounter}: HomeTodoReportNavigationProps) {
    const styles = useThemeStyles();
    const playContentSwap = usePlayHomeTodoContentSwap();
    const availableReportIDs = useAvailableHomeTodoReportIDs(reportID, reportIDs);
    const currentIndex = availableReportIDs.indexOf(reportID);
    // The automatic advance after an action already picked the next report, or is closing the last one, so paging now
    // would be undone by it.
    const isAdvancingToNextReport = useSyncExternalStore(subscribeToHomeTodoContentMoving, isHomeTodoAutoAdvancing);
    const isLeavingLastReport = useSyncExternalStore(subscribeToHomeTodoPanelMoving, isHomeTodoPanelMoving);
    const isAutoAdvancing = isAdvancingToNextReport || isLeavingLastReport;

    const goToReport = (nextReportID: string | undefined, direction: 1 | -1) => {
        if (!nextReportID || isHomeTodoAutoAdvancing() || isHomeTodoPanelMoving()) {
            return;
        }
        playContentSwap(direction, (routeKey, navigatorKey) => openReportInPlace(nextReportID, routeKey, navigatorKey));
    };

    if (currentIndex === -1 || availableReportIDs.length < 2) {
        return null;
    }

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
            {shouldShowCounter && (
                <MoneyRequestReportNavigationCounter
                    current={currentIndex + 1}
                    total={availableReportIDs.length}
                />
            )}
            <PrevNextButtons
                isPrevButtonDisabled={isAutoAdvancing || currentIndex === 0}
                isNextButtonDisabled={isAutoAdvancing || currentIndex === availableReportIDs.length - 1}
                onNext={() => goToReport(availableReportIDs.at(currentIndex + 1), 1)}
                onPrevious={() => goToReport(availableReportIDs.at(currentIndex - 1), -1)}
            />
        </View>
    );
}

export default HomeTodoReportNavigation;
