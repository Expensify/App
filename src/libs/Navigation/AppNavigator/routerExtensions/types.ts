import type {PlatformStackNavigationState} from '@libs/Navigation/PlatformStackNavigation/types';

import type CONST from '@src/CONST';

import type {CommonActions, NavigationRoute, ParamListBase, StackActionType} from '@react-navigation/native';

type PushParamsActionType = {
    type: typeof CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS;
    payload: {
        params: Record<string, unknown>;
    };
};

type PushParamsRouterAction = CommonActions.Action | StackActionType | PushParamsActionType;

type CustomHistoryEntry = NavigationRoute<ParamListBase, string> | string;

type PushParamsNavigationState = PlatformStackNavigationState<ParamListBase> & {
    /** Index of the history entry the navigator currently shows, which is not the last one after going back through params history */
    pushParamsHistoryPosition?: number;
};

export type {PushParamsRouterAction, PushParamsActionType, PushParamsNavigationState, CustomHistoryEntry};
