import useConciergeConversationToOpen from '@hooks/useConciergeConversationToOpen';
import useOnyx from '@hooks/useOnyx';

import clearSelectedText from '@libs/clearSelectedText/clearSelectedText';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {getTabNavigatorStateKey} from '@libs/Navigation/helpers/tabNavigatorUtils';
import Navigation from '@libs/Navigation/Navigation';

import navigationRef from '@navigation/navigationRef';

import {openConciergeConversation} from '@userActions/ConciergeThreads';

import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {TabActions} from '@react-navigation/native';

/** Returns the handler that opens the Concierge page on the most recent unread conversation, or on a new conversation. */
function useConciergeTabNavigation(isConciergeSelected: boolean) {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const findOrCreateConciergeConversation = useConciergeConversationToOpen();

    return () => {
        if (isConciergeSelected) {
            return;
        }
        clearSelectedText();
        interceptAnonymousUser(() => {
            // While the app loads there is no Concierge DM yet, so the page opens on its loading screen and then shows the DM
            const reportID = findOrCreateConciergeConversation();

            // Jumping to the existing tab keeps the Concierge page mounted, where a navigation to its path would push a new tab navigator
            const tabNavigatorStateKey = getTabNavigatorStateKey(navigationRef.getRootState());
            if (!tabNavigatorStateKey) {
                if (reportID) {
                    openConciergeConversation(reportID);
                } else {
                    Navigation.navigate(ROUTES.CONCIERGE_CHATS);
                }
                return;
            }
            navigationRef.dispatch({
                ...TabActions.jumpTo(NAVIGATORS.CONCIERGE_SPLIT_NAVIGATOR, reportID ? {screen: SCREENS.REPORT, params: {reportID}} : undefined),
                target: tabNavigatorStateKey,
            });
        }, session);
    };
}

export default useConciergeTabNavigation;
