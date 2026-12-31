/**
 * Calls the handler on the hardware back button on native, and on Escape on web. The handler returns whether it used the press, and a used press goes
 * no further.
 */
type UseBackButtonHandler = (onBackButtonPress: () => boolean) => void;

export default UseBackButtonHandler;
