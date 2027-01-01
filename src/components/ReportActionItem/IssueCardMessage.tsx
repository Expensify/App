import Button from '@components/Button';
import {useSession} from '@components/OnyxListItemProvider';
import RenderHTML from '@components/RenderHTML';

import useGetExpensifyCardFromReportAction from '@hooks/useGetExpensifyCardFromReportAction';
import useLocalize from '@hooks/useLocalize';
import useNonPersonalCardList from '@hooks/useNonPersonalCardList';
import useOnyx from '@hooks/useOnyx';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportsSplitNavigatorParamList} from '@libs/Navigation/types';
import {isPolicyAdmin} from '@libs/PolicyUtils';
import {getCardIssuedMessage, getOriginalMessage, shouldShowActivateCard, shouldShowAddMissingDetails} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {ReportAction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {useRoute} from '@react-navigation/native';
import React from 'react';

type IssueCardMessageProps = {
    action: ReportAction<
        | typeof CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED
        | typeof CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED_VIRTUAL
        | typeof CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS
        | typeof CONST.REPORT.ACTIONS.TYPE.CARD_ASSIGNED
        | typeof CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED_VIRTUAL
        | typeof CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED
    >;
    policyID: string | undefined;
};

function IssueCardMessage({action, policyID}: IssueCardMessageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const session = useSession();
    const cardIssuedActionOriginalMessage = getOriginalMessage(action);
    const assigneeAccountID = cardIssuedActionOriginalMessage?.assigneeAccountID;
    const expensifyCard = useGetExpensifyCardFromReportAction({
        reportAction: action,
        policyID,
    });
    const isAssigneeCurrentUser = !isEmptyObject(session) && session.accountID === assigneeAccountID;
    const cardList = useNonPersonalCardList();
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const shouldNavigateToCardDetails = isPolicyAdmin(policy);
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const companyCard = cardIssuedActionOriginalMessage?.cardID !== undefined ? cardList?.[cardIssuedActionOriginalMessage.cardID] : undefined;
    const shouldShowAddMissingDetailsButton =
        !!expensifyCard?.cardID && isAssigneeCurrentUser && shouldShowAddMissingDetails(action?.actionName, privatePersonalDetails, expensifyCard?.state);
    const shouldShowActivateButton = isAssigneeCurrentUser && shouldShowActivateCard(action?.actionName, expensifyCard, privatePersonalDetails);

    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const buildDynamicRoute = useScreenBoundDynamicRoute();

    return (
        <>
            <RenderHTML
                html={`<comment><muted-text>${getCardIssuedMessage({reportAction: action, shouldRenderHTML: true, shouldNavigateToCardDetails, policyID, buildDynamicRoute, expensifyCard, companyCard, translate, currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID})}</muted-text></comment>`}
            />
            {shouldShowAddMissingDetailsButton && (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.ISSUE_CARD_ADD_SHIPPING_DETAILS_BUTTON}
                    onPress={() => {
                        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MISSING_PERSONAL_DETAILS.getRoute(String(expensifyCard.cardID))));
                    }}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    style={[styles.alignSelfStart, styles.mt3]}
                >
                    <Button.Text>{translate('workspace.expensifyCard.addShippingDetails')}</Button.Text>
                </Button>
            )}
            {shouldShowActivateButton && (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.ISSUE_CARD_ACTIVATE_CARD_BUTTON}
                    onPress={() => {
                        if (!expensifyCard?.cardID) {
                            return;
                        }
                        Navigation.navigate(ROUTES.REPORT_CARD_ACTIVATE.getRoute(expensifyCard.cardID, route.params?.reportID, route.params?.reportActionID));
                    }}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    style={[styles.alignSelfStart, styles.mt3]}
                >
                    <Button.Text>{translate('activateCardPage.activateCard')}</Button.Text>
                </Button>
            )}
        </>
    );
}

export default IssueCardMessage;
