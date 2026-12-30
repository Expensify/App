import type GetDOMKeyboardEvent from './types';

const getDOMKeyboardEvent: GetDOMKeyboardEvent = ({nativeEvent}) => (nativeEvent instanceof KeyboardEvent ? nativeEvent : undefined);

export default getDOMKeyboardEvent;
