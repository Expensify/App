import type {OnboardingWorkEmailForm} from '@src/types/form';

import {onboardingWorkEmailSelector} from '@selectors/OnboardingWorkEmailForm';

describe('onboardingWorkEmailSelector', () => {
    it('returns undefined when the form is undefined', () => {
        // Given the work email form has not been filled in yet
        // When the selector runs on an undefined form
        // Then it returns undefined, so the purpose page translates the merge error without an email
        expect(onboardingWorkEmailSelector(undefined)).toBeUndefined();
    });

    it('returns the stored work email', () => {
        // Given a form holding the work email and other fields
        const form: OnboardingWorkEmailForm = {onboardingWorkEmail: 'tester@company.com', completedTaskReportActionID: '123'};

        // When the selector runs
        // Then it returns only the work email, which is the one field the purpose page renders
        expect(onboardingWorkEmailSelector(form)).toBe('tester@company.com');
    });
});
