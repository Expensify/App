import type {EventConsumer} from '@react-navigation/native';
import type {NativeStackNavigationEventMap} from '@react-navigation/native-stack';

type StackStateLike = {
    routes: Array<{key: string; name: string}>;
};

// The descriptors are typed by hand because the platform stack's `PlatformSpecificEventMap` is set to an options type, so
// its events would carry no `closing` data.
type UseReportTabRootRevealing = (state: StackStateLike, descriptors: Record<string, {navigation: EventConsumer<NativeStackNavigationEventMap>} | undefined>) => void;

export default UseReportTabRootRevealing;
