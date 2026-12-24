import type TabBarBottomContentProps from '@components/Navigation/TabBarBottomContent/types';
import type {ScreenWrapperContainerProps} from '@components/ScreenWrapper/ScreenWrapperContainer';
import type {ScreenWrapperOfflineIndicatorsProps} from '@components/ScreenWrapper/ScreenWrapperOfflineIndicators';

type TabRootScreenWrapperProps = Pick<ScreenWrapperContainerProps, 'bottomContent' | 'bottomContentStyle' | 'enableEdgeToEdgeBottomSafeAreaPadding'> &
    Pick<ScreenWrapperOfflineIndicatorsProps, 'offlineIndicatorStyle'>;

type UseTabRootScreenWrapperProps = (selectedTab: TabBarBottomContentProps['selectedTab']) => TabRootScreenWrapperProps;

export default UseTabRootScreenWrapperProps;
