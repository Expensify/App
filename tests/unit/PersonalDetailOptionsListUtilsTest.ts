import FallbackAvatar from '@assets/images/avatars/fallback-avatar.svg';

import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import DateUtils from '@libs/DateUtils';
import {
    canCreateOptimisticPersonalDetailOption,
    createNameOnlyAttendeeOption,
    createOption,
    createOptionList,
    filterOption,
    filterPersonalDetailsByLogins,
    getCommaSeparatedOptions,
    getFilteredRecentAttendees,
    getValidOptions,
    matchesSearchTerms,
} from '@libs/PersonalDetailOptionsListUtils';
import type {OptionData} from '@libs/PersonalDetailOptionsListUtils/types';
import {getDefaultAvatarURL, getLetterAvatarURLForName, isDefaultAvatar} from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, Report} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

// The rule is disabled for this file as test data uses numeric keys that don't follow naming conventions
/* eslint-disable @typescript-eslint/naming-convention */
import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {formatPhoneNumber, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type PersonalDetailsList = Record<string, PersonalDetails>;

type OptionList = {
    currentUserOption: OptionData | undefined;
    options: OptionData[];
};

describe('PersonalDetailOptionsListUtils', () => {
    beforeAll(() => {
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    // Given a set of reports with both single participants and multiple participants some pinned and some not
    const REPORTS: OnyxCollection<Report> = {
        '2': {
            lastReadTime: '2021-01-14 11:25:39.296',
            lastVisibleActionCreated: '2022-11-22 03:26:02.016',
            isPinned: false,
            reportID: '2',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                3: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Spider-Man',
            type: CONST.REPORT.TYPE.CHAT,
        },

        // This is the only report we are pinning in this test
        '3': {
            lastReadTime: '2021-01-14 11:25:39.297',
            lastVisibleActionCreated: '2022-11-22 03:26:02.170',
            isPinned: true,
            reportID: '3',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                1: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Mister Fantastic',
            type: CONST.REPORT.TYPE.CHAT,
        },
        '4': {
            lastReadTime: '2021-01-14 11:25:39.298',
            lastVisibleActionCreated: '2022-11-22 03:26:02.180',
            isPinned: false,
            reportID: '4',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                4: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Black Panther',
            type: CONST.REPORT.TYPE.CHAT,
        },
        '5': {
            lastReadTime: '2021-01-14 11:25:39.299',
            lastVisibleActionCreated: '2022-11-22 03:26:02.019',
            isPinned: false,
            reportID: '5',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                5: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Invisible Woman',
            type: CONST.REPORT.TYPE.CHAT,
        },
        '6': {
            lastReadTime: '2021-01-14 11:25:39.300',
            lastVisibleActionCreated: '2022-11-22 03:26:02.020',
            isPinned: false,
            reportID: '6',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                6: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Thor',
            type: CONST.REPORT.TYPE.CHAT,
        },

        // Note: This report has the largest lastVisibleActionCreated
        '7': {
            lastReadTime: '2021-01-14 11:25:39.301',
            lastVisibleActionCreated: '2022-11-22 03:26:03.999',
            isPinned: false,
            reportID: '7',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                7: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Captain America',
            type: CONST.REPORT.TYPE.CHAT,
        },

        // Note: This report has no lastVisibleActionCreated
        '8': {
            lastReadTime: '2021-01-14 11:25:39.301',
            lastVisibleActionCreated: '2022-11-22 03:26:02.000',
            isPinned: false,
            reportID: '8',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                12: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Silver Surfer',
            type: CONST.REPORT.TYPE.CHAT,
        },

        // Note: This report has an IOU
        '9': {
            lastReadTime: '2021-01-14 11:25:39.302',
            lastVisibleActionCreated: '2022-11-22 03:26:02.998',
            isPinned: false,
            reportID: '9',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                8: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Mister Sinister',
            iouReportID: '100',
            type: CONST.REPORT.TYPE.CHAT,
        },
    };

    const REPORTS_WITH_CONCIERGE: OnyxCollection<Report> = {
        ...REPORTS,

        '11': {
            lastReadTime: '2021-01-14 11:25:39.302',
            lastVisibleActionCreated: '2022-11-22 03:26:02.022',
            isPinned: false,
            reportID: '11',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                999: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Concierge',
            type: CONST.REPORT.TYPE.CHAT,
        },
    };

    const REPORTS_WITH_CHRONOS: OnyxCollection<Report> = {
        ...REPORTS,
        '12': {
            lastReadTime: '2021-01-14 11:25:39.302',
            lastVisibleActionCreated: '2022-11-22 03:26:02.022',
            isPinned: false,
            reportID: '12',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                1000: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Chronos',
            type: CONST.REPORT.TYPE.CHAT,
        },
    };

    const REPORTS_WITH_RECEIPTS: OnyxCollection<Report> = {
        ...REPORTS,
        '13': {
            lastReadTime: '2021-01-14 11:25:39.302',
            lastVisibleActionCreated: '2022-11-22 03:26:02.022',
            isPinned: false,
            reportID: '13',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                1001: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Receipts',
            type: CONST.REPORT.TYPE.CHAT,
        },
    };

    const REPORTS_WITH_SELF_DM: OnyxCollection<Report> = {
        ...REPORTS,
        '17': {
            lastReadTime: '2021-01-14 11:25:39.302',
            lastVisibleActionCreated: '2022-11-22 03:26:02.022',
            isPinned: false,
            reportID: '17',
            participants: {
                2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: '',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
        },
    };

    const currentUserLogin = 'tonystark@expensify.com';
    const currentUserAccountID = 2;

    // And a set of personalDetails some with existing reports and some without
    const PERSONAL_DETAILS: PersonalDetailsList = {
        // These exist in our reports
        '1': {
            accountID: 1,
            displayName: 'Mister Fantastic',
            login: 'reedrichards@expensify.com',
        },
        '2': {
            accountID: 2,
            displayName: 'Iron Man',
            login: 'tonystark@expensify.com',
        },
        '3': {
            accountID: 3,
            displayName: 'Spider-Man',
            login: 'peterparker@expensify.com',
        },
        '4': {
            accountID: 4,
            displayName: 'Black Panther',
            login: 'tchalla@expensify.com',
        },
        '5': {
            accountID: 5,
            displayName: 'Invisible Woman',
            login: 'suestorm@expensify.com',
        },
        '6': {
            accountID: 6,
            displayName: 'Thor',
            login: 'thor@expensify.com',
        },
        '7': {
            accountID: 7,
            displayName: 'Captain America',
            login: 'steverogers@expensify.com',
        },
        '8': {
            accountID: 8,
            displayName: 'Mr Sinister',
            login: 'mistersinister@marauders.com',
        },

        // These do not exist in reports at all
        '9': {
            accountID: 9,
            displayName: 'Black Widow',
            login: 'natasharomanoff@expensify.com',
        },
        '10': {
            accountID: 10,
            displayName: 'The Incredible Hulk',
            login: 'brucebanner@expensify.com',
        },
        '11': {
            accountID: 11,
            displayName: 'Timothée',
            login: 'chalamet@expensify.com',
        },
    };

    const PERSONAL_DETAILS_WITH_CONCIERGE: PersonalDetailsList = {
        ...PERSONAL_DETAILS,
        '999': {
            accountID: 999,
            displayName: 'Concierge',
            login: 'concierge@expensify.com',
        },
    };

    const PERSONAL_DETAILS_WITH_CHRONOS: PersonalDetailsList = {
        ...PERSONAL_DETAILS,

        '1000': {
            accountID: 1000,
            displayName: 'Chronos',
            login: 'chronos@expensify.com',
        },
    };

    const PERSONAL_DETAILS_WITH_RECEIPTS: PersonalDetailsList = {
        ...PERSONAL_DETAILS,

        '1001': {
            accountID: 1001,
            displayName: 'Receipts',
            login: 'receipts@expensify.com',
        },
    };

    const ACCOUNT_ID_TO_REPORT_ID_MAP: Record<number, string> = {
        1: '3',
        2: '17', // Self-DM
        3: '2',
        4: '4',
        5: '5',
        6: '6',
        7: '7',
        8: '9',
        12: '8',
        999: '11',
        1000: '12',
        1001: '13',
    };

    const reportNameValuePairs = {
        private_isArchived: DateUtils.getDBTime(),
    };

    // Set the currently logged in user, report data, and personal details
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: 2, email: 'tonystark@expensify.com'},
                [`${ONYXKEYS.COLLECTION.REPORT}100` as const]: {
                    reportID: '',
                    ownerAccountID: 8,
                    total: 1000,
                },
                [ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING]: {},
            },
        });
        Onyx.registerLogger(() => {});
        return waitForBatchedUpdates().then(() => Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, PERSONAL_DETAILS));
    });

    let OPTIONS: OptionList;
    let OPTIONS_WITH_CONCIERGE: OptionList;
    let OPTIONS_WITH_CHRONOS: OptionList;
    let OPTIONS_WITH_RECEIPTS: OptionList;
    let OPTIONS_WITH_SELF_DM: OptionList;

    function translateReportObjectToOnyxCollection(reports: OnyxCollection<Report>): OnyxCollection<Report> {
        return Object.entries(reports ?? {}).reduce(
            (acc, [, value]) => {
                if (value?.reportID) {
                    acc[`${ONYXKEYS.COLLECTION.REPORT}${value.reportID}`] = value;
                }
                return acc;
            },
            {} as NonNullable<OnyxCollection<Report>>,
        );
    }

    beforeEach(() => {
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}10`, reportNameValuePairs);
        OPTIONS = createOptionList(
            currentUserAccountID,
            PERSONAL_DETAILS,
            ACCOUNT_ID_TO_REPORT_ID_MAP,
            translateReportObjectToOnyxCollection(REPORTS),
            undefined,
            {},
            formatPhoneNumber,
            translateLocal,
        );
        OPTIONS_WITH_SELF_DM = createOptionList(
            currentUserAccountID,
            PERSONAL_DETAILS,
            ACCOUNT_ID_TO_REPORT_ID_MAP,
            translateReportObjectToOnyxCollection(REPORTS_WITH_SELF_DM),
            undefined,
            {},
            formatPhoneNumber,
            translateLocal,
        );
        OPTIONS_WITH_CONCIERGE = createOptionList(
            currentUserAccountID,
            PERSONAL_DETAILS_WITH_CONCIERGE,
            ACCOUNT_ID_TO_REPORT_ID_MAP,
            translateReportObjectToOnyxCollection(REPORTS_WITH_CONCIERGE),
            undefined,
            {},
            formatPhoneNumber,
            translateLocal,
        );
        OPTIONS_WITH_CHRONOS = createOptionList(
            currentUserAccountID,
            PERSONAL_DETAILS_WITH_CHRONOS,
            ACCOUNT_ID_TO_REPORT_ID_MAP,
            translateReportObjectToOnyxCollection(REPORTS_WITH_CHRONOS),
            undefined,
            {},
            formatPhoneNumber,
            translateLocal,
        );
        OPTIONS_WITH_RECEIPTS = createOptionList(
            currentUserAccountID,
            PERSONAL_DETAILS_WITH_RECEIPTS,
            ACCOUNT_ID_TO_REPORT_ID_MAP,
            translateReportObjectToOnyxCollection(REPORTS_WITH_RECEIPTS),
            undefined,
            {},
            formatPhoneNumber,
            translateLocal,
        );
    });

    describe('Basic option list test', () => {
        it('should have created the expected number of options', () => {
            // There are 13 personalDetails but one of them is the current user so we expect 12 options
            expect(OPTIONS.options.length).toBe(Object.keys(PERSONAL_DETAILS).length);
            expect(OPTIONS_WITH_CONCIERGE.options.length).toBe(Object.keys(PERSONAL_DETAILS_WITH_CONCIERGE).length);
            expect(OPTIONS_WITH_CHRONOS.options.length).toBe(Object.keys(PERSONAL_DETAILS_WITH_CHRONOS).length);
            expect(OPTIONS_WITH_RECEIPTS.options.length).toBe(Object.keys(PERSONAL_DETAILS_WITH_RECEIPTS).length);
        });

        it('should have created the expected current user option', () => {
            expect(OPTIONS.currentUserOption).toBeDefined();
            expect(OPTIONS.currentUserOption?.accountID).toBe(currentUserAccountID);
            expect(OPTIONS.currentUserOption?.text).toBe('Iron Man');
            expect(OPTIONS.currentUserOption?.login).toBe(currentUserLogin);
            expect(OPTIONS_WITH_SELF_DM.currentUserOption?.reportID).toBe('17');
        });
    });

    describe('createOption', () => {
        it('should create an option with the given parameters', () => {
            const option = createOption(PERSONAL_DETAILS['1'], REPORTS['3'], formatPhoneNumber);
            expect(option).toEqual({
                accountID: 1,
                allReportErrors: undefined,
                alternateText: 'reedrichards@expensify.com',
                text: 'Mister Fantastic',
                brickRoadIndicator: null,
                icons: [
                    {
                        id: 1,
                        name: 'Mister Fantastic',
                        fallbackIcon: undefined,
                        type: CONST.ICON_TYPE_AVATAR,
                        source: FallbackAvatar,
                    },
                ],
                isDisabled: false,
                isOptimisticPersonalDetail: false,
                isSelected: false,
                keyForList: '1',
                lastVisibleActionCreated: '2022-11-22 03:26:02.170',
                login: 'reedrichards@expensify.com',
                phoneNumber: undefined,
                private_isArchived: undefined,
                reportID: '3',
                searchText: 'mister fantastic reedrichards@expensify.com',
                selected: false,
                tooltipText: '1',
            });
        });

        it('should create an option with no reportID when report is not provided', () => {
            const option = createOption(PERSONAL_DETAILS['1'], undefined, formatPhoneNumber);
            expect(option).toEqual({
                accountID: 1,
                allReportErrors: undefined,
                alternateText: 'reedrichards@expensify.com',
                text: 'Mister Fantastic',
                brickRoadIndicator: null,
                icons: [
                    {
                        id: 1,
                        name: 'Mister Fantastic',
                        fallbackIcon: undefined,
                        type: CONST.ICON_TYPE_AVATAR,
                        source: FallbackAvatar,
                    },
                ],
                isDisabled: false,
                isOptimisticPersonalDetail: false,
                isSelected: false,
                keyForList: '1',
                lastVisibleActionCreated: undefined,
                login: 'reedrichards@expensify.com',
                phoneNumber: undefined,
                private_isArchived: undefined,
                reportID: undefined,
                searchText: 'mister fantastic reedrichards@expensify.com',
                selected: false,
                tooltipText: null,
            });
        });

        it('routes the option text through the injected translate function', () => {
            // A non-optimistic participant with no name resolves to the "hidden" copy, which is produced by the injected translate
            const hiddenDetail = {accountID: 424242, login: '', displayName: '', isOptimisticPersonalDetail: false} as PersonalDetails;
            const translateWithMarker: LocalizedTranslate = (path, ...parameters) => (path === 'common.hidden' ? 'HiddenOptionMarker' : translateLocal(path, ...parameters));

            const option = createOption(hiddenDetail, undefined, formatPhoneNumber, undefined, undefined, undefined, translateWithMarker);

            // The nameless participant resolves to the marker, proving getDisplayNameForParticipant received the injected translate
            expect(option.text).toBe('HiddenOptionMarker');
        });

        it('should use displayName from personalDetail for optimistic (device-contact) accountIDs not in Onyx', () => {
            // Optimistic accountIDs generated by generateAccountID do not exist in allPersonalDetails Onyx store.
            // createOption must still resolve to the contact's name, not the raw phone number.
            const optimisticAccountID = 999999;
            const contactDetail = {
                accountID: optimisticAccountID,
                displayName: 'John Smith',
                login: '+15005550006@expensify.sms',
                phoneNumber: '+15005550006',
            };
            const option = createOption(contactDetail, undefined, formatPhoneNumber);
            expect(option.text).toBe('John Smith');
            expect(option.icons?.[0]?.name).toBe('John Smith');
        });

        it('should resolve displayName correctly for Onyx-backed personal details (no regression)', () => {
            const option = createOption(PERSONAL_DETAILS['7'], REPORTS['7'], formatPhoneNumber);
            expect(option.text).toBe('Captain America');
        });

        it('should create an option with isSelected when isSelected is provided', () => {
            const option = createOption(PERSONAL_DETAILS['1'], undefined, formatPhoneNumber, {isSelected: true});
            expect(option).toEqual({
                accountID: 1,
                allReportErrors: undefined,
                alternateText: 'reedrichards@expensify.com',
                text: 'Mister Fantastic',
                brickRoadIndicator: null,
                icons: [
                    {
                        id: 1,
                        name: 'Mister Fantastic',
                        fallbackIcon: undefined,
                        type: CONST.ICON_TYPE_AVATAR,
                        source: FallbackAvatar,
                    },
                ],
                isDisabled: false,
                isOptimisticPersonalDetail: false,
                isSelected: true,
                keyForList: '1',
                lastVisibleActionCreated: undefined,
                login: 'reedrichards@expensify.com',
                phoneNumber: undefined,
                private_isArchived: undefined,
                reportID: undefined,
                searchText: 'mister fantastic reedrichards@expensify.com',
                selected: false,
                tooltipText: null,
            });
        });
    });

    describe('getValidOptions', () => {
        it('should return empty options when no options are provided', () => {
            const results = getValidOptions([], currentUserLogin, formatPhoneNumber, 1);

            // Then the result should be empty
            expect(results.selectedOptions).toEqual([]);
            expect(results.personalDetails).toEqual([]);
            expect(results.userToInvite).toEqual(null);
            expect(results.recentOptions).toEqual([]);
        });

        describe('Default behavior', () => {
            let defaultOptions: ReturnType<typeof getValidOptions>;
            beforeAll(() => {
                defaultOptions = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1);
            });
            it('should have 5 recent options', () => {
                expect(defaultOptions.recentOptions.length).toBe(5);
            });

            it('should have 0 selected options', () => {
                expect(defaultOptions.selectedOptions.length).toBe(0);
            });

            it('should not have invited options', () => {
                expect(defaultOptions.userToInvite).toBe(null);
            });

            it('should have personal details options', () => {
                expect(defaultOptions.personalDetails.length).toBe(5);
            });

            it('should not include the current user option', () => {
                const currentUserOption = defaultOptions.personalDetails.find((option) => option.login === currentUserLogin);
                expect(currentUserOption).toBeUndefined();
                const currentUserInRecent = defaultOptions.recentOptions.find((option) => option.login === currentUserLogin);
                expect(currentUserInRecent).toBeUndefined();
            });

            it('should order recent options by lastVisibleActionCreated descending', () => {
                const expectedOrder = ['Captain America', 'Mr Sinister', 'Black Panther', 'Mister Fantastic', 'Thor'];
                const actualOrder = defaultOptions.recentOptions.map((item) => item.text);
                expect(actualOrder).toEqual(expectedOrder);
            });

            it('should order personal details options by name', () => {
                const expectedOrder = ['Black Widow', 'Invisible Woman', 'Spider-Man', 'The Incredible Hulk', 'Timothée'];
                const actualOrder = defaultOptions.personalDetails.map((item) => item.text);
                expect(actualOrder).toEqual(expectedOrder);
            });

            it('should include Concierge by default in results', () => {
                const results = getValidOptions(OPTIONS_WITH_CONCIERGE.options, currentUserLogin, formatPhoneNumber, 1);

                // Then the result should include all personalDetails except the currently logged in user
                expect(results.personalDetails.length).toBe(6);
                // Then the result should include Concierge
                expect(results.recentOptions).toEqual(expect.arrayContaining([expect.objectContaining({login: 'concierge@expensify.com'})]));
            });
        });

        it('should return empty recent options when no options are provided', () => {
            const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, {}, {includeRecentReports: false});

            expect(results.personalDetails.length).toBe(10);
            expect(results.recentOptions).toEqual([]);
        });

        it('should return limited options when searchString is provided', () => {
            const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {searchString: 'er'});

            const expectedPersonalDetails = ['The Incredible Hulk'];
            const resultPersonalDetails = results.personalDetails.map((item) => item.text);
            expect(resultPersonalDetails).toEqual(expectedPersonalDetails);
            const expectedRecentOptions = ['Captain America', 'Mr Sinister', 'Black Panther', 'Mister Fantastic', 'Spider-Man'];
            const resultRecentOptions = results.recentOptions.map((item) => item.text);
            expect(resultRecentOptions).toEqual(expectedRecentOptions);
        });

        it('should return current user as valid option when includeCurrentUser is provided', () => {
            const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {includeCurrentUser: true});

            const combinedLength = results.personalDetails.length + results.recentOptions.length;
            expect(combinedLength).toBe(11);
            expect(results.personalDetails).toEqual(expect.arrayContaining([expect.objectContaining({login: currentUserLogin})]));
        });

        it('should limit recent options when recentMaxElements is provided', () => {
            const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {recentMaxElements: 2});
            expect(results.recentOptions.length).toBe(2);
            expect(results.personalDetails.length).toBe(8);
        });

        it('should limit personal detail options when maxElements is provided', () => {
            const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {maxElements: 2});
            expect(results.recentOptions.length).toBe(5);
            expect(results.personalDetails.length).toBe(2);
        });

        it('should exclude a report-backed option without a login from recent options', () => {
            // Given a stale personal detail that still has an accountID and a 1:1 report, but no login (e.g. after its contact method was removed)
            const staleAccountID = 1002;
            const staleReportID = '14';
            const personalDetailsWithStaleContact: PersonalDetailsList = {
                ...PERSONAL_DETAILS,
                [staleAccountID]: {
                    accountID: staleAccountID,
                    displayName: 'Stale Contact',
                },
            };
            const reportsWithStaleContact: OnyxCollection<Report> = {
                ...REPORTS,

                // Note: This report has the largest lastVisibleActionCreated, so it would be the first recent option if it wasn't filtered out
                [staleReportID]: {
                    lastReadTime: '2021-01-14 11:25:39.303',
                    lastVisibleActionCreated: '2022-11-22 03:26:04.999',
                    isPinned: false,
                    reportID: staleReportID,
                    participants: {
                        2: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        [staleAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                    reportName: 'Stale Contact',
                    type: CONST.REPORT.TYPE.CHAT,
                },
            };
            const optionsWithStaleContact = createOptionList(
                currentUserAccountID,
                personalDetailsWithStaleContact,
                {...ACCOUNT_ID_TO_REPORT_ID_MAP, [staleAccountID]: staleReportID},
                translateReportObjectToOnyxCollection(reportsWithStaleContact),
                undefined,
                {},
                formatPhoneNumber,
                translateLocal,
            );

            // When getting the valid options
            const results = getValidOptions(optionsWithStaleContact.options, currentUserLogin, formatPhoneNumber, 1);

            // Then the login-less option should not be offered in either section
            expect(results.recentOptions).not.toEqual(expect.arrayContaining([expect.objectContaining({accountID: staleAccountID})]));
            expect(results.personalDetails).not.toEqual(expect.arrayContaining([expect.objectContaining({accountID: staleAccountID})]));
        });

        describe('excludedLogins', () => {
            it('should exclude Concierge when excludedLogins is specified', () => {
                const results = getValidOptions(OPTIONS_WITH_CONCIERGE.options, currentUserLogin, formatPhoneNumber, 1, undefined, {
                    excludeLogins: {[CONST.EMAIL.CONCIERGE]: true},
                });

                expect(results.personalDetails.length).toBe(5);
                expect(results.recentOptions).not.toEqual(expect.arrayContaining([expect.objectContaining({login: 'concierge@expensify.com'})]));
                expect(results.personalDetails).not.toEqual(expect.arrayContaining([expect.objectContaining({login: 'concierge@expensify.com'})]));
            });

            it('should exclude Chronos when excludedLogins is specified', () => {
                const results = getValidOptions(OPTIONS_WITH_CHRONOS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {
                    excludeLogins: {[CONST.EMAIL.CHRONOS]: true},
                });

                expect(results.personalDetails.length).toBe(5);
                expect(results.recentOptions).not.toEqual(expect.arrayContaining([expect.objectContaining({login: 'chronos@expensify.com'})]));
                expect(results.personalDetails).not.toEqual(expect.arrayContaining([expect.objectContaining({login: 'chronos@expensify.com'})]));
            });

            it('should exclude Receipts when excludedLogins is specified', () => {
                const results = getValidOptions(OPTIONS_WITH_RECEIPTS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {
                    excludeLogins: {[CONST.EMAIL.RECEIPTS]: true},
                });

                expect(results.personalDetails.length).toBe(5);
                expect(results.recentOptions).not.toEqual(expect.arrayContaining([expect.objectContaining({login: 'receipts@expensify.com'})]));
                expect(results.personalDetails).not.toEqual(expect.arrayContaining([expect.objectContaining({login: 'receipts@expensify.com'})]));
            });
        });

        describe('Invite user', () => {
            it('should return nothing if includeUserToInvite is false / default behavior', () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {searchString: 'abc@def.com'});
                expect(results.userToInvite).toBe(null);
            });

            it('should return userToInvite if includeUserToInvite is true', () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {searchString: 'abc@def.com', includeUserToInvite: true});
                expect(results.userToInvite).toEqual(expect.objectContaining({login: 'abc@def.com'}));
            });

            it('should return nothing if includeUserToInvite is true and searchString is present in logins', () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, {'abc@def.com': {}}, {searchString: 'abc@def.com', includeUserToInvite: true});
                expect(results.userToInvite).toBe(null);
            });

            it('should return nothing if includeUserToInvite is true and email is not valid', () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {searchString: 'invalid-email', includeUserToInvite: true});
                expect(results.userToInvite).toBe(null);
            });

            it('should return userToInvite with invalid email if includeUserToInvite is true and shouldAcceptName is also true', () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {
                    searchString: 'invalid-email',
                    includeUserToInvite: true,
                    shouldAcceptName: true,
                });
                expect(results.userToInvite).toEqual(expect.objectContaining({text: 'invalid-email', isNameOnlyAttendee: true}));
            });

            it.each(['Iron Man', 'Iron', 'New Guest'])('offers a separate external attendee for "%s", regardless of contact matches', (searchString) => {
                // Given a name-only attendee search, including exact, partial and unmatched contact names
                const config = {searchString, includeUserToInvite: true, shouldAcceptName: true};

                // When options are filtered
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, config);

                // Then the original name and initials are offered independently of any contact's identity
                expect(results.userToInvite).toMatchObject({
                    text: searchString,
                    alternateText: '',
                    isNameOnlyAttendee: true,
                    icons: [{source: getLetterAvatarURLForName(searchString)}],
                });
                expect(results.personalDetails.map((option) => option.accountID)).not.toContain(results.userToInvite?.accountID);
            });

            it.each(['iron man', 'iron  man', '  iron\t man  ', 'iron\u00a0man'])('does not offer the same guest twice when selected or recent for "%s"', (searchString) => {
                // Given a guest whose spelling was preserved when selected
                const guest = {...createNameOnlyAttendeeOption('Iron Man'), isSelected: true};
                const config = {searchString, includeUserToInvite: true, shouldAcceptName: true};

                // When searching with that guest already selected or suggested in recents
                const selectedResults = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {...config, extraOptions: [guest]});
                const recentResults = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {...config, recentAttendees: ['Iron Man']});

                // Then there is only one external option, and the stored capitalization is unchanged
                expect(selectedResults.userToInvite).toBeNull();
                expect(selectedResults.selectedOptions).toContainEqual(guest);
                expect(recentResults.userToInvite).toBeNull();
                expect(recentResults.recentOptions).toContainEqual(expect.objectContaining({text: 'Iron Man', accountID: guest.accountID}));
            });

            it.each(['Jordan  Kim', '  Jordan\tKim  ', 'Jordan\u00a0 Kim'])('gives "%s" the same guest identity as a single-space name', (displayName) => {
                // Given an entered name with repeated whitespace and a saved guest with ordinary spacing
                const savedGuest = createNameOnlyAttendeeOption('Jordan Kim');

                // When building an option for the entered name
                const typedGuest = createNameOnlyAttendeeOption(displayName);

                // Then whitespace cannot create a second identity, while capitalization and initials stay intact
                expect(typedGuest).toEqual(savedGuest);
            });

            it('gives a guest with no letters in the name the default avatar instead of the fallback icon', () => {
                // Given a name made only of an emoji, which has no initials to build a letter avatar from
                const name = '😀';

                // When building the guest option
                const guest = createNameOnlyAttendeeOption(name);
                const source = guest.icons?.at(0)?.source;

                // Then the avatar is the account's default avatar, the same one other accounts without a photo get
                expect(getLetterAvatarURLForName(name)).toBeUndefined();
                expect(source).not.toBe(FallbackAvatar);
                expect(source).toBe(getDefaultAvatarURL({accountID: guest.accountID}));
                expect(isDefaultAvatar(source)).toBe(true);
            });

            it('matches external attendees by name rather than their synthetic login', () => {
                // Given a selected guest whose synthetic login contains "external-attendee"
                const guest = {...createNameOnlyAttendeeOption('Jordan Kim'), isSelected: true};

                // When searching for a string found only in that internal prefix
                const results = getValidOptions([], currentUserLogin, formatPhoneNumber, 1, undefined, {
                    searchString: 'external',
                    extraOptions: [guest],
                    recentAttendees: ['Jordan Kim'],
                    shouldAcceptName: true,
                });

                // Then unrelated selected and recent guests are not returned
                expect(results.selectedOptions).toEqual([]);
                expect(results.recentOptions).toEqual([]);
            });

            it.each(['', '   ', '<Guest>'])('does not offer a name-only option for invalid input "%s"', (searchString) => {
                // Given input that cannot be saved as a guest name
                // When filtering attendee options
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {
                    searchString,
                    includeUserToInvite: true,
                    shouldAcceptName: true,
                });

                // Then no new attendee can be selected
                expect(results.userToInvite).toBeNull();
            });

            it.each(['guest@example.com', '+15005550006'])('keeps email and phone invitations unchanged for "%s"', (searchString) => {
                // Given a login search in the attendee picker
                // When name-only options are enabled
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {
                    searchString,
                    includeUserToInvite: true,
                    shouldAcceptName: true,
                });

                // Then it remains an ordinary invitation rather than a name-only guest
                expect(results.userToInvite?.login).toBe(searchString);
                expect(results.userToInvite?.isNameOnlyAttendee).toBeUndefined();
            });

            it("should return userToInvite if includeUserToInvite is true and it's a valid phone number (without country code)", () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {searchString: '5005550006', includeUserToInvite: true});
                expect(results.userToInvite).toEqual(expect.objectContaining({login: '+15005550006'}));
            });

            it("should return userToInvite if includeUserToInvite is true and it's a valid phone number (with country code)", () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {searchString: '+15005550006', includeUserToInvite: true});
                expect(results.userToInvite).toEqual(expect.objectContaining({login: '+15005550006'}));
            });

            it("should return userToInvite if includeUserToInvite is true and it's a valid phone number (with special characters)", () => {
                const results = getValidOptions(OPTIONS.options, currentUserLogin, formatPhoneNumber, 1, undefined, {searchString: '+1 (800)324-3233', includeUserToInvite: true});
                expect(results.userToInvite).toEqual(expect.objectContaining({login: '+18003243233'}));
            });
        });

        describe('Selected options', () => {
            let optionsWithSelected: OptionData[];
            beforeAll(() => {
                optionsWithSelected = OPTIONS.options.map((option, index) => {
                    if (index < 3) {
                        return {...option, isSelected: true};
                    }
                    return option;
                });
            });
            it('should return selectedOptions when options have isSelected=true', () => {
                const results = getValidOptions(optionsWithSelected, currentUserLogin, formatPhoneNumber, 1, undefined, {includeCurrentUser: true});
                expect(results.selectedOptions.length).toBe(3);
                const selectedNames = results.selectedOptions.map((option) => option.text);
                expect(selectedNames).toEqual(['Iron Man', 'Mister Fantastic', 'Spider-Man']);
                expect(results.personalDetails.length).toEqual(3);
                expect(results.recentOptions.length).toBe(5);
            });

            it('should filter selectedOptions when search string is present', () => {
                const results = getValidOptions(optionsWithSelected, currentUserLogin, formatPhoneNumber, 1, undefined, {includeCurrentUser: true, searchString: 'Iron'});
                expect(results.selectedOptions.length).toBe(1);
                const selectedNames = results.selectedOptions.map((option) => option.text);
                expect(selectedNames).toEqual(['Iron Man']);
            });

            it('should exclude current user from selectedOptions when includeCurrentUser is false', () => {
                const results = getValidOptions(optionsWithSelected, currentUserLogin, formatPhoneNumber, 1, undefined, {includeCurrentUser: false});
                expect(results.selectedOptions.length).toBe(2);
                const selectedNames = results.selectedOptions.map((option) => option.text);
                expect(selectedNames).toEqual(['Mister Fantastic', 'Spider-Man']);
            });

            it('should exclude selectedOptions when excludeLogins is present', () => {
                const results = getValidOptions(optionsWithSelected, currentUserLogin, formatPhoneNumber, 1, undefined, {
                    includeCurrentUser: true,
                    excludeLogins: {'peterparker@expensify.com': true},
                });
                expect(results.selectedOptions.length).toBe(2);
                const selectedNames = results.selectedOptions.map((option) => option.text);
                expect(selectedNames).toEqual(['Iron Man', 'Mister Fantastic']);
            });
        });
    });

    describe('canCreateOptimisticPersonalDetailOption()', () => {
        const VALID_EMAIL = 'valid@email.com';

        it('should allow to create optimistic personal detail option if email is valid', () => {
            const canCreate = canCreateOptimisticPersonalDetailOption({
                searchValue: VALID_EMAIL,
                currentUserLogin,
                // Note: in the past this would check for the existence of the email in the personalDetails list, this has changed.
                // We expect only filtered lists to be passed to this function, so we don't need to check for the existence of the email in the personalDetails list.
                // This is a performance optimization.
                personalDetailsOptions: [],
                recentOptions: [],
                selectedOptions: [],
                countryCode: 1,
            });

            expect(canCreate).toBe(true);
        });

        it('should not allow to create option if email is an email of current user', () => {
            const canCreate = canCreateOptimisticPersonalDetailOption({
                searchValue: currentUserLogin,
                currentUserLogin,
                recentOptions: [],
                personalDetailsOptions: [],
                selectedOptions: [],
                countryCode: 1,
            });

            expect(canCreate).toBe(false);
        });
    });

    describe('matchesSearchTerms', () => {
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const getSpiderManOption = () => OPTIONS.options.find((o) => o.text === 'Spider-Man')!;
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const getCurrentUserOption = () => OPTIONS.currentUserOption!;

        it('should match when search terms are found in option text', () => {
            expect(matchesSearchTerms(getSpiderManOption(), ['spider'])).toBe(true);
        });

        it('should match when search terms are found in option login', () => {
            // cspell:disable-next-line
            expect(matchesSearchTerms(getSpiderManOption(), ['peterparker'])).toBe(true);
        });

        it('should not match when search terms are not found', () => {
            expect(matchesSearchTerms(getSpiderManOption(), ['nonexistent'])).toBe(false);
        });

        it('should require all search terms to match', () => {
            expect(matchesSearchTerms(getSpiderManOption(), ['spider', 'man'])).toBe(true);
            expect(matchesSearchTerms(getSpiderManOption(), ['spider', 'nonexistent'])).toBe(false);
        });

        it('should match against extraSearchTerms when provided', () => {
            expect(matchesSearchTerms(getCurrentUserOption(), ['you'], ['You', 'me'])).toBe(true);
            expect(matchesSearchTerms(getCurrentUserOption(), ['me'], ['You', 'me'])).toBe(true);
        });

        it('should not match unrelated search terms even with extraSearchTerms', () => {
            expect(matchesSearchTerms(getCurrentUserOption(), ['nonexistent'], ['You', 'me'])).toBe(false);
        });

        it('should match against option text without needing extraSearchTerms', () => {
            expect(matchesSearchTerms(getCurrentUserOption(), ['iron'])).toBe(true);
        });

        it('should match with empty search terms', () => {
            expect(matchesSearchTerms(getCurrentUserOption(), [])).toBe(true);
        });
    });

    describe('filterOption', () => {
        it('should return the option when there are no search string', () => {
            const result = filterOption(OPTIONS.currentUserOption, '');
            expect(result).toBeDefined();
        });

        it('should return null, when the search does not match the option', () => {
            const result = filterOption(OPTIONS.currentUserOption, 'non-matching-string');
            expect(result).toBeNull();
        });

        it('should filter option by part text', () => {
            const result = filterOption(OPTIONS.currentUserOption, 'Iron');
            expect(result).toBeDefined();
        });

        it('should filter option by exact text', () => {
            const result = filterOption(OPTIONS.currentUserOption, 'Iron Man');
            expect(result).toBeDefined();
        });

        it('should filter option by part login', () => {
            const result = filterOption(OPTIONS.currentUserOption, 'tony');
            expect(result).toBeDefined();
        });

        it('should filter option by exact login', () => {
            const result = filterOption(OPTIONS.currentUserOption, currentUserLogin);
            expect(result).toBeDefined();
        });

        it('should match current user option when searching "You" with extraSearchTerms', () => {
            const result = filterOption(OPTIONS.currentUserOption, 'you', ['You', 'me']);
            expect(result).toBeDefined();
            expect(result?.accountID).toBe(currentUserAccountID);
        });

        it('should match current user option when searching "me" with extraSearchTerms', () => {
            const result = filterOption(OPTIONS.currentUserOption, 'me', ['You', 'me']);
            expect(result).toBeDefined();
            expect(result?.accountID).toBe(currentUserAccountID);
        });

        it('should not match current user option when searching unrelated term even with extraSearchTerms', () => {
            const result = filterOption(OPTIONS.currentUserOption, 'non-matching-string', ['You', 'me']);
            expect(result).toBeNull();
        });
    });

    describe('filterPersonalDetailsByLogins', () => {
        it('should keep only the personal details whose login is in the given set', () => {
            const result = filterPersonalDetailsByLogins(PERSONAL_DETAILS, new Set(['tonystark@expensify.com', 'thor@expensify.com']));

            expect(Object.keys(result)).toEqual(['2', '6']);
            expect(result['2']?.login).toBe('tonystark@expensify.com');
            expect(result['6']?.login).toBe('thor@expensify.com');
        });

        it('should return an empty list when no login matches', () => {
            expect(filterPersonalDetailsByLogins(PERSONAL_DETAILS, new Set(['nobody@expensify.com']))).toEqual({});
            expect(filterPersonalDetailsByLogins(PERSONAL_DETAILS, new Set())).toEqual({});
        });

        it('should drop personal details without a login and handle missing personal details', () => {
            const personalDetails = {
                '1': {accountID: 1, displayName: 'No Login'},
                '2': {accountID: 2, displayName: 'Iron Man', login: 'tonystark@expensify.com'},
            };

            expect(filterPersonalDetailsByLogins(personalDetails, new Set(['tonystark@expensify.com']))).toEqual({'2': personalDetails['2']});
            expect(filterPersonalDetailsByLogins(undefined, new Set(['tonystark@expensify.com']))).toEqual({});
        });
    });

    describe('getCommaSeparatedOptions', () => {
        const config = {countryCode: 1, formatPhoneNumber, loginList: undefined, shouldAcceptName: true};

        it('should return one option per name, ignoring spaces, empty entries and repeated names', () => {
            // Given a pasted list with extra spaces, empty entries and the same name written twice
            const searchValue = ' Ann ,, bob, ANN,';

            // When the list is split into options
            const results = getCommaSeparatedOptions(OPTIONS.options, {...config, searchValue});

            // Then each name is offered once and as it was first written, because every option becomes one attendee of the expense
            expect(results.map((option) => option.text)).toEqual(['Ann', 'bob']);
        });

        it('should return the contact for a name that is exactly their display name or login', () => {
            // Given a list with a contact's display name, the same contact's login and a name nobody has
            const searchValue = 'mister fantastic, reedrichards@expensify.com, Zed';

            // When the list is split into options
            const results = getCommaSeparatedOptions(OPTIONS.options, {...config, searchValue});

            // Then the contact is offered once with their real account, and the unknown name becomes a new option
            expect(results.map((option) => option.text)).toEqual(['Mister Fantastic', 'Zed']);
            expect(results.at(0)?.isOptimisticPersonalDetail).toBe(false);
            expect(results.at(1)?.isOptimisticPersonalDetail).toBe(true);
        });
    });

    describe('getFilteredRecentAttendees', () => {
        it.each([true, false])('deduplicates legacy and modern guests and excludes either selected shape (legacy selected: %p)', (isLegacySelected) => {
            // Given a legacy name stored as email and its modern guest equivalent
            const legacy: Attendee = {displayName: 'Jordan  Kim', email: 'jordan kim', avatarUrl: ''};
            const modern: Attendee = {displayName: 'jordan kim', email: '', avatarUrl: ''};
            const selected = isLegacySelected ? legacy : modern;
            const recent = isLegacySelected ? modern : legacy;

            // When building recents, excluding a selected guest, and searching the restored suggestions
            const recents = getFilteredRecentAttendees([], [legacy, modern], '');
            const excluded = getFilteredRecentAttendees([selected], [recent], '');
            const options = getValidOptions([], currentUserLogin, formatPhoneNumber, 1, undefined, {
                recentAttendees: recents,
                searchString: 'Jordan Kim',
                includeUserToInvite: true,
                shouldAcceptName: true,
            });

            // Then the preserved display name yields one External option rather than a second typed guest
            expect(recents).toEqual(['Jordan Kim']);
            expect(excluded).toEqual([]);
            expect(options.userToInvite).toBeNull();
            expect(options.recentOptions).toEqual([expect.objectContaining({isNameOnlyAttendee: true, alternateText: '', text: 'Jordan Kim'})]);
        });

        it.each(['member@example.com', '+16505550100', '+16505550100@expensify.sms'])('does not hide a legacy guest when the same-name contact %s is selected', (email) => {
            // Given a member or phone contact and a legacy guest sharing its display name
            const contact: Attendee = {email, displayName: 'Jordan Kim', avatarUrl: ''};
            const legacy: Attendee = {email: 'jordan kim', displayName: 'Jordan Kim', avatarUrl: ''};

            // When filtering recents before and after selecting the contact
            const recents = getFilteredRecentAttendees([], [contact, legacy], '');
            const withContact = getFilteredRecentAttendees([contact], [contact, legacy], '');

            // Then contact logins are preserved and only the selected contact is excluded
            expect(recents).toEqual([email, 'Jordan Kim']);
            expect(withContact).toEqual(['Jordan Kim']);
        });

        it.each([
            ['Jordan  Kim', 'jordan kim'],
            ['Jordan Kim', 'jordan\t kim'],
        ])('deduplicates and excludes whitespace variants "%s" and "%s"', (recentName, selectedName) => {
            // Given equivalent recent guests with different spacing and capitalization
            const recents: Attendee[] = [
                {displayName: recentName, avatarUrl: '', email: ''},
                {displayName: selectedName, avatarUrl: ''},
            ];

            // When suggesting guests before and after selecting an equivalent name
            const suggestions = getFilteredRecentAttendees([], recents, '');
            const afterSelection = getFilteredRecentAttendees([{displayName: selectedName, avatarUrl: ''}], recents, '');

            // Then only one normalized option is offered, and selection excludes all equivalent recent guests
            expect(suggestions).toEqual(['Jordan Kim']);
            expect(afterSelection).toEqual([]);
        });

        it('keeps a same-name external guest when a contact is selected, and excludes only selected guests', () => {
            // Given a selected contact and two recent guests, one sharing the contact's name
            const member: Attendee = {email: 'member@example.com', displayName: 'Jordan Kim', avatarUrl: ''};
            const guest: Attendee = {displayName: 'Jordan Kim', avatarUrl: ''};
            const otherGuest: Attendee = {displayName: 'Other Guest', avatarUrl: ''};

            // When recent attendees are filtered before and after selecting the guest
            const withMember = getFilteredRecentAttendees([member], [guest, otherGuest], '');
            const withBoth = getFilteredRecentAttendees([member, {...guest, displayName: 'jordan kim'}], [guest, otherGuest], '');

            // Then member selection does not hide the guest, while selecting that guest does
            expect(withMember).toEqual(['Jordan Kim', 'Other Guest']);
            expect(withBoth).toEqual(['Other Guest']);
        });

        it('should deduplicate recent attendees by email', () => {
            const attendees: Attendee[] = [];
            const recentAttendees: Attendee[] = [
                {email: 'user1@example.com', displayName: 'User One', avatarUrl: ''},
                {email: 'user1@example.com', displayName: 'User One Duplicate', avatarUrl: ''}, // Duplicate by email
                {email: 'user2@example.com', displayName: 'User Two', avatarUrl: ''},
            ];

            const result = getFilteredRecentAttendees(attendees, recentAttendees, currentUserLogin);

            // Should deduplicate by email - user1@example.com should only appear once
            const user1Count = result.filter((login) => login === 'user1@example.com').length;
            expect(user1Count).toBe(1);
        });

        it('should deduplicate name-only attendees by displayName', () => {
            const attendees: Attendee[] = [];
            const recentAttendees: Attendee[] = [
                {email: '', displayName: 'Name Only', avatarUrl: ''},
                {email: '', displayName: 'Name Only', avatarUrl: ''}, // Duplicate by displayName (name-only attendee)
                {email: '', displayName: 'Another Name', avatarUrl: ''},
            ];

            const result = getFilteredRecentAttendees(attendees, recentAttendees, currentUserLogin);

            // Should deduplicate by displayName - Name Only should only appear once
            const nameOnlyCount = result.filter((login) => login === 'Name Only').length;
            expect(nameOnlyCount).toBe(1);
        });

        it('should use displayName as login for name-only attendees', () => {
            const attendees: Attendee[] = [];
            const recentAttendees: Attendee[] = [{email: '', displayName: 'John Smith', avatarUrl: ''}];

            const result = getFilteredRecentAttendees(attendees, recentAttendees, currentUserLogin);

            expect(result).toContain('John Smith');
        });

        it('should preserve displayName for recent attendees with undefined email', () => {
            const attendees: Attendee[] = [];
            const recentAttendees: Attendee[] = [{displayName: 'Login Only User', avatarUrl: ''}];

            const result = getFilteredRecentAttendees(attendees, recentAttendees, currentUserLogin);

            expect(result).toContain('Login Only User');
        });

        it('should exclude attendees that are already selected', () => {
            const attendees: Attendee[] = [{email: 'user1@example.com', displayName: 'User One', avatarUrl: ''}];
            const recentAttendees: Attendee[] = [
                {email: 'user1@example.com', displayName: 'User One', avatarUrl: ''},
                {email: 'user2@example.com', displayName: 'User Two', avatarUrl: ''},
            ];

            const result = getFilteredRecentAttendees(attendees, recentAttendees, currentUserLogin);

            expect(result).not.toContain('user1@example.com');
            expect(result).toContain('user2@example.com');
        });

        it('should include the current user when not already present', () => {
            const attendees: Attendee[] = [];
            const recentAttendees: Attendee[] = [{email: 'user2@example.com', displayName: 'User Two', avatarUrl: ''}];

            const result = getFilteredRecentAttendees(attendees, recentAttendees, currentUserLogin);

            expect(result).toContain(currentUserLogin);
        });
    });
});
