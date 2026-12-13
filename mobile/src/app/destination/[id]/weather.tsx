/** Screen 21, opened from a city. */
import { useLocalSearchParams } from 'expo-router';

import { WeatherView, type WeatherData } from '@/components/weather-view';
import { useCloud } from '@/lib/cloud';

export default function DestinationWeather() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WeatherView state={useCloud<WeatherData>('getWeather', { destinationId: id })} />;
}
