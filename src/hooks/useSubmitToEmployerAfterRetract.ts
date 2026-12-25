import {clearSubmitToEmployerReportID} from '@libs/actions/SelfSubmitExplainer';
import {isOpenReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {willAlertModalBecomeVisibleSelector} from '@selectors/Modal';
import {useEffect, useEffectEvent} from 'react';

import useOnyx from './useOnyx';

/**
 * Continues "Submit to my employer" from the self-submit explainer: the choice retracts the report, and the picker can
 * only open once the server has confirmed that. A failed retraction never sets the key, so nothing opens.
 */

type UseSubmitToEmployerAfterRetractParams = {
    report: OnyxEntry<Report>;
    /** Runs from an effect, so it can't read Onyx once, and it must only ask for the approver, never submit */
    onRetracted: () => void;
};

function useSubmitToEmployerAfterRetract({report, onRetracted}: UseSubmitToEmployerAfterRetractParams) {
    const isFocused = useIsFocused();
    const [retractedReportID] = useOnyx(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID);
    // Set by either of the header's submit-to pickers, but not by the right-hand panel that a report opened from Search is in
    const [isModalOpenOverReport] = useOnyx(ONYXKEYS.MODAL, {selector: willAlertModalBecomeVisibleSelector});
    const isRetracted = isFocused && !!retractedReportID && retractedReportID === report?.reportID;

    const askForApprover = useEffectEvent(() => {
        clearSubmitToEmployerReportID();
        // Submit already works while the retraction is pending, so the user can have opened the picker or submitted by now.
        if (isModalOpenOverReport || !isOpenReport(report)) {
            return;
        }
        onRetracted();
    });

    useEffect(() => {
        if (!isRetracted) {
            return;
        }
        askForApprover();
    }, [isRetracted]);
}

export default useSubmitToEmployerAfterRetract;
