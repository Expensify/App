import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getSidePanelBasePath} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type ChildrenProps from '@src/types/utils/ChildrenProps';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

import PressableWithFeedback from './Pressable/PressableWithFeedback';

type MoneyReportHeaderHistoryButtonProps = ChildrenProps & {
    /** The report whose history the button opens */
    reportID: string | undefined;

    /** Plain text of the status shown inside the button, so screen readers still announce it */
    message: string;

    sentryLabel: SentryLabel;
};

/**
 * Makes the next step or status bar open the report history.
 */
function MoneyReportHeaderHistoryButton({children, reportID, message, sentryLabel}: MoneyReportHeaderHistoryButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isInSidePanel = useIsInSidePanel();

    return (
        <PressableWithFeedback
            onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_HISTORY.path, getSidePanelBasePath(reportID, isInSidePanel)))}
            wrapperStyle={[styles.w100, styles.justifyContentCenter, styles.headerStatusBarContainer]}
            // The next step message ends with its own punctuation, which would otherwise be read before the comma
            accessibilityLabel={`${message.replace(/[.!?。！？]$/, '')}, ${translate('reportHistoryPage.title')}`}
            role={CONST.ROLE.BUTTON}
            sentryLabel={sentryLabel}
        >
            {children}
        </PressableWithFeedback>
    );
}

export default MoneyReportHeaderHistoryButton;
