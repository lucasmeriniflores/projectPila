import {createRoot} from 'react-dom/client';
import { AppRoot } from './AppRoot.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Register service worker only in production; clear any leftover dev SW caches
if (import.meta.env.PROD) {
  registerSW({ immediate: true });
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      void registration.unregister();
    });
  });
}

if (typeof document !== 'undefined') {
  const isEditableTarget = (target: EventTarget | null): boolean => {
    if (!target) return false;
    const el =
      target instanceof Element
        ? target
        : (target as Node).parentElement;
    return Boolean(el?.closest('input, textarea, [contenteditable="true"]'));
  };

  document.addEventListener('dragstart', (event) => {
    if (!isEditableTarget(event.target)) {
      event.preventDefault();
    }
  });

  document.addEventListener('selectstart', (event) => {
    if (!isEditableTarget(event.target)) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(<AppRoot />);
