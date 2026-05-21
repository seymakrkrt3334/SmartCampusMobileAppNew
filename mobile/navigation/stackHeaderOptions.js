import React from "react";
import { Platform, Pressable } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CAMPUS_COLORS from "../constants/campusColors";
import { goCampusHub } from "./navigationHelpers";

/**
 * Önce stack geri, yoksa üst navigator, yoksa isteğe bağlı fallback.
 * @param {import("@react-navigation/native").NavigationProp<any>} navigation
 * @param {string | (() => void)} [fallback]
 */
export function goBackSmart(navigation, fallback) {
  if (navigation?.canGoBack?.()) {
    navigation.goBack();
    return;
  }
  const parent = navigation?.getParent?.();
  if (parent?.canGoBack?.()) {
    parent.goBack();
    return;
  }
  if (typeof fallback === "function") {
    fallback();
    return;
  }
  if (typeof fallback === "string" && navigation?.navigate) {
    navigation.navigate(fallback);
  }
}

/** @deprecated goBackSmart kullanın */
export function safeGoBack(navigation, fallback) {
  goBackSmart(navigation, fallback);
}

/**
 * Stack navigator: sol üstte yalnızca geri oku.
 * @param {string} tintFallback headerTintColor yoksa kullanılacak renk
 */
export function smartHeaderLeft(tintFallback) {
  return (props) => {
    if (!props.canGoBack) return null;
    const tint = props.tintColor ?? tintFallback;
    return (
      <Pressable
        onPress={props.onPress}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Geri"
        style={{
          marginLeft: Platform.OS === "ios" ? 6 : 4,
          paddingHorizontal: 8,
          paddingVertical: 10,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons name="arrow-left" size={24} color={tint} />
      </Pressable>
    );
  };
}

/** Öğrenci sekmeleri: stack geçmişi varsa geri, yoksa Campus Hub (Ana). */
function StudentStackBackButton({ tintColor }) {
  const navigation = useNavigation();
  const tint = tintColor ?? CAMPUS_COLORS.text;
  const canPop = navigation?.canGoBack?.() ?? false;

  const onPress = () => {
    if (canPop) {
      navigation.goBack();
    } else {
      goCampusHub(navigation);
    }
  };

  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={canPop ? "Geri" : "Kampüs ana sayfa"}
      style={{
        marginLeft: Platform.OS === "ios" ? 6 : 4,
        paddingHorizontal: 8,
        paddingVertical: 10,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <MaterialCommunityIcons name="arrow-left" size={24} color={tint} />
    </Pressable>
  );
}

export function studentStackHeaderLeft(tintFallback) {
  return () => <StudentStackBackButton tintColor={tintFallback} />;
}
