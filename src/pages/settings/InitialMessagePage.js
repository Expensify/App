import React, {useEffect} from 'react';
import {useOnyx} from 'react-native-onyx';
import {useNavigation} from '@react-navigation/native';
import CONST from '../../constants';
import {refreshInboxUnreadCount} from '../../libs/ReportActionsUtils';

/**
 * Deep link entry point. Ensures inbox badge is refreshed after navigation.
 */
export default function InitialMessagePage({route}) {
    const navigation = useNavigation();
    const [session] = useOnyx(CONST.ONYX_KEY.SESSION);

    useEffect(() => {
        // When deep link opens the app, refresh stale inbox badge
        if (route?.params?.deepLink === true) {
            refreshInboxUnreadCount(navigation);
        }
    }, [route?.params?.deepLink]);

    // Render null if session not ready
    if (!session) {
        return null;
    }

    // Navigation is handled by parent; this page is a trampoline
    return null;
}
