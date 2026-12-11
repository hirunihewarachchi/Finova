
import { View, Text, StyleSheet } from "react-native";
import { registerUser, loginUser, logoutUser } from "@/service/auth.service";

export default function LoginScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>FINOVA</Text>
      <Text style={styles.subtitle}>
        Your Smart Personal Finance Assistant
      </Text>
      <Text>Login Screen</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
  },
  title: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#171717",
  },
  subtitle: {
    fontSize: 15,
    marginTop: 10,
    marginBottom: 25,
    color: "#666666",
  },
});
