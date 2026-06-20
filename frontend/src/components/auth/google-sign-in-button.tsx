'use client';

import { useCallback, useEffect, useRef } from 'react';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

let scriptLoading = false;
let scriptLoaded = false;
let gsiInitialized = false;
const loadCallbacks: Array<() => void> = [];

function loadGoogleScript(): Promise<void> {
  return new Promise((resolve) => {
    if (scriptLoaded && window.google?.accounts?.id) {
      resolve();
      return;
    }
    loadCallbacks.push(resolve);
    if (scriptLoading) return;
    scriptLoading = true;

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      scriptLoaded = true;
      loadCallbacks.splice(0).forEach((cb) => cb());
    };
    script.onerror = () => {
      scriptLoading = false;
      loadCallbacks.splice(0).forEach((cb) => cb());
    };
    document.head.appendChild(script);
  });
}

function measureButtonWidth(element: HTMLElement): number {
  const rect = element.getBoundingClientRect();
  const width = rect.width > 0 ? rect.width : element.parentElement?.getBoundingClientRect().width ?? 0;
  return Math.min(400, Math.max(240, Math.floor(width)));
}

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
  text?: 'continue_with' | 'signup_with' | 'signin_with';
  locale?: string;
  disabled?: boolean;
}

export function GoogleSignInButton({
  onCredential,
  text = 'continue_with',
  locale = 'en',
  disabled = false,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;

  const renderButton = useCallback(() => {
    const element = containerRef.current;
    if (!element || !window.google?.accounts?.id || !GOOGLE_CLIENT_ID) return;

    const width = measureButtonWidth(element);
    element.innerHTML = '';
    window.google.accounts.id.renderButton(element, {
      theme: 'outline',
      size: 'large',
      width,
      text,
      locale: locale.startsWith('sq') ? 'sq' : 'en',
      shape: 'rectangular',
    });
  }, [text, locale]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    let observer: ResizeObserver | undefined;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    loadGoogleScript().then(() => {
      if (cancelled || !containerRef.current || !window.google?.accounts?.id) return;

      if (!gsiInitialized) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => onCredentialRef.current(response.credential),
        });
        gsiInitialized = true;
      }

      requestAnimationFrame(() => {
        if (!cancelled) renderButton();
      });

      observer = new ResizeObserver(() => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(renderButton, 120);
      });
      observer.observe(containerRef.current);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (resizeTimer) clearTimeout(resizeTimer);
    };
  }, [renderButton]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div
      ref={containerRef}
      className="google-signin-button w-full min-h-11 overflow-hidden"
      style={{ pointerEvents: disabled ? 'none' : 'auto', opacity: disabled ? 0.5 : 1 }}
      aria-busy={disabled}
    />
  );
}
