import { colors } from '../theme/colors';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, TextInput, Image, ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons as Icon } from '@expo/vector-icons';
import { getEvents } from '../services/events';
import { openResourceLink } from '../utils/openResourceLink';
import ScreenHeader from '../components/ScreenHeader';
import MonthYearPicker from '../components/MonthYearPicker';
import CalendarDatePicker from '../components/CalendarDatePicker';

const MONTH_MAP = {
  '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr',
  '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Aug',
  '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function todayISO() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function monthKey(month, year) {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

function monthRange(month, year) {
  const start = `${monthKey(month, year)}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return { start, end: `${monthKey(month, year)}-${String(lastDay).padStart(2, '0')}` };
}

function formatSelectedDay(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${day}, ${year}`;
}

// "2026-11-27 15:00:00" -> "3:00 PM"
function formatTime(datetime) {
  const timePart = (datetime || '').split(' ')[1];
  if (!timePart) return '';
  const [hStr, mStr] = timePart.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}

// e.g. "November 27, 2026 @ 3:00 PM - 6:00 PM"
function formatDatetimeRange(startDate, endDate) {
  const [datePart] = (startDate || '').split(' ');
  const [year, mm, dd] = (datePart || '').split('-');
  if (!mm) return '';
  const monthName = MONTH_NAMES[parseInt(mm, 10) - 1] || '';
  const startTime = formatTime(startDate);
  const endTime = formatTime(endDate);
  const dayLabel = `${monthName} ${parseInt(dd, 10)}, ${year}`;
  if (startTime && endTime) return `${dayLabel} @ ${startTime} - ${endTime}`;
  if (startTime) return `${dayLabel} @ ${startTime}`;
  return dayLabel;
}

function mapEvent(e) {
  const [datePart] = (e.startDate || '').split(' ');
  const [, mm, dd] = (datePart || '').split('-');
  const month = MONTH_MAP[mm] || '';
  const day = dd ? String(parseInt(dd, 10)) : '';

  return {
    id: e.id,
    dateKey: datePart,
    monthKey: datePart?.slice(0, 7),
    month,
    day,
    datetime: formatDatetimeRange(e.startDate, e.endDate),
    title: e.title,
    url: e.url,
    image: e.image,
    venue: e.venue,
    address: e.address,
    description: e.description,
    price: e.cost && e.cost !== 'Free' ? e.cost : null,
  };
}

export default function EventsScreen() {
  const navigation = useNavigation();
  const today = new Date();
  const [searchText, setSearchText] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [selectedMonth, setSelectedMonth] = useState({
    month: today.getMonth(),
    year: today.getFullYear(),
  });
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const [monthPickerVisible, setMonthPickerVisible] = useState(false);
  const [dayPickerVisible, setDayPickerVisible] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [pastEvents, setPastEvents] = useState([]);
  const [noUpcoming, setNoUpcoming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const fetchRequestId = useRef(0);

  const fetchEvents = useCallback(async () => {
    const requestId = ++fetchRequestId.current;
    try {
      setError(null);
      setLoading(true);

      let upcoming;
      let past;
      if (dateFilter === 'all') {
        const [upcomingJson, pastJson] = await Promise.all([
          getEvents({ perPage: 50 }),
          getEvents({ perPage: 50, startDate: '2000-01-01', endDate: todayISO() }),
        ]);
        upcoming = (upcomingJson.events || []).map(mapEvent);
        past = (pastJson.events || []).map(mapEvent).reverse();
      } else {
        const range = dateFilter === 'month'
          ? monthRange(selectedMonth.month, selectedMonth.year)
          : { start: selectedDay, end: selectedDay };
        const data = await getEvents({ perPage: 100, startDate: range.start, endDate: range.end });
        const events = (data.events || []).map(mapEvent);
        upcoming = events.filter((event) => event.dateKey >= todayISO());
        past = events.filter((event) => event.dateKey < todayISO()).reverse();
      }

      if (requestId === fetchRequestId.current) {
        setNoUpcoming(upcoming.length === 0);
        setUpcomingEvents(upcoming);
        setPastEvents(past);
      }
    } catch (e) {
      if (requestId === fetchRequestId.current) {
        setError('Could not load events. Please check your connection.');
      }
    } finally {
      if (requestId === fetchRequestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [dateFilter, selectedDay, selectedMonth]);

  useEffect(() => { fetchEvents(); }, [fetchEvents]);

  const onRefresh = () => { setRefreshing(true); fetchEvents(); };

  const filter = list => {
    const selectedMonthKey = monthKey(selectedMonth.month, selectedMonth.year);
    return list.filter(e =>
      (e.title || '').toLowerCase().includes(searchText.toLowerCase()) ||
      (e.venue || '').toLowerCase().includes(searchText.toLowerCase())
    ).filter((e) => {
      if (dateFilter === 'day') return e.dateKey === selectedDay;
      if (dateFilter === 'month') return e.monthKey === selectedMonthKey;
      return true;
    });
  };

  const renderEvent = (event, index, arr) => (
    <View key={event.id}>
      <TouchableOpacity
        style={styles.eventRow}
        activeOpacity={0.88}
        onPress={() => openResourceLink(navigation, event.url, event.title)}
      >
        {/* Date block */}
        <View style={styles.dateBlock}>
          <Text style={styles.dateMonth}>
            {event.month ? event.month.toUpperCase() : '---'}
          </Text>
          <Text style={styles.dateDay}>
            {event.day || '--'}
          </Text>
        </View>

        {/* Content */}
        <View style={styles.eventBody}>
          {event.image && (
            <Image source={{ uri: event.image }} style={styles.eventImage} resizeMode="contain" />
          )}
          {event.datetime ? (
            <Text style={styles.eventDatetime}>{event.datetime}</Text>
          ) : null}
          <Text style={styles.eventTitle}>{event.title}</Text>
          {event.venue ? <Text style={styles.eventVenue}>{event.venue}</Text> : null}
          {event.address ? <Text style={styles.eventAddress}>{event.address}</Text> : null}
          {event.description ? (
            <Text style={styles.eventDescription} numberOfLines={4}>{event.description}</Text>
          ) : null}
          {event.price ? <Text style={styles.priceText}>{event.price}</Text> : null}
        </View>
      </TouchableOpacity>
      {index < arr.length - 1 && <View style={styles.eventDivider} />}
    </View>
  );

  const filteredUpcoming = filter(upcomingEvents);
  const filteredPast = filter(pastEvents);
  const activeFilterLabel = dateFilter === 'month'
    ? `${MONTH_NAMES[selectedMonth.month]} ${selectedMonth.year}`
    : dateFilter === 'day'
      ? formatSelectedDay(selectedDay)
      : null;

  return (
    <SafeAreaView style={styles.safe}>
      <MonthYearPicker
        visible={monthPickerVisible}
        currentMonth={selectedMonth.month}
        currentYear={selectedMonth.year}
        onConfirm={(month, year) => {
          setSelectedMonth({ month, year });
          setDateFilter('month');
          setMonthPickerVisible(false);
        }}
        onCancel={() => setMonthPickerVisible(false)}
      />
      <CalendarDatePicker
        visible={dayPickerVisible}
        value={selectedDay}
        onConfirm={(date) => {
          setSelectedDay(date);
          setDateFilter('day');
          setDayPickerVisible(false);
        }}
        onCancel={() => setDayPickerVisible(false)}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        <ScreenHeader title="Events" />

        {/* Search */}
        <View style={styles.searchRow}>
          <View style={styles.searchInputWrap}>
            <Icon name="search-outline" size={16} color={colors.muted} style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Enter Keyword. Search for Events by Keyword."
              placeholderTextColor={colors.muted}
              value={searchText}
              onChangeText={setSearchText}
            />
          </View>
        </View>

        {/* View toggle */}
        <View style={styles.viewToggleRow}>
          <TouchableOpacity
            style={[styles.viewToggleBtn, dateFilter === 'all' && styles.viewToggleBtnActive]}
            onPress={() => setDateFilter('all')}
          >
            <Icon name="list" size={14} color={dateFilter === 'all' ? '#FFFFFF' : colors.muted} />
            <Text style={dateFilter === 'all' ? styles.viewToggleLabelActive : styles.viewToggleLabel}>List</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewToggleBtn, dateFilter === 'month' && styles.viewToggleBtnActive]}
            onPress={() => setMonthPickerVisible(true)}
          >
            <Icon name="calendar-outline" size={14} color={dateFilter === 'month' ? '#FFFFFF' : colors.muted} />
            <Text style={dateFilter === 'month' ? styles.viewToggleLabelActive : styles.viewToggleLabel}>Month</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewToggleBtn, dateFilter === 'day' && styles.viewToggleBtnActive]}
            onPress={() => setDayPickerVisible(true)}
          >
            <Icon name="today-outline" size={14} color={dateFilter === 'day' ? '#FFFFFF' : colors.muted} />
            <Text style={dateFilter === 'day' ? styles.viewToggleLabelActive : styles.viewToggleLabel}>Day</Text>
          </TouchableOpacity>
        </View>

        {activeFilterLabel ? (
          <View style={styles.activeFilterRow}>
            <Icon name="calendar-outline" size={15} color={colors.primary} />
            <Text style={styles.activeFilterText}>Showing events for {activeFilterLabel}</Text>
            <TouchableOpacity onPress={() => setDateFilter('all')} style={styles.clearFilterButton}>
              <Icon name="close-circle" size={18} color={colors.muted} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Loading */}
        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading events from TRM...</Text>
          </View>
        )}

        {/* Error */}
        {!loading && error && (
          <View style={styles.errorBox}>
            <Icon name="wifi-outline" size={24} color={colors.primary} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchEvents}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Content */}
        {!loading && !error && (
          <>
            {noUpcoming && dateFilter === 'all' && searchText === '' && (
              <View style={styles.noUpcomingBox}>
                <Text style={styles.noUpcomingText}>There are no upcoming events.</Text>
              </View>
            )}

            {filteredUpcoming.length > 0 && (
              <>
                <Text style={styles.sectionHeading}>Upcoming Events</Text>
                {filteredUpcoming.map((e, i, arr) => renderEvent(e, i, arr))}
              </>
            )}

            <View style={styles.divider} />

            {filteredPast.length > 0 && (
              <>
                <Text style={styles.sectionHeading}>Latest Past Events</Text>
                {filteredPast.map((e, i, arr) => renderEvent(e, i, arr))}
              </>
            )}

            {filteredUpcoming.length === 0 && filteredPast.length === 0 && (searchText !== '' || dateFilter !== 'all') && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>
                  {searchText
                    ? `No events found for "${searchText}"`
                    : dateFilter === 'day'
                      ? `No events scheduled for ${formatSelectedDay(selectedDay)}.`
                      : `No events scheduled for ${MONTH_NAMES[selectedMonth.month]} ${selectedMonth.year}.`}
                </Text>
              </View>
            )}
          </>
        )}

        {!loading && (
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Tacoma Rescue Mission{'\n'}
              425 South Tacoma Way, Tacoma WA 98402{'\n'}
              253.383.4493
            </Text>
            <TouchableOpacity onPress={() => openResourceLink(navigation, 'https://www.trm.org/events/', 'TRM Events')}>
              <Text style={styles.footerLink}>View full events page at trm.org</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14, gap: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  searchInputWrap: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.background, borderRadius: 6,
    borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 10, height: 40,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.ink },
  viewToggleRow: {
    flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 10,
    gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  viewToggleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 4, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.background,
  },
  viewToggleBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  viewToggleLabel: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  viewToggleLabelActive: { fontSize: 12, color: '#FFFFFF', fontWeight: '600' },
  activeFilterRow: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 20, paddingVertical: 10, backgroundColor: colors.background,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  activeFilterText: { flex: 1, fontSize: 13, color: colors.ink, fontWeight: '600' },
  clearFilterButton: { padding: 4 },
  loadingBox: { alignItems: 'center', paddingVertical: 50, gap: 14 },
  loadingText: { fontSize: 14, color: colors.muted },
  errorBox: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 30, gap: 12 },
  errorText: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    backgroundColor: colors.primary, borderRadius: 8,
    paddingHorizontal: 24, paddingVertical: 10,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  noUpcomingBox: { paddingHorizontal: 20, paddingVertical: 18 },
  noUpcomingText: { fontSize: 14, color: colors.muted, fontStyle: 'italic' },
  divider: { height: 1, backgroundColor: colors.border },
  sectionHeading: {
    fontSize: 20, fontWeight: '800', color: colors.ink,
    paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  eventRow: {
    flexDirection: 'row', paddingHorizontal: 20,
    paddingVertical: 20, alignItems: 'flex-start', gap: 16,
  },
  dateBlock: { width: 52, alignItems: 'center', flexShrink: 0 },
  dateMonth: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1,
    color: '#FFFFFF', backgroundColor: colors.primary,
    width: 52, textAlign: 'center', paddingVertical: 4,
    borderTopLeftRadius: 4, borderTopRightRadius: 4,
  },
  dateDay: {
    fontSize: 30, fontWeight: '800', color: colors.ink, lineHeight: 36,
    width: 52, textAlign: 'center',
    borderWidth: 1, borderTopWidth: 0, borderColor: colors.border,
    paddingBottom: 4, borderBottomLeftRadius: 4, borderBottomRightRadius: 4,
  },
  eventBody: { flex: 1 },
  eventImage: {
    width: '100%', height: 160, borderRadius: 6,
    backgroundColor: colors.warm, marginBottom: 10,
  },
  eventDatetime: { fontSize: 12, color: colors.muted, marginBottom: 6 },
  eventTitle: {
    fontSize: 16, fontWeight: '800', color: colors.primary,
    lineHeight: 22, marginBottom: 6,
  },
  eventVenue: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: 2 },
  eventAddress: { fontSize: 12, color: colors.muted, marginBottom: 8 },
  eventDescription: { fontSize: 13, color: colors.ink, lineHeight: 20, marginBottom: 8 },
  priceText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  eventDivider: { height: 1, backgroundColor: colors.border, marginHorizontal: 20 },
  emptyState: { paddingHorizontal: 20, paddingVertical: 30, alignItems: 'center' },
  emptyStateText: { fontSize: 14, color: colors.muted, fontStyle: 'italic' },
  footer: {
    marginTop: 30, paddingHorizontal: 20, paddingVertical: 20,
    borderTopWidth: 1, borderTopColor: colors.border, gap: 10,
  },
  footerText: { fontSize: 12, color: colors.muted, lineHeight: 20 },
  footerLink: { fontSize: 12, color: colors.primary, fontWeight: '600', textDecorationLine: 'underline' },
});
