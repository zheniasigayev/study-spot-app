import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { pb } from '@/lib/pocketbase';

export default function HomeScreen() {
  const router = useRouter();
  const [places, setPlaces] = useState<any[]>([]);
  const [filteredPlaces, setFilteredPlaces] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [noiseFilter, setNoiseFilter] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);

  useEffect(() => {
    pb.collection('places')
      .getFullList({ sort: 'name' })
      .then((records) => {
        setPlaces(records);
        setFilteredPlaces(records);
      })
      .catch((err) => console.log('Error:', err));
  }, []);

  useEffect(() => {
    let results = [...places];

    if (searchQuery && searchQuery.trim() !== '') {
      results = results.filter((place) =>
        place.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (noiseFilter) {
      results = results.filter((place) => place.noise_level === noiseFilter);
    }

    if (typeFilter) {
      results = results.filter((place) => place.place_type === typeFilter);
    }

    setFilteredPlaces(results);
  }, [searchQuery, noiseFilter, typeFilter, places]);

  const clearFilters = () => {
    setSearchQuery('');
    setNoiseFilter(null);
    setTypeFilter(null);
  };

  // Get valid places with coordinates for the map
  const placesWithCoordinates = filteredPlaces.filter(
    (place) => place.latitude && place.longitude
  );

  return (
    <View style={styles.container}>
      {/* Title */}
      <Text style={styles.title}>Study Spotter 📓</Text>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#888" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search places..."
          placeholderTextColor="#888"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#888" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {/* Noise Level Filters */}
          {['quiet', 'moderate', 'loud'].map((level) => (
            <TouchableOpacity
              key={level}
              style={[
                styles.filterChip,
                noiseFilter === level && styles.filterChipActive,
              ]}
              onPress={() => setNoiseFilter(noiseFilter === level ? null : level)}
            >
              <Ionicons
                name="volume-low"
                size={14}
                color={noiseFilter === level ? '#fff' : '#888'}
              />
              <Text
                style={[
                  styles.filterChipText,
                  noiseFilter === level && styles.filterChipTextActive,
                ]}
              >
                {level}
              </Text>
            </TouchableOpacity>
          ))}

          {/* Place Type Filters */}
          {['library', 'cafe', 'common area', 'outdoor'].map((type) => (
            <TouchableOpacity
              key={type}
              style={[
                styles.filterChip,
                typeFilter === type && styles.filterChipActive,
              ]}
              onPress={() => setTypeFilter(typeFilter === type ? null : type)}
            >
              <Ionicons
                name={
                  type === 'library' ? 'book' :
                  type === 'cafe' ? 'cafe' :
                  type === 'outdoor' ? 'leaf' : 'people'
                }
                size={14}
                color={typeFilter === type ? '#fff' : '#888'}
              />
              <Text
                style={[
                  styles.filterChipText,
                  typeFilter === type && styles.filterChipTextActive,
                ]}
              >
                {type}
              </Text>
            </TouchableOpacity>
          ))}

          {/* Clear Filters */}
          {(noiseFilter || typeFilter || searchQuery) && (
            <TouchableOpacity style={styles.clearButton} onPress={clearFilters}>
              <Ionicons name="close-circle" size={14} color="#ff6b4a" />
              <Text style={styles.clearButtonText}>Clear</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {/* Map */}
      <View style={styles.mapContainer}>
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: 43.2620,
            longitude: -79.9192,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }}
        >
          {placesWithCoordinates.map((place) => (
            <Marker
              key={place.id}
              coordinate={{
                latitude: place.latitude,
                longitude: place.longitude,
              }}
              title={place.name}
              description={place.noise_level}
              onCalloutPress={() => router.push(`/place/${place.id}`)}
            >
              <View style={styles.markerContainer}>
                <Ionicons
                  name={
                    place.place_type === 'library' ? 'book' :
                    place.place_type === 'cafe' ? 'cafe' :
                    place.place_type === 'outdoor' ? 'leaf' : 'people'
                  }
                  size={20}
                  color="#fff"
                />
              </View>
            </Marker>
          ))}
        </MapView>

        {/* Empty state overlay */}
        {filteredPlaces.length === 0 && (
          <View style={styles.emptyOverlay}>
            <Ionicons name="search-outline" size={40} color="#888" />
            <Text style={styles.emptyText}>No spots found</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={clearFilters}>
              <Text style={styles.emptyButtonText}>Clear filters</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Results count */}
      <Text style={styles.resultsText}>
        {filteredPlaces.length} spot{filteredPlaces.length !== 1 ? 's' : ''} found
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 15,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 50,
    color: '#fff',
    fontFamily: 'Nunito_400Regular',
    fontSize: 16,
  },
  filtersContainer: {
    marginBottom: 15,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#ff6b4a',
  },
  filterChipText: {
    color: '#888',
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    textTransform: 'capitalize',
    marginLeft: 6,
  },
  filterChipTextActive: {
    color: '#fff',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearButtonText: {
    color: '#ff6b4a',
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    marginLeft: 4,
  },
  mapContainer: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 15,
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    backgroundColor: '#ff6b4a',
    padding: 8,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#fff',
  },
  emptyOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: '#888',
    fontSize: 16,
    fontFamily: 'Nunito_600SemiBold',
    marginTop: 10,
  },
  emptyButton: {
    marginTop: 15,
    backgroundColor: '#ff6b4a',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Nunito_600SemiBold',
  },
  resultsText: {
    color: '#888',
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    textAlign: 'center',
    marginBottom: 120,
  },
});