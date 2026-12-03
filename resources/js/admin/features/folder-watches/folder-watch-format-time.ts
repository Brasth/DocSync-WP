import { __, sprintf } from '@wordpress/i18n';

export const formatShortDateTime = (value?: string): string => {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

export const formatScanTiming = (lastScanAt?: string, nextScanAt?: string): { label: string; title: string } => {
  const parts: string[] = [];
  const titleParts: string[] = [];

  if (lastScanAt) {
    parts.push(sprintf(
      /* translators: %s: formatted date/time. */
      __('Last: %s', 'brasth-document-sync-for-google-docs'),
      formatShortDateTime(lastScanAt)
    ));
    titleParts.push(sprintf(
      /* translators: %s: ISO timestamp. */
      __('Last scan: %s', 'brasth-document-sync-for-google-docs'),
      lastScanAt
    ));
  }

  if (nextScanAt) {
    parts.push(sprintf(
      /* translators: %s: formatted date/time. */
      __('Next: %s', 'brasth-document-sync-for-google-docs'),
      formatShortDateTime(nextScanAt)
    ));
    titleParts.push(sprintf(
      /* translators: %s: ISO timestamp. */
      __('Next scan: %s', 'brasth-document-sync-for-google-docs'),
      nextScanAt
    ));
  }

  if (parts.length === 0) {
    return {
      label: __('Not scheduled', 'brasth-document-sync-for-google-docs'),
      title: ''
    };
  }

  return {
    label: parts.join(' · '),
    title: titleParts.join(' · ')
  };
};

const scanDate = (value?: string): Date | null => {
  if (!value) {
    return null;
  }

  const date = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value);

  return Number.isNaN(date.getTime()) ? null : date;
};

/** "6:02 PM" today, otherwise "Oct 10, 2:00 AM". Empty when unknown. */
export const formatBoardTime = (value?: string, now = new Date()): string => {
  const date = scanDate(value);

  if (!date) {
    return '';
  }

  const today = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();

  return today
    ? date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/** "Oct 8" for inventory rows. */
export const formatBoardDay = (value?: string): string => {
  const date = scanDate(value);

  return date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
};

/** Detail header line, "Last scan 6:02 PM · next scan 6:02 PM"; only known parts are shown. */
export const formatScanLine = (lastScanAt?: string, nextScanAt?: string, paused = false): string => {
  const last = formatBoardTime(lastScanAt);
  const next = paused ? '' : formatBoardTime(nextScanAt);
  const parts = [
    /* translators: %s: time of the last folder scan. */
    last ? sprintf(__('Last scan %s', 'brasth-document-sync-for-google-docs'), last) : '',
    next && last
      /* translators: %s: time of the next folder scan, after the last scan time. */
      ? sprintf(__('next scan %s', 'brasth-document-sync-for-google-docs'), next)
      /* translators: %s: time of the next folder scan. */
      : next ? sprintf(__('Next scan %s', 'brasth-document-sync-for-google-docs'), next) : ''
  ].filter(Boolean);

  return parts.join(' · ');
};
