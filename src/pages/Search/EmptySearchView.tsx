import BookTravelButton from '@components/BookTravelButton';
import GenericEmptyStateComponent from '@components/EmptyStateComponent/GenericEmptyStateComponent';
import type {EmptyStateButton, HeaderMedia} from '@components/EmptyStateComponent/types';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import {useRegisterSearchScrollView, useSearchListScrollLockStyle} from '@components/Search/SearchListScrollLockContext';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
import type {SearchQueryJSON} from '@components/Search/types';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useCreateReport from '@hooks/useCreateReport';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentTimezone from '@hooks/useCurrentTimezone';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import useSearchTypeMenuSections from '@hooks/useSearchTypeMenuSections';
import useThemeStyles from '@hooks/useThemeStyles';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {createNewReport} from '@libs/actions/Report';
import {startTestDrive} from '@libs/actions/Tour';
import DateUtils from '@libs/DateUtils';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {canSendInvoice, isWorkspaceProvisionedForTravel} from '@libs/PolicyUtils';
import {generateReportID} from '@libs/ReportUtils';
import {TODO_SEARCH_KEYS} from '@libs/SearchKeyUtils';
import {getAllPolicyValues, getFilterFromQuery, isDefaultExpenseReportsQuery, isDefaultExpensesQuery, isSearchBeforeViolationsSnapshotStarted} from '@libs/SearchQueryUtils';
import {omitAccountingWorkflowsMenuItems} from '@libs/SearchUIUtils';
import type {SearchTypeMenuSection} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {PersonalDetails, Policy, Report, Transaction} from '@src/types/onyx';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {ImageStyle, NativeScrollEvent, NativeSyntheticEvent, StyleProp, TextStyle, ViewStyle} from 'react-native';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import React from 'react';
import {Linking, View} from 'react-native';
import Onyx from 'react-native-onyx';
import Animated from 'react-native-reanimated';

import SearchResetFiltersButton from './SearchResetFiltersButton';
import useSearchEmptyStateIllustration from './useSearchEmptyStateIllustration';

type EmptySearchViewProps = {
    similarSearchHash: number;
    type: SearchDataTypes;
    hasResults: boolean;
    queryJSON?: SearchQueryJSON;
    violationSnapshotStartedAt?: string;
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    contentContainerStyle?: StyleProp<ViewStyle>;

    /** Whether the Search screen is focused. While hidden, the tab ignores draft writes. */
    isScreenFocused?: boolean;
};

type EmptySearchViewContentProps = EmptySearchViewProps & {
    currentUserPersonalDetails: PersonalDetails;
    typeMenuSections: SearchTypeMenuSection[];
    allPolicies: OnyxCollection<Policy>;
    activePolicy: OnyxEntry<Policy>;
    hasSeenTour: boolean;
    createReport: ReturnType<typeof useCreateReport>;
};

type EmptySearchViewItem = {
    headerMedia: HeaderMedia;
    title: string;
    subtitle?: string;
    subtitleText?: React.ReactNode;
    headerContentStyles: Array<Pick<ViewStyle, 'width' | 'height'>>;
    buttons?: EmptyStateButton[];
    titleStyles?: TextStyle;
    children?: React.ReactNode;
};

function EmptySearchView({similarSearchHash, type, hasResults, queryJSON, violationSnapshotStartedAt, onScroll, contentContainerStyle, isScreenFocused = true}: EmptySearchViewProps) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const typeMenuSections = useSearchTypeMenuSections(isScreenFocused);

    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);

    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);

    const [hasSeenTour = false] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {
        selector: hasSeenTourSelector,
    });

    const {isBetaEnabled} = usePermissions();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    // A new report has no expenses yet, so it can't have violations.
    const hasViolations = false;
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const handleCreateWorkspaceReport = (policy: OnyxEntry<Policy>, shouldDismissEmptyReportsConfirmation?: boolean) => {
        if (!policy?.id) {
            return;
        }

        const {reportID: createdReportID} = createNewReport({
            ownerPersonalDetails: currentUserPersonalDetails,
            hasViolations,
            isASAPSubmitBetaEnabled,
            policy,
            isTrackIntentUser,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            shouldDismissEmptyReportsConfirmation,
        });
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            Navigation.navigate(
                ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({
                    reportID: createdReportID,
                    backTo: Navigation.getActiveRoute(),
                }),
            );
        });
    };

    // Keep this above SearchScopeProvider. The lint disable in useCreateReport is only valid while none of its callers are inside a Search scope.
    const createReport = useCreateReport({
        onCreateReport: handleCreateWorkspaceReport,
    });

    return (
        <SearchScopeProvider>
            <EmptySearchViewContent
                similarSearchHash={similarSearchHash}
                type={type}
                hasResults={hasResults}
                currentUserPersonalDetails={currentUserPersonalDetails}
                typeMenuSections={typeMenuSections}
                allPolicies={allPolicies}
                activePolicy={activePolicy}
                hasSeenTour={hasSeenTour}
                createReport={createReport}
                queryJSON={queryJSON}
                violationSnapshotStartedAt={violationSnapshotStartedAt}
                onScroll={onScroll}
                contentContainerStyle={contentContainerStyle}
            />
        </SearchScopeProvider>
    );
}

const hasTransactionsSelector = (transactions: OnyxCollection<Transaction>) =>
    Object.values(transactions ?? {}).some((transaction) => transaction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

const hasExpenseReportsSelector = (reports: OnyxCollection<Report>) =>
    Object.values(reports ?? {}).some((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

function EmptySearchViewContent({
    similarSearchHash,
    type,
    hasResults,
    currentUserPersonalDetails,
    typeMenuSections,
    allPolicies,
    activePolicy,
    hasSeenTour,
    createReport,
    queryJSON,
    violationSnapshotStartedAt,
    onScroll,
    contentContainerStyle,
}: EmptySearchViewContentProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const {translate, dateFnsLocale} = useLocalize();
    const timezone = useCurrentTimezone();
    const styles = useThemeStyles();
    const isInLandscapeMode = useIsInLandscapeMode();
    const tabRootScrollProps = useTabRootScrollProps([styles.flexGrow1, styles.flexShrink0, contentContainerStyle], {fillsVisibleArea: true});
    const scrollLockStyle = useSearchListScrollLockStyle();
    const scrollViewRef = useRegisterSearchScrollView();

    const illustrations = useMemoizedLazyIllustrations(['EmptyStateTravel']);
    const {isBetaEnabled} = usePermissions();
    // With the travelApproval beta, Book a trip shows once the workspace is set up in Spotnana, like the other Book travel entry points.
    // Without the beta, it keeps showing whenever the Travel switch is on.
    const shouldShowBookTrip = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL) ? isWorkspaceProvisionedForTravel(activePolicy?.travelSettings) : !!activePolicy?.isTravelEnabled;
    const [hasTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {
        selector: hasTransactionsSelector,
    });
    const [hasExpenseReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: hasExpenseReportsSelector,
    });

    const filteredPolicyID = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
    let isFilteredWorkspaceAccessible = true;
    if (filteredPolicyID.value) {
        const policyIDToCheck = getAllPolicyValues(filteredPolicyID, ONYXKEYS.COLLECTION.POLICY, allPolicies).at(0)?.id;
        const filteredPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyIDToCheck}`];
        isFilteredWorkspaceAccessible = !!filteredPolicy;
    }

    // Read the drafts on press, since a subscription would re-render this hidden tab when Create expense writes its draft.
    const startMoneyRequestWithCurrentDrafts = async (iouType: typeof CONST.IOU.TYPE.CREATE | typeof CONST.IOU.TYPE.INVOICE) => {
        const drafts = await Onyx.get(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT);
        startMoneyRequest(iouType, generateReportID(), validTransactionDraftIDsSelector(drafts));
    };

    const handleCreateMoneyRequest = (iouType: typeof CONST.IOU.TYPE.CREATE | typeof CONST.IOU.TYPE.INVOICE) => {
        interceptAnonymousUser(() => {
            startMoneyRequestWithCurrentDrafts(iouType);
        }, session);
    };

    // Without both betas the Missing receipt query opens as plain Expenses, so its empty state copy must not match it
    const areAccountingWorkflowsEnabled = isBetaEnabled(CONST.BETAS.FLAT_NAV) && isBetaEnabled(CONST.BETAS.ACCOUNTING_WORKFLOWS);
    const availableTypeMenuSections = areAccountingWorkflowsEnabled ? typeMenuSections : omitAccountingWorkflowsMenuItems(typeMenuSections);
    const typeMenuItems = availableTypeMenuSections.flatMap((section) => section.menuItems);

    // Default 'Folder' illustration styles
    const defaultViewItemHeader = useSearchEmptyStateIllustration();

    const getEmptyResultsContent = (): EmptySearchViewItem => ({
        ...defaultViewItemHeader.folder,
        title: translate('search.searchResults.emptyResults.title'),
        subtitle: translate('search.searchResults.emptyResults.subtitle'),
        children: <SearchResetFiltersButton />,
    });

    const startTestDriveAction = () => {
        startTestDrive();
    };

    let content: EmptySearchViewItem | undefined;

    if (queryJSON && violationSnapshotStartedAt && isSearchBeforeViolationsSnapshotStarted(queryJSON, violationSnapshotStartedAt)) {
        content = {
            ...defaultViewItemHeader.folder,
            title: translate('search.searchResults.emptyStatementsResults.title'),
            subtitle: translate(
                'search.searchResults.emptyViolationSnapshotResults.subtitle',
                DateUtils.formatViolationSnapshotStartedAtDate(violationSnapshotStartedAt, timezone, dateFnsLocale),
            ),
        };
    }

    // Begin by going through all of our searches, and returning their empty state
    // if it exists. Use fireworks for celebratory items (To-do, Unapproved Cash), folder for everything else.
    if (!content) {
        for (const menuItem of typeMenuItems) {
            const isMenuItemSearch = menuItem.emptyState?.shouldMatchFilterValues
                ? menuItem.recentSearchHash === queryJSON?.recentSearchHash
                : menuItem.similarSearchHash === similarSearchHash;
            if (isMenuItemSearch && menuItem.emptyState) {
                const useFireworks = TODO_SEARCH_KEYS.has(menuItem.key) || menuItem.key === CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH;
                content = {
                    ...(useFireworks ? defaultViewItemHeader.fireworks : defaultViewItemHeader.folder),
                    title: translate(menuItem.emptyState.title),
                    subtitle: translate(menuItem.emptyState.subtitle),
                    buttons: menuItem.emptyState.buttons?.map((button) => ({
                        ...button,
                        buttonText: translate(button.buttonText),
                    })),
                    children: menuItem.emptyState.shouldShowResetFilters ? <SearchResetFiltersButton /> : undefined,
                };
                break;
            }
        }
    }

    // If we didn't match a specific search hash, show a specific message based on the type of the data
    if (!content) {
        switch (type) {
            case CONST.SEARCH.DATA_TYPES.TRIP:
                content = {
                    headerMedia: illustrations.EmptyStateTravel,
                    headerContentStyles: [styles.tripEmptyStateIllustration],
                    title: translate('travel.title'),
                    subtitleText: (
                        <Text style={[styles.textAlignCenter, styles.textSupporting, styles.textNormal]}>
                            {translate('travel.subtitle')}{' '}
                            <TextLink
                                sentryLabel={CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE_BOOK_TRAVEL_DEMO_LINK}
                                onPress={() => {
                                    Linking.openURL(CONST.BOOK_TRAVEL_DEMO_URL);
                                }}
                            >
                                {translate('travel.bookADemo')}
                            </TextLink>
                            {translate('travel.toLearnMore')}
                        </Text>
                    ),
                    children: shouldShowBookTrip ? (
                        <View style={[styles.mt6, styles.alignSelfCenter]}>
                            <SearchScopeProvider isOnSearch={false}>
                                <BookTravelButton
                                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE.BOOK_TRAVEL}
                                    text={translate('search.searchResults.emptyTripResults.buttonText')}
                                    activePolicyID={activePolicy?.id}
                                />
                            </SearchScopeProvider>
                        </View>
                    ) : undefined,
                };
                break;
            case CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT:
                if (!isFilteredWorkspaceAccessible) {
                    content = getEmptyResultsContent();
                } else if (hasResults && (!queryJSON || !isDefaultExpenseReportsQuery(queryJSON) || hasExpenseReports)) {
                    content = getEmptyResultsContent();
                } else if (!hasResults || !hasExpenseReports) {
                    content = {
                        ...defaultViewItemHeader.folder,
                        title: translate('search.searchResults.emptyReportResults.title'),
                        subtitle: translate(hasSeenTour ? 'search.searchResults.emptyReportResults.subtitleWithOnlyCreateButton' : 'search.searchResults.emptyReportResults.subtitle'),
                        buttons: [
                            ...(!hasSeenTour
                                ? [
                                      {
                                          buttonText: translate('emptySearchView.takeATestDrive'),
                                          sentryLabel: CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE.TAKE_TEST_DRIVE,
                                          buttonAction: startTestDriveAction,
                                      },
                                  ]
                                : []),
                            {
                                buttonText: translate('quickAction.createReport'),
                                sentryLabel: CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE.CREATE_REPORT,
                                buttonAction: () => createReport(),
                                buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                            },
                        ],
                    };
                }
            // eslint-disable-next-line no-fallthrough
            case CONST.SEARCH.DATA_TYPES.EXPENSE:
                if (!content) {
                    if (!isFilteredWorkspaceAccessible) {
                        content = getEmptyResultsContent();
                    } else if (hasResults && (!queryJSON || !isDefaultExpensesQuery(queryJSON) || hasTransactions)) {
                        content = getEmptyResultsContent();
                    } else if (!hasResults || !hasTransactions) {
                        content = {
                            ...defaultViewItemHeader.expenses,
                            title: translate('search.searchResults.emptyExpenseResults.title'),
                            subtitle: translate(hasSeenTour ? 'search.searchResults.emptyExpenseResults.subtitleWithOnlyCreateButton' : 'search.searchResults.emptyExpenseResults.subtitle'),
                            buttons: [
                                ...(!hasSeenTour
                                    ? [
                                          {
                                              buttonText: translate('emptySearchView.takeATestDrive'),
                                              sentryLabel: CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE.TAKE_TEST_DRIVE,
                                              buttonAction: startTestDriveAction,
                                          },
                                      ]
                                    : []),
                                {
                                    buttonText: translate('iou.createExpense'),
                                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE.CREATE_EXPENSE,
                                    buttonAction: () => handleCreateMoneyRequest(CONST.IOU.TYPE.CREATE),
                                    buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                                },
                            ],
                        };
                    }
                }
                break;
            // We want to display the default nothing to show message if there is any filter applied.
            case CONST.SEARCH.DATA_TYPES.INVOICE: {
                const userCanSendInvoice = canSendInvoice(allPolicies, currentUserPersonalDetails.login);
                let subtitleKey: TranslationPaths = 'search.searchResults.emptyInvoiceResults.subtitle';
                if (!userCanSendInvoice && hasSeenTour) {
                    subtitleKey = 'search.searchResults.emptyInvoiceResults.subtitleCannotSend';
                } else if (!userCanSendInvoice) {
                    subtitleKey = 'search.searchResults.emptyInvoiceResults.subtitleCannotSendWithTestDrive';
                } else if (hasSeenTour) {
                    subtitleKey = 'search.searchResults.emptyInvoiceResults.subtitleWithOnlyCreateButton';
                }
                if (!content && !hasResults) {
                    content = {
                        ...defaultViewItemHeader.folder,
                        title: translate('search.searchResults.emptyInvoiceResults.title'),
                        subtitle: translate(subtitleKey),
                        buttons: [
                            ...(!hasSeenTour
                                ? [
                                      {
                                          buttonText: translate('emptySearchView.takeATestDrive'),
                                          sentryLabel: CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE.TAKE_TEST_DRIVE,
                                          buttonAction: startTestDriveAction,
                                      },
                                  ]
                                : []),
                            ...(userCanSendInvoice
                                ? [
                                      {
                                          buttonText: translate('workspace.invoices.sendInvoice'),
                                          sentryLabel: CONST.SENTRY_LABEL.SEARCH.EMPTY_STATE.SEND_INVOICE,
                                          buttonAction: () => handleCreateMoneyRequest(CONST.IOU.TYPE.INVOICE),
                                          buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                                      },
                                  ]
                                : []),
                        ],
                    };
                }
                break;
            }
            case CONST.SEARCH.DATA_TYPES.CHAT:
            default:
                if (!content) {
                    content = getEmptyResultsContent();
                }
                break;
        }
    }

    // Fallback to default content if somehow not set (should never happen in practice)
    if (!content) {
        content = getEmptyResultsContent();
    }

    return (
        <Animated.ScrollView
            ref={scrollViewRef}
            showsVerticalScrollIndicator={false}
            style={scrollLockStyle}
            {...tabRootScrollProps}
            scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
            onScroll={onScroll}
        >
            <GenericEmptyStateComponent
                headerMedia={content.headerMedia}
                headerStyles={styles.emptyStateCardIllustrationContainer}
                minModalHeight={isInLandscapeMode ? 0 : undefined}
                title={content.title}
                titleStyles={content.titleStyles}
                subtitle={content.subtitle}
                subtitleText={content.subtitleText}
                buttons={content.buttons}
                headerContentStyles={[styles.h100, styles.w100, ...content.headerContentStyles] as Array<ViewStyle & ImageStyle>}
            >
                {content.children}
            </GenericEmptyStateComponent>
        </Animated.ScrollView>
    );
}

export type {EmptySearchViewItem};
export default EmptySearchView;
