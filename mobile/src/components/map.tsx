import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useRef } from 'react';
import { WebView } from 'react-native-webview';

import { mapHtml, type MapProps } from './map-html';

/** Phone version. The web version is in map.web.tsx. */
export function TripMap(props: MapProps) {
  const { points, center, line, dark, selectedId, onSelect } = props;
  const view = useRef<WebView<object>>(null);
  const html = useMemo(() => mapHtml({ points, center, line, dark }), [points, center, line, dark]);
  useEffect(() => {
    if (selectedId) view.current?.injectJavaScript(`window.show&&window.show(${JSON.stringify(selectedId)});true;`);
  }, [selectedId]);
  return (
    <WebView<object>
      ref={view} style={{ flex: 1, backgroundColor: 'transparent' }} originWhitelist={['*']} source={{ html }} javaScriptEnabled setSupportMultipleWindows={false}
      onMessage={(e) => {
        try { const m = JSON.parse(e.nativeEvent.data); if (m.type === 'select') onSelect?.(m.id); } catch { /* not ours */ }
      }}
      // Attribution links open in the browser, not inside the map.
      onShouldStartLoadWithRequest={(r) => {
        if (/^https?:/.test(r.url) && r.navigationType === 'click') { WebBrowser.openBrowserAsync(r.url); return false; }
        return true;
      }}
    />
  );
}
