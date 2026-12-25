import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import Text from '@components/Text';

import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {changeDomainSecurityGroup} from '@libs/actions/Domain';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import DomainNotFoundPageWrapper from '@pages/domain/DomainNotFoundPageWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {domainNameSelector, groupsSelector, selectSecurityGroupForAccount} from '@selectors/Domain';
import {loginSelector} from '@selectors/PersonalDetails';
import React, {useState} from 'react';

import type {SecurityGroupItem} from './useDomainGroupOptions';

import useDomainGroupMoveValidation from './useDomainGroupMoveValidation';
import useDomainGroupOptions from './useDomainGroupOptions';

type MoveUserBetweenGroupsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.MEMBER_MOVE_TO_GROUP>;

function MoveUserBetweenGroupsPage({route}: MoveUserBetweenGroupsPageProps) {
    const {domainAccountID, accountID} = route.params;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>();
    const {isBlocked, showBlockedModal} = useDomainGroupMoveValidation(domainAccountID, selectedGroupId);
    const [domainName] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainNameSelector});
    const [securityGroups] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: groupsSelector});

    const [userSecurityGroup] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: selectSecurityGroupForAccount(accountID)});
    const [memberLogin] = usePersonalDetail(accountID, loginSelector);

    const currentGroupId = userSecurityGroup?.key.replace(CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, '');
    // Keep the original membership pinned while a different destination is staged.
    const initialGroupId = useInitialSelection(currentGroupId, {resetOnFocus: true});

    const {data, textInputOptions} = useDomainGroupOptions(securityGroups, selectedGroupId ?? currentGroupId, initialGroupId);

    const handleSelectRow = (item: SecurityGroupItem) => {
        setSelectedGroupId(item.value);
    };

    const moveToSelectedGroup = () => {
        if (!selectedGroupId || !domainName || !userSecurityGroup || !memberLogin) {
            return;
        }

        if (selectedGroupId === currentGroupId) {
            Navigation.goBack(ROUTES.DOMAIN_MEMBER_DETAILS.getRoute(domainAccountID, accountID));
            return;
        }

        if (isBlocked) {
            showBlockedModal();
            return;
        }

        const newSecurityGroupKey: `${typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${string}` = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${selectedGroupId}`;
        changeDomainSecurityGroup(domainAccountID, domainName, memberLogin, accountID, userSecurityGroup.key, userSecurityGroup.securityGroup, newSecurityGroupKey);
        Navigation.goBack(ROUTES.DOMAIN_MEMBER_DETAILS.getRoute(domainAccountID, accountID));
    };

    const isSaveDisabled = !selectedGroupId || selectedGroupId === currentGroupId || !memberLogin;

    return (
        <DomainNotFoundPageWrapper domainAccountID={domainAccountID}>
            <ScreenWrapper
                shouldEnableMaxHeight
                testID="MoveUserBetweenGroupsPage"
                includeSafeAreaPaddingBottom
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('domain.members.moveToGroup')}
                    onBackButtonPress={() => {
                        Navigation.goBack(ROUTES.DOMAIN_MEMBER_DETAILS.getRoute(domainAccountID, accountID));
                    }}
                />
                <Text style={[styles.ph5, styles.pb3, styles.textSupporting]}>{translate('domain.members.chooseWhereToMoveName', {name: memberLogin ?? ''})}</Text>

                <SelectionList<SecurityGroupItem>
                    data={data}
                    onSelectRow={handleSelectRow}
                    ListItem={SingleSelectListItem}
                    initiallyFocusedItemKey={initialGroupId}
                    shouldScrollToFocusedIndexOnMount={false}
                    shouldUpdateFocusedIndex
                    disableMaintainingScrollPosition
                    textInputOptions={textInputOptions}
                />
                <FixedFooter>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MOVE_TO_GROUP_SAVE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={moveToSelectedGroup}
                        isDisabled={isSaveDisabled}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.save')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </DomainNotFoundPageWrapper>
    );
}

export default MoveUserBetweenGroupsPage;
