/** Screen 12. Favorites. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Async, Empty, Screen } from '@/components/screen';
import { AttractionRow, DestinationCard, FavoriteButton } from '@/components/trip';
import { List, Segments } from '@/components/ui';
import { useCloud } from '@/lib/cloud';
import type { Attraction, Destination } from '@/lib/types';

interface Data { destinations: Destination[]; attractions: Attraction[] }
export default function Favorites() {
  const [tab, setTab] = useState<'cities' | 'sights'>('cities');
  const state = useCloud<Data>('listFavorites');
  const explore = { label: 'Explore cities', onPress: () => router.push('/explore') };
  return (
    <Screen title="Favorites" state={state}>
      <Async state={state}>
        {(d) => (
          <>
            <Segments value={tab} onChange={setTab} options={[{ value: 'cities', label: `Cities (${d.destinations.length})` }, { value: 'sights', label: `Sights (${d.attractions.length})` }]} />
            {tab === 'cities' ? (d.destinations.length
              ? <View style={{ gap: 16 }}>{d.destinations.map((x) => <DestinationCard key={x.id} destination={x} onFavorite={() => state.setData({ ...d, destinations: d.destinations.filter((y) => y.id !== x.id) })} />)}</View>
              : <Empty icon="heart-outline" title="No saved cities" text="Tap the heart on a city to find it here again." action={explore} />)
              : (d.attractions.length
                ? <List>{d.attractions.map((a) => <AttractionRow key={a.id} attraction={a} showCity right={<FavoriteButton kind="attraction" id={a.id} value onChange={() => state.setData({ ...d, attractions: d.attractions.filter((y) => y.id !== a.id) })} />} />)}</List>
                : <Empty icon="heart-outline" title="No saved sights" text="Open a city, then tap the heart next to a sight." action={explore} />)}
          </>
        )}
      </Async>
    </Screen>
  );
}
