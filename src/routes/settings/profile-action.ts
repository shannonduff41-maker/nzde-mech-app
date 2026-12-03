import { redirect } from 'react-router';

import { contentIndex } from '../../content/load';
import { z } from '../../content/schema/zod-browser';
import { holdUpdate } from '../../pwa/update-guard';
import { studyRepositories } from '../../storage/repositories';

import type { ActionFunctionArgs } from 'react-router';

const optionalDate = z.union([z.iso.date(), z.literal('')]);
const formValues = z.strictObject({
  name: z.string().trim(),
  planStart: optionalDate,
  planEnd: optionalDate,
  reviewCap: z.string().regex(/^\d+$/u).transform(Number).pipe(z.int().min(0)),
});

/** Persist the setup form or the same study plan fields edited in Settings. */
export async function profileAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const onboarding = new URL(request.url).pathname === '/onboarding';
  const release = holdUpdate();
  try {
    if (onboarding && form.get('intent') === 'skip') {
      await studyRepositories.profile.skipOnboarding();
      return redirect('/');
    }
    const values = formValues.safeParse({
      name: form.get('name'),
      planStart: form.get('planStart') ?? '',
      planEnd: form.get('planEnd') ?? '',
      reviewCap: form.get('reviewCap'),
    });
    if (!values.success)
      return {
        message:
          'Check the dates you entered and use a daily review cap of 0 or more.',
      };
    const { planStart, planEnd } = values.data;
    if (planStart && planEnd && planEnd < planStart)
      return { message: 'Choose a planned end on or after the planned start.' };

    const passed = new Set(form.getAll('officialPass'));
    const initialPasses = new Set(form.getAll('initialOfficialPass'));
    const officialPasses = onboarding
      ? new Map(
          contentIndex.papers
            .filter(({ code }) => passed.has(code) !== initialPasses.has(code))
            .map(({ code }) => [code, passed.has(code)]),
        )
      : undefined;
    await studyRepositories.profile.savePlan(
      {
        ...values.data,
        planStart: planStart || undefined,
        planEnd: planEnd || undefined,
      },
      officialPasses,
    );
    return onboarding ? redirect('/') : { message: 'Study profile saved.' };
  } catch {
    return { message: 'Couldn’t save your study profile. Try again.' };
  } finally {
    release();
  }
}
