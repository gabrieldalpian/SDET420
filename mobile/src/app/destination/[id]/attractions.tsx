/** Screen 10. Attractions near a destination. */
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable } from 'react-native';

import { Async, DataNote, Empty, Screen } from '@/components/screen';
import { AttractionRow, FavoriteButton } from '@/components/trip';
import { Chips, Field, List, T } from '@/components/ui';
import { place } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { plural } from '@/lib/format';
import type { Attraction, Destination } from '@/lib/types';

interface Data { destination: Destination; attractions: Attraction[]; counts: Record<string, number>; total: number; fetchedAt: string | null; stale: boolean; source: string }
const PAGE = 30;

export default function Attractions() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useCloud<Data>('recommendAttractions', { destinationId: id });
  const [category, setCategory] = useState<string | null>(null);
  const [indoor, setIndoor] = useState(false);
  const [text, setText] = useState('');
  const [shown, setShown] = useState(PAGE);
  const d = state.data;
  const list = useMemo(() => (d?.attractions ?? []).filter((a) => (!category || a.category === category) && (!indoor || a.indoor) && a.name.toLowerCase().includes(text.trim().toLowerCase())), [d, category, indoor, text]);
  const chips = [{ value: 'indoor', label: 'Indoor', icon: 'umbrella' as const }, ...Object.entries(d?.counts ?? {}).sort((a, b) => b[1] - a[1]).map(([k, count]) => ({ value: k, label: place(k).label, icon: place(k).icon, count }))];
  const toggle = (v: string) => { setShown(PAGE); if (v === 'indoor') setIndoor(!indoor); else setCategory(v === category ? null : v); };
  return (
    <Screen title="Sights" subtitle={d?.destination.name} state={state}>
      <Async state={state} loading="Looking for sights. The first visit to a city takes up to half a minute.">
        {(data) => data.total === 0 ? <Empty icon="map-marker-off-outline" title="No sights found" text="We did not find notable places near this city." /> : (
          <>
            <Field label="Filter by name" icon="magnify" value={text} onChangeText={setText} autoCorrect={false} />
            <Chips color="brown" options={chips} selected={[...(indoor ? ['indoor'] : []), ...(category ? [category] : [])]} onToggle={toggle} />
            {list.length ? (
              <>
                <T kind="small" tone="muted">{`${plural(list.length, 'sight')}, best matches for your interests first`}</T>
                <List>{list.slice(0, shown).map((a) => <AttractionRow key={a.id} attraction={a} right={<FavoriteButton kind="attraction" id={a.id} value={!!a.favorite} onChange={(favorite) => state.setData({ ...data, attractions: data.attractions.map((x) => (x.id === a.id ? { ...x, favorite } : x)) })} />} />)}</List>
                {list.length > shown ? <Pressable accessibilityRole="button" onPress={() => setShown(shown + PAGE)} style={{ padding: 14 }}><T kind="strong" tone="greenText" center>Show more</T></Pressable> : null}
              </>
            ) : <Empty icon="filter-off-outline" title="Nothing matches these filters" />}
            <DataNote source={data.source === 'overpass' ? 'Places: © OpenStreetMap contributors. Photos: Wikipedia' : 'Places and photos: Wikipedia (the OpenStreetMap service is busy)'} at={data.fetchedAt} stale={data.stale} />
          </>
        )}
      </Async>
    </Screen>
  );
}
