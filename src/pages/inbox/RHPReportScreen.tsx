import RHPTransitionEndedContext from '@components/RHPTransitionEndedContext';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {RightModalNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';

import React, {useEffect, useState} from 'react';

import ReportScreen from './ReportScreen';

type PageProps = PlatformStackScreenProps<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>;

// When switching search reports using arrows SET_PARAMS action is performed, but it's necessary to remount the whole component after changing the reportID due to the hooks dependencies.
// It's suggested to refactor hooks in ReportScreen to remove this file and perform SET_PARAMS without the report screen remount.
export default function RHPReportScreen({route, navigation}: PageProps) {
    const [didTransitionEnd, setDidTransitionEnd] = useState(false);

    useEffect(() => {
        // Same fallback as ScreenWrapper: on iOS, transitionEnd sometimes doesn't fire.
        const timeout = setTimeout(() => setDidTransitionEnd(true), CONST.SCREEN_TRANSITION_END_TIMEOUT);
        const unsubscribe = navigation.addListener('transitionEnd', (event) => {
            if (event.data?.closing) {
                return;
            }
            clearTimeout(timeout);
            setDidTransitionEnd(true);
        });
        return () => {
            clearTimeout(timeout);
            unsubscribe();
        };
    }, [navigation]);

    return (
        <RHPTransitionEndedContext.Provider value={didTransitionEnd}>
            <ReportScreen
                key={route.params?.reportID}
                route={route}
                navigation={navigation}
            />
        </RHPTransitionEndedContext.Provider>
    );
}
