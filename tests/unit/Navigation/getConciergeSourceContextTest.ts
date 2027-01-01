import getConciergeSourceContext from '@libs/Navigation/helpers/getConciergeSourceContext';
import getFocusedWorkspacePolicyID from '@libs/Navigation/helpers/getFocusedWorkspacePolicyID';
import Navigation from '@libs/Navigation/Navigation';

const CONCIERGE_REPORT_ID = '100';
const REPORT_ID = '200';
const POLICY_ID = 'ABC';

jest.mock('@libs/Navigation/navigationRef', () => ({__esModule: true, default: {getRootState: jest.fn()}}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {getFocusedReportId: jest.fn()}}));
jest.mock('@libs/Navigation/helpers/getFocusedWorkspacePolicyID', () => jest.fn());

const mockGetFocusedReportId = jest.mocked(Navigation.getFocusedReportId);
const mockGetFocusedWorkspacePolicyID = jest.mocked(getFocusedWorkspacePolicyID);

describe('getConciergeSourceContext', () => {
    beforeEach(() => {
        mockGetFocusedReportId.mockReturnValue(undefined);
        mockGetFocusedWorkspacePolicyID.mockReturnValue(undefined);
    });

    it('gives the report on screen', () => {
        // Given a report on screen
        mockGetFocusedReportId.mockReturnValue(REPORT_ID);

        // When the help button asks what the user is looking at
        // Then it is that report, so Concierge can answer about it
        expect(getConciergeSourceContext(CONCIERGE_REPORT_ID)).toEqual({sourceReportID: REPORT_ID});
    });

    it('gives only the workspace on a workspace page', () => {
        // Given a workspace page on screen
        mockGetFocusedWorkspacePolicyID.mockReturnValue(POLICY_ID);

        // When the help button asks what the user is looking at
        // Then it is the workspace, because no report is on screen
        expect(getConciergeSourceContext(CONCIERGE_REPORT_ID)).toEqual({sourcePolicyID: POLICY_ID});
    });

    it('gives nothing for the Concierge chat or when no report is on screen', () => {
        // Given the Home page, and then the Concierge chat itself
        // When the help button asks what the user is looking at
        // Then there is no context, because neither tells Concierge anything
        expect(getConciergeSourceContext(CONCIERGE_REPORT_ID)).toEqual({});
        mockGetFocusedReportId.mockReturnValue(CONCIERGE_REPORT_ID);
        expect(getConciergeSourceContext(CONCIERGE_REPORT_ID)).toEqual({});
    });
});
