import PrevNextButtons from '@components/PrevNextButtons';

import useAvailableHomeTodoReportIDs from '@hooks/useAvailableHomeTodoReportIDs';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {playHomeTodoContentSwap} from '@libs/HomeTodoReportContentSwap';
import {isHomeTodoPanelMoving, subscribeToHomeTodoPanelMoving} from '@libs/HomeTodoReportTransition';
import openReportInPlace from '@libs/Navigation/helpers/openReportInPlace';

import {useNavigation, useRoute} from '@react-navigation/native';
import React, {useSyncExternalStore} from 'react';
import {View} from 'react-native';

import MoneyRequestReportNavigationCounter from './MoneyRequestReportNavigationCounter';

/**
 * Previous and next arrows for the reports of a Home to-do row. They page through the list fixed when the user pressed
 * `Begin` instead of search results, with the same controls the Spend report navigation uses. Like the Spend arrows, they
 * swap the report in place while the RHP stays open, so the user never sees the panel leave. Only what is inside the
 * panel fades and shifts a little, so the user can tell the report changed. The panel exit and enter animation is only for the
 * automatic advance after the user acts on a report.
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
    const route = useRoute();
    const navigation = useNavigation();
    const isReduceMotionEnabled = Accessibility.useReducedMotion();
    const availableReportIDs = useAvailableHomeTodoReportIDs(reportID, reportIDs);
    const currentIndex = availableReportIDs.indexOf(reportID);
    // The automatic advance after an action already picked the next report, so paging now would be undone by it.
    const isAutoAdvancing = useSyncExternalStore(subscribeToHomeTodoPanelMoving, isHomeTodoPanelMoving);

    const goToReport = (nextReportID: string | undefined, direction: 1 | -1) => {
        if (!nextReportID || isHomeTodoPanelMoving()) {
            return;
        }
        // The report is targeted directly because another screen may be focused by the time the exit ends.
        const navigatorKey = navigation.getState()?.key;
        playHomeTodoContentSwap(route.key, direction, () => openReportInPlace(nextReportID, route.key, navigatorKey), isReduceMotionEnabled);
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
