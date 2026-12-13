/**
 * Feed selector at the top of the Expensify Card list. It reads the policies, domains and card list that only its
 * description needs, so writes to them re-render this selector and not the whole card list page.
 */
import CardFeedIcon from '@components/CardFeedIcon';
import FeedSelector from '@components/FeedSelector';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getExpensifyCardFeedDescription} from '@libs/ExpensifyCardFeedSelectorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';

import Navigation from '@navigation/Navigation';

import variables from '@styles/variables';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {ExpensifyCardSettings} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type WorkspaceExpensifyCardListFeedSelectorProps = {
    fundID: number;
    cardSettings: OnyxEntry<ExpensifyCardSettings>;
    wrapperStyle?: StyleProp<ViewStyle>;
};

function WorkspaceExpensifyCardListFeedSelector({fundID, cardSettings, wrapperStyle}: WorkspaceExpensifyCardListFeedSelectorProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [domains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);

    return (
        <FeedSelector
            wrapperStyle={wrapperStyle}
            onFeedSelect={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_SELECT_FEED.path))}
            CardFeedIcon={
                <CardFeedIcon
                    isExpensifyCardFeed
                    iconProps={{
                        height: variables.cardIconHeight,
                        width: variables.cardIconWidth,
                        additionalStyles: styles.cardIcon,
                    }}
                />
            }
            feedName={translate('workspace.common.expensifyCard')}
            supportingText={getExpensifyCardFeedDescription(cardSettings, allPolicies, domains, fundID, cardList)}
        />
    );
}

export default WorkspaceExpensifyCardListFeedSelector;
