import {clearPreexistingReportIDs, registerPreexistingReportID, replaceOptimisticReportIDs} from '@libs/Network/preexistingReportIDs';

const OPTIMISTIC_REPORT_ID = '7234';
const PREEXISTING_REPORT_ID = '7555';

describe('replaceOptimisticReportIDs', () => {
    beforeEach(() => {
        registerPreexistingReportID(OPTIMISTIC_REPORT_ID, PREEXISTING_REPORT_ID);
    });

    afterEach(() => {
        clearPreexistingReportIDs();
    });

    it.each([
        ['a report ID field', {chatReportID: '7234'}, {chatReportID: '7555'}],
        ['a list of report IDs', {reportIDList: ['1', '7234']}, {reportIDList: ['1', '7555']}],
        ['a comma-separated list', {reportIDList: '1,7234,7234'}, {reportIDList: '1,7555,7555'}],
        ['a serialized list', {reportIDs: '["1","7234"]'}, {reportIDs: '["1","7555"]'}],
        ['a serialized object', {splits: '[{"amount":1,"chatReportID":"7234"}]'}, {splits: '[{"amount":1,"chatReportID":"7555"}]'}],
        ['a map keyed by report ID', {reportIDToOptimisticCloseReportActionID: '{"7234":"9"}'}, {reportIDToOptimisticCloseReportActionID: '{"7555":"9"}'}],
        ['a form-style key', Object.fromEntries([['splits[0][reportID]', '7234']]), Object.fromEntries([['splits[0][reportID]', '7555']])],
        ['a nested object', {params: {iouReportID: '7234'}}, {params: {iouReportID: '7555'}}],
    ])('should replace the optimistic ID in %s', (_description, data, expected) => {
        // Given a request that refers to the optimistic report the server does not know
        // When it is pointed at the preexisting reports
        // Then the reference is the preexisting ID, because the server returns a 404 for the optimistic one
        expect(replaceOptimisticReportIDs({data}).data).toEqual(expected);
    });

    it.each([
        ['a comment', {reportComment: 'Problem with report 7234'}],
        ['a comment that is only the ID', {reportComment: '7234'}],
        ['a merchant', {merchant: '7234'}],
        ['text inside a serialized object', {newIOUReportDetails: '{"comment":"7234"}'}],
        ['a serialized field quoted inside text', {newIOUReportDetails: JSON.stringify({comment: '"reportID":"7234"'})}],
        ['a longer ID that contains it', {reportID: '172345'}],
    ])('should leave %s alone', (_description, data) => {
        // Given a request with the same digits in a value that is not a reference to the report
        // When it is pointed at the preexisting reports
        // Then the value is sent as it was, because only report references are ours to change
        expect(replaceOptimisticReportIDs({data}).data).toEqual(data);
    });

    it('should keep files as they are', () => {
        // Given a request with a receipt file
        const receipt = new File(['content'], 'receipt.jpg');

        // When it is pointed at the preexisting reports
        const {data} = replaceOptimisticReportIDs({data: {receipt, reportID: OPTIMISTIC_REPORT_ID}});

        // Then the file is the same object, because a copied one would lose its content
        expect(data?.receipt).toBe(receipt);
    });
});
