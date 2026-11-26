import { Link, useLoaderData } from 'react-router';

import { loadStudyGates, studyStatusLabels } from './study-gates';
import { contentIndex } from '../content/load';

/** Load the programme in study order with each paper's current status. */
export async function loader() {
  const gates = await loadStudyGates();
  return contentIndex.papers.map(({ code, title }) => ({
    code,
    title,
    access: gates.access(code),
    official: gates.officialPasses.has(code),
  }));
}

export default function StudyIndex() {
  const papers = useLoaderData<typeof loader>();
  return (
    <>
      <h1>Study</h1>
      <ul>
        {papers.map(({ code, title, access, official }) => (
          <li key={code}>
            <Link to={`/p/${code}`}>
              {code} {title}
            </Link>
            {' · '}
            {official
              ? 'Passed officially'
              : access.ahead
                ? 'Study ahead'
                : studyStatusLabels[access.status]}
          </li>
        ))}
      </ul>
      <Link to="/p/DE0000">Example paper</Link>
    </>
  );
}
