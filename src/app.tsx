import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  Link,
  Outlet,
  useLocation,
  useMatches,
  useNavigation,
} from 'react-router';

import { UpdateToast } from './pwa/update-toast';
import { isPageHandle, primaryNavigation } from './ui/shell-navigation';
import styles from './ui/shell.module.css';
import { useTheme } from './ui/theme';

/** Render the shared navigation and main landmark for study routes. */
export function App() {
  const matches = useMatches();
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const theme = useTheme();
  const content = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  const pages = matches.flatMap((match) =>
    isPageHandle(match.handle) ? [{ ...match.handle, to: match.pathname }] : [],
  );
  const current = pages.at(-1);
  const section = pages.find((page) => page.section)?.section;
  const sectionLink = section && primaryNavigation[section];
  const crumbs = [
    { title: 'Home', to: '/' },
    ...(sectionLink && !pages.some((page) => page.to === sectionLink.to)
      ? [{ title: sectionLink.label, to: sectionLink.to }]
      : []),
    ...pages.filter((page) => page.to !== '/'),
  ];

  const page = matches.at(-1)?.loaderData;
  const title =
    typeof page === 'object' &&
    page !== null &&
    'pageTitle' in page &&
    typeof page.pageTitle === 'string'
      ? page.pageTitle
      : current?.title;
  useLayoutEffect(() => {
    document.title =
      pathname === '/' || !title ? 'MechStudy' : `${title} | MechStudy`;
  }, [pathname, title]);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      if (content.current) content.current.scrollTop = 0;
      document.documentElement.scrollTop = 0;
      main.current?.focus({ preventScroll: true });
    }
  }, [pathname]);

  function currentSection(to: string) {
    if (to !== sectionLink?.to) return undefined;
    return to === current?.to ? 'page' : 'location';
  }

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main-content">
        Skip to main content
      </a>
      <header className={styles.header}>
        <Link className={styles.brand} to="/">
          <span className={styles.mark} aria-hidden="true">
            MS
          </span>
          MechStudy
        </Link>
      </header>
      <nav className={styles.primary} aria-label="Primary">
        <ul>
          {Object.values(primaryNavigation).map(({ label, to, icon }) => (
            <li key={to}>
              <Link to={to} aria-current={currentSection(to)}>
                <span className={styles.navIcon} aria-hidden="true">
                  {icon}
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className={styles.panel}>
        <div className={styles.content} ref={content} data-study-scroll>
          {pathname !== '/' && (
            <nav aria-label="Breadcrumbs" className={styles.breadcrumbs}>
              <ol>
                {crumbs.map((page, index) => (
                  <li key={page.to}>
                    {index > 0 && <span aria-hidden="true">/</span>}
                    {page === current ? (
                      <span aria-current="page">{page.title}</span>
                    ) : (
                      <Link to={page.to}>{page.title}</Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className={styles.loading} role="status">
            {navigation.state === 'loading' ? 'Loading page…' : ''}
          </div>
          <main
            className={styles.main}
            id="main-content"
            ref={main}
            tabIndex={-1}
          >
            <Outlet context={theme} />
          </main>
        </div>
        <UpdateToast />
      </div>
    </div>
  );
}
