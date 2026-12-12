'use strict';
const INTERESTS = [
  'art', 'history', 'architecture', 'nature', 'food',
  'shopping', 'family', 'nightlife', 'beach', 'photography',
];

/** Activities per day for each pace. */
const PACES = { relaxed: 3, balanced: 4, packed: 6 };

const EXPENSE_CATEGORIES = ['food', 'transport', 'lodging', 'activities', 'shopping', 'other'];

/** indoor: good on a rainy day. minutes: typical visit. */
const CATEGORIES = {
  museum: { indoor: true, minutes: 120, interests: ['history', 'art'] },
  gallery: { indoor: true, minutes: 75, interests: ['art'] },
  historic: { indoor: false, minutes: 75, interests: ['history', 'architecture'] },
  religious: { indoor: true, minutes: 45, interests: ['architecture', 'history'] },
  landmark: { indoor: false, minutes: 45, interests: ['photography', 'architecture', 'history'] },
  viewpoint: { indoor: false, minutes: 40, interests: ['photography', 'nature'] },
  park: { indoor: false, minutes: 75, interests: ['nature', 'family'] },
  beach: { indoor: false, minutes: 150, interests: ['beach', 'nature'] },
  zoo: { indoor: false, minutes: 150, interests: ['family', 'nature'] },
  aquarium: { indoor: true, minutes: 120, interests: ['family', 'nature'] },
  themepark: { indoor: false, minutes: 240, interests: ['family'] },
  market: { indoor: true, minutes: 60, interests: ['food', 'shopping'] },
  food: { indoor: true, minutes: 75, interests: ['food'] },
  shopping: { indoor: true, minutes: 75, interests: ['shopping'] },
  theatre: { indoor: true, minutes: 120, interests: ['nightlife', 'art'] },
  other: { indoor: false, minutes: 60, interests: [] },
};

const NOTIFICATION_TYPES = [
  'trip_reminder', 'weather_alert', 'budget_warning',
  'trip_invitation', 'itinerary_ready', 'announcement',
];

const DEFAULT_ALERTS = Object.fromEntries([['push', true], ...NOTIFICATION_TYPES.map((t) => [t, true])]);

const API_NAMES = ['open-meteo', 'geocoding', 'mediawiki', 'frankfurter', 'nager', 'overpass', 'expo-push'];

module.exports = {
  INTERESTS, PACES, EXPENSE_CATEGORIES, CATEGORIES, NOTIFICATION_TYPES, DEFAULT_ALERTS, API_NAMES,
};
