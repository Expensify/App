import type {NativeSyntheticEvent, TargetedEvent} from 'react-native';

/** Whether a blur event moves focus to another element inside the one that handles the event. Always false on native. */
type IsFocusMovingWithin = (event: NativeSyntheticEvent<TargetedEvent>) => boolean;

export default IsFocusMovingWithin;
