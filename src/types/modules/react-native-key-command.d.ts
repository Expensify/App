/* eslint-disable @typescript-eslint/naming-convention */
declare module 'react-native-key-command' {
    import type {KeyboardShortcutEvent} from '@src/types/utils/PlatformTypes';

    // eslint-disable-next-line no-restricted-syntax
    enum constants {
        keyInputDownArrow = 'keyInputDownArrow',
        keyInputEscape = 'keyInputEscape',
        keyInputLeftArrow = 'keyInputLeftArrow',
        keyInputRightArrow = 'keyInputRightArrow',
        keyInputUpArrow = 'keyInputUpArrow',
        keyInputEnter = 'keyInputEnter',
        keyModifierCapsLock = 'keyModifierCapsLock',
        keyModifierCommand = 'keyModifierCommand',
        keyModifierControl = 'keyModifierControl',
        keyModifierControlCommand = 'keyModifierControlCommand',
        keyModifierControlOption = 'keyModifierControlOption',
        keyModifierControlOptionCommand = 'keyModifierControlOptionCommand',
        keyModifierNumericPad = 'keyModifierNumericPad',
        keyModifierOption = 'keyModifierOption',
        keyModifierOptionCommand = 'keyModifierOptionCommand',
        keyModifierShift = 'keyModifierShift',
        keyModifierShiftCommand = 'keyModifierShiftCommand',
        keyModifierShiftControl = 'keyModifierShiftControl',
        keyModifierAlternate = 'keyModifierAlternate',
    }

    type KeyCommand = {input: string; modifierFlags?: string};

    function addListener(keyCommand: KeyCommand, callback: (keycommandEvent: KeyCommand, event: KeyboardShortcutEvent) => void): () => void;
    function registerKeyCommands(): void;
    function unregisterKeyCommands(): void;
    function eventEmitter(): void;

    export {constants, addListener, registerKeyCommands, unregisterKeyCommands, eventEmitter};
}
