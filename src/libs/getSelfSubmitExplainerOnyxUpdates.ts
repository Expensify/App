import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {isSubmitPolicy} from './PolicyUtils';

/**
 * Builds the success data that makes the self-submit explainer open for a report. It belongs in success data only, so a
 * failed submit never counts and an offline submit counts once it has synced. Any other submit on a Submit workspace
 * clears the report, since an earlier self-submit no longer describes it.
 */

type SelfSubmitExplainerParams = {
    report: Report;
    policy: OnyxEntry<Policy>;
    /** The approver sent to the server, undefined when only their email is known */
    managerAccountID: number | undefined;
    /** Submit via PDF also submits the report to its submitter, but there it is on purpose, so it never counts */
    isSubmitViaPDF?: boolean;
};

function getSelfSubmitExplainerOnyxUpdates({
    report,
    policy,
    managerAccountID,
    isSubmitViaPDF = false,
}: SelfSubmitExplainerParams): Array<OnyxUpdate<typeof ONYXKEYS.SELF_SUBMIT_EXPLAINER_PENDING_REPORTS>> {
    if (!isSubmitPolicy(policy)) {
        return [];
    }

    const isSelfSubmit = !isSubmitViaPDF && managerAccountID !== undefined && managerAccountID === report.ownerAccountID;
    return [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SELF_SUBMIT_EXPLAINER_PENDING_REPORTS,
            value: {[report.reportID]: isSelfSubmit ? true : null},
        },
    ];
}

export default getSelfSubmitExplainerOnyxUpdates;
