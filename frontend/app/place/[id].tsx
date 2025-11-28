import { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  TextInput,
  Alert,
  Modal,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { pb } from '@/lib/pocketbase';

const { width } = Dimensions.get('window');
const imageSize = width - 40;

export default function PlaceDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [place, setPlace] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  
  // User state
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [hasVisited, setHasVisited] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [userReview, setUserReview] = useState<any>(null);
  const [favoriteId, setFavoriteId] = useState<string | null>(null);
  
  // Review modal state
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [refreshing, setRefreshing] = useState(false);

  const fetchPlaceData = useCallback(async () => {
    try {
      // Fetch current user (for demo, get first user)
      const users = await pb.collection('users').getFullList();
      const user = users[0];
      setCurrentUser(user);

      // Fetch place details
      const placeData = await pb.collection('places').getOne(id as string);
      setPlace(placeData);

      // Fetch all reviews for this place
      const allReviews = await pb.collection('reviews').getFullList();
      const placeReviews = allReviews.filter((r) => r.place === id);
      
      // Get user data for each review
      const reviewsWithUsers = await Promise.all(
        placeReviews.map(async (review) => {
          try {
            const reviewUser = users.find((u) => u.id === review.user);
            return { ...review, expand: { user: reviewUser } };
          } catch {
            return { ...review, expand: { user: null } };
          }
        })
      );
      setReviews(reviewsWithUsers);

      // Check if user has reviewed this place
      const existingReview = placeReviews.find((r) => r.user === user.id);
      if (existingReview) {
        setUserReview(existingReview);
        setReviewRating(existingReview.rating);
        setReviewContent(existingReview.content || '');
      }

      // Check if user has visited this place
      const visitedData = await pb.collection('visited').getFullList();
      const userVisited = visitedData.find(
        (v) => v.user === user.id && v.place === id
      );
      setHasVisited(!!userVisited);

      // Check if user has favorited this place
      const favoritesData = await pb.collection('favorites').getFullList();
      const userFavorite = favoritesData.find(
        (f) => f.user === user.id && f.place === id
      );
      setIsFavorited(!!userFavorite);
      if (userFavorite) {
        setFavoriteId(userFavorite.id);
      }
    } catch (err) {
      console.log('Error fetching place data:', err);
    }
  }, [id]);

  const getImageUrl = (record: any, filename: string) => {
    return pb.files.getURL(record, filename);
  };

  const handleToggleFavorite = async () => {
    if (!currentUser) return;

    try {
      if (isFavorited && favoriteId) {
        // Remove from favorites
        await pb.collection('favorites').delete(favoriteId);
        setIsFavorited(false);
        setFavoriteId(null);
      } else {
        // Add to favorites
        const newFavorite = await pb.collection('favorites').create({
          user: currentUser.id,
          place: id,
        });
        setIsFavorited(true);
        setFavoriteId(newFavorite.id);
      }
    } catch (err) {
      console.log('Error toggling favorite:', err);
      Alert.alert('Error', 'Failed to update favorites. Please try again.');
    }
  };

  const handleSubmitReview = async () => {
    if (!currentUser || !hasVisited) return;

    setIsSubmitting(true);
    try {
      if (userReview) {
        // Update existing review
        await pb.collection('reviews').update(userReview.id, {
          rating: reviewRating,
          content: reviewContent,
        });
      } else {
        // Create new review
        await pb.collection('reviews').create({
          user: currentUser.id,
          place: id,
          rating: reviewRating,
          content: reviewContent,
        });
      }
      
      setShowReviewModal(false);
      fetchPlaceData(); // Refresh data
      Alert.alert('Success', userReview ? 'Review updated!' : 'Review submitted!');
    } catch (err) {
      console.log('Error submitting review:', err);
      Alert.alert('Error', 'Failed to submit review. Please try again.');
    }
    setIsSubmitting(false);
  };

  const handleDeleteReview = () => {
    Alert.alert(
      'Delete Review',
      'Are you sure you want to delete your review?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await pb.collection('reviews').delete(userReview.id);
              setUserReview(null);
              setReviewRating(5);
              setReviewContent('');
              fetchPlaceData(); // Refresh data
              Alert.alert('Success', 'Review deleted.');
            } catch (err) {
              console.log('Error deleting review:', err);
              Alert.alert('Error', 'Failed to delete review. Please try again.');
            }
          },
        },
      ]
    );
  };

    useEffect(() => {
    fetchPlaceData();
    }, [fetchPlaceData]);

    const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPlaceData();
    setRefreshing(false);
    }, [fetchPlaceData]);

  if (!place) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.loading}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header with back button and favorite */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        
        <TouchableOpacity onPress={handleToggleFavorite} style={styles.favoriteButton}>
          <Ionicons
            name={isFavorited ? 'heart' : 'heart-outline'}
            size={24}
            color={isFavorited ? '#ff6b4a' : '#fff'}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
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
        {/* Title & Type */}
        <Text style={styles.placeName}>{place.name}</Text>
        <Text style={styles.placeType}>{place.place_type}</Text>

        {/* Visited Badge */}
        {hasVisited && (
          <View style={styles.visitedBadge}>
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <Text style={styles.visitedText}>You&apos;ve visited this place</Text>
          </View>
        )}

        {/* Description */}
        <Text style={styles.description}>{place.description}</Text>

        {/* Image Carousel (Square) */}
        {place.photos && place.photos.length > 0 ? (
          <View style={styles.imageSection}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.imageCarousel}
              onScroll={(event) => {
                const slideIndex = Math.round(
                  event.nativeEvent.contentOffset.x / imageSize
                );
                setActiveImageIndex(slideIndex);
              }}
              scrollEventThrottle={16}
            >
              {place.photos.map((photo: string, index: number) => (
                <Image
                  key={index}
                  source={{ uri: getImageUrl(place, photo) }}
                  style={styles.placeImage}
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
            {place.photos.length > 1 && (
              <View style={styles.imageIndicators}>
                {place.photos.map((_: any, index: number) => (
                  <View
                    key={index}
                    style={[
                      styles.indicator,
                      activeImageIndex === index && styles.indicatorActive,
                    ]}
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.noImageContainer}>
            <Ionicons name="image-outline" size={50} color="#333" />
          </View>
        )}

        {/* Tags */}
        <View style={styles.tagsContainer}>
          <View style={styles.tag}>
            <Ionicons name="volume-low" size={16} color="#fff" />
            <Text style={styles.tagText}>{place.noise_level}</Text>
          </View>
          {place.has_wifi && (
            <View style={styles.tag}>
              <Ionicons name="wifi" size={16} color="#fff" />
              <Text style={styles.tagText}>WiFi</Text>
            </View>
          )}
          {place.has_outlets && (
            <View style={styles.tag}>
              <Ionicons name="flash" size={16} color="#fff" />
              <Text style={styles.tagText}>Outlets</Text>
            </View>
          )}
        </View>

        {/* Address */}
        <View style={styles.addressContainer}>
          <Ionicons name="location" size={20} color="#ff6b4a" />
          <Text style={styles.addressText}>{place.address}</Text>
        </View>

        {/* Leave Review Section (only if visited) */}
        {hasVisited && (
          <View style={styles.reviewActionSection}>
            {userReview ? (
              <View style={styles.userReviewActions}>
                <Text style={styles.yourReviewLabel}>Your Review</Text>
                <View style={styles.reviewActionButtons}>
                  <TouchableOpacity
                    style={styles.editReviewButton}
                    onPress={() => setShowReviewModal(true)}
                  >
                    <Ionicons name="pencil" size={18} color="#fff" />
                    <Text style={styles.editReviewText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteReviewButton}
                    onPress={handleDeleteReview}
                  >
                    <Ionicons name="trash" size={18} color="#ff4444" />
                    <Text style={styles.deleteReviewText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.leaveReviewButton}
                onPress={() => setShowReviewModal(true)}
              >
                <Ionicons name="create" size={20} color="#fff" />
                <Text style={styles.leaveReviewText}>Leave a Review</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Reviews Section */}
        <Text style={styles.sectionTitle}>Reviews ({reviews.length})</Text>
        {reviews.length === 0 ? (
          <Text style={styles.noReviews}>No reviews yet</Text>
        ) : (
          reviews.map((review) => (
            <View
              key={review.id}
              style={[
                styles.reviewCard,
                review.id === userReview?.id && styles.userReviewCard,
              ]}
            >
              {review.id === userReview?.id && (
                <View style={styles.yourReviewBadge}>
                  <Text style={styles.yourReviewBadgeText}>Your Review</Text>
                </View>
              )}
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewerName}>
                  {review.expand?.user?.name || 'Anonymous'}
                </Text>
                <View style={styles.ratingContainer}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={star <= review.rating ? 'star' : 'star-outline'}
                      size={16}
                      color="#ff6b4a"
                    />
                  ))}
                </View>
              </View>
              <Text style={styles.reviewContent}>
                {review.content || 'No comment'}
              </Text>
            </View>
          ))
        )}

        <View style={{ height: 50 }} />
      </ScrollView>

      {/* Review Modal */}
      <Modal
        visible={showReviewModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowReviewModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {userReview ? 'Edit Review' : 'Leave a Review'}
              </Text>
              <TouchableOpacity onPress={() => setShowReviewModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Star Rating */}
            <Text style={styles.modalLabel}>Rating</Text>
            <View style={styles.starRatingContainer}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                  <Ionicons
                    name={star <= reviewRating ? 'star' : 'star-outline'}
                    size={36}
                    color="#FFD700"
                  />
                </TouchableOpacity>
              ))}
            </View>

            {/* Review Text */}
            <Text style={styles.modalLabel}>Your Review</Text>
            <TextInput
              style={styles.reviewInput}
              placeholder="Share your experience..."
              placeholderTextColor="#666"
              multiline
              numberOfLines={4}
              value={reviewContent}
              onChangeText={setReviewContent}
            />

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
              onPress={handleSubmitReview}
              disabled={isSubmitting}
            >
              <Text style={styles.submitButtonText}>
                {isSubmitting ? 'Submitting...' : userReview ? 'Update Review' : 'Submit Review'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loading: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 100,
    fontFamily: 'Nunito_400Regular',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  favoriteButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  placeName: {
    fontSize: 28,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
    marginBottom: 4,
  },
  placeType: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: '#888',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  visitedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 16,
    gap: 6,
  },
  visitedText: {
    color: '#4CAF50',
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
  },
  description: {
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    color: '#ccc',
    lineHeight: 24,
    marginBottom: 20,
  },
  imageSection: {
    marginBottom: 20,
  },
  imageCarousel: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  placeImage: {
    width: imageSize,
    height: imageSize,
    borderRadius: 16,
  },
  noImageContainer: {
    width: imageSize,
    height: imageSize,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  imageIndicators: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  indicatorActive: {
    backgroundColor: '#fff',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  tagText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    textTransform: 'capitalize',
  },
  addressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 25,
  },
  addressText: {
    color: '#ccc',
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
  },
  reviewActionSection: {
    marginBottom: 25,
  },
  leaveReviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ff6b4a',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  leaveReviewText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Nunito_600SemiBold',
  },
  userReviewActions: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
  },
  yourReviewLabel: {
    color: '#888',
    fontSize: 12,
    fontFamily: 'Nunito_600SemiBold',
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  reviewActionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  editReviewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#333',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  editReviewText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Nunito_600SemiBold',
  },
  deleteReviewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 68, 68, 0.15)',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  deleteReviewText: {
    color: '#ff4444',
    fontSize: 14,
    fontFamily: 'Nunito_600SemiBold',
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
    marginBottom: 15,
  },
  noReviews: {
    color: '#888',
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
  },
  reviewCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
  },
  userReviewCard: {
    borderWidth: 1,
    borderColor: '#ff6b4a',
  },
  yourReviewBadge: {
    position: 'absolute',
    top: -8,
    right: 12,
    backgroundColor: '#ff6b4a',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  yourReviewBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: 'Nunito_700Bold',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reviewerName: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Nunito_600SemiBold',
  },
  ratingContainer: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewContent: {
    color: '#ccc',
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    lineHeight: 20,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
  },
  modalLabel: {
    fontSize: 14,
    fontFamily: 'Nunito_600SemiBold',
    color: '#888',
    marginBottom: 10,
  },
  starRatingContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 25,
  },
  reviewInput: {
    backgroundColor: '#333',
    borderRadius: 12,
    padding: 15,
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: '#ff6b4a',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Nunito_700Bold',
  },
});