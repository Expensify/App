import {clearSubmitToEmployerReportID} from '@libs/actions/clearSubmitToEmployerReportID';
import {isOpenReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {willAlertModalBecomeVisibleSelector} from '@selectors/Modal';
import {useEffect, useEffectEvent} from 'react';

import useOnyxState from './useOnyxState';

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
    // More must finish closing before presenting the picker. The Search side panel can stay open.
    const isReadyForPicker = useOnyxState(
        (state) => !!report?.reportID && state[ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID] === report.reportID && !willAlertModalBecomeVisibleSelector(state[ONYXKEYS.RAM_ONLY_MODAL]),
    );

    const askForApprover = useEffectEvent(() => {
        clearSubmitToEmployerReportID();
        // The user may have resubmitted the report while More was open.
        if (!isOpenReport(report)) {
            return;
        }
        onRetracted();
    });

    useEffect(() => {
        if (!isFocused || !isReadyForPicker) {
            return;
        }
        askForApprover();
    }, [isFocused, isReadyForPicker]);
}

export default useSubmitToEmployerAfterRetract;
