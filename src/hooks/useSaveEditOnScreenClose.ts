/**
 * Runs an input's save when its screen closes while the user is still editing it. An input that saves on blur loses the
 * edit otherwise: on iOS and Android the header's back button dismisses the keyboard and goes back in the same press,
 * and the screen is gone by the time the input's blur arrives, so the blur never runs the save.
 */
import {useNavigation} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef} from 'react';

/**
 * @param isEditing - Whether the input is focused, so its blur has not run the save yet
 * @param save - The save the input runs on blur, which checks the edit the same way when it runs here
 */
function useSaveEditOnScreenClose(isEditing: boolean, save: () => void) {
    const navigation = useNavigation();
    const isScreenClosingRef = useRef(false);

    // An effect event reads the latest edit when it runs, which the cleanup of an effect that runs once would not see.
    const saveIfEditing = useEffectEvent(() => {
        if (!isEditing) {
            return;
        }
        save();
    });

    // The save waits for the input to unmount instead of running as the screen starts to close, because a screen that
    // animates out can still deliver the blur, which saves on its own and leaves nothing to save here.
    useEffect(
        () =>
            navigation.addListener('beforeRemove', () => {
                isScreenClosingRef.current = true;
            }),
        [navigation],
    );

    // An input also unmounts while its screen stays open, e.g. when the expense is deleted or turns read only, and an
    // edit saved then would write to an expense that can no longer take it.
    useEffect(
        () => () => {
            if (!isScreenClosingRef.current) {
                return;
            }
            saveIfEditing();
        },
        [],
    );
}

export default useSaveEditOnScreenClose;
