/** JSON returned by the Cloud Functions. Money is an integer in minor units. Days are 'YYYY-MM-DD'. */
export type Interest = 'art' | 'history' | 'architecture' | 'nature' | 'food' | 'shopping' | 'family' | 'nightlife' | 'beach' | 'photography';
export type Pace = 'relaxed' | 'balanced' | 'packed';
export type AlertType = 'trip_reminder' | 'weather_alert' | 'budget_warning' | 'trip_invitation' | 'itinerary_ready' | 'announcement';
export type ExpenseCategory = 'food' | 'transport' | 'lodging' | 'activities' | 'shopping' | 'other';
export type TripRole = 'owner' | 'editor' | 'viewer';

export interface User { id: string; email: string; displayName: string; homeCity: string; emailVerified: boolean; createdAt: string | null }
export interface Preferences {
  interests: Interest[]; homeCurrency: string; alerts: Record<AlertType | 'push', boolean>; pace: Pace; units: 'metric' | 'imperial';
}
export interface Profile { user: User; preferences: Preferences; isAdmin: boolean }

export interface Destination {
  id: string; name: string; country: string; countryCode: string; region: string; latitude: number; longitude: number; timezone: string;
  population: number; summary: string; imageUrl: string; wikiUrl: string; tags: Interest[]; infoFetchedAt: string | null;
  favorite?: boolean; matched?: Interest[];
}
export interface CityResult {
  sourceId: string; name: string; country: string; countryCode: string; region: string; latitude: number; longitude: number;
  timezone: string; population: number; capital: boolean;
}
export interface Attraction {
  id: string; destinationId: string; name: string; category: string; latitude: number; longitude: number; indoor: boolean;
  interests: Interest[]; popularity: number; summary: string; imageUrl: string; address: string; openingHours: string; website: string;
  minutes: number; distanceKm: number | null; matched?: Interest[]; favorite?: boolean; city?: string;
}
export interface Trip {
  id: string; title: string; startDate: string; endDate: string; days: number; status: 'upcoming' | 'active' | 'past'; daysUntil: number; today: string;
  budget: number; spent: number; currency: string; interests: Interest[]; pace: Pace; notes: string; itineraryVersion: number; role: TripRole;
  destination: Destination;
}
export interface Invitation {
  id: string; role: TripRole; invitedBy: string;
  trip: { title: string; startDate: string; endDate: string; destination: { name: string; country: string; imageUrl: string } };
}
export interface Activity {
  id: string; title: string; category: string; startTime: string; duration: number; order: number; indoor: boolean;
  latitude: number | null; longitude: number | null; notes: string; source: 'generated' | 'manual'; attractionId: string | null; imageUrl: string;
}
export interface DayWeather { label: string; icon: string; minC: number; maxC: number; rainChance: number; wet: boolean }
export interface ItineraryDay { date: string; activities: Activity[]; distanceKm: number; weather: DayWeather | null; holidays: string[] }
export interface Itinerary {
  trip: Trip; days: ItineraryDay[]; weatherFetchedAt: string | null; weatherAvailable: boolean; horizon: string | null;
  generated?: { planned: number; kept: number; source: string; wetDays: string[]; daysWithoutForecast: number };
  optimized?: { changed: boolean; beforeKm: number; afterKm: number };
}
export interface Adverse { kind: string; text: string; advice?: string }
export interface ForecastDay extends DayWeather { date: string; code: number; rainMm: number; windKmh: number; uv: number | null; sunrise: string; sunset: string; adverse: Adverse[]; inTrip?: boolean }
export interface CurrentWeather { tempC: number; feelsC: number; windKmh: number; humidity: number; label: string; icon: string }
export interface Holiday { date: string; name: string; localName: string }
export interface Expense {
  id: string; title: string; amount: number; currency: string; category: ExpenseCategory; convertedAmount: number; tripCurrency: string;
  rate: number; rateDate: string; spentOn: string; creatorId: string; creatorName: string; canEdit?: boolean;
}
export interface Budget {
  currency: string; budget: number; spent: number; remaining: number; count: number; byCategory: Partial<Record<ExpenseCategory, number>>;
  byPerson: { id: string; name: string; value: number }[]; byDay: Record<string, number>; warningPercent: number;
  warning: { percent: number; over: boolean; justSent: boolean } | null;
}
export interface PackingItem { id: string; label: string; category: string; quantity: number; completed: boolean; source: 'suggested' | 'manual' }
export interface Member { id: string; name: string; email: string; role: TripRole; status: 'pending' | 'accepted' | 'declined'; isMe: boolean }
export interface AppNotification { id: string; type: AlertType; title: string; message: string; route: string; tripId: string | null; read: boolean; pushStatus: string; createdAt: string }
export interface Currency { code: string; name: string; symbol: string; decimals: number }
export interface TripSummary {
  trip: Trip;
  stats: { activities: number; indoor: number; expenses: number; packing: number; packed: number; members: number; pending: number; budgetPercent: number | null; perDay: number };
  focus: { date: string; activities: Pick<Activity, 'id' | 'title' | 'category' | 'startTime' | 'duration'>[] };
  weather: { available: boolean; days: ForecastDay[]; horizon: string | null; fetchedAt: string | null; stale: boolean };
  holidays: Holiday[];
}
