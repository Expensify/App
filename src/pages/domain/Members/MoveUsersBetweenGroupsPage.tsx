import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useThemeStyles from '@hooks/useThemeStyles';

import {changeDomainSecurityGroup, clearDomainMembersSelectedForMove} from '@libs/actions/Domain';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import DomainNotFoundPageWrapper from '@pages/domain/DomainNotFoundPageWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import {useIsFocused} from '@react-navigation/native';
import {domainNameSelector, groupsSelector} from '@selectors/Domain';
import React, {useEffect, useState} from 'react';

import type {SecurityGroupItem} from './useDomainGroupOptions';

import useDomainGroupMoveValidation from './useDomainGroupMoveValidation';
import useDomainGroupOptions from './useDomainGroupOptions';

type MoveUsersBetweenGroupsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.MEMBERS_MOVE_TO_GROUP>;

function MoveUsersBetweenGroupsPage({route, navigation}: MoveUsersBetweenGroupsPageProps) {
    const {domainAccountID} = route.params;
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>();
    const {isBlocked, showBlockedModal} = useDomainGroupMoveValidation(domainAccountID, selectedGroupId);
    const [domainName] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainNameSelector});
    const [securityGroups] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: groupsSelector});
    const [selectedMemberAccountIDs] = useOnyx(ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE);
    const [personalDetails] = usePersonalDetailsByIDs(selectedMemberAccountIDs?.map(Number));

    const memberCount = selectedMemberAccountIDs?.length ?? 0;
    const isFocused = useIsFocused();

    // Redirect back to the members page when there's no selection (e.g. a web URL refresh or a
    // shared deep link landing here without going through the members page first). Native cold
    // restarts are handled by excluding this screen from LAST_VISITED_PATH so the user is restored
    // to the underlying members page directly. A save also clears the selection, and another screen can cover this
    // one by then, so the redirect waits until the user comes back instead of closing the screen they opened.
    useEffect(() => {
        if (memberCount > 0 || !isFocused) {
            return;
        }
        Navigation.navigate(ROUTES.DOMAIN_MEMBERS.getRoute(domainAccountID));
    }, [memberCount, domainAccountID, isFocused]);

    const {data, textInputOptions} = useDomainGroupOptions(securityGroups, selectedGroupId);

    const handleSelectRow = (item: SecurityGroupItem) => {
        setSelectedGroupId(item.value);
    };

    const moveSelectedMembersToGroup = (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (!selectedGroupId || !selectedMemberAccountIDs?.length || !domainName) {
            return;
        }

        if (isBlocked) {
            showBlockedModal();
            return;
        }

        const newSecurityGroupKey: `${typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${string}` = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${selectedGroupId}`;
        const membersToMove = selectedMemberAccountIDs.flatMap((accountIDString) => {
            const accountID = Number(accountIDString);
            const memberLogin = getLoginByAccountID(accountID, personalDetails);
            const currentGroup = securityGroups?.find((g) => !!g.details.shared?.[accountIDString]);
            if (!memberLogin || !currentGroup || currentGroup.id === selectedGroupId) {
                return [];
            }
            return [{accountID, memberLogin, currentGroupKey: `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${currentGroup.id}` as const, currentGroup: currentGroup.details}];
        });

        const moveMembersAndClose = () => {
            for (const {accountID, memberLogin, currentGroupKey, currentGroup} of membersToMove) {
                changeDomainSecurityGroup(domainAccountID, domainName, memberLogin, accountID, currentGroupKey, currentGroup, newSecurityGroupKey);
            }

            clearDomainMembersSelectedForMove();
            // On a busy device the user can leave before this runs, and going back again would close the screen they went to
            if (navigation.isFocused()) {
                Navigation.goBack(ROUTES.DOMAIN_MEMBERS.getRoute(domainAccountID));
            }
        };
        return startWithLoading && membersToMove.length > 0 ? startWithLoading(moveMembersAndClose) : moveMembersAndClose();
    };

    return (
        <DomainNotFoundPageWrapper domainAccountID={domainAccountID}>
            <ScreenWrapper
                shouldEnableMaxHeight
                testID="MoveUsersBetweenGroupsPage"
                includeSafeAreaPaddingBottom
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('domain.members.moveToGroup')}
                    onBackButtonPress={() => {
                        Navigation.goBack(ROUTES.DOMAIN_MEMBERS.getRoute(domainAccountID));
                    }}
                />
                <Text style={[styles.ph5, styles.pb3, styles.textSupporting]}>{translate('domain.members.chooseWhereToMove', {count: memberCount})}</Text>
                <SelectionList<SecurityGroupItem>
                    data={data}
                    onSelectRow={handleSelectRow}
                    ListItem={SingleSelectListItem}
                    initiallyFocusedItemKey={selectedGroupId}
                    shouldUpdateFocusedIndex
                    disableMaintainingScrollPosition
                    textInputOptions={textInputOptions}
                />
                <FixedFooter>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.BULK_MOVE_TO_GROUP_SAVE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={moveSelectedMembersToGroup}
                        isDisabled={!selectedGroupId}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.save')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </DomainNotFoundPageWrapper>
    );
}

export default MoveUsersBetweenGroupsPage;
