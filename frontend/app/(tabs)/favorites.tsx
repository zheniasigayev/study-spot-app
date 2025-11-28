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

export default function FavoritesScreen() {
  const router = useRouter();
  const [favoritePlaces, setFavoritePlaces] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchFavorites();
  }, []);

  const fetchFavorites = async () => {
    try {
      const favorites = await pb.collection('favorites').getFullList({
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

      const placesWithRatings = favorites
        .map((fav) => {
          const place = fav.expand?.place;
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
          };
        })
        .filter(Boolean);

      placesWithRatings.sort((a, b) => {
        if (b.avgRating !== a.avgRating) {
          return b.avgRating - a.avgRating;
        }
        return a.name.localeCompare(b.name);
      });

      setFavoritePlaces(placesWithRatings);
      setLoading(false);
    } catch (err) {
      console.log('Error fetching favorites:', err);
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFavorites();
    setRefreshing(false);
  }, []);

  const getImageUrl = (record: any, filename: string) => {
    return pb.files.getURL(record, filename);
  };

  const placesWithCoordinates = favoritePlaces.filter(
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
        <Text style={styles.title}>Your Favourite Study Spots</Text>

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
                  <Ionicons name="star" size={18} color="#fff" />
                </View>
              </Marker>
            ))}
          </MapView>

          {favoritePlaces.length === 0 && (
            <View style={styles.emptyOverlay}>
              <Ionicons name="star-outline" size={40} color="#888" />
              <Text style={styles.emptyText}>No favourites yet</Text>
            </View>
          )}
        </View>

        {/* List of Favourites */}
        {favoritePlaces.length > 0 && (
          <View style={styles.listSection}>
            <Text style={styles.listTitle}>Ranked by Rating</Text>

            {favoritePlaces.map((place, index) => (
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
                            color="#FFD700"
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
    backgroundColor: '#FFD700',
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
    backgroundColor: '#FFD700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  rankText: {
    color: '#000',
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
});