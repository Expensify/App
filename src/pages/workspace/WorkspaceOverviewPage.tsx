import AttachmentPicker from '@components/AttachmentPicker';
import WorkspaceAvatar from '@components/Avatar/WorkspaceAvatar';
import AvatarWithImagePicker from '@components/AvatarWithImagePicker';
import Badge from '@components/Badge';
import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import MentionReportContext from '@components/HTMLEngineProvider/HTMLRenderers/MentionReportRenderer/MentionReportContext';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PDFThumbnail from '@components/PDFThumbnail';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import Section from '@components/Section';
import Text from '@components/Text';
import ThreeDotsMenu from '@components/ThreeDotsMenu';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultFundID from '@hooks/useDefaultFundID';
import useIsApproverOfOutstandingPolicyReports from '@hooks/useIsApproverOfOutstandingPolicyReports';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useShouldBlockCurrencyChange from '@hooks/useShouldBlockCurrencyChange';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';

import {close} from '@libs/actions/Modal';
import {clearOfficeLocationErrors, updateOfficeLocation} from '@libs/actions/Policy/DistanceRate';
import {clearInviteDraft, clearWorkspaceOwnerChangeFlow} from '@libs/actions/Policy/Member';
import {
    clearAvatarErrors,
    clearPolicyErrorField,
    deletePolicyRulesDocument,
    deleteWorkspaceAvatar,
    leaveWorkspace,
    openPolicyProfilePage,
    setIsComingFromGlobalReimbursementsFlow,
    updatePolicyRulesDocument,
    updateWorkspaceAvatar,
} from '@libs/actions/Policy/Policy';
import {getPolicyBankAccountCurrency} from '@libs/BankAccountUtils';
import {getCardSettings} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {
    canEditWorkspaceSettings,
    canUnarchivePolicy,
    getRulesDocumentSourceURL,
    getUserFriendlyWorkspaceType,
    goBackFromInvalidPolicy,
    hasCompanyAddress,
    isArchivedPolicy,
    isPendingDeletePolicy,
    isPolicyOwner,
} from '@libs/PolicyUtils';
import {formatAddressToString} from '@libs/ReportActionsUtils';
import shouldRenderTransferOwnerButton from '@libs/shouldRenderTransferOwnerButton';
import StringUtils from '@libs/StringUtils';
import {getWorkspaceTimezone} from '@libs/SubmissionScheduleUtils';
import {getLeaveWorkspaceConfirmationPrompt} from '@libs/WorkspacesSettingsUtils';

import variables from '@styles/variables';

import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {canDowngradeSelector} from '@src/selectors/Account';
import {displayNameSelector} from '@src/selectors/PersonalDetails';
import {createOwnedPaidPoliciesCountsSelector} from '@src/selectors/Policy';
import type {FileObject} from '@src/types/utils/Attachment';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ValueOf} from 'type-fest';

import {useFocusEffect, useIsFocused} from '@react-navigation/native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {WithPolicyProps} from './withPolicy';

import ArchiveWorkspaceFlow from './archiveWorkspace/ArchiveWorkspaceFlow';
import UnarchiveWorkspaceFlow from './archiveWorkspace/UnarchiveWorkspaceFlow';
import DeleteWorkspaceFlow from './deleteWorkspace/DeleteWorkspaceFlow';
import withPolicy from './withPolicy';
import WorkspacePageWithSections from './WorkspacePageWithSections';

type WorkspaceOverviewPageProps = WithPolicyProps & PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.PROFILE>;

const rulesDocumentThumbnailStyle = {maxWidth: variables.rulesDocumentThumbnailMaxWidth, height: variables.rulesDocumentThumbnailHeight};
const rulesDocumentMenuPositionStyle = {top: variables.spacing2, right: variables.spacing2};

function WorkspaceOverviewPage({policyDraft, policy: policyProp, route}: WorkspaceOverviewPageProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {cardPadding, pageGutter} = useLayoutSpacing();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {getCurrencySymbol} = useCurrencyListActions();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['ArrowCircleClockwise', 'Box', 'Exit', 'ImageCropSquareMask', 'Plus', 'QrCode', 'Transfer', 'Trashcan', 'Upload', 'UserPlus']);
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const {isBetaEnabled} = usePermissions();
    const canArchivePolicies = isBetaEnabled(CONST.BETAS.ARCHIVE_POLICIES);

    const backTo = route.params.backTo;
    const routePolicyID = route.params.policyID;
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);
    const {showConfirmModal} = useConfirmModal();
    const [isDeleteWorkspaceFlowVisible, setIsDeleteWorkspaceFlowVisible] = useState(false);
    const [isArchiveWorkspaceFlowVisible, setIsArchiveWorkspaceFlowVisible] = useState(false);
    const [isUnarchiveWorkspaceFlowVisible, setIsUnarchiveWorkspaceFlowVisible] = useState(false);

    // Primitive-valued subscriptions configuring the Delete menu item (popover behavior and the loading spinner)
    // before a deletion starts. The deletion itself is handled by DeleteWorkspaceFlow, mounted on demand below.
    const [canDowngrade] = useOnyx(ONYXKEYS.ACCOUNT, {selector: canDowngradeSelector});
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [isLoadingBill] = useOnyx(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE);
    const [ownedPaidPoliciesCounts] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createOwnedPaidPoliciesCountsSelector(currentUserPersonalDetails.accountID)});
    // Archiving doesn't change the subscription or bill the user, so the final bill is only calculated when deleting.
    const shouldCalculateBillNewDot = !canArchivePolicies && !!canDowngrade && ownedPaidPoliciesCounts?.total === 1;
    const isLoadingDeleteBill = !canArchivePolicies && !!isLoadingBill;
    const wouldBlockDeletion = (amountOwed ?? 0) > 0 && ownedPaidPoliciesCounts?.active === 1;

    // When we create a new workspace, the policy prop will be empty on the first render. Therefore, we have to use policyDraft until policy has been set in Onyx.
    const policy = policyDraft?.id ? policyDraft : policyProp;
    useWorkspaceDocumentTitle(policy?.name, 'workspace.common.profile');
    const policyID = policy?.id;
    const policyDraftID = policyDraft?.id;
    const defaultFundID = useDefaultFundID(policyID);
    const [cardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${defaultFundID}`);
    const settings = getCardSettings(cardSettings);
    const isBankAccountVerified = !!settings?.paymentBankAccountID;
    const shouldBlockCurrencyChange = useShouldBlockCurrencyChange(policyID);

    const isPolicyAdmin = canEditWorkspaceSettings(policy);
    const outputCurrency = policy?.outputCurrency ?? '';
    const currencySymbol = getCurrencySymbol(outputCurrency) ?? '';
    const formattedCurrency = !isEmptyObject(policy) ? `${outputCurrency} - ${currencySymbol}` : '';

    const formattedAddress = !isEmptyObject(policy) && !isEmptyObject(policy.address) ? formatAddressToString(policy.address) : '';

    const onPressCurrency = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_CURRENCY.getRoute(policyID));
    };
    const onPressTimezone = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_TIMEZONE.getRoute(policyID));
    };
    const onPressAddress = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_OVERVIEW_ADDRESS.path));
    };
    const onPressName = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_NAME.getRoute(policyID));
    };
    const onPressDescription = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_DESCRIPTION.getRoute(policyID));
    };
    const onPressClientID = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_CLIENT_ID.getRoute(policyID));
    };
    const onPressShare = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_SHARE.getRoute(policyID));
    };
    const onPressPlanType = () => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_OVERVIEW_PLAN.path));
    };
    const policyName = policy?.name ?? '';
    const policyDescription = policy?.description ?? translate('workspace.common.defaultDescription');
    const policyCurrency = policy?.outputCurrency ?? '';
    const [disabledCurrencyMessageCurrency] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {
        selector: (bankAccountList) => {
            if (!isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY)) {
                return policyCurrency;
            }
            if (!shouldBlockCurrencyChange && isBankAccountVerified) {
                return bankAccountList?.[settings?.paymentBankAccountID ?? CONST.DEFAULT_NUMBER_ID]?.bankCurrency ?? policyCurrency;
            }
            return getPolicyBankAccountCurrency(policy?.achAccount, bankAccountList) ?? policyCurrency;
        },
    });
    const readOnly = !canEditWorkspaceSettings(policy);
    const currencyReadOnly = readOnly || isBankAccountVerified;
    const isCurrencyInteractive = !shouldBlockCurrencyChange && !currencyReadOnly;
    const isOwner = isPolicyOwner(policy, currentUserPersonalDetails.accountID);
    const canUnarchive = canUnarchivePolicy(isArchivedPolicy(policy), policy?.ownerAccountID, currentUserPersonalDetails.accountID, canArchivePolicies);
    const shouldShowAddress = !readOnly || !!formattedAddress;
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const [pendingRulesDocumentFile, setPendingRulesDocumentFile] = useState<FileObject | undefined>();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const isApproverOfOutstandingReports = useIsApproverOfOutstandingPolicyReports(policyID);

    const rulesDocumentSourceURL = getRulesDocumentSourceURL(policy?.rulesDocumentURL, policyID, session?.encryptedAuthToken ?? '');

    const hasRulesDocument = !!policy?.rulesDocumentURL;
    const hasCustomRulesText = !StringUtils.isEmptyString(policy?.customRules ?? '');

    const handleRulesDocumentPicked = (files: FileObject[]) => {
        const file = files.at(0);
        if (!policyID || !file) {
            return;
        }
        setPendingRulesDocumentFile(file);
    };

    const rulesDocumentURL = policy?.rulesDocumentURL;

    const getRulesDocumentMenuItems = (openPicker: (options: {onPicked: (files: FileObject[]) => void}) => void): PopoverMenuItem[] => [
        {
            text: translate('common.replace'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.RULES_DOCUMENT_MENU_REPLACE,
            icon: expensifyIcons.Upload,
            shouldCallAfterModalHide: true,
            onSelected: () => {
                openPicker({
                    onPicked: handleRulesDocumentPicked,
                });
            },
        },
        {
            text: translate('common.remove'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.RULES_DOCUMENT_MENU_REMOVE,
            icon: expensifyIcons.Trashcan,
            onSelected: () => {
                if (!policyID || !rulesDocumentURL) {
                    return;
                }
                deletePolicyRulesDocument(policyID, rulesDocumentURL);
            },
        },
    ];
    const shouldShowExpensePolicySection = isPolicyAdmin || hasRulesDocument || hasCustomRulesText;

    // The primary office is listed first and the rest by name, since the server returns them keyed by random officeIDs
    const officeLocationEntries = Object.entries(policy?.officeLocations ?? {}).sort(
        ([, officeLocation], [, otherOfficeLocation]) =>
            Number(!!otherOfficeLocation.isDefault) - Number(!!officeLocation.isDefault) || localeCompare(officeLocation.name, otherOfficeLocation.name),
    );
    const shouldShowCompanyAddressOffice = hasCompanyAddress(policy);

    // The company address is the workspace's default office while no office is
    const defaultOfficeID = officeLocationEntries.find(([, officeLocation]) => officeLocation.isDefault && officeLocation.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)?.[0];
    const isCompanyAddressPrimary = !defaultOfficeID;

    // Taking the primary flag off the primary office makes the company address the primary one
    const setCompanyAddressAsPrimary = () => {
        showConfirmModal({
            title: translate('common.companyAddress'),
            prompt: translate('workspace.officeLocations.setCompanyAddressAsPrimaryConfirmation'),
            confirmText: translate('workspace.officeLocations.setAsPrimary'),
            cancelText: translate('common.cancel'),
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM || !defaultOfficeID) {
                return;
            }
            updateOfficeLocation(routePolicyID, policy?.officeLocations, defaultOfficeID, {isDefault: false});
        });
    };
    const shouldShowOfficeLocationsSection = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS) && (!readOnly || shouldShowCompanyAddressOffice || officeLocationEntries.length > 0);
    const shouldShowRulesDocumentSubSection = isPolicyAdmin || hasRulesDocument;

    const [ownerDisplayName = ''] = usePersonalDetail(policy?.ownerAccountID, displayNameSelector);

    const isFocused = useIsFocused();
    const isPendingDelete = isPendingDeletePolicy(policy);
    const prevIsPendingDelete = usePrevious(isPendingDelete);

    const mentionReportContextValue = {policyID, currentReportID: undefined, exactlyMatch: true};

    const fetchPolicyData = () => {
        if (policyDraftID || !isFocused) {
            return;
        }
        openPolicyProfilePage(routePolicyID);
    };

    useNetwork({onReconnect: fetchPolicyData});

    // We have the same focus effect in the WorkspaceInitialPage, this way we can get the policy data in narrow
    // as well as in the wide layout when looking at policy settings.
    useFocusEffect(
        useCallback(() => {
            fetchPolicyData();
        }, [fetchPolicyData]),
    );

    const workspaceAvatar = (
        <WorkspaceAvatar
            source={policy?.avatarURL}
            size={CONST.AVATAR_SIZE.XXXX_LARGE}
            name={policyName}
            avatarID={policyID ?? CONST.DEFAULT_NUMBER_ID}
        />
    );

    const dropdownMenuRef = useRef<{setIsMenuVisible: (visible: boolean) => void} | null>(null);

    const handleLeaveWorkspace = () => {
        if (!policy) {
            return;
        }

        leaveWorkspace(currentUserPersonalDetails.accountID, currentUserPersonalDetails.email ?? '', policy);
        goBackFromInvalidPolicy();
    };

    useEffect(() => {
        if (isLoadingBill) {
            return;
        }
        dropdownMenuRef.current?.setIsMenuVisible(false);
    }, [isLoadingBill]);

    const navigateBack = async () => {
        const isComingFromGlobalReimbursementsFlow = await Onyx.get(ONYXKEYS.IS_COMING_FROM_GLOBAL_REIMBURSEMENTS_FLOW);
        if (isComingFromGlobalReimbursementsFlow) {
            setIsComingFromGlobalReimbursementsFlow(false);
            Navigation.goBack();
            return;
        }

        if (backTo) {
            Navigation.goBack(backTo);
            return;
        }

        Navigation.goBack();
    };

    const startChangeOwnershipFlow = () => {
        clearWorkspaceOwnerChangeFlow(policyID);
        Navigation.navigate(
            buildDynamicRoute(
                DYNAMIC_ROUTES.WORKSPACE_OWNER_CHANGE_CHECK.getRoute(policyID, currentUserPersonalDetails.accountID, 'amountOwed' as ValueOf<typeof CONST.POLICY.OWNERSHIP_ERRORS>),
            ),
        );
    };

    const handleLeave = () => {
        const userEmail = session?.email ?? '';
        const prompt = getLeaveWorkspaceConfirmationPrompt(policy, userEmail, ownerDisplayName, translate, isApproverOfOutstandingReports);
        const isReimburser = policy?.achAccount?.reimburser === userEmail;

        if (isReimburser) {
            showConfirmModal({
                title: policyName ? translate('common.leaveWorkspaceTitle', policyName) : translate('common.leaveWorkspace'),
                prompt,
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
                buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
            });
            return;
        }

        showConfirmModal({
            title: policyName ? translate('common.leaveWorkspaceTitle', policyName) : translate('common.leaveWorkspace'),
            prompt,
            confirmText: translate('common.leave'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            handleLeaveWorkspace();
        });
    };

    const handleInvitePress = () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        clearInviteDraft(route.params.policyID);
        Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_INVITE.path));
    };

    const canLeave = !isOwner;
    const secondaryActions: Array<DropdownOption<string>> = [];

    if (readOnly) {
        if (canUnarchive) {
            secondaryActions.push({
                value: 'unarchive',
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_MENU_UNARCHIVE,
                text: translate('workspace.common.unarchive'),
                icon: expensifyIcons.ArrowCircleClockwise,
                // The confirmation modal is handled by UnarchiveWorkspaceFlow, which mounts when this is set.
                onSelected: () => setIsUnarchiveWorkspaceFlowVisible(true),
            });
        }
        if (canLeave) {
            secondaryActions.push({
                value: 'leave',
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_MENU_LEAVE,
                text: translate('common.leave'),
                icon: expensifyIcons.Exit,
                onSelected: () => close(handleLeave),
            });
        }
    } else {
        secondaryActions.push({
            value: 'share',
            text: translate('common.share'),
            icon: expensifyIcons.QrCode,
            onSelected: isAccountLocked ? showLockedAccountModal : onPressShare,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_MENU_SHARE,
        });
        if (isOwner) {
            secondaryActions.push({
                value: canArchivePolicies ? 'archive' : 'delete',
                sentryLabel: canArchivePolicies ? CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_MENU_ARCHIVE : CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_MENU_DELETE,
                text: translate(canArchivePolicies ? 'workspace.common.archive' : 'common.delete'),
                icon: canArchivePolicies ? expensifyIcons.Box : expensifyIcons.Trashcan,
                onSelected: () => {
                    // The confirmation modal is handled by ArchiveWorkspaceFlow, which mounts when this is set.
                    if (canArchivePolicies) {
                        setIsArchiveWorkspaceFlowVisible(true);
                        return;
                    }

                    if (isLoadingBill) {
                        return;
                    }

                    // All the pre-deletion checks and the confirmation modal are handled by DeleteWorkspaceFlow, which mounts when this is set.
                    setIsDeleteWorkspaceFlowVisible(true);
                },
                disabled: isLoadingDeleteBill,
                shouldShowLoadingSpinnerIcon: isLoadingDeleteBill,
                shouldCloseModalOnSelect: !shouldCalculateBillNewDot || wouldBlockDeletion,
            });
        }
        const isCurrentUserAdmin = policy?.employeeList?.[currentUserPersonalDetails?.login ?? '']?.role === CONST.POLICY.ROLE.ADMIN;
        const isCurrentUserOwner = policy?.owner === currentUserPersonalDetails?.login;
        if (isCurrentUserAdmin && !isCurrentUserOwner && shouldRenderTransferOwnerButton(fundList)) {
            secondaryActions.push({
                value: 'transferOwner',
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_MENU_TRANSFER_OWNER,
                text: translate('workspace.people.transferOwner'),
                icon: expensifyIcons.Transfer,
                onSelected: startChangeOwnershipFlow,
            });
        }
        if (canLeave) {
            secondaryActions.push({
                value: 'leave',
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_MENU_LEAVE,
                text: translate('common.leave'),
                icon: expensifyIcons.Exit,
                onSelected: () => close(handleLeave),
            });
        }
    }

    const dropdownMenu = secondaryActions.length > 0 && (
        <ButtonWithDropdownMenu
            ref={dropdownMenuRef}
            onPress={() => {}}
            shouldAlwaysShowDropdownMenu
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.MORE_DROPDOWN}
            customText={translate('common.more')}
            options={secondaryActions}
            isSplitButton={false}
            wrapperStyle={!isPolicyAdmin && shouldDisplayButtonsInSeparateLine ? styles.flexGrow1 : undefined}
        />
    );

    const headerButtons = readOnly ? (
        dropdownMenu || null
    ) : (
        <View style={[styles.flexRow, styles.gap2]}>
            {isPolicyAdmin && (
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.INVITE_BUTTON}
                    onPress={handleInvitePress}
                    size={CONST.BUTTON_SIZE.MEDIUM}
                    innerStyles={[shouldDisplayButtonsInSeparateLine && styles.alignItemsCenter]}
                    style={[shouldDisplayButtonsInSeparateLine && styles.flexGrow1, shouldDisplayButtonsInSeparateLine && styles.mb3]}
                >
                    <Button.Icon src={expensifyIcons.UserPlus} />
                    <Button.Text>{translate('common.invite')}</Button.Text>
                </Button>
            )}
            {dropdownMenu}
        </View>
    );

    const modals = (
        <>
            {isDeleteWorkspaceFlowVisible && !!policyID && (
                <DeleteWorkspaceFlow
                    key={policyID}
                    policyID={policyID}
                    onDismiss={() => setIsDeleteWorkspaceFlowVisible(false)}
                    onDeleteComplete={goBackFromInvalidPolicy}
                />
            )}
            {isArchiveWorkspaceFlowVisible && !!policyID && (
                <ArchiveWorkspaceFlow
                    key={`archive-${policyID}`}
                    policyID={policyID}
                    onDismiss={() => setIsArchiveWorkspaceFlowVisible(false)}
                    onArchiveComplete={goBackFromInvalidPolicy}
                />
            )}
            {isUnarchiveWorkspaceFlowVisible && !!policyID && (
                <UnarchiveWorkspaceFlow
                    key={`unarchive-${policyID}`}
                    policyID={policyID}
                    onDismiss={() => setIsUnarchiveWorkspaceFlowVisible(false)}
                />
            )}
            {!!pendingRulesDocumentFile && (
                <PDFThumbnail
                    style={styles.invisiblePDF}
                    previewSourceURL={pendingRulesDocumentFile.uri ?? ''}
                    onLoadSuccess={() => {
                        if (policyID) {
                            updatePolicyRulesDocument(policyID, pendingRulesDocumentFile, policy?.rulesDocumentURL);
                        }
                        setPendingRulesDocumentFile(undefined);
                    }}
                    onPassword={() => {
                        setPendingRulesDocumentFile(undefined);
                        showConfirmModal({
                            title: translate('attachmentPicker.attachmentError'),
                            prompt: translate('attachmentPicker.protectedPDFNotSupported'),
                            confirmText: translate('common.close'),
                            shouldShowCancelButton: false,
                        });
                    }}
                    onLoadError={() => {
                        setPendingRulesDocumentFile(undefined);
                        showConfirmModal({
                            title: translate('attachmentPicker.attachmentError'),
                            prompt: translate('attachmentPicker.errorWhileSelectingCorruptedAttachment'),
                            confirmText: translate('common.close'),
                            shouldShowCancelButton: false,
                        });
                    }}
                />
            )}
        </>
    );
    return (
        <WorkspacePageWithSections
            headerText={translate('workspace.common.profile')}
            route={route}
            // When we create a new workspaces, the policy prop will not be set on the first render. Therefore, we have to delay rendering until it has been set in Onyx.
            shouldShowLoading={policy === undefined}
            shouldUseScrollView
            shouldShowOfflineIndicatorInWideScreen
            shouldShowNonAdmin
            policyFeature={CONST.POLICY.POLICY_FEATURE.OVERVIEW}
            shouldShowNotFoundPage={policy === undefined}
            onBackButtonPress={navigateBack}
            addBottomSafeAreaPadding
            headerContent={!shouldDisplayButtonsInSeparateLine && headerButtons}
            modals={modals}
        >
            <View style={[styles.flex1, styles.mt3, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                {shouldDisplayButtonsInSeparateLine && <View style={[pageGutter, styles.pb5]}>{headerButtons}</View>}
                <Section
                    isCentralPane
                    title=""
                >
                    <AvatarWithImagePicker
                        onViewPhotoPress={() => {
                            if (!policyID) {
                                return;
                            }
                            Navigation.navigate(ROUTES.WORKSPACE_AVATAR.getRoute(policyID));
                        }}
                        source={policy?.avatarURL ?? ''}
                        avatar={workspaceAvatar}
                        avatarStyle={styles.alignSelfStart}
                        enablePreview
                        style={[(policy?.errorFields?.avatarURL ?? shouldUseNarrowLayout) ? styles.mb1 : styles.mb3, styles.alignItemsStart, styles.sectionMenuItemTopDescription]}
                        editIconStyle={styles.smallEditIconWorkspace}
                        isUsingDefaultAvatar={!policy?.avatarURL}
                        onImageSelected={(file) => {
                            if (!policyID) {
                                return;
                            }
                            updateWorkspaceAvatar(policyID, policy.avatarURL, file);
                        }}
                        onImageRemoved={() => {
                            if (!policyID || !policy.avatarURL) {
                                return;
                            }
                            deleteWorkspaceAvatar(policyID, policy.avatarURL, policy.originalFileName);
                        }}
                        editorMaskImage={expensifyIcons.ImageCropSquareMask}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.AVATAR}
                        pendingAction={policy?.pendingFields?.avatarURL}
                        errors={policy?.errorFields?.avatarURL}
                        onErrorClose={() => {
                            if (!policyID) {
                                return;
                            }
                            clearAvatarErrors(policyID);
                        }}
                        disabled={readOnly}
                        disabledStyle={styles.cursorDefault}
                        errorRowStyles={styles.mt3}
                    />
                    <OfflineWithFeedback pendingAction={policy?.pendingFields?.name}>
                        <MenuItem.Root
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.NAME}
                            style={[styles.sectionMenuItemTopDescription, shouldUseNarrowLayout && styles.mt3]}
                            onPress={readOnly ? undefined : callIfAuthenticated(onPressName, session)}
                            linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_OVERVIEW_NAME.getRoute(routePolicyID), session)}
                        >
                            <MenuItem.Row>
                                <MenuItem.Content>
                                    <MenuItem.FieldName>{translate('workspace.common.workspaceName')}</MenuItem.FieldName>
                                    <MenuItem.FieldValue
                                        style={[styles.workspaceTitleStyle, styles.breakWord]}
                                        numberOfLines={0}
                                        accessibilityRole={CONST.ROLE.HEADER}
                                    >
                                        {policyName}
                                    </MenuItem.FieldValue>
                                </MenuItem.Content>
                                {!readOnly && (
                                    <MenuItem.Trailing>
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                )}
                            </MenuItem.Row>
                        </MenuItem.Root>
                    </OfflineWithFeedback>
                    {(!StringUtils.isEmptyString(policy?.description ?? '') || !readOnly || (prevIsPendingDelete && !isPendingDelete)) && (
                        <OfflineWithFeedback
                            pendingAction={policy?.pendingFields?.description}
                            errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.DESCRIPTION)}
                            onClose={() => {
                                if (!policyID) {
                                    return;
                                }
                                clearPolicyErrorField(policyID, CONST.POLICY.COLLECTION_KEYS.DESCRIPTION);
                            }}
                        >
                            <MentionReportContext.Provider value={mentionReportContextValue}>
                                <MenuItemSectionRoot
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.DESCRIPTION}
                                    onPress={readOnly ? undefined : callIfAuthenticated(onPressDescription, session)}
                                >
                                    <MenuItem.Row>
                                        <MenuItemField.Content name={translate('workspace.editor.descriptionInputLabel')}>
                                            {!!policyDescription && <MenuItem.FieldValueHTML>{policyDescription}</MenuItem.FieldValueHTML>}
                                        </MenuItemField.Content>
                                        {!readOnly && (
                                            <MenuItem.Trailing>
                                                <MenuItem.Chevron />
                                            </MenuItem.Trailing>
                                        )}
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            </MentionReportContext.Provider>
                        </OfflineWithFeedback>
                    )}
                    {!!account?.isApprovedAccountant && (
                        <OfflineWithFeedback
                            pendingAction={policy?.pendingFields?.clientID}
                            errors={getLatestErrorField(policy ?? {}, 'clientID')}
                            onClose={() => {
                                if (!policy?.id) {
                                    return;
                                }
                                clearPolicyErrorField(policy.id, 'clientID');
                            }}
                        >
                            <MenuItemSectionRoot
                                onPress={readOnly ? undefined : onPressClientID}
                                linkRoute={ROUTES.WORKSPACE_OVERVIEW_CLIENT_ID.getRoute(routePolicyID)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.CLIENT_ID}
                            >
                                <MenuItemField.Row
                                    name={translate('workspace.common.clientID')}
                                    value={policy?.clientID}
                                >
                                    {!readOnly && <MenuItem.Chevron />}
                                </MenuItemField.Row>
                            </MenuItemSectionRoot>
                        </OfflineWithFeedback>
                    )}
                    <OfflineWithFeedback
                        pendingAction={policy?.pendingFields?.outputCurrency}
                        errors={getLatestErrorField(policy ?? {}, 'outputCurrency')}
                        onClose={() => {
                            if (!policyID) {
                                return;
                            }
                            clearPolicyErrorField(policyID, 'outputCurrency');
                        }}
                        errorRowStyles={[styles.mt2]}
                    >
                        <View>
                            <MenuItemSectionRoot
                                onPress={isCurrencyInteractive ? onPressCurrency : undefined}
                                linkRoute={ROUTES.WORKSPACE_OVERVIEW_CURRENCY.getRoute(routePolicyID)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.CURRENCY}
                            >
                                <MenuItemField.Row
                                    name={translate('workspace.editor.currencyInputLabel')}
                                    value={formattedCurrency}
                                >
                                    {isCurrencyInteractive && <MenuItem.Chevron />}
                                </MenuItemField.Row>
                                <MenuItem.HelpText
                                    message={
                                        shouldBlockCurrencyChange || isBankAccountVerified
                                            ? translate('workspace.editor.currencyInputDisabledText', disabledCurrencyMessageCurrency ?? policyCurrency)
                                            : translate('workspace.editor.currencyInputHelpText')
                                    }
                                />
                            </MenuItemSectionRoot>
                        </View>
                    </OfflineWithFeedback>
                    <OfflineWithFeedback
                        pendingAction={policy?.pendingFields?.timeZone}
                        errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.TIME_ZONE)}
                        onClose={() => {
                            if (!policyID) {
                                return;
                            }
                            clearPolicyErrorField(policyID, CONST.POLICY.COLLECTION_KEYS.TIME_ZONE);
                        }}
                        errorRowStyles={[styles.mt2]}
                    >
                        <View>
                            <MenuItemSectionRoot
                                onPress={readOnly ? undefined : onPressTimezone}
                                linkRoute={ROUTES.WORKSPACE_OVERVIEW_TIMEZONE.getRoute(routePolicyID)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.TIMEZONE}
                            >
                                <MenuItemField.Row
                                    name={translate('workspace.editor.timezoneInputLabel')}
                                    value={getWorkspaceTimezone(policy)}
                                >
                                    {!readOnly && <MenuItem.Chevron />}
                                </MenuItemField.Row>
                                <MenuItem.HelpText message={translate('workspace.editor.timezoneInputHelpText')} />
                            </MenuItemSectionRoot>
                        </View>
                    </OfflineWithFeedback>
                    {shouldShowAddress && (
                        <OfflineWithFeedback pendingAction={policy?.pendingFields?.address}>
                            <View>
                                <MenuItemSectionRoot
                                    onPress={readOnly ? undefined : onPressAddress}
                                    linkRoute={buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_OVERVIEW_ADDRESS.path)}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.ADDRESS}
                                >
                                    <MenuItemField.Row
                                        name={translate('common.companyAddress')}
                                        value={formattedAddress}
                                    >
                                        {(!readOnly || !!formattedAddress) && (
                                            <>
                                                {readOnly && !!formattedAddress && <MenuItem.Copy value={formattedAddress} />}
                                                {!readOnly && <MenuItem.Chevron />}
                                            </>
                                        )}
                                    </MenuItemField.Row>
                                </MenuItemSectionRoot>
                            </View>
                        </OfflineWithFeedback>
                    )}

                    {!readOnly && !!policy?.type && (
                        <OfflineWithFeedback pendingAction={policy?.pendingFields?.type}>
                            <View>
                                <MenuItemSectionRoot
                                    onPress={onPressPlanType}
                                    linkRoute={buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_OVERVIEW_PLAN.path)}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.PLAN_TYPE}
                                >
                                    <MenuItemField.Row
                                        name={translate('workspace.common.planType')}
                                        value={getUserFriendlyWorkspaceType(policy.type, translate)}
                                    >
                                        <MenuItem.Chevron />
                                    </MenuItemField.Row>
                                </MenuItemSectionRoot>
                            </View>
                        </OfflineWithFeedback>
                    )}
                </Section>
                {shouldShowOfficeLocationsSection && (
                    <Section
                        isCentralPane
                        title={translate('workspace.officeLocations.title')}
                        titleStyles={[styles.textHeadline, styles.cardSectionTitle, styles.accountSettingsSectionTitle, styles.textLarge, styles.mb0]}
                        subtitle={translate('workspace.officeLocations.subtitle')}
                        subtitleStyles={[styles.mb5]}
                        subtitleTextStyles={[styles.textNormal, styles.colorMuted, styles.mr5]}
                        containerStyles={cardPadding}
                    >
                        {shouldShowCompanyAddressOffice && (
                            <OfflineWithFeedback pendingAction={policy?.pendingFields?.address}>
                                <MenuItemSectionRoot
                                    onPress={readOnly || isCompanyAddressPrimary ? undefined : setCompanyAddressAsPrimary}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.COMPANY_ADDRESS_OFFICE_LOCATION}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('common.companyAddress')}</MenuItem.Title>
                                            <MenuItem.Description>{formattedAddress}</MenuItem.Description>
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            {isCompanyAddressPrimary && (
                                                <Badge
                                                    text={translate('workspace.officeLocations.primary')}
                                                    badgeStyles={styles.ml0}
                                                />
                                            )}
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            </OfflineWithFeedback>
                        )}
                        {officeLocationEntries.map(([officeID, officeLocation]) => {
                            const isEditable = !readOnly && officeLocation.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
                            return (
                                <OfflineWithFeedback
                                    key={officeID}
                                    pendingAction={officeLocation.pendingAction}
                                    errors={officeLocation.errors}
                                    onClose={() => clearOfficeLocationErrors(routePolicyID, officeID, officeLocation.pendingAction)}
                                >
                                    <MenuItemSectionRoot
                                        onPress={isEditable ? () => Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_OFFICE_LOCATION_EDIT.getRoute(routePolicyID, officeID)) : undefined}
                                        linkRoute={ROUTES.WORKSPACE_OVERVIEW_OFFICE_LOCATION_EDIT.getRoute(routePolicyID, officeID)}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.OFFICE_LOCATION}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Content>
                                                <MenuItem.Title>{officeLocation.name}</MenuItem.Title>
                                                <MenuItem.Description>{formatAddressToString(officeLocation.address)}</MenuItem.Description>
                                            </MenuItem.Content>
                                            <MenuItem.Trailing>
                                                {!!officeLocation.isDefault && (
                                                    <Badge
                                                        text={translate('workspace.officeLocations.primary')}
                                                        badgeStyles={styles.ml0}
                                                    />
                                                )}
                                                {isEditable && <MenuItem.Chevron />}
                                            </MenuItem.Trailing>
                                        </MenuItem.Row>
                                    </MenuItemSectionRoot>
                                </OfflineWithFeedback>
                            );
                        })}
                        {!readOnly && (
                            <MenuItemSectionRoot
                                onPress={() => Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW_OFFICE_LOCATION_ADD.getRoute(routePolicyID))}
                                linkRoute={ROUTES.WORKSPACE_OVERVIEW_OFFICE_LOCATION_ADD.getRoute(routePolicyID)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.ADD_OFFICE_LOCATION}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Leading>
                                        <MenuItem.Icon src={expensifyIcons.Plus} />
                                    </MenuItem.Leading>
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('workspace.officeLocations.addOfficeLocation')}</MenuItem.Title>
                                    </MenuItem.Content>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                        )}
                    </Section>
                )}
                {shouldShowExpensePolicySection ? (
                    <Section
                        isCentralPane
                        title={translate('workspace.rules.customRules.title')}
                        titleStyles={[styles.textHeadline, styles.cardSectionTitle, styles.accountSettingsSectionTitle, styles.mb0]}
                        subtitle={translate('workspace.rules.customRules.cardSubtitle')}
                        subtitleStyles={[shouldShowRulesDocumentSubSection ? styles.mb6 : styles.mb2]}
                        subtitleTextStyles={[styles.textNormal, styles.colorMuted, styles.mr5]}
                        containerStyles={cardPadding}
                    >
                        {shouldShowRulesDocumentSubSection && (
                            <OfflineWithFeedback
                                pendingAction={policy?.pendingFields?.rulesDocumentURL}
                                errors={getLatestErrorField(policy ?? {}, 'rulesDocumentURL')}
                                onClose={() => {
                                    if (!policyID) {
                                        return;
                                    }
                                    clearPolicyErrorField(policyID, 'rulesDocumentURL');
                                }}
                            >
                                <Text style={[styles.mutedTextLabel, styles.mb2]}>{translate('workspace.rules.customRules.policyDocument')}</Text>
                                <AttachmentPicker
                                    acceptedFileTypes={['pdf']}
                                    shouldSkipAttachmentTypeModal
                                >
                                    {({openPicker}) => {
                                        if (policy?.rulesDocumentURL) {
                                            return (
                                                <View style={[styles.w100, rulesDocumentThumbnailStyle]}>
                                                    <PressableWithoutFeedback
                                                        onPress={() => {
                                                            if (!policyID) {
                                                                return;
                                                            }
                                                            Navigation.navigate(ROUTES.WORKSPACE_DOCUMENT.getRoute(policyID));
                                                        }}
                                                        role={CONST.ROLE.BUTTON}
                                                        accessibilityLabel={translate('workspace.rules.customRules.policyDocument')}
                                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.RULES_DOCUMENT}
                                                        style={[
                                                            styles.border,
                                                            styles.borderRadiusComponentLarge,
                                                            styles.overflowHidden,
                                                            styles.flex1,
                                                            styles.alignItemsCenter,
                                                            styles.justifyContentCenter,
                                                        ]}
                                                    >
                                                        <PDFThumbnail
                                                            previewSourceURL={rulesDocumentSourceURL}
                                                            style={[styles.flex1, styles.w100]}
                                                        />
                                                    </PressableWithoutFeedback>
                                                    {isPolicyAdmin && (
                                                        <View style={[styles.pAbsolute, rulesDocumentMenuPositionStyle]}>
                                                            <ThreeDotsMenu
                                                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.RULES_DOCUMENT_MENU}
                                                                menuItems={getRulesDocumentMenuItems(openPicker)}
                                                                shouldSelfPosition
                                                                iconStyles={[styles.receiptActionButton]}
                                                            />
                                                        </View>
                                                    )}
                                                </View>
                                            );
                                        }

                                        if (!isPolicyAdmin) {
                                            return null;
                                        }

                                        return (
                                            <View style={[styles.flexRow]}>
                                                <Button
                                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.RULES_DOCUMENT_CHOOSE_FILE}
                                                    onPress={() => {
                                                        openPicker({
                                                            onPicked: handleRulesDocumentPicked,
                                                        });
                                                    }}
                                                >
                                                    <Button.Text>{translate('common.chooseFile')}</Button.Text>
                                                </Button>
                                            </View>
                                        );
                                    }}
                                </AttachmentPicker>
                            </OfflineWithFeedback>
                        )}

                        {(isPolicyAdmin || hasCustomRulesText) && (
                            <OfflineWithFeedback pendingAction={policy?.pendingFields?.customRules}>
                                <MenuItemSectionRoot
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.CUSTOM_RULES}
                                    style={shouldShowRulesDocumentSubSection && styles.mt4}
                                    onPress={readOnly ? undefined : callIfAuthenticated(() => Navigation.navigate(ROUTES.RULES_CUSTOM.getRoute(route.params.policyID)), session)}
                                >
                                    <MenuItem.Row>
                                        <MenuItemField.Content name={translate('workspace.rules.customRules.policyText')}>
                                            {!!policy?.customRules && <MenuItem.FieldValueHTML>{policy.customRules}</MenuItem.FieldValueHTML>}
                                        </MenuItemField.Content>
                                        {!readOnly && (
                                            <MenuItem.Trailing>
                                                <MenuItem.Chevron />
                                            </MenuItem.Trailing>
                                        )}
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            </OfflineWithFeedback>
                        )}
                    </Section>
                ) : null}
            </View>
        </WorkspacePageWithSections>
    );
}

export default withPolicy(WorkspaceOverviewPage);
