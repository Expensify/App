import type {addEventListener, configure, fetch, NetInfoState, refresh, useNetInfo} from '@react-native-community/netinfo';

// This file replaces the package root in Jest, so the enums come from the package's own types file
import {NetInfoCellularGeneration, NetInfoStateType} from '@react-native-community/netinfo/src/internal/types';

const defaultState: NetInfoState = {
    type: NetInfoStateType.cellular,
    isConnected: true,
    isInternetReachable: true,
    details: {
        isConnectionExpensive: true,
        cellularGeneration: NetInfoCellularGeneration['3g'],
        carrier: 'T-Mobile',
    },
};

type NetInfoMock = {
    configure: typeof configure;
    fetch: typeof fetch;
    refresh: typeof refresh;
    addEventListener: typeof addEventListener;
    useNetInfo: typeof useNetInfo;
};

const netInfoMock: NetInfoMock = {
    configure: () => {},
    fetch: () => Promise.resolve(defaultState),
    refresh: () => Promise.resolve(defaultState),
    addEventListener: () => () => {},
    useNetInfo: () => defaultState,
};

export default netInfoMock;
