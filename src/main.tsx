import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import { router } from './router';
import { readTheme } from './ui/theme';
import './ui/tokens.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('The application root is missing.');
}

// Apply the stored appearance while the router is still loading the first route.
document.documentElement.dataset.theme = readTheme();

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
