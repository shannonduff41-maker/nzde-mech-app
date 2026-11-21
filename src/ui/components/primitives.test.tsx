import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { Badge } from './badge';
import { Button } from './button';
import { Card } from './card';
import { Dialog } from './dialog';
import { Disclosure } from './disclosure';
import { EmptyState } from './empty-state';
import { ProgressRing } from './progress-ring';
import { Tabs } from './tabs';
import { Toast } from './toast';

afterEach(cleanup);

test('Button invokes its action without submitting the form unless requested', () => {
  const onClick = vi.fn();
  const onSubmit = vi.fn((event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
  });
  const { rerender } = render(
    <form onSubmit={onSubmit}>
      <Button onClick={onClick}>Apply</Button>
    </form>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(onClick).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();

  rerender(
    <form onSubmit={onSubmit}>
      <Button type="submit" variant="secondary">
        Save
      </Button>
    </form>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSubmit).toHaveBeenCalledOnce();
});

test('Card preserves headings and interactive content', () => {
  render(
    <Card>
      <h2>Study details</h2>
      <a href="/study">Open study</a>
    </Card>,
  );
  expect(screen.getByRole('heading', { name: 'Study details' })).toBeTruthy();
  expect(
    screen.getByRole('link', { name: 'Open study' }).getAttribute('href'),
  ).toBe('/study');
});

test('Badge communicates status using text', () => {
  render(<Badge>In progress</Badge>);
  expect(screen.getByText('In progress')).toBeTruthy();
});

test('Disclosure uses a native summary and reveals content when expanded', () => {
  render(
    <Disclosure label="Study details">
      <p>One session completed.</p>
    </Disclosure>,
  );
  const summary = screen.getByText('Study details');
  const details = summary.closest('details');
  expect(details?.open).toBe(false);
  expect(summary.tagName).toBe('SUMMARY');
  fireEvent.click(summary);
  expect(details?.open).toBe(true);
  expect(
    within(details ?? document.body).getByText('One session completed.'),
  ).toBeTruthy();
  fireEvent.click(summary);
  expect(details?.open).toBe(false);
});

test('EmptyState exposes its title at the requested heading level and its next action', () => {
  render(
    <EmptyState title="No results" heading="h1">
      <a href="/study">Browse papers</a>
    </EmptyState>,
  );
  expect(
    screen.getByRole('heading', { level: 1, name: 'No results' }),
  ).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Browse papers' })).toBeTruthy();
});

test.each([
  [48.6, 49],
  [-2, 0],
  [Infinity, 0],
  [105, 100],
])('ProgressRing exposes %s as %s percent', (value, expected) => {
  render(<ProgressRing label="Completion" value={value} />);
  expect(
    screen
      .getByRole('progressbar', { name: 'Completion' })
      .getAttribute('aria-valuenow'),
  ).toBe(String(expected));
  expect(screen.getByText(`${String(expected)}%`)).toBeTruthy();
});

test('Toast updates an existing polite status, leaves focus in place and supports dismissal', () => {
  const dismiss = vi.fn();
  const { rerender } = render(
    <>
      <Button>Queue</Button>
      <Toast message="" />
    </>,
  );
  const status = screen.getByRole('status');
  const trigger = screen.getByRole('button', { name: 'Queue' });
  trigger.focus();
  rerender(
    <>
      <Button>Queue</Button>
      <Toast message="Queue checked." onDismiss={dismiss} />
    </>,
  );
  expect(screen.getByRole('status')).toBe(status);
  expect(status.textContent).toBe('Queue checked.');
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }));
  expect(dismiss).toHaveBeenCalledOnce();
});

test('Tabs selects the associated panel on click and wraps arrow focus in both directions', () => {
  render(
    <Tabs
      label="Activity"
      tabs={[
        { id: 'study', label: 'Study', panel: <p>Study panel</p> },
        { id: 'review', label: 'Review', panel: <p>Review panel</p> },
        { id: 'exams', label: 'Exams', panel: <p>Exam panel</p> },
      ]}
    />,
  );
  const study = screen.getByRole('tab', { name: 'Study', selected: true });
  const review = screen.getByRole('tab', { name: 'Review' });
  const exams = screen.getByRole('tab', { name: 'Exams' });
  expect(
    within(screen.getByRole('tabpanel', { name: 'Study' })).getByText(
      'Study panel',
    ),
  ).toBeTruthy();
  expect(screen.getAllByRole('tabpanel')).toHaveLength(1);

  fireEvent.keyDown(study, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(exams);
  expect(exams.getAttribute('aria-selected')).toBe('true');
  expect(study.tabIndex).toBe(-1);

  fireEvent.keyDown(exams, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(study);
  fireEvent.keyDown(study, { key: 'End' });
  expect(document.activeElement).toBe(exams);
  fireEvent.keyDown(exams, { key: 'Home' });
  expect(document.activeElement).toBe(study);

  fireEvent.click(review);
  expect(screen.getByRole('tabpanel', { name: 'Review' })).toBeTruthy();
  expect(review.tabIndex).toBe(0);
});

describe('Dialog', () => {
  // jsdom exposes the element but leaves its native modal methods unimplemented.
  beforeAll(() => {
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: {
        configurable: true,
        value(this: HTMLDialogElement) {
          this.open = true;
        },
      },
      close: {
        configurable: true,
        value(this: HTMLDialogElement) {
          this.open = false;
        },
      },
    });
  });

  afterAll(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  });

  function Example() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button
          onClick={() => {
            setOpen(true);
          }}
        >
          Open
        </Button>
        <Dialog
          title="Example"
          open={open}
          onDismiss={() => {
            setOpen(false);
          }}
        >
          <p>Example content.</p>
        </Dialog>
      </>
    );
  }

  test('shows a labelled modal and honours its Close button', () => {
    render(<Example />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    const dialog = screen.getByRole('dialog', { name: 'Example' });
    expect(within(dialog).getByText('Example content.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('forwards native cancellation to the owner', () => {
    render(<Example />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog', { name: 'Example' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
