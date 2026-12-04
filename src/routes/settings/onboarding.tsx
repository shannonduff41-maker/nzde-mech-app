import { useLoaderData } from 'react-router';

import { ProfileForm } from './profile-form';
import { studyRepositories } from '../../storage/repositories';

export function loader() {
  return studyRepositories.profile.get('me');
}

export default function Onboarding() {
  const profile = useLoaderData<typeof loader>();
  return (
    <>
      <h1 data-settings>Set up your study profile</h1>
      <p>You can change these details later in Settings.</p>
      <ProfileForm profile={profile} onboarding />
    </>
  );
}
