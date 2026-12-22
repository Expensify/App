import {clearSubmitToEmployerReportID} from '@libs/actions/SelfSubmitExplainer';
import {isOpenReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';

import useOnyx from './useOnyx';

/**
 * Continues "Submit to my employer" from the self-submit explainer: the choice retracts the report, and submitting it
 * again can only start once the server has confirmed that. A failed retraction never sets the key, so nothing opens.
 */

type UseSubmitToEmployerAfterRetractParams = {
    report: OnyxEntry<Report>;
    onRetracted: () => Promise<void>;
};

function useSubmitToEmployerAfterRetract({report, onRetracted}: UseSubmitToEmployerAfterRetractParams) {
    const isFocused = useIsFocused();
    const [retractedReportID] = useOnyx(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID);
    const shouldSubmitAgain = isFocused && !!retractedReportID && retractedReportID === report?.reportID && isOpenReport(report);

    const submitAgain = useEffectEvent(() => {
        clearSubmitToEmployerReportID();
        onRetracted();
    });

    useEffect(() => {
        if (!shouldSubmitAgain) {
            return;
        }
        submitAgain();
    }, [shouldSubmitAgain]);
}

export default useSubmitToEmployerAfterRetract;
