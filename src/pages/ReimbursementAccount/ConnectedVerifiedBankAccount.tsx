import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import getBankIcon from '@components/Icon/BankIcons';
import {loadIllustration} from '@components/Icon/IllustrationLoader';
import type {IllustrationName} from '@components/Icon/IllustrationLoader';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';

import useChangeBankAccount from '@hooks/useChangeBankAccount';
import {useMemoizedLazyAsset, useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResetBankAccountModal from '@hooks/useResetBankAccountModal';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {requestResetBankAccount, resetReimbursementAccount} from '@userActions/ReimbursementAccount';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {authTokenTypeSelector} from '@src/selectors/Session';
import type {ReimbursementAccount} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type ConnectedVerifiedBankAccountProps = {
    /** Bank account currently in setup */
    reimbursementAccount: OnyxEntry<ReimbursementAccount>;

    /** Method to trigger when pressing back button of the header */
    onBackButtonPress: () => void | Promise<void>;

    /** Method to set the state of shouldShowConnectedVerifiedBankAccount */
    setShouldShowConnectedVerifiedBankAccount?: (shouldShowConnectedVerifiedBankAccount: boolean) => void;

    /** Whether the workspace currency is set to non USD currency */
    isNonUSDWorkspace: boolean;
};

function ConnectedVerifiedBankAccount({reimbursementAccount, onBackButtonPress, setShouldShowConnectedVerifiedBankAccount, isNonUSDWorkspace}: ConnectedVerifiedBankAccountProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const [authTokenType] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const {icon, iconSize, iconStyles} = getBankIcon({bankName: reimbursementAccount?.achData?.bankName, styles});

    const formattedBankAccountNumber = reimbursementAccount?.achData?.accountNumber
        ? `${translate('bankAccount.accountEnding')} ${reimbursementAccount?.achData?.accountNumber.slice(-4)}`
        : '';
    const bankAccountOwnerName = reimbursementAccount?.achData?.addressName;
    const errors = reimbursementAccount?.errors ?? {};
    const pendingAction = reimbursementAccount?.pendingAction;
    const {asset: ThumbsUpStars} = useMemoizedLazyAsset(() => loadIllustration('ThumbsUpStars' as IllustrationName));
    const icons = useMemoizedLazyExpensifyIcons(['Bank', 'Close']);
    const policyID = reimbursementAccount?.achData?.policyID;
    const currency = reimbursementAccount?.achData?.currency;
    const shouldShowChangeBankAccount = !!policyID && !!currency;
    const handleChangeBankAccount = useChangeBankAccount(policyID, currency, reimbursementAccount?.achData?.bankAccountID);

    useResetBankAccountModal({
        reimbursementAccount,
        isNonUSDWorkspace,
        setShouldShowConnectedVerifiedBankAccount,
    });

    return (
        <ScreenWrapper
            testID="ConnectedVerifiedBankAccount"
            includeSafeAreaPaddingBottom={false}
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
            style={[styles.flex1, styles.justifyContentBetween, styles.mh2]}
        >
            <HeaderWithBackButtonAndTitle
                title={translate('bankAccount.addBankAccount')}
                // The header's back handler is synchronous, so the async handler's promise is intentionally not awaited
                onBackButtonPress={() => {
                    onBackButtonPress();
                }}
            />
            <ScrollView style={[styles.flex1]}>
                <Section
                    title={translate('workspace.bankAccount.allSet')}
                    icon={ThumbsUpStars}
                >
                    <OfflineWithFeedback
                        pendingAction={pendingAction}
                        errors={errors}
                        shouldShowErrorMessages
                        onClose={resetReimbursementAccount}
                    >
                        <View style={[styles.mt3, styles.justifyContentCenter, styles.mhn5]}>
                            <MenuItem.Root>
                                <MenuItem.Row>
                                    <MenuItem.Leading>
                                        <View style={[styles.popoverMenuIcon, iconStyles, StyleUtils.getAvatarWidthStyle(CONST.AVATAR_SIZE.DEFAULT)]}>
                                            <Icon
                                                src={icon}
                                                width={iconSize}
                                                height={iconSize}
                                            />
                                        </View>
                                    </MenuItem.Leading>
                                    <MenuItem.Content>
                                        <MenuItem.Title forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{bankAccountOwnerName ?? ''}</MenuItem.Title>
                                        <MenuItem.Description forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{formattedBankAccountNumber}</MenuItem.Description>
                                    </MenuItem.Content>
                                </MenuItem.Row>
                            </MenuItem.Root>
                        </View>
                        <Text style={[styles.mv3]}>{translate('workspace.bankAccount.accountDescriptionWithCards')}</Text>
                        {shouldShowChangeBankAccount && (
                            <MenuItemSectionRoot
                                sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.CONNECTED_CHANGE_BANK_ACCOUNT}
                                onPress={callIfAuthenticated(handleChangeBankAccount, authTokenType)}
                                isDisabled={!!pendingAction || !isEmptyObject(errors)}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Leading>
                                        <MenuItem.Icon src={icons.Bank} />
                                    </MenuItem.Leading>
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('workspace.bankAccount.changeBankAccount')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                        )}
                        <MenuItemSectionRoot
                            sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.CONNECTED_DISCONNECT_BANK_ACCOUNT}
                            onPress={callIfAuthenticated(requestResetBankAccount, authTokenType)}
                            isDisabled={!!pendingAction || !isEmptyObject(errors)}
                        >
                            <MenuItem.Row>
                                <MenuItem.Leading>
                                    <MenuItem.Icon src={icons.Close} />
                                </MenuItem.Leading>
                                <MenuItem.Content>
                                    <MenuItem.Title>{translate('workspace.bankAccount.disconnectBankAccount')}</MenuItem.Title>
                                </MenuItem.Content>
                            </MenuItem.Row>
                        </MenuItemSectionRoot>
                    </OfflineWithFeedback>
                </Section>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default ConnectedVerifiedBankAccount;
