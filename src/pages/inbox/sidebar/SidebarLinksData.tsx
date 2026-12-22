import type {TabSwipeAreaProps} from '@components/TabSwipeArea/types';

import useInboxTabSpanLifecycle from '@hooks/useInboxTabSpanLifecycle';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useSidebarOrderedReportsState} from '@hooks/useSidebarOrderedReports';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {EdgeInsets} from 'react-native-safe-area-context';

import {useIsFocused} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import {View} from 'react-native';

import InboxTabSwipeArea from './InboxTabSwipeArea';
import SidebarLinks from './SidebarLinks';

type SidebarLinksDataProps = Pick<TabSwipeAreaProps<string>, 'swipeProgress'> & {
    /** Safe area insets required for mobile devices margins */
    insets: EdgeInsets;

    /** Header to render as the report list's first item */
    listHeaderComponent?: React.ReactNode;
};

function SidebarLinksData({insets, listHeaderComponent, swipeProgress}: SidebarLinksDataProps) {
    const isFocused = useIsFocused();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [priorityMode = CONST.PRIORITY_MODE.DEFAULT] = useOnyx(ONYXKEYS.NVP_PRIORITY_MODE);

    const {orderedReportIDs} = useSidebarOrderedReportsState();

    const onLayout = useInboxTabSpanLifecycle();

    return (
        <View
            accessibilityElementsHidden={!isFocused}
            collapsable={false}
            accessibilityLabel={translate('sidebarScreen.listOfChats')}
            style={[styles.flex1, styles.h100]}
            onLayout={onLayout}
        >
            <InboxTabSwipeArea
                swipeProgress={swipeProgress}
                renderList={(reportIDs, tab) => (
                    <SidebarLinks
                        // Forwarded props:
                        insets={insets}
                        listHeaderComponent={listHeaderComponent}
                        priorityMode={priorityMode ?? CONST.PRIORITY_MODE.DEFAULT}
                        // Data props:
                        tab={tab}
                        reportIDs={reportIDs}
                        hasReportData={orderedReportIDs.length > 0}
                    />
                )}
            />
        </View>
    );
}

const WrappedSidebarLinksData = Sentry.withProfiler(SidebarLinksData);

export default WrappedSidebarLinksData;
