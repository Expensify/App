import type ReportKeyboardAvoidingViewProps from './types';

const shouldMoveReportWithKeyboard = false;

function ReportKeyboardAvoidingView({children}: ReportKeyboardAvoidingViewProps) {
    return children;
}

export default ReportKeyboardAvoidingView;
export {shouldMoveReportWithKeyboard};
