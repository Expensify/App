import type {DimensionValue} from 'react-native';

type WriteSidePanelDockProgress = (progress: number) => void;
type SubscribeToLiveSidePanelWidth = (listener: (width: number | undefined) => void) => () => void;
type GetSidePanelInsetStyleValue = (width: number) => DimensionValue;

export type {GetSidePanelInsetStyleValue, SubscribeToLiveSidePanelWidth, WriteSidePanelDockProgress};
