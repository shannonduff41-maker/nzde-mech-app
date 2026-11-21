import { useRef, useState } from 'react';

import { Badge } from '../../ui/components/badge';
import { Button } from '../../ui/components/button';
import { Card } from '../../ui/components/card';
import { Dialog } from '../../ui/components/dialog';
import { Disclosure } from '../../ui/components/disclosure';
import { EmptyState } from '../../ui/components/empty-state';
import { ProgressRing } from '../../ui/components/progress-ring';
import { Tabs } from '../../ui/components/tabs';
import { Toast } from '../../ui/components/toast';

export default function Components() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [message, setMessage] = useState('');
  const queueButton = useRef<HTMLButtonElement>(null);

  return (
    <>
      <h1>Components</h1>
      <Card>
        <h2>Study status</h2>
        <Badge>In progress</Badge>
        <ProgressRing label="Sample completion" value={75} />
        <Disclosure label="Study details">
          <p>Three of four sessions completed.</p>
        </Disclosure>
      </Card>
      <Tabs
        label="Sample activity"
        tabs={[
          { id: 'study', label: 'Study', panel: <p>Sample study activity.</p> },
          {
            id: 'review',
            label: 'Review',
            panel: <p>Sample review activity.</p>,
          },
        ]}
      />
      <EmptyState title="No items to review">
        <p>Review items will appear here after a study session.</p>
        <Button
          ref={queueButton}
          onClick={() => {
            setMessage('Review queue checked.');
          }}
        >
          Check queue
        </Button>
        <Toast
          message={message}
          onDismiss={() => {
            setMessage('');
            queueButton.current?.focus();
          }}
        />
      </EmptyState>
      <div>
        <Button
          variant="secondary"
          onClick={() => {
            setDialogOpen(true);
          }}
        >
          Open sample dialog
        </Button>
      </div>
      <Dialog
        title="Sample dialog"
        open={dialogOpen}
        onDismiss={() => {
          setDialogOpen(false);
        }}
      >
        <p>You can dismiss this dialog with Escape or Close.</p>
      </Dialog>
    </>
  );
}
