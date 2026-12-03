import { useEffect, useState } from '@wordpress/element';

const readWatchId = (): string => {
  return new URLSearchParams(window.location.search).get('watch') || '';
};

export const useFolderWatchRoute = () => {
  const [watchId, setWatchId] = useState(readWatchId);

  useEffect(() => {
    const onPopState = () => {
      setWatchId(readWatchId());
    };

    window.addEventListener('popstate', onPopState);

    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  /** `settings` also asks the detail page to open its settings drawer. */
  const openWatch = (id: string, options: { settings?: boolean } = {}) => {
    const url = new URL(window.location.href);
    url.searchParams.set('watch', id);

    if (options.settings) {
      url.searchParams.set('settings', '1');
    } else {
      url.searchParams.delete('settings');
    }

    window.history.pushState({}, '', url.toString());
    setWatchId(id);
  };

  const closeWatch = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('watch');
    url.searchParams.delete('settings');
    window.history.pushState({}, '', url.toString());
    setWatchId('');
  };

  return { watchId, openWatch, closeWatch };
};
