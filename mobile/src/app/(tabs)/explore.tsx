/** Screen 7. Explore: discover destinations. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Async, Empty, Screen } from '@/components/screen';
import { DestinationCard } from '@/components/trip';
import { Button, Chips, IconButton, T } from '@/components/ui';
import { INTERESTS } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { capital } from '@/lib/format';
import type { Destination, Interest } from '@/lib/types';

export default function Explore() {
  const [interest, setInterest] = useState<Interest | null>(null);
  const state = useCloud<{ destinations: Destination[] }>('exploreDestinations');
  return (
    <Screen title="Explore" back={false} state={state} right={<IconButton icon="heart-outline" label="Favorites" onPress={() => router.push('/favorites')} />}>
      <Button kind="secondary" icon="magnify" label="Search any city" onPress={() => router.push('/search')} />
      <Chips options={INTERESTS} selected={interest ? [interest] : []} onToggle={(v) => setInterest(v === interest ? null : v)} />
      <Async state={state} loading="Looking up cities">
        {(d) => {
          const list = d.destinations.filter((x) => !interest || x.tags.includes(interest));
          if (!list.length) return <Empty icon="compass-off-outline" title="No city here yet" text="Try another interest, or search for a city by name." action={{ label: 'Search', onPress: () => router.push('/search') }} />;
          return (
            <View style={{ gap: 16 }}>
              {list.map((x) => <DestinationCard key={x.id} destination={x} note={capital(x.tags.join(', '))} onFavorite={(favorite) => state.setData({ destinations: d.destinations.map((y) => (y.id === x.id ? { ...y, favorite } : y)) })} />)}
              <T kind="small" tone="muted">Text and photos: Wikipedia, CC BY-SA. City data: Open-Meteo, GeoNames.</T>
            </View>
          );
        }}
      </Async>
    </Screen>
  );
}
