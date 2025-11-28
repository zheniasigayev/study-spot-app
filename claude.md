# Building a Campus Study Spot App with PocketBase and Expo

**PocketBase provides a complete backend solution in a single executable that pairs exceptionally well with Expo for rapid mobile app development.** This guide walks through setting up both tools locally on a Mac, connecting them together, and implementing the core features of a campus study place review app—all optimized for developers new to either technology. The combination offers hot reloading, real-time data sync, built-in authentication, and file storage without requiring cloud infrastructure or complex server setup.

## Getting PocketBase running on your Mac

Download the appropriate PocketBase executable for your Mac architecture: use `darwin_arm64` for Apple Silicon (M1/M2/M3) or `darwin_amd64` for Intel Macs from the [GitHub releases page](https://github.com/pocketbase/pocketbase/releases). Alternatively, install via Homebrew with `brew install pocketbase`. 

Create a dedicated project folder and run PocketBase with these terminal commands:

```bash
mkdir study-spot-app && cd study-spot-app
# Download and extract (Apple Silicon example)
curl -L https://github.com/pocketbase/pocketbase/releases/download/v0.31.0/pocketbase_0.31.0_darwin_arm64.zip -o pocketbase.zip
unzip pocketbase.zip && rm pocketbase.zip
./pocketbase serve
```

The server starts at **`http://127.0.0.1:8090`** with the admin dashboard at `/_/`. On first launch, you'll create a superuser account. For development with verbose logging, add the `--dev` flag. The directory structure created includes `pb_data/` (your database and uploaded files—add this to `.gitignore`) and `pb_migrations/` (schema changes to commit to version control).

**Critical for physical device testing**: When you need to connect from a physical iPhone, run PocketBase to accept external connections: `./pocketbase serve --http="0.0.0.0:8090"`. This binds to all network interfaces instead of just localhost.

## Designing your collections for a study place app

Navigate to the admin dashboard at `http://127.0.0.1:8090/_/` to create your data schema. PocketBase distinguishes between **Base collections** (regular data) and **Auth collections** (users with built-in authentication). The admin UI provides visual form builders for each field type including text, number, relations, files, and the useful **geoPoint** type for location data.

For a campus study spot app, create these five collections with the following key fields:

| Collection | Type | Key Fields |
|------------|------|------------|
| **users** | Auth | name, avatar (file), bio |
| **places** | Base | name, description (editor), address, location (geoPoint), place_type (select: library/cafe/study_room/outdoor), photos (file, max 5), has_wifi (bool), noise_level (select), created_by (relation → users) |
| **reviews** | Base | place (relation → places), user (relation → users), rating (number 1-5), content (editor), photos (file), visited_date |
| **favorites** | Base | user (relation → users), place (relation → places) |
| **visited_places** | Base | user (relation → users), place (relation → places), visited_at (date), notes |

When configuring **relation fields**, choose between single (one record) or multiple (array of IDs). Enable "Cascade delete" cautiously—it removes related records when the parent is deleted.

**API Rules** control access permissions. Set rules using filter expressions: empty string `""` means public access, `@request.auth.id != ""` requires any authenticated user, and `user = @request.auth.id` restricts access to record owners. For places, make List/View public while requiring authentication for Create and ownership for Update/Delete.

## Creating your Expo project and running it on devices

Generate a new Expo project using the current recommended command, which includes TypeScript and file-based routing via Expo Router:

```bash
npx create-expo-app@latest StudySpotReview
cd StudySpotReview
```

The default template creates an `app/` directory where file names automatically become routes—`app/(tabs)/index.tsx` becomes your home screen, and `app/place/[id].tsx` handles dynamic routes like `/place/123`. Install the dependencies needed for PocketBase integration:

```bash
npm install pocketbase zustand @react-native-async-storage/async-storage react-native-sse
npx expo install expo-image-picker expo-image
```

**Running on iOS Simulator** requires Xcode installed from the Mac App Store with command line tools configured (check Xcode → Settings → Locations). Start your development server with `npx expo start`, then press `i` to launch the iOS Simulator. Hot reloading works automatically—save any file and watch the app update instantly.

**Running on a physical iPhone** works through the free Expo Go app from the App Store. Both devices must be on the same Wi-Fi network. After running `npx expo start`, scan the displayed QR code with your iPhone's camera app, which opens the project in Expo Go. If the connection fails, try tunnel mode with `npx expo start --tunnel`, though this is slower than LAN connections.

## The localhost connection puzzle for physical devices

Here's where beginners commonly get stuck: when your app runs on a **physical device**, `localhost` refers to the phone itself, not your Mac. The solution involves using your Mac's actual IP address.

Find your Mac's local IP address by holding Option and clicking the WiFi icon in the menu bar, or run `ipconfig getifaddr en0` in Terminal. You'll see something like `192.168.1.105`.

Create a PocketBase configuration file that handles both environments:

```typescript
// lib/pocketbase.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import PocketBase, { AsyncAuthStore } from 'pocketbase';
import EventSource from 'react-native-sse';
import Constants from 'expo-constants';

// Required polyfill for real-time features
(global as any).EventSource = EventSource;

const store = new AsyncAuthStore({
  save: async (serialized) => AsyncStorage.setItem('pb_auth', serialized),
  initial: AsyncStorage.getItem('pb_auth'),
  clear: async () => await AsyncStorage.removeItem('pb_auth'),
});

// Auto-detect the development server's IP
const getPocketBaseURL = () => {
  if (!__DEV__) return 'https://your-production-server.com';
  
  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const hostIP = debuggerHost.split(':')[0];
    return `http://${hostIP}:8090`;
  }
  return 'http://192.168.1.105:8090'; // Fallback to your Mac's IP
};

export const pb = new PocketBase(getPocketBaseURL(), store);
```

**Three things must be true** for physical device connections: PocketBase runs with `--http="0.0.0.0:8090"`, both devices share the same WiFi network, and your Mac's firewall allows connections on port 8090.

## Implementing authentication flows

PocketBase handles user registration and login through its SDK, while `AsyncAuthStore` persists the authentication state across app restarts. The auth token automatically attaches to subsequent API requests.

```typescript
// Register a new user
const register = async (email: string, password: string) => {
  const user = await pb.collection('users').create({
    email,
    password,
    passwordConfirm: password,
    name: ''
  });
  // Optionally log them in immediately after registration
  await pb.collection('users').authWithPassword(email, password);
  return user;
};

// Log in existing user
const login = async (email: string, password: string) => {
  return await pb.collection('users').authWithPassword(email, password);
};

// Check auth state on app launch
const isAuthenticated = pb.authStore.isValid;
const currentUser = pb.authStore.record;

// Log out
const logout = () => pb.authStore.clear();
```

For a complete auth flow, create a context provider that listens for auth state changes using `pb.authStore.onChange()`. This triggers re-renders when users log in or out. Tokens expire after approximately two weeks by default—call `pb.collection('users').authRefresh()` periodically to extend the session.

## Working with places, reviews, and favorites

CRUD operations use intuitive SDK methods. Fetching a paginated list of places with their creators expanded looks like this:

```typescript
const getPlaces = async (page = 1) => {
  return await pb.collection('places').getList(page, 20, {
    sort: '-created',
    expand: 'created_by',
    filter: 'has_wifi = true && noise_level = "quiet"'
  });
};
```

Creating a new review requires passing the current user's ID and the place being reviewed:

```typescript
const createReview = async (placeId: string, rating: number, content: string) => {
  return await pb.collection('reviews').create({
    place: placeId,
    user: pb.authStore.record?.id,
    rating,
    content
  });
};
```

Managing favorites uses PocketBase's relation operators: `'favorites+': placeId` appends to an array relation, while `'favorites-': placeId` removes from it. For the separate favorites collection approach, simply create or delete records linking users to places.

**Expanding relations** is powerful but requires proper API rules on related collections. Use back-relation syntax like `reviews_via_place.user` to fetch all reviews for a place along with each reviewer's profile in a single request.

## Uploading images in React Native

File uploads require special handling because React Native's FormData works differently than web browsers. The SDK accepts FormData, but you must structure file objects using a specific format:

```typescript
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

const uploadPlaceWithPhoto = async (placeData: any, imageUri: string) => {
  const formData = new FormData();
  formData.append('name', placeData.name);
  formData.append('description', placeData.description);
  formData.append('created_by', pb.authStore.record?.id);

  // Critical: React Native requires this object format, not File/Blob
  formData.append('photos', {
    uri: imageUri,
    type: 'image/jpeg',
    name: imageUri.split('/').pop()
  } as any);

  return await pb.collection('places').create(formData);
};
```

To display uploaded images, construct URLs using `pb.files.getURL(record, record.photos[0], { thumb: '400x300' })`. The thumb parameter generates optimized thumbnails on-the-fly with various crop options like `100x100` (center crop), `100x100t` (top crop), or `100x0` (width-based resize preserving aspect ratio).

## Recommended project structure for beginners

Organize your Expo project to separate concerns clearly:

```
StudySpotReview/
├── app/                    # Routes (Expo Router)
│   ├── (tabs)/            # Tab navigation screens
│   ├── (auth)/            # Login/register screens  
│   └── place/[id].tsx     # Place detail page
├── components/            # Reusable UI components
├── services/              # API functions
│   ├── pocketbase.ts      # PocketBase client setup
│   ├── places.ts          # Place-related API calls
│   └── auth.ts            # Auth functions
├── hooks/                 # Custom React hooks
├── store/                 # Zustand state stores
└── types/                 # TypeScript definitions
```

**Zustand** is the recommended state management library for beginners due to its minimal boilerplate. Create stores for auth state and places data that components can access directly without prop drilling.

## Common mistakes to avoid

The **EventSource polyfill must be set before creating any PocketBase instance**—placing `global.EventSource = EventSource` after initialization breaks real-time subscriptions silently. Similarly, forgetting to configure `AsyncAuthStore` means users must log in again every time they close the app.

API rules set to `null` (the default) restrict access to superusers only, which causes confusing "403 Forbidden" errors from your app. Always explicitly set rules for each collection. When creating reviews, enforce `@request.body.user = @request.auth.id` in the Create rule to prevent users from posting reviews as someone else.

File uploads failing with mysterious errors usually mean you're using standard `File` objects instead of the React Native-specific `{ uri, type, name }` format. Don't strip the `file://` prefix from image URIs—the SDK handles this correctly.

For **back-relation expansions** (like fetching all reviews for a place), the related collection's View API rule must allow access. If expansions return empty objects, check the permissions on the collection you're trying to expand.

## Learning resources for deeper exploration

The [official PocketBase documentation](https://pocketbase.io/docs) provides comprehensive reference material with JavaScript SDK examples. The admin dashboard includes an "API Preview" button for each collection showing exact code snippets for all operations.

Several community tutorials offer step-by-step walkthroughs: search for "Secure React Native App Authentication with PocketBase" (ilearnedathing.com) for a complete Expo Router implementation, or "Getting started with Pocketbase and React Native" on Medium for OAuth and TypeScript type generation using `pocketbase-typegen`. The [awesome-pocketbase](https://github.com/benallfree/awesome-pocketbase) GitHub repository curates community resources including templates and tools.

For generating TypeScript types from your PocketBase schema, install `pocketbase-typegen` and run it against your local instance to create strongly-typed record interfaces that catch errors at compile time rather than runtime.

## Conclusion

The PocketBase and Expo combination offers a remarkably streamlined development experience for building data-driven mobile apps. Your complete backend runs from a single 15MB executable with zero configuration, while Expo handles the complex mobile toolchain. The key technical hurdles—physical device networking, React Native file uploads, and persistent authentication—each have straightforward solutions once you know the patterns. Start with the basic CRUD operations, add authentication, then layer in features like real-time updates and image uploads as your app grows. The local development environment you've built translates directly to production by simply hosting PocketBase on any server and updating the URL configuration.