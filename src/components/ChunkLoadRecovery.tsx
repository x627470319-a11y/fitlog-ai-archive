"use client";

import { useEffect } from "react";

const reloadKey = "fitlog.chunk-reload-once";

function getMessage(value: unknown) {
  if (value instanceof Error) {
    return `${value.name} ${value.message}`;
  }

  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object" && "message" in value) {
    return String((value as { message?: unknown }).message);
  }

  return "";
}

function isChunkLoadError(value: unknown) {
  return /ChunkLoadError|Loading chunk|failed to fetch dynamically imported module|Importing a module script failed|module script failed|dynamically imported module|Failed to load module script/i.test(
    getMessage(value)
  );
}

function getSessionFlag() {
  try {
    return window.sessionStorage.getItem(reloadKey);
  } catch {
    return null;
  }
}

function setSessionFlag() {
  try {
    window.sessionStorage.setItem(reloadKey, "1");
  } catch {
    // If sessionStorage is blocked, reloading once is still safer than staying blank.
  }
}

function clearSessionFlag() {
  try {
    window.sessionStorage.removeItem(reloadKey);
  } catch {
    // Ignore storage restrictions.
  }
}

export function ChunkLoadRecovery() {
  useEffect(() => {
    const clearReloadFlag = window.setTimeout(clearSessionFlag, 5000);

    function reloadOnce() {
      if (getSessionFlag() === "1") {
        return;
      }

      setSessionFlag();
      window.location.reload();
    }

    function onError(event: ErrorEvent) {
      if (isChunkLoadError(event.error) || isChunkLoadError(event.message)) {
        reloadOnce();
      }
    }

    function onUnhandledRejection(event: PromiseRejectionEvent) {
      if (isChunkLoadError(event.reason)) {
        reloadOnce();
      }
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      window.clearTimeout(clearReloadFlag);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return null;
}
