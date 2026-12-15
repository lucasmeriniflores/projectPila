import React, { useEffect, useState } from 'react';
import App from './App';
import { LandingSite } from './components/LandingSite';
import {
  isRunningAsInstalledPwa,
  readBrowserPwaSnapshot,
  shouldShowLandingSite,
} from './utils/pwaDisplayMode';

export const AppRoot: React.FC = () => {
  const [hasEnteredApp, setHasEnteredApp] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return !shouldShowLandingSite(readBrowserPwaSnapshot(), false);
  });

  useEffect(() => {
    if (hasEnteredApp || typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const checkStandalone = () => {
      if (isRunningAsInstalledPwa(readBrowserPwaSnapshot())) {
        setHasEnteredApp(true);
      }
    };
    mq?.addEventListener?.('change', checkStandalone);
    return () => {
      mq?.removeEventListener?.('change', checkStandalone);
    };
  }, [hasEnteredApp]);

  if (!hasEnteredApp) {
    return (
      <LandingSite
        onEnterApp={() => {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          setHasEnteredApp(true);
        }}
      />
    );
  }

  return <App />;
};
