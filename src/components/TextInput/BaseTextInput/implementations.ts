import RNMarkdownTextInput from '@components/RNMarkdownTextInput';
import RNMaskedTextInput from '@components/RNMaskedTextInput';
import RNTextInput from '@components/RNTextInput';

import type {BaseTextInputProps, InputType} from './types';

type InputComponentType = React.ComponentType<BaseTextInputProps>;

const InputComponentMap = new Map<InputType, InputComponentType>([
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- RNTextInput expects a narrower AnimatedTextInputRef than BaseTextInputProps's BaseTextInputRef union, so it cannot assign directly to InputComponentType
    ['default', RNTextInput as InputComponentType],
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- RNMaskedTextInput accepts MaskedTextInputProps and a MaskedTextInput ref rather than the shared BaseTextInputProps contract
    ['mask', RNMaskedTextInput as InputComponentType],
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- RNMarkdownTextInput accepts MarkdownTextInputProps and an AnimatedMarkdownTextInputRef rather than the shared BaseTextInputProps contract
    ['markdown', RNMarkdownTextInput as InputComponentType],
]);

export default InputComponentMap;
