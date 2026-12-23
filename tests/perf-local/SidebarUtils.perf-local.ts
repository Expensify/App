import SidebarUtils from '@libs/SidebarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, TransactionViolation} from '@src/types/onyx';
import type Report from '@src/types/onyx/Report';

import type {OnyxCollection} from 'react-native-onyx';

import {rand} from '@ngneat/falso';
import Onyx from 'react-native-onyx';
import {measureFunction} from 'reassure';

import createRandomBankAccountList from '../utils/collections/bankAccounts';
import createCollection from '../utils/collections/createCollection';
import createPersonalDetails from '../utils/collections/personalDetails';
import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction, {getRandomDate} from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import {convertToDisplayString, convertToDisplayStringWithoutCurrency, localeCompare, translateLocal, formatPhoneNumber} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORTS_COUNT = 15000;
const REPORT_THRESHOLD = 5;
const PERSONAL_DETAILS_LIST_COUNT = 1000;
const CURRENT_USER_LOGIN = 'test@example.com';

const allReports = createCollection<Report>(
    (item) => `${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`,
    (index) => ({
        ...createRandomReport(index, undefined),
        type: rand(Object.values(CONST.REPORT.TYPE)),
        lastVisibleActionCreated: getRandomDate(),
        // add status and state to every 5th report to mock non-archived reports
        statusNum: index % REPORT_THRESHOLD ? 0 : CONST.REPORT.STATUS_NUM.CLOSED,
        stateNum: index % REPORT_THRESHOLD ? 0 : CONST.REPORT.STATE_NUM.APPROVED,
        isUnreadWithMention: false,
    }),
    REPORTS_COUNT,
);

const personalDetails = createCollection<PersonalDetails>(
    (item) => item.accountID,
    (index) => createPersonalDetails(index),
    PERSONAL_DETAILS_LIST_COUNT,
);

const currentReportId = '1';
const transactionViolations = {} as OnyxCollection<TransactionViolation[]>;
describe('SidebarUtils', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });

        Onyx.multiSet({
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: personalDetails,
            [ONYXKEYS.NVP_PREFERRED_LOCALE]: 'en',
        });
    });

    afterAll(() => {
        Onyx.clear();
    });

    test('[SidebarUtils] getOptionData', async () => {
        const report = createRandomReport(1, undefined);
        const policy = createRandomPolicy(1);
        const parentReportAction = createRandomReportAction(1);
        const reportNameValuePairs = {};
        const bankAccountList = createRandomBankAccountList(100);

        await waitForBatchedUpdates();

        await measureFunction(() =>
            SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                bankAccountList,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs,
                personalDetails,
                policy,
                invoiceReceiverPolicy: undefined,
                parentReportAction,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                lastAction: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 1,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                rules: undefined,
            }),
        );
    });

    test('[SidebarUtils] getReportsToDisplayInLHN on 15k reports for default priorityMode', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() =>
            SidebarUtils.getReportsToDisplayInLHN({
                currentReportId,
                policies: {},
                reports: allReports,
                isDefaultRoomsBetaEnabled: true,
                priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                draftComments: {},
                transactionViolations,
                transactions: {},
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: 1,
                reportNameValuePairs: {},
                guideAccountIDs: [],
                conciergeReportID: undefined,
                session: undefined,
            }),
        );
    });

    test('[SidebarUtils] getReportsToDisplayInLHN on 15k reports for GSD priorityMode', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() =>
            SidebarUtils.getReportsToDisplayInLHN({
                currentReportId,
                policies: {},
                reports: allReports,
                isDefaultRoomsBetaEnabled: true,
                priorityMode: CONST.PRIORITY_MODE.GSD,
                draftComments: {},
                transactionViolations,
                transactions: {},
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: 1,
                reportNameValuePairs: {},
                guideAccountIDs: [],
                conciergeReportID: undefined,
                session: undefined,
            }),
        );
    });
});
