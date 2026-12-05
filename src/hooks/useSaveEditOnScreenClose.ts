/**
 * Runs an input's save when its screen closes while the user is still editing it. An input that saves on blur loses the
 * edit otherwise: on iOS and Android the header's back button dismisses the keyboard and goes back in the same press,
 * and the screen is gone by the time the input's blur arrives, so the blur never runs the save.
 */
import {useNavigation} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';

/**
 * @param isEditing - Whether the input is focused, so its blur has not run the save yet
 * @param save - The save the input runs on blur, which checks the edit the same way when it runs here
 */
function useSaveEditOnScreenClose(isEditing: boolean, save: () => void) {
    const navigation = useNavigation();

    // An effect event reads the latest edit when navigation calls it, without registering the listener again on
    // every keystroke.
    const saveIfEditing = useEffectEvent(() => {
        if (!isEditing) {
            return;
        }
        save();
    });

    // Only a screen that closes runs the save. An input can also unmount while its screen stays open, e.g. when the
    // expense is deleted or turns read only, and an edit saved then would write to an expense that can no longer take it.
    useEffect(() => navigation.addListener('beforeRemove', () => saveIfEditing()), [navigation]);
}

export default useSaveEditOnScreenClose;
