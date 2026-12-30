import type {NavigationState, PartialState} from '@react-navigation/native';

type ClearSessionStorage = () => void;
type ClearLastVisitedTabPaths = () => void;
type SaveTabPathToSessionStorage = (url: string) => void;
type GetTabStateFromSessionStorage = () => PartialState<NavigationState> | undefined;

export type {ClearSessionStorage, ClearLastVisitedTabPaths, SaveTabPathToSessionStorage, GetTabStateFromSessionStorage};
