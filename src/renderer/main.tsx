import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { DesktopWidget } from './components/DesktopWidget';
import './styles/index.css';

const isWidgetMode = new URLSearchParams(window.location.search).get('mode') === 'widget';
if (isWidgetMode) {
  document.documentElement.dataset.widget = 'true';
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isWidgetMode ? <DesktopWidget /> : <App />}
  </React.StrictMode>
);
