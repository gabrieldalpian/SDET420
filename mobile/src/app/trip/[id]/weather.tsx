/** Screen 21. Weather during the trip. */
import { useLocalSearchParams } from 'expo-router';

import { WeatherView, type WeatherData } from '@/components/weather-view';
import { useCloud } from '@/lib/cloud';

export default function TripWeather() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WeatherView tripId={id} state={useCloud<WeatherData>('getWeather', { tripId: id })} />;
}
