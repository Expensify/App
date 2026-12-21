import Button from '@components/Button';
import HeaderPageLayout from '@components/HeaderPageLayout';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import useActiveAdminPolicies from '@hooks/useActiveAdminPolicies';
import useCardFeedsForActivePolicies from '@hooks/useCardFeedsForActivePolicies';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getPolicyExpenseChat} from '@libs/ReportUtils';

import Navigation from '@navigation/Navigation';

import {setAddNewPersonalCardStepAndData} from '@userActions/PersonalCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

function PersonalCardWarning() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {cardFeedsByPolicy} = useCardFeedsForActivePolicies();
    const {accountID} = useCurrentUserPersonalDetails();
    // All policies in which the current user is admin (active workspaces only)
    const adminPolicies = useActiveAdminPolicies();
    const adminPolicyIds = new Set(adminPolicies.map((p) => p.id));

    // Policy IDs from cardFeedsByPolicy in which the user is admin
    const adminPolicyIdsInCardFeeds = Object.keys(cardFeedsByPolicy).filter((policyID) => adminPolicyIds.has(policyID));
    const adminPoliciesCountInCardFeeds = adminPolicyIdsInCardFeeds.length;
    const isAdmin = adminPoliciesCountInCardFeeds > 0;

    const onPrimaryActionPress = async () => {
        if (!isAdmin) {
            const policyID = Object.keys(cardFeedsByPolicy).find((key) => !!key);
            if (!policyID) {
                return;
            }
            // The workspace chat is only needed on press, so read it once here instead of subscribing to every report.
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getPolicyExpenseChat's module-level Onyx.connect fallback, which never read a Search snapshot
            const reports = await Onyx.get(ONYXKEYS.COLLECTION.REPORT);
            const expenseChatReportID = getPolicyExpenseChat(accountID, policyID, reports)?.reportID;
            if (expenseChatReportID) {
                Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(expenseChatReportID));
                return;
            }
        }
        if (adminPoliciesCountInCardFeeds === 1) {
            const adminPolicyID = adminPolicyIdsInCardFeeds.at(0);
            if (!adminPolicyID) {
                return;
            }
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(adminPolicyID));
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACES_LIST.route);
    };

    return (
        <HeaderPageLayout
            onBackButtonPress={Navigation.goBack}
            title={translate('personalCard.addPersonalCard')}
            testID="PersonalCardWarning"
            footer={
                <>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.PERSONAL_CARD.WARNING_THIS_IS_PERSONAL_CARD}
                        size={CONST.BUTTON_SIZE.LARGE}
                        testID="confirmation-secondary-button"
                        style={styles.mt3}
                        onPress={() => {
                            setAddNewPersonalCardStepAndData({data: {hasSeenPersonalCardWarning: true}});
                            Navigation.navigate(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW);
                        }}
                    >
                        <Button.Text>{translate('personalCard.thisIsPersonalCard')}</Button.Text>
                    </Button>
                    <Button
                        sentryLabel={isAdmin ? CONST.SENTRY_LABEL.PERSONAL_CARD.WARNING_THIS_IS_COMPANY_CARD : CONST.SENTRY_LABEL.PERSONAL_CARD.WARNING_ASK_ADMIN}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        testID="confirmation-primary-button"
                        style={styles.mt3}
                        onPress={onPrimaryActionPress}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate(isAdmin ? 'personalCard.thisIsCompanyCard' : 'personalCard.askAdmin')}</Button.Text>
                    </Button>
                </>
            }
            childrenContainerStyles={[styles.pt0, styles.gap6]}
            shouldShowOfflineIndicatorInWideScreen
        >
            <View style={[styles.flex1, styles.gap4, styles.mh5]}>
                <Text style={[styles.textHeadlineLineHeightXXL]}>{translate('personalCard.isPersonalCard')}</Text>
                <RenderHTML html={translate('personalCard.warningDescription', {isAdmin})} />
            </View>
        </HeaderPageLayout>
    );
}

export default PersonalCardWarning;
