import { redirect } from 'react-router';

import { contentIndex } from '../../content/load';
import { z } from '../../content/schema/zod-browser';
import { holdUpdate } from '../../pwa/update-guard';
import { studyRepositories } from '../../storage/repositories';

import type { ActionFunctionArgs } from 'react-router';

const formValues = z.strictObject({
  name: z.string().trim(),
  reviewCap: z.string().regex(/^\d+$/u).transform(Number).pipe(z.int().min(0)),
});

/** Persist the setup form or the same study profile fields edited in Settings. */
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
      reviewCap: form.get('reviewCap'),
    });
    if (!values.success)
      return {
        message: 'Use a daily review cap of 0 or more.',
      };

    const passed = new Set(form.getAll('officialPass'));
    const initialPasses = new Set(form.getAll('initialOfficialPass'));
    const officialPasses = onboarding
      ? new Map(
          contentIndex.papers
            .filter(({ code }) => passed.has(code) !== initialPasses.has(code))
            .map(({ code }) => [code, passed.has(code)]),
        )
      : undefined;
    await studyRepositories.profile.saveStudyProfile(
      values.data,
      officialPasses,
    );
    return onboarding ? redirect('/') : { message: 'Study profile saved.' };
  } catch {
    return { message: 'Couldn’t save your study profile. Try again.' };
  } finally {
    release();
  }
}
