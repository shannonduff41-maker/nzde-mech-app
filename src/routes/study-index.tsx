import { useLoaderData } from 'react-router';

import { loadStudyGates, studyStatusLabels } from './study-gates';
import { contentIndex } from '../content/load';
import { StudyLink } from '../ui/components/study-link';
import styles from '../ui/shell.module.css';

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
      <ul className={styles.routeLinks}>
        {papers.map(({ code, title, access, official }) => (
          <li key={code}>
            <StudyLink
              to={`/p/${code}`}
              status={
                official
                  ? 'Passed officially'
                  : access.ahead
                    ? 'Study ahead'
                    : studyStatusLabels[access.status]
              }
            >
              {code} {title}
            </StudyLink>
          </li>
        ))}
      </ul>
      <StudyLink to="/p/DE0000" status="Example">
        Example paper
      </StudyLink>
    </>
  );
}
