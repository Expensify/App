import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';

import BlockingView from './BlockingView';

type FullPageOfflineBlockingViewProps = ChildrenProps & {
    addBottomSafeAreaPadding?: boolean;
    addOfflineIndicatorBottomSafeAreaPadding?: boolean;
};

function FullPageOfflineBlockingView({children, addBottomSafeAreaPadding = true, addOfflineIndicatorBottomSafeAreaPadding = addBottomSafeAreaPadding}: FullPageOfflineBlockingViewProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['OfflineCloud']);

    const theme = useTheme();
    const styles = useThemeStyles();

    if (isOffline) {
        return (
            <BlockingView
                icon={icons.OfflineCloud}
                iconColor={theme.offline}
                title={translate('common.youAppearToBeOffline')}
                titleStyles={[styles.mt0, styles.mb2]}
                subtitle={translate('common.thisFeatureRequiresInternet')}
                subtitleStyle={styles.textSupporting}
                containerStyle={styles.gap5}
                addBottomSafeAreaPadding={addBottomSafeAreaPadding}
                addOfflineIndicatorBottomSafeAreaPadding={addOfflineIndicatorBottomSafeAreaPadding}
            />
        );
    }

    return children;
}

export default FullPageOfflineBlockingView;
