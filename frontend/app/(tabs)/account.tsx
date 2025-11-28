import { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  RefreshControl,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { pb } from '@/lib/pocketbase';

Dimensions.get('window');

export default function AccountScreen() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [allPlaces, setAllPlaces] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [visited, setVisited] = useState<string[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchAccountData();
  }, []);

  const fetchAccountData = async () => {
    try {
      // Fetch user
      let currentUser = null;
      try {
        const users = await pb.collection('users').getFullList();
        if (users.length > 0) {
          currentUser = users[0];
          setUser(currentUser);
        }
      } catch (err) {
        console.log('✗ Error fetching users:', err);
      }

      if (!currentUser) {
        setLoading(false);
        return;
      }

      // Fetch places
      let placesData: any[] = [];
      let placesMap: { [key: string]: any } = {};
      try {
        placesData = await pb.collection('places').getFullList();
        placesData.forEach((place) => {
          placesMap[place.id] = place;
        });
        setAllPlaces(placesData);
      } catch (err) {
        console.log('✗ Error fetching places:', err);
      }

      // Fetch favorites
      try {
        const favoritesData = await pb.collection('favorites').getFullList();
        const userFavorites = favoritesData.filter(
          (f) => f.user === currentUser.id
        );
        setFavorites(userFavorites.map((f) => f.place));
      } catch (err) {
        console.log('✗ Error fetching favorites:', err);
      }

      // Fetch visited
      try {
        const visitedData = await pb.collection('visited').getFullList();
        const userVisited = visitedData.filter(
          (v) => v.user === currentUser.id
        );
        setVisited(userVisited.map((v) => v.place));
      } catch (err) {
        console.log('✗ Error fetching visited:', err);
      }

      // Fetch reviews
      try {
        const allReviews = await pb.collection('reviews').getFullList();
        const userReviews = allReviews
          .filter((r) => r.user === currentUser.id)
          .map((review) => ({
            ...review,
            expand: {
              place: placesMap[review.place],
            },
          }));
        setReviews(userReviews);
      } catch (err) {
        console.log('✗ Error fetching reviews:', err);
      }

      setLoading(false);
    } catch (err) {
      console.log('✗ General error:', err);
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAccountData();
    setRefreshing(false);
  }, []);

  const getImageUrl = (record: any, filename: string) => {
    return pb.files.getURL(record, filename);
  };

  const getAccountAge = (created: string) => {
    const createdDate = new Date(created);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - createdDate.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 1) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 30) return `${diffDays} days ago`;
    if (diffDays < 60) return '1 month ago';
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} year(s) ago`;
  };

  const getMarkerColor = (placeId: string) => {
    if (favorites.includes(placeId)) return '#FFD700';
    if (visited.includes(placeId)) return '#ff6b4a';
    return '#666';
  };

  const getMarkerIcon = (placeId: string) => {
    if (favorites.includes(placeId)) return 'star';
    if (visited.includes(placeId)) return 'checkmark';
    return 'location';
  };

  const placesWithCoordinates = allPlaces.filter(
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
        <Text style={styles.title}>Your Account</Text>

        {/* Profile Section */}
        <View style={styles.profileSection}>
          <View style={styles.profileHeader}>
            {user?.avatar ? (
              <Image
                source={{ uri: getImageUrl(user, user.avatar) }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={40} color="#888" />
              </View>
            )}
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.userName}>{user?.name || 'Anonymous'}</Text>
                {user?.verified && (
                  <Ionicons name="checkmark-circle" size={18} color="#4CAF50" />
                )}
              </View>
              <Text style={styles.memberSince}>
                Member since {getAccountAge(user?.created)}
              </Text>
            </View>
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{reviews.length}</Text>
              <Text style={styles.statLabel}>Reviews</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{favorites.length}</Text>
              <Text style={styles.statLabel}>Favorites</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{visited.length}</Text>
              <Text style={styles.statLabel}>Visited</Text>
            </View>
          </View>
        </View>

        {/* Map Section */}
        <View style={styles.mapSection}>
          <Text style={styles.sectionTitle}>Your Activity Map</Text>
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
                  <View
                    style={[
                      styles.markerContainer,
                      { backgroundColor: getMarkerColor(place.id) },
                    ]}
                  >
                    <Ionicons
                      name={getMarkerIcon(place.id)}
                      size={16}
                      color="#fff"
                    />
                  </View>
                </Marker>
              ))}
            </MapView>
          </View>

          {/* Legend */}
          <View style={styles.legendContainer}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FFD700' }]} />
              <Text style={styles.legendText}>Favorites</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#ff6b4a' }]} />
              <Text style={styles.legendText}>Visited</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#666' }]} />
              <Text style={styles.legendText}>Not visited</Text>
            </View>
          </View>
        </View>

        {/* Reviews Section */}
        <View style={styles.reviewsSection}>
          <Text style={styles.sectionTitle}>Your Reviews</Text>

          {reviews.length === 0 ? (
            <Text style={styles.emptyText}>No reviews yet</Text>
          ) : (
            reviews.map((review) => {
              const place = review.expand?.place;
              const isFavorited = favorites.includes(review.place);

              return (
                <TouchableOpacity
                  key={review.id}
                  style={styles.reviewCard}
                  onPress={() => router.push(`/place/${review.place}`)}
                  activeOpacity={0.8}
                >
                  {/* Place Image */}
                  {place?.photos && place.photos.length > 0 ? (
                    <Image
                      source={{ uri: getImageUrl(place, place.photos[0]) }}
                      style={styles.reviewImage}
                    />
                  ) : (
                    <View style={styles.reviewImagePlaceholder}>
                      <Ionicons name="image-outline" size={24} color="#444" />
                    </View>
                  )}

                  {/* Review Content */}
                  <View style={styles.reviewContent}>
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewPlaceName} numberOfLines={1}>
                        {place?.name || 'Unknown Place'}
                      </Text>
                      {isFavorited && (
                        <Ionicons name="heart" size={16} color="#ff6b4a" />
                      )}
                    </View>

                    {/* Star Rating */}
                    <View style={styles.ratingRow}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Ionicons
                          key={star}
                          name={star <= review.rating ? 'star' : 'star-outline'}
                          size={14}
                          color="#FFD700"
                        />
                      ))}
                    </View>

                    {/* Review Snippet */}
                    <Text style={styles.reviewSnippet} numberOfLines={2}>
                      {review.content || 'No comment'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Logout Button (for demo) */}
        <TouchableOpacity style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={20} color="#ff6b4a" />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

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
  profileSection: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 25,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
  },
  avatarPlaceholder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    marginLeft: 15,
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userName: {
    fontSize: 22,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
  },
  memberSince: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: '#888',
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontFamily: 'Nunito_700Bold',
    color: '#ff6b4a',
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: '#888',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#333',
  },
  mapSection: {
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Nunito_600SemiBold',
    color: '#fff',
    marginBottom: 12,
  },
  mapContainer: {
    height: 180,
    borderRadius: 16,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    padding: 6,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#fff',
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: '#888',
  },
  reviewsSection: {
    marginBottom: 20,
  },
  emptyText: {
    color: '#888',
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    textAlign: 'center',
    marginTop: 10,
  },
  reviewCard: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  reviewImage: {
    width: 80,
    height: 80,
  },
  reviewImagePlaceholder: {
    width: 80,
    height: 80,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewContent: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reviewPlaceName: {
    fontSize: 16,
    fontFamily: 'Nunito_600SemiBold',
    color: '#fff',
    flex: 1,
    marginRight: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  reviewSnippet: {
    fontSize: 13,
    fontFamily: 'Nunito_400Regular',
    color: '#aaa',
    lineHeight: 18,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderWidth: 1,
    borderColor: '#ff6b4a',
    borderRadius: 12,
    marginTop: 10,
  },
  logoutText: {
    fontSize: 16,
    fontFamily: 'Nunito_600SemiBold',
    color: '#ff6b4a',
  },
});