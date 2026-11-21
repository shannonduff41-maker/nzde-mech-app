import { Link } from 'react-router';

import styles from './dashboard.module.css';
import { Card } from '../../ui/components/card';

const sections = [
  {
    title: 'Study',
    description: 'Browse papers, modules and lessons.',
    to: '/study',
  },
  {
    title: 'Practise',
    description: 'Work through questions one step at a time.',
    to: '/practice/weak-spots',
  },
  {
    title: 'Review',
    description: 'Revisit material you’ve studied.',
    to: '/review',
  },
  {
    title: 'Formulas',
    description: 'Find formula sheets by paper.',
    to: '/formulas',
  },
];

export default function Dashboard() {
  return (
    <>
      <div className={styles.intro}>
        <h1>Diploma Mech</h1>
        <p>
          Study companion for the New Zealand Diploma in Engineering
          (Mechanical).
        </p>
      </div>
      <section className={styles.sections} aria-labelledby="study-tools">
        <h2 id="study-tools">Study tools</h2>
        <ul>
          {sections.map(({ title, description, to }) => (
            <li key={to}>
              <Card>
                <h3>
                  <Link to={to}>
                    {title} <span aria-hidden="true">→</span>
                  </Link>
                </h3>
                <p>{description}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
