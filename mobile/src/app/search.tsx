/** Screen 8. Destination search, with filters. Also used to pick the city of a new trip (?pick=1). */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Async, DataNote, Empty, Screen } from '@/components/screen';
import { Chips, Field, List, Row } from '@/components/ui';
import { useCloud } from '@/lib/cloud';
import { people } from '@/lib/format';
import type { CityResult } from '@/lib/types';

type Filter = 'all' | 'capitals' | 'large';
interface Result { results: CityResult[]; fetchedAt?: string; stale?: boolean }

export default function Search() {
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [country, setCountry] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(text.trim()); setCountry(null); }, 350);
    return () => clearTimeout(timer);
  }, [text]);
  const state = useCloud<Result>('searchDestinations', query.length >= 2 ? { query, filter } : null);
  const open = (r: CityResult) => (pick ? router.dismissTo({ pathname: '/trip/new', params: { destinationId: r.sourceId, name: r.name, country: r.country } }) : router.push(`/destination/${r.sourceId}`));
  return (
    <Screen title={pick ? 'Where are you going?' : 'Find a city'}>
      <Field label="City" icon="magnify" placeholder="Lisbon, Kyoto, Cusco..." value={text} onChangeText={setText} autoFocus autoCorrect={false} returnKeyType="search" />
      <Chips<Filter> options={[{ value: 'all', label: 'All places' }, { value: 'capitals', label: 'Capitals' }, { value: 'large', label: 'Over 500k people' }]} selected={[filter]} onToggle={setFilter} />
      {query.length < 2 ? <Empty icon="map-search-outline" title="Type a city name" text="Two letters are enough to start." /> : (
        <Async state={state} loading="Searching">
          {(d) => {
            const countries = [...new Set(d.results.map((r) => r.country).filter(Boolean))];
            const list = d.results.filter((r) => !country || r.country === country);
            if (!list.length) return <Empty icon="map-marker-question-outline" title={`Nothing found for “${query}”`} text={filter === 'all' ? 'Check the spelling or try the English name.' : 'Try again with “All places”.'} />;
            return (
              <>
                {countries.length > 1 ? <Chips options={countries.slice(0, 8).map((x) => ({ value: x, label: x }))} selected={country ? [country] : []} onToggle={(x) => setCountry(x === country ? null : x)} /> : null}
                <List>
                  {list.map((r) => <Row key={r.sourceId} icon={r.capital ? 'star' : 'city'} iconColor={r.capital ? 'green' : 'plain'} title={r.name} subtitle={[r.region !== r.name ? r.region : '', r.country, r.population ? `${people(r.population)} people` : ''].filter(Boolean).join(', ')} onPress={() => open(r)} />)}
                </List>
                <DataNote source="Open-Meteo Geocoding, GeoNames" at={d.fetchedAt} stale={d.stale} />
              </>
            );
          }}
        </Async>
      )}
    </Screen>
  );
}
