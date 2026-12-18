import UserAvatar from '@components/Avatar/UserAvatar';
import Button from '@components/Button';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemNavigation from '@components/MenuItem/presets/MenuItemNavigation';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {removeFromRoom} from '@libs/actions/Report';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {canRemoveSupportTicketParticipant, isGroupChat, isGroupChatAdmin, isSupportTicket} from '@libs/ReportUtils';

import Navigation from '@navigation/Navigation';
import type {ParticipantsNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PersonalDetails} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {WithReportOrNotFoundProps} from './inbox/report/withReportOrNotFound';

import NotFoundPage from './ErrorPage/NotFoundPage';
import withReportOrNotFound from './inbox/report/withReportOrNotFound';

type DynamicReportParticipantDetailsPageProps = WithReportOrNotFoundProps & PlatformStackScreenProps<ParticipantsNavigatorParamList, typeof SCREENS.REPORT_PARTICIPANTS.DYNAMIC_DETAILS>;

function DynamicReportParticipantDetails({report, route}: DynamicReportParticipantDetailsPageProps) {
    const icons = useMemoizedLazyExpensifyIcons(['RemoveMembers', 'Info']);
    const isInLandscapeMode = useIsInLandscapeMode();
    const styles = useThemeStyles();
    const {formatPhoneNumber, translate} = useLocalize();
    const StyleUtils = useStyleUtils();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {showConfirmModal} = useConfirmModal();

    const accountID = Number(route.params.accountID);
    const [personalDetail] = usePersonalDetail(accountID);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_PARTICIPANTS_DETAILS.path);

    const member = report?.participants?.[accountID];
    const details = personalDetail ?? ({} as PersonalDetails);
    const fallbackIcon = details.fallbackIcon ?? '';
    const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, translate, formatPhoneNumber});
    const isCurrentUserAdmin = isGroupChat(report) && isGroupChatAdmin(report, currentUserPersonalDetails?.accountID);
    const isReportArchived = useReportIsArchived(report.reportID);
    const canRemoveMember = isCurrentUserAdmin || canRemoveSupportTicketParticipant(report, isReportArchived, currentUserPersonalDetails?.accountID, accountID);
    const isSelectedMemberCurrentUser = accountID === currentUserPersonalDetails?.accountID;
    const removeMemberTitle = translate(isSupportTicket(report) ? 'workspace.people.removeRoomMemberButtonTitle' : 'workspace.people.removeGroupMemberButtonTitle');
    const askForConfirmationToRemove = () => {
        showConfirmModal({
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            title: removeMemberTitle,
            prompt: translate('workspace.people.removeMemberPrompt', displayName),
            confirmText: translate('common.remove'),
            cancelText: translate('common.cancel'),
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }

            removeFromRoom(report, [accountID]);
            Navigation.goBack(backPath);
        });
    };

    const navigateToProfile = () => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(accountID)));
    };

    const openRoleSelectionModal = () => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_PARTICIPANTS_ROLE.path));
    };

    if (!member) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper testID="DynamicReportParticipantDetails">
            <HeaderWithBackButtonAndTitle
                title={displayName}
                onBackButtonPress={() => Navigation.goBack(backPath)}
            />
            <ScrollView contentContainerStyle={[!isInLandscapeMode && [styles.containerWithSpaceBetween, styles.justifyContentStart], styles.pointerEventsBoxNone]}>
                <View style={[styles.avatarSectionWrapper, styles.pb0]}>
                    <UserAvatar
                        containerStyles={[styles.mv5, styles.noOutline]}
                        source={details.avatar}
                        accountID={accountID}
                        size={CONST.AVATAR_SIZE.XXXX_LARGE}
                        fallbackIcon={fallbackIcon}
                    />
                    {!!(displayName ?? '') && (
                        <Text
                            style={[styles.textHeadline, styles.pre, styles.mb6, styles.w100, styles.textAlignCenter]}
                            numberOfLines={1}
                        >
                            {displayName}
                        </Text>
                    )}
                    {canRemoveMember && (
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.REPORT.PARTICIPANT_DETAILS_REMOVE_BUTTON}
                            onPress={askForConfirmationToRemove}
                            isDisabled={isSelectedMemberCurrentUser}
                            style={styles.mv5}
                        >
                            <Button.Icon
                                src={icons.RemoveMembers}
                                style={StyleUtils.getTransformScaleStyle(0.8)}
                            />
                            <Button.Text>{removeMemberTitle}</Button.Text>
                        </Button>
                    )}
                </View>
                <View style={styles.w100}>
                    {isCurrentUserAdmin && (
                        <OfflineWithFeedback pendingAction={member?.pendingFields?.role ?? null}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.REPORT.PARTICIPANT_DETAILS_ROLE_FIELD}
                                name={translate('common.role')}
                                onPress={openRoleSelectionModal}
                                isDisabled={isSelectedMemberCurrentUser}
                                value={member?.role === CONST.REPORT.ROLE.ADMIN ? translate('common.admin') : translate('common.member')}
                            />
                        </OfflineWithFeedback>
                    )}
                    <MenuItemNavigation
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.PARTICIPANT_DETAILS_PROFILE}
                        title={translate('common.profile')}
                        icon={icons.Info}
                        onPress={navigateToProfile}
                    />
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default withReportOrNotFound()(DynamicReportParticipantDetails);
