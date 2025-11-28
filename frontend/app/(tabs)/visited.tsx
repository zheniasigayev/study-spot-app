import { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ImageBackground,
  RefreshControl,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { pb } from '@/lib/pocketbase';

const { width } = Dimensions.get('window');
const cardWidth = width - 40;

export default function VisitedScreen() {
  const router = useRouter();
  const [visitedPlaces, setVisitedPlaces] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchVisited();
  }, []);

  const fetchVisited = async () => {
    try {
      const visited = await pb.collection('visited').getFullList({
        expand: 'place',
      });

      const reviews = await pb.collection('reviews').getFullList();

      const ratingsMap: { [key: string]: number[] } = {};
      reviews.forEach((review) => {
        if (!ratingsMap[review.place]) {
          ratingsMap[review.place] = [];
        }
        ratingsMap[review.place].push(review.rating);
      });

      const placesWithRatings = visited
        .map((visit) => {
          const place = visit.expand?.place;
          if (!place) return null;

          const placeRatings = ratingsMap[place.id] || [];
          const avgRating =
            placeRatings.length > 0
              ? placeRatings.reduce((a, b) => a + b, 0) / placeRatings.length
              : 0;

          return {
            ...place,
            avgRating,
            reviewCount: placeRatings.length,
            visitNotes: visit.notes,
            visitedAt: visit.created,
          };
        })
        .filter(Boolean);

      placesWithRatings.sort((a, b) => {
        if (b.avgRating !== a.avgRating) {
          return b.avgRating - a.avgRating;
        }
        return a.name.localeCompare(b.name);
      });

      setVisitedPlaces(placesWithRatings);
      setLoading(false);
    } catch (err) {
      console.log('Error fetching visited:', err);
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchVisited();
    setRefreshing(false);
  }, []);

  const getImageUrl = (record: any, filename: string) => {
    return pb.files.getURL(record, filename);
  };

  const placesWithCoordinates = visitedPlaces.filter(
    (place) => place.latitude && place.longitude
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loading}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#ff6b4a"
            colors={['#ff6b4a']}
          />
        }
      >
        {/* Title */}
        <Text style={styles.title}>Your Past Study Spots</Text>

        {/* Map */}
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: 43.262,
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
                onCalloutPress={() => router.push(`/place/${place.id}`)}
              >
                <View style={styles.markerContainer}>
                  <Ionicons name="checkmark" size={18} color="#fff" />
                </View>
              </Marker>
            ))}
          </MapView>

          {visitedPlaces.length === 0 && (
            <View style={styles.emptyOverlay}>
              <Ionicons name="footsteps-outline" size={40} color="#888" />
              <Text style={styles.emptyText}>No visited spots yet</Text>
            </View>
          )}
        </View>

        {/* List of Visited Places */}
        {visitedPlaces.length > 0 && (
          <View style={styles.listSection}>
            <Text style={styles.listTitle}>View Spots Below</Text>

            {visitedPlaces.map((place, index) => (
              <TouchableOpacity
                key={place.id}
                style={styles.card}
                onPress={() => router.push(`/place/${place.id}`)}
                activeOpacity={0.8}
              >
                <ImageBackground
                  source={
                    place.photos && place.photos.length > 0
                      ? { uri: getImageUrl(place, place.photos[0]) }
                      : undefined
                  }
                  style={styles.cardBackground}
                  imageStyle={styles.cardImage}
                >
                  <View style={styles.cardOverlay}>
                    {/* Rank Badge */}
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>#{index + 1}</Text>
                    </View>

                    {/* Content */}
                    <View style={styles.cardContent}>
                      <Text style={styles.cardTitle}>{place.name}</Text>

                      {/* Rating */}
                      <View style={styles.ratingRow}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Ionicons
                            key={star}
                            name={
                              star <= Math.round(place.avgRating)
                                ? 'star'
                                : 'star-outline'
                            }
                            size={16}
                            color="#ff6b4a"
                          />
                        ))}
                        <Text style={styles.ratingText}>
                          {place.avgRating.toFixed(1)} ({place.reviewCount})
                        </Text>
                      </View>

                      {/* Amenity Icons */}
                      <View style={styles.amenitiesRow}>
                        <View style={styles.amenityIcon}>
                          <Ionicons name="volume-low" size={14} color="#fff" />
                          <Text style={styles.amenityText}>
                            {place.noise_level}
                          </Text>
                        </View>
                        {place.has_wifi && (
                          <View style={styles.amenityIcon}>
                            <Ionicons name="wifi" size={14} color="#fff" />
                          </View>
                        )}
                        {place.has_outlets && (
                          <View style={styles.amenityIcon}>
                            <Ionicons name="flash" size={14} color="#fff" />
                          </View>
                        )}
                      </View>

                      {/* Visit Notes */}
                      {place.visitNotes && (
                        <Text style={styles.visitNotes}>
                          &quot;{place.visitNotes}&quot;
                        </Text>
                      )}
                    </View>
                  </View>
                </ImageBackground>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>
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
  loading: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 100,
    fontFamily: 'Nunito_400Regular',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
    marginBottom: 20,
  },
  mapContainer: {
    height: 200,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 25,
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
  listSection: {
    marginBottom: 20,
  },
  listTitle: {
    fontSize: 18,
    fontFamily: 'Nunito_600SemiBold',
    color: '#888',
    marginBottom: 15,
  },
  card: {
    width: cardWidth,
    height: 150,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 15,
  },
  cardBackground: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  cardImage: {
    borderRadius: 16,
  },
  cardOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 15,
    justifyContent: 'space-between',
  },
  rankBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#ff6b4a',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  rankText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Nunito_700Bold',
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 20,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  ratingText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    marginLeft: 8,
  },
  amenitiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  amenityIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
  },
  amenityText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    textTransform: 'capitalize',
  },
  visitNotes: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    fontStyle: 'italic',
    marginTop: 8,
    textAlign: 'center',
  },
});