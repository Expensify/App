import getReportAttributesUpdates from '@libs/getReportAttributesUpdates';

import type {ReportAttention} from '@src/types/onyx';

const FIRST_REPORT_ID = '1';
const SECOND_REPORT_ID = '2';

const createAttention = (overrides: Partial<ReportAttention> = {}): ReportAttention => ({
    requiresAttention: false,
    reportErrors: {},
    areErrorsShownOnParentChat: false,
    hasViolationsToDisplayInLHN: false,
    ...overrides,
});

describe('getReportAttributesUpdates', () => {
    it('should return undefined when both snapshots are the same reference', () => {
        // Given a report attention snapshot
        const reportAttention = {[FIRST_REPORT_ID]: createAttention()};

        // When it is compared with itself, e.g. on a re-render unrelated to the part
        const updates = getReportAttributesUpdates(reportAttention, reportAttention);

        // Then nothing is reported as changed
        expect(updates).toBeUndefined();
    });

    it('should return undefined when the current snapshot is missing', () => {
        // Given the part hasn't been loaded yet
        // When it is compared with a previous snapshot
        const updates = getReportAttributesUpdates(undefined, {[FIRST_REPORT_ID]: createAttention()});

        // Then nothing is reported as changed, since there is nothing to recheck against
        expect(updates).toBeUndefined();
    });

    it('should return undefined when a new map keeps every entry object', () => {
        // Given a new snapshot map whose entries are the previous entry objects, as a part hands out when another report changed
        const previous = {[FIRST_REPORT_ID]: createAttention(), [SECOND_REPORT_ID]: createAttention({requiresAttention: true})};
        const current = {...previous};

        // When the snapshots are compared
        const updates = getReportAttributesUpdates(current, previous);

        // Then nothing is reported as changed, so the LHN doesn't recheck reports needlessly
        expect(updates).toBeUndefined();
    });

    it('should report an entry that is a new object with the same values', () => {
        // Given a report whose entry is re-created with identical values. A part keeps the entry object while its value is
        // unchanged, so a new object means the part recomputed the entry
        const previous = {[FIRST_REPORT_ID]: createAttention()};
        const current = {[FIRST_REPORT_ID]: createAttention()};

        // When the snapshots are compared
        const updates = getReportAttributesUpdates(current, previous);

        // Then the report is reported as changed, because entries are compared by reference, not by value
        expect(updates).toEqual([FIRST_REPORT_ID]);
    });

    it('should return only the reports whose entry changed', () => {
        // Given a thread that was empty and an unrelated report that keeps its value
        const previous = {[FIRST_REPORT_ID]: false, [SECOND_REPORT_ID]: true};
        const current = {[FIRST_REPORT_ID]: false, [SECOND_REPORT_ID]: false};

        // When the thread's first reply makes its emptiness flip to false
        const updates = getReportAttributesUpdates(current, previous);

        // Then only the thread is reported, so the LHN can re-evaluate it with the fresh value
        expect(updates).toEqual([SECOND_REPORT_ID]);
    });

    it('should report a nested change inside an entry', () => {
        // Given a report without errors
        const previous = {[FIRST_REPORT_ID]: createAttention()};

        // When an error is added to its attention, which gives the report a new entry object
        const current = {[FIRST_REPORT_ID]: createAttention({reportErrors: {addWorkspaceRoom: 'error'}})};
        const updates = getReportAttributesUpdates(current, previous);

        // Then the report is reported as changed, since deep changes can affect its LHN visibility
        expect(updates).toEqual([FIRST_REPORT_ID]);
    });

    it('should report entries that are new in the current snapshot', () => {
        // Given a snapshot that doesn't contain a report yet
        const previous = {[FIRST_REPORT_ID]: createAttention()};

        // When the part gains an entry for a new report
        const current = {[FIRST_REPORT_ID]: previous[FIRST_REPORT_ID], [SECOND_REPORT_ID]: createAttention()};
        const updates = getReportAttributesUpdates(current, previous);

        // Then the new report is reported so the LHN can evaluate it
        expect(updates).toEqual([SECOND_REPORT_ID]);
    });

    it('should report entries that were removed from the current snapshot', () => {
        // Given a snapshot with two reports
        const previous = {[FIRST_REPORT_ID]: createAttention(), [SECOND_REPORT_ID]: createAttention()};

        // When the part drops one of them
        const current = {[FIRST_REPORT_ID]: previous[FIRST_REPORT_ID]};
        const updates = getReportAttributesUpdates(current, previous);

        // Then the removed report is reported, so the LHN rechecks it without its entry
        expect(updates).toEqual([SECOND_REPORT_ID]);
    });

    it('should report every entry when there is no previous snapshot', () => {
        // Given the part is loaded for the first time
        const current = {[FIRST_REPORT_ID]: createAttention(), [SECOND_REPORT_ID]: createAttention()};

        // When it is compared with no previous snapshot
        const updates = getReportAttributesUpdates(current, undefined);

        // Then every report is reported as changed
        expect(updates).toEqual([FIRST_REPORT_ID, SECOND_REPORT_ID]);
    });
});
