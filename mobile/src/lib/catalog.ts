/** Names and icons for fixed lists. Icon names are from MaterialCommunityIcons. */
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { AlertType, ExpenseCategory, Interest, Pace } from './types';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const INTERESTS: { value: Interest; label: string; icon: IconName }[] = [
  { value: 'food', label: 'Food', icon: 'silverware-fork-knife' }, { value: 'art', label: 'Art', icon: 'palette' },
  { value: 'history', label: 'History', icon: 'bank' }, { value: 'architecture', label: 'Architecture', icon: 'office-building' },
  { value: 'nature', label: 'Nature', icon: 'pine-tree' }, { value: 'beach', label: 'Beach', icon: 'beach' },
  { value: 'photography', label: 'Photography', icon: 'camera' }, { value: 'shopping', label: 'Shopping', icon: 'shopping' },
  { value: 'family', label: 'Family', icon: 'human-male-child' }, { value: 'nightlife', label: 'Nightlife', icon: 'glass-cocktail' },
];
export const PACES: { value: Pace; label: string; hint: string }[] = [
  { value: 'relaxed', label: 'Relaxed', hint: 'Up to 3 stops a day' }, { value: 'balanced', label: 'Balanced', hint: 'Up to 4 stops a day' },
  { value: 'packed', label: 'Packed', hint: 'Up to 6 stops a day' },
];
const PLACES: Record<string, { label: string; icon: IconName }> = {
  museum: { label: 'Museum', icon: 'bank' }, gallery: { label: 'Gallery', icon: 'image-frame' }, historic: { label: 'Historic', icon: 'castle' },
  religious: { label: 'Religious', icon: 'church' }, landmark: { label: 'Landmark', icon: 'star-four-points' }, viewpoint: { label: 'Viewpoint', icon: 'binoculars' },
  park: { label: 'Park', icon: 'pine-tree' }, beach: { label: 'Beach', icon: 'beach' }, zoo: { label: 'Zoo', icon: 'elephant' },
  aquarium: { label: 'Aquarium', icon: 'fish' }, themepark: { label: 'Theme park', icon: 'ferris-wheel' }, market: { label: 'Market', icon: 'storefront' },
  food: { label: 'Food', icon: 'silverware-fork-knife' }, shopping: { label: 'Shopping', icon: 'shopping' }, theatre: { label: 'Theatre', icon: 'drama-masks' },
  other: { label: 'Other', icon: 'map-marker' },
};
export const PLACE_CATEGORIES = Object.keys(PLACES);
export const place = (category: string) => PLACES[category] ?? PLACES.other;

export const EXPENSES: { value: ExpenseCategory; label: string; icon: IconName }[] = [
  { value: 'food', label: 'Food', icon: 'silverware-fork-knife' }, { value: 'transport', label: 'Transport', icon: 'train' },
  { value: 'lodging', label: 'Lodging', icon: 'bed' }, { value: 'activities', label: 'Activities', icon: 'ticket' },
  { value: 'shopping', label: 'Shopping', icon: 'shopping' }, { value: 'other', label: 'Other', icon: 'dots-horizontal' },
];
export const expense = (c: string) => EXPENSES.find((e) => e.value === c) ?? EXPENSES[5];

export const WEATHER_ICONS: Record<string, IconName> = {
  sun: 'weather-sunny', partly: 'weather-partly-cloudy', cloud: 'weather-cloudy', fog: 'weather-fog', drizzle: 'weather-rainy',
  rain: 'weather-pouring', snow: 'weather-snowy', storm: 'weather-lightning-rainy',
};
export const ALERTS: Record<AlertType, { label: string; hint: string; icon: IconName }> = {
  trip_reminder: { label: 'Trip reminders', hint: '3 days before a trip starts', icon: 'calendar-clock' },
  weather_alert: { label: 'Weather alerts', hint: 'Rain or worse expected tomorrow', icon: 'weather-pouring' },
  budget_warning: { label: 'Budget warnings', hint: 'When spending reaches 80% of the budget', icon: 'cash-remove' },
  trip_invitation: { label: 'Invitations', hint: 'When someone invites you to a trip', icon: 'account-plus' },
  itinerary_ready: { label: 'Itinerary ready', hint: 'When a new plan has been saved', icon: 'map-check' },
  announcement: { label: 'Announcements', hint: 'News from TripSmart', icon: 'bullhorn' },
};
