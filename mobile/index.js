import { LogBox } from "react-native";

// Expo Go: uzak push SDK sınırı — uygulama hatası değil
LogBox.ignoreLogs([
  "expo-notifications",
  "Android Push notifications",
  "removed from Expo Go",
  "Use a development build",
]);

import { registerRootComponent } from "expo";

import App from "./App";

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
