import { useEffect, useState } from 'react';
import { isRunningAsInstalledPwa, readBrowserPwaSnapshot } from '../utils/pwaDisplayMode';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let cachedIsInstalled = false;
let globalListenersAttached = false;
const promptSubscribers = new Set<(ev: BeforeInstallPromptEvent | null) => void>();
const installedSubscribers = new Set<(installed: boolean) => void>();

function ensureGlobalPwaListeners() {
  if (typeof window === 'undefined' || globalListenersAttached) return;
  globalListenersAttached = true;

  if (isRunningAsInstalledPwa(readBrowserPwaSnapshot())) {
    cachedIsInstalled = true;
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedDeferredPrompt = e as BeforeInstallPromptEvent;
    promptSubscribers.forEach((cb) => cb(cachedDeferredPrompt));
  });

  window.addEventListener('appinstalled', () => {
    cachedIsInstalled = true;
    cachedDeferredPrompt = null;
    installedSubscribers.forEach((cb) => cb(true));
    promptSubscribers.forEach((cb) => cb(null));
  });
}

if (typeof window !== 'undefined') {
  ensureGlobalPwaListeners();
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => cachedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return cachedIsInstalled || isRunningAsInstalledPwa(readBrowserPwaSnapshot());
  });
  const [isIOS, setIsIOS] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
  });

  useEffect(() => {
    ensureGlobalPwaListeners();
    setIsInstalled(cachedIsInstalled || isRunningAsInstalledPwa(readBrowserPwaSnapshot()));
    setIsIOS(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));
    setDeferredPrompt(cachedDeferredPrompt);

    const onPromptChange = (ev: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(ev);
    };
    const onInstalledChange = (val: boolean) => {
      setIsInstalled(val);
    };

    promptSubscribers.add(onPromptChange);
    installedSubscribers.add(onInstalledChange);

    // Also listen for display-mode media query changes
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onMqChange = () => {
      if (isRunningAsInstalledPwa(readBrowserPwaSnapshot())) {
        cachedIsInstalled = true;
        setIsInstalled(true);
      }
    };
    mq?.addEventListener?.('change', onMqChange);

    return () => {
      promptSubscribers.delete(onPromptChange);
      installedSubscribers.delete(onInstalledChange);
      mq?.removeEventListener?.('change', onMqChange);
    };
  }, []);

  const install = async () => {
    const promptEv = deferredPrompt || cachedDeferredPrompt;
    if (!promptEv) return false;
    await promptEv.prompt();
    const { outcome } = await promptEv.userChoice;
    if (outcome === 'accepted') {
      cachedIsInstalled = true;
      cachedDeferredPrompt = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}
