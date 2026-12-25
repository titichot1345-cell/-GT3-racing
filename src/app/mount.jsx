import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

const mountNode = document.getElementById('gt3-react-root');
if (!mountNode) throw new Error('Missing #gt3-react-root mount element');

createRoot(mountNode).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
