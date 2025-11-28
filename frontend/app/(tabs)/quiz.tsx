import { useEffect, useState, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ImageBackground,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { pb } from '@/lib/pocketbase';

const { width } = Dimensions.get('window');
const cardWidth = width - 40;

type Question = {
  id: string;
  question: string;
  options: {
    label: string;
    value: string;
    icon: string;
  }[];
};

const quizQuestions: Question[] = [
  {
    id: 'noise',
    question: 'What noise level helps you focus best?',
    options: [
      { label: 'Silent', value: 'quiet', icon: 'volume-mute' },
      { label: 'Some Background Noise', value: 'moderate', icon: 'volume-low' },
      { label: 'Busy & Buzzing', value: 'loud', icon: 'volume-high' },
    ],
  },
  {
    id: 'style',
    question: 'How do you prefer to study?',
    options: [
      { label: 'Solo - Just me and my notes', value: 'solo', icon: 'person' },
      { label: 'Collaborative - Group work', value: 'collaborative', icon: 'people' },
      { label: 'Flexible - Depends on the day', value: 'flexible', icon: 'shuffle' },
    ],
  },
  {
    id: 'outlets',
    question: 'How important are power outlets?',
    options: [
      { label: 'Essential - I need to charge', value: 'essential', icon: 'battery-charging' },
      { label: 'Nice to have', value: 'preferred', icon: 'battery-half' },
      { label: 'Not important', value: 'unimportant', icon: 'battery-full' },
    ],
  },
  {
    id: 'wifi',
    question: 'Do you need WiFi access?',
    options: [
      { label: 'Yes, absolutely', value: 'essential', icon: 'wifi' },
      { label: 'Would be nice', value: 'preferred', icon: 'cellular' },
      { label: 'I use mobile data', value: 'unimportant', icon: 'phone-portrait' },
    ],
  },
  {
    id: 'environment',
    question: 'What type of space do you prefer?',
    options: [
      { label: 'Traditional Library', value: 'library', icon: 'book' },
      { label: 'Café Vibes', value: 'cafe', icon: 'cafe' },
      { label: 'Open Common Area', value: 'common area', icon: 'people' },
      { label: 'Outdoor Space', value: 'outdoor', icon: 'leaf' },
    ],
  },
];

export default function QuizScreen() {
  const router = useRouter();
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<{ [key: string]: string }>({});
  const [quizComplete, setQuizComplete] = useState(false);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [allPlaces, setAllPlaces] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchPlaces();
  }, []);

  const fetchPlaces = async () => {
    try {
      const places = await pb.collection('places').getFullList();
      setAllPlaces(places);
      setLoading(false);
    } catch (err) {
      console.log('Error fetching places:', err);
      setLoading(false);
    }
  };

  const handleAnswer = (questionId: string, value: string) => {
    // Fade out current question
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: -50,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Update answers
      const newAnswers = { ...answers, [questionId]: value };
      setAnswers(newAnswers);

      // Check if quiz is complete
      if (currentQuestion >= quizQuestions.length - 1) {
        calculateRecommendations(newAnswers);
        setQuizComplete(true);
      } else {
        setCurrentQuestion(currentQuestion + 1);
      }

      // Reset and fade in new question
      slideAnim.setValue(50);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  const calculateRecommendations = (userAnswers: { [key: string]: string }) => {
    const scoredPlaces = allPlaces.map((place) => {
      let score = 0;

      // Noise level match
      if (userAnswers.noise === place.noise_level) {
        score += 30;
      } else if (
        (userAnswers.noise === 'moderate' && place.noise_level !== 'loud') ||
        (userAnswers.noise === 'quiet' && place.noise_level === 'moderate')
      ) {
        score += 15;
      }

      // Study style match
      if (userAnswers.style === 'solo' && place.noise_level === 'quiet') {
        score += 20;
      } else if (userAnswers.style === 'collaborative' && place.noise_level !== 'quiet') {
        score += 20;
      } else if (userAnswers.style === 'flexible') {
        score += 15;
      }

      // Outlets preference
      if (userAnswers.outlets === 'essential' && place.has_outlets) {
        score += 25;
      } else if (userAnswers.outlets === 'preferred' && place.has_outlets) {
        score += 15;
      } else if (userAnswers.outlets === 'unimportant') {
        score += 10;
      }

      // WiFi preference
      if (userAnswers.wifi === 'essential' && place.has_wifi) {
        score += 25;
      } else if (userAnswers.wifi === 'preferred' && place.has_wifi) {
        score += 15;
      } else if (userAnswers.wifi === 'unimportant') {
        score += 10;
      }

      // Environment type match
      if (userAnswers.environment === place.place_type) {
        score += 30;
      }

      return { ...place, score };
    });

    // Sort by score and take top recommendations
    scoredPlaces.sort((a, b) => b.score - a.score);
    setRecommendations(scoredPlaces.slice(0, 5));
  };

  const resetQuiz = () => {
    setCurrentQuestion(0);
    setAnswers({});
    setQuizComplete(false);
    setRecommendations([]);
    fadeAnim.setValue(1);
    slideAnim.setValue(0);
  };

  const getImageUrl = (record: any, filename: string) => {
    return pb.files.getURL(record, filename);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loading}>Loading...</Text>
      </View>
    );
  }

  // Quiz Results Screen
  if (quizComplete) {
    return (
      <View style={styles.container}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Your Recommendations</Text>
          <Text style={styles.subtitle}>
            Based on your preferences, here are your top study spots
          </Text>

          {recommendations.map((place, index) => (
            <TouchableOpacity
              key={place.id}
              style={styles.resultCard}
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
                  {/* Match Badge */}
                  <View style={styles.matchBadge}>
                    <Ionicons name="checkmark-circle" size={14} color="#fff" />
                    <Text style={styles.matchText}>
                      {Math.round((place.score / 130) * 100)}% Match
                    </Text>
                  </View>

                  {/* Recommended Badge */}
                  {index === 0 && (
                    <View style={styles.recommendedBadge}>
                      <Ionicons name="star" size={12} color="#000" />
                      <Text style={styles.recommendedText}>Top Pick</Text>
                    </View>
                  )}

                  {/* Content */}
                  <View style={styles.cardContent}>
                    <Text style={styles.cardTitle}>{place.name}</Text>
                    <Text style={styles.cardType}>{place.place_type}</Text>

                    {/* Amenity Icons */}
                    <View style={styles.amenitiesRow}>
                      <View style={styles.amenityIcon}>
                        <Ionicons name="volume-low" size={14} color="#fff" />
                        <Text style={styles.amenityText}>{place.noise_level}</Text>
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

          {/* Retake Quiz Button */}
          <TouchableOpacity style={styles.retakeButton} onPress={resetQuiz}>
            <Ionicons name="refresh" size={20} color="#ff6b4a" />
            <Text style={styles.retakeText}>Retake Quiz</Text>
          </TouchableOpacity>

          <View style={{ height: 120 }} />
        </ScrollView>
      </View>
    );
  }

  // Quiz Question Screen
  const question = quizQuestions[currentQuestion];

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Find Your Perfect Spot</Text>
        
        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${((currentQuestion + 1) / quizQuestions.length) * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {currentQuestion + 1} of {quizQuestions.length}
          </Text>
        </View>

        {/* Question */}
        <Animated.View
          style={[
            styles.questionContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Text style={styles.questionText}>{question.question}</Text>

          {/* Options */}
          <View style={styles.optionsContainer}>
            {question.options.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={styles.optionCard}
                onPress={() => handleAnswer(question.id, option.value)}
                activeOpacity={0.7}
              >
                <View style={styles.optionIconContainer}>
                  <Ionicons name={option.icon as any} size={28} color="#ff6b4a" />
                </View>
                <Text style={styles.optionLabel}>{option.label}</Text>
                <Ionicons name="chevron-forward" size={20} color="#666" />
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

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
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: '#888',
    marginBottom: 25,
  },
  progressContainer: {
    marginBottom: 30,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#1a1a1a',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#ff6b4a',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: '#888',
    textAlign: 'right',
  },
  questionContainer: {
    marginBottom: 20,
  },
  questionText: {
    fontSize: 22,
    fontFamily: 'Nunito_700Bold',
    color: '#fff',
    marginBottom: 25,
    lineHeight: 30,
  },
  optionsContainer: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 18,
    gap: 15,
  },
  optionIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 107, 74, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionLabel: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Nunito_600SemiBold',
    color: '#fff',
  },
  // Results styles
  resultCard: {
    width: cardWidth,
    height: 160,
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
  },
  matchBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
  },
  matchText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'Nunito_700Bold',
  },
  recommendedBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFD700',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
  },
  recommendedText: {
    color: '#000',
    fontSize: 12,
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
    marginBottom: 4,
  },
  cardType: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: '#aaa',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  amenitiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  retakeButton: {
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
  retakeText: {
    fontSize: 16,
    fontFamily: 'Nunito_600SemiBold',
    color: '#ff6b4a',
  },
});