import { createBrowserRouter } from 'react-router';

import { App } from './app';
import { Hello } from './routes/dashboard/hello';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: App,
    children: [{ index: true, Component: Hello }],
  },
]);
