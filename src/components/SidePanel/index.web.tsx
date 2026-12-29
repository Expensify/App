import useSidePanelActions from '@hooks/useSidePanelActions';
import useSidePanelReportID from '@hooks/useSidePanelReportID';
import useSidePanelState from '@hooks/useSidePanelState';

import type {ExtraContentProps} from '@libs/Navigation/PlatformStackNavigation/types';

import React from 'react';

import SidePanelModal from './SidePanelModal';
import SidePanelReport from './SidePanelReport';
import useSyncSidePanelWithHistory from './useSyncSidePanelWithHistory';

type SidePanelProps = Pick<ExtraContentProps, 'navigation'> & {
    /** Whether an attachment is open above the page. The panel's layer is above every screen, so it hides until the attachment closes. */
    isCoveredByAttachment: boolean;
};

function SidePanel({navigation, isCoveredByAttachment}: SidePanelProps) {
    const {sidePanelNVP, isSidePanelTransitionEnded, shouldHideSidePanel, sidePanelTranslateX, shouldHideSidePanelBackdrop} = useSidePanelState();
    const reportID = useSidePanelReportID();
    const {closeSidePanel} = useSidePanelActions();

    // Lets the browser's Back and Forward buttons close and open the panel when it covers the page.
    useSyncSidePanelWithHistory();

    // Side panel can't be displayed if NVP is undefined
    if (!sidePanelNVP || !reportID) {
        return null;
    }

    if (isSidePanelTransitionEnded && shouldHideSidePanel) {
        return null;
    }

    return (
        <SidePanelModal
            sidePanelTranslateX={sidePanelTranslateX}
            closeSidePanel={closeSidePanel}
            shouldHideSidePanelBackdrop={shouldHideSidePanelBackdrop}
            isCoveredByAttachment={isCoveredByAttachment}
        >
            <SidePanelReport
                navigation={navigation}
                reportID={reportID}
                reportActionID={sidePanelNVP.reportActionID}
            />
        </SidePanelModal>
    );
}

export default SidePanel;
