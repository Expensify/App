import type {ComponentRef} from 'react';
import type {TextInput} from 'react-native';

type IsInputAutoFilled = (input: (ComponentRef<typeof TextInput> | HTMLElement) | null) => boolean;

export default IsInputAutoFilled;
