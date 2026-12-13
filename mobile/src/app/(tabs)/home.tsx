/** Screen 6. Home: next trip and recommendations. */
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';

import { Async, Empty, Screen } from '@/components/screen';
import { DestinationCard, TripSign } from '@/components/trip';
import { Card, IconButton, List, Notice, Row, Section, T } from '@/components/ui';
import { useCloud } from '@/lib/cloud';
import { capital, dayRange, money, plural } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Destination, Invitation, Trip } from '@/lib/types';
import { useUnread } from '@/lib/unread';

interface HomeData { trips: Trip[]; tripCount: number; invitations: Invitation[]; unread: number; recommended: Destination[]; recommendationsError: string | null }

export default function Home() {
  const { profile } = useSession();
  const state = useCloud<HomeData>('getHome');
  const { setUnread } = useUnread();
  const unread = state.data?.unread;
  useEffect(() => { if (unread !== undefined) setUnread(unread); }, [unread, setUnread]);
  const name = profile?.user.displayName.split(' ')[0];
  const hasInterests = !!profile?.preferences.interests.length;
  return (
    <Screen title={name ? `Hello, ${name}` : 'Hello'} back={false} state={state} right={<IconButton icon="magnify" label="Search cities" onPress={() => router.push('/search')} />}>
      <Async state={state} loading="Loading your trips">
        {(d) => {
          const [next, ...others] = d.trips;
          return (
            <>
              {d.invitations.length ? <Notice icon="account-plus" action={{ label: 'Answer', onPress: () => router.push('/trips') }}>{`${d.invitations[0].invitedBy} invited you to ${d.invitations[0].trip.title}${d.invitations.length > 1 ? ` and ${d.invitations.length - 1} more` : ''}.`}</Notice> : null}
              {next ? (
                <View style={{ gap: 12 }}>
                  <TripSign trip={next} onPress={() => router.push(`/trip/${next.id}`)} />
                  <List>
                    <Row icon="map-marker-path" iconColor="brown" title={next.itineraryVersion ? 'See the plan' : 'Plan the days'} subtitle={next.itineraryVersion ? 'Itinerary and map' : 'Get stops for every day in seconds'} onPress={() => router.push(next.itineraryVersion || next.role === 'viewer' ? `/trip/${next.id}/itinerary` : `/trip/${next.id}/generate`)} />
                    <Row icon="cash" iconColor="green" title={next.budget ? `${money(next.budget - next.spent, next.currency, { short: true })} left` : `${money(next.spent, next.currency)} spent`} subtitle={next.budget ? `of ${money(next.budget, next.currency, { short: true })}` : 'No budget set'} onPress={() => router.push(`/trip/${next.id}/budget`)} />
                  </List>
                </View>
              ) : (
                <Card><Empty icon="bag-suitcase-outline" title="No trip planned" text="Pick a city and dates. We suggest what to do each day." action={{ label: 'Plan a trip', onPress: () => router.push('/trip/new') }} /></Card>
              )}
              {others.length ? (
                <Section title="Also coming up" action={{ label: 'All trips', onPress: () => router.push('/trips') }}>
                  <List>{others.map((t) => <Row key={t.id} icon="bag-suitcase" iconColor="green" title={t.title} subtitle={`${dayRange(t.startDate, t.endDate)}, in ${plural(t.daysUntil, 'day')}`} onPress={() => router.push(`/trip/${t.id}`)} />)}</List>
                </Section>
              ) : null}
              <Section title={hasInterests ? 'Cities for your interests' : 'Cities to start with'} action={{ label: 'Explore', onPress: () => router.push('/explore') }}>
                {!hasInterests ? <Notice icon="heart-outline" action={{ label: 'Choose', onPress: () => router.push('/settings') }}>Tell us what you like and we sort cities for you.</Notice> : null}
                {d.recommended.length ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
                    {d.recommended.map((x) => <DestinationCard key={x.id} destination={x} wide={false} note={x.matched?.length ? capital(x.matched.join(', ')) : undefined} onFavorite={(favorite) => state.setData({ ...d, recommended: d.recommended.map((y) => (y.id === x.id ? { ...y, favorite } : y)) })} />)}
                  </ScrollView>
                ) : <T tone="muted">{d.recommendationsError ?? 'No suggestions right now.'}</T>}
              </Section>
            </>
          );
        }}
      </Async>
    </Screen>
  );
}
