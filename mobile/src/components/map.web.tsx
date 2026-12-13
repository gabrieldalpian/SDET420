import { useEffect, useMemo, useRef } from 'react';

import { mapHtml, type MapProps } from './map-html';

export function TripMap({ points, center, line, dark, selectedId, onSelect }: MapProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => mapHtml({ points, center, line, dark }), [points, center, line, dark]);
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      try { const m = JSON.parse(e.data); if (m.type === 'select') onSelect?.(m.id); } catch { /* not ours */ }
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onSelect]);
  useEffect(() => { if (selectedId) frame.current?.contentWindow?.postMessage(`show:${selectedId}`, '*'); }, [selectedId]);
  return <iframe ref={frame} title="Map" srcDoc={html} sandbox="allow-scripts allow-popups" style={{ border: 0, width: '100%', height: '100%' }} />;
}
