import getSelfSubmitExplainerOnyxUpdates from '@libs/getSelfSubmitExplainerOnyxUpdates';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';

const SUBMITTER_ACCOUNT_ID = 1;
const EMPLOYER_ACCOUNT_ID = 2;
const report = {...createRandomReport(1, undefined), ownerAccountID: SUBMITTER_ACCOUNT_ID};
const submitPolicy = createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT);

describe('getSelfSubmitExplainerOnyxUpdates', () => {
    it('marks the report when its submitter is also the approver', () => {
        // Given a report on a Submit workspace
        // When it is submitted to its own submitter
        const updates = getSelfSubmitExplainerOnyxUpdates({report, policy: submitPolicy, managerAccountID: SUBMITTER_ACCOUNT_ID});

        // Then the report is marked, since the submitter can't approve it on that plan
        expect(updates).toEqual([expect.objectContaining({key: ONYXKEYS.SELF_SUBMIT_EXPLAINER_PENDING_REPORTS, value: {[report.reportID]: true}})]);
    });

    it.each([
        {name: 'submitting via PDF', managerAccountID: SUBMITTER_ACCOUNT_ID, isSubmitViaPDF: true},
        {name: 'submitting to someone else', managerAccountID: EMPLOYER_ACCOUNT_ID, isSubmitViaPDF: false},
        {name: 'submitting to an email with no known account', managerAccountID: undefined, isSubmitViaPDF: false},
    ])('clears the report when $name', ({managerAccountID, isSubmitViaPDF}) => {
        // Given a report that an earlier self-submit may have marked
        // When it is submitted in a way that needs no explanation
        const updates = getSelfSubmitExplainerOnyxUpdates({report, policy: submitPolicy, managerAccountID, isSubmitViaPDF});

        // Then the mark is removed, so the explainer never opens over a submit it doesn't describe
        expect(updates).toEqual([expect.objectContaining({value: {[report.reportID]: null}})]);
    });

    it('does nothing on other plans', () => {
        // Given a Collect workspace, where submitters may approve their own reports
        const collectPolicy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

        // When a report is submitted to its own submitter
        const updates = getSelfSubmitExplainerOnyxUpdates({report, policy: collectPolicy, managerAccountID: SUBMITTER_ACCOUNT_ID});

        // Then nothing is stored, because the explainer is about the Submit plan only
        expect(updates).toEqual([]);
    });
});
