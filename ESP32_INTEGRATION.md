# Integrating an ESP32 with the ChargeTrack Application

This guide will walk you through setting up an ESP32 to send charging data to your Firebase Realtime Database, which will then be displayed in the ChargeTrack web application.

## 1. Prerequisites

- An ESP32 development board.
- [Arduino IDE](https://www.arduino.cc/en/software) installed.
- [ESP32 board support](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html) installed in the Arduino IDE.

## 2. Arduino Library Installation

You'll need a library to communicate with Firebase from your ESP32. We'll use the `Firebase-ESP-Client` library.

1.  Open the Arduino IDE.
2.  Go to **Sketch** -> **Include Library** -> **Manage Libraries...**
3.  Search for "Firebase-ESP-Client" and install the library by **Mobizt**.

## 3. Firebase Authentication

For an embedded device like an ESP32, it's best to use a **Database Secret** to authenticate with Firebase.

1.  Go to your [Firebase Console](https://console.firebase.google.com/).
2.  Select your project (`chargetrack-mv5is`).
3.  Navigate to **Project Settings** (the gear icon) > **Service accounts**.
4.  Select the **Database secrets** tab.
5.  Hover over the hidden secret and click **Show** to reveal your database secret. Copy this value. **Treat this secret like a password and do not share it publicly.**

## 4. ESP32 Code

Here is a complete example sketch for your ESP32. You will need to fill in your WiFi credentials, and the Database Secret you just copied. The Firebase Host has been set to the correct regional URL for your project.

-   **`WIFI_SSID`**: Your WiFi network name.
-   **`WIFI_PASSWORD`**: Your WiFi password.
-   **`FIREBASE_SECRET`**: The database secret you copied from the Firebase console.

```cpp
#include <Arduino.h>
#include <WiFi.h>
#include <Firebase_ESP_Client.h>

// 1. Wifi Credentials
#define WIFI_SSID "YOUR_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"

// 2. Firebase Project Configuration
// IMPORTANT: This is the correct regional URL for your database.
#define FIREBASE_HOST "chargetrack-mv5is-default-rtdb.asia-southeast1.firebasedatabase.app"
#define FIREBASE_SECRET "YOUR_DATABASE_SECRET"

// Firebase data objects
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

// Port ID on the ESP32
const char* portId = "port_3"; // Example: Corresponds to "Port 3" in the app

// Function to connect to WiFi
void connectWifi() {
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(300);
  }
  Serial.println();
  Serial.print("Connected with IP: ");
  Serial.println(WiFi.localIP());
  Serial.println();
}

void setup() {
  Serial.begin(115200);
  connectWifi();

  // Assign the project host and secret
  config.host = FIREBASE_HOST;
  config.signer.tokens.legacy_token = FIREBASE_SECRET;

  // Initialize Firebase
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);

  Serial.println("Firebase Initialized");

  // --- Create a new Charging Session on Startup ---
  // This part simulates starting a new session when the device boots up.
  // In a real application, this would be triggered by connecting a battery.

  FirebaseJson sessionData;
  unsigned long startTime = millis(); // Using millis() for simplicity
  String sessionId = "session_" + String(startTime);
  
  sessionData.set("startTime", String(startTime));
  sessionData.set("endTime", "null"); // 'null' as a string for JSON
  sessionData.set("status", "charging");
  sessionData.set("batteryType", "LiPo");
  sessionData.set("currentVoltage", "0.00");
  sessionData.set("currentCurrent", "0.00");

  String sessionPath = "ports/" + String(portId) + "/sessions/" + sessionId;
  
  Serial.printf("Creating new session: %s\n", sessionId.c_str());
  if (Firebase.RTDB.setJSON(&fbdo, sessionPath.c_str(), &sessionData)) {
    Serial.println("Session created successfully.");
    // Update the currentSessionId for the port
    String currentSessionPath = "ports/" + String(portId) + "/currentSessionId";
    if(Firebase.RTDB.setString(&fbdo, currentSessionPath.c_str(), sessionId)){
       Serial.println("Set current session ID successfully.");
    } else {
       Serial.printf("Failed to set current session ID: %s\n", fbdo.errorReason().c_str());
    }
  } else {
    Serial.printf("Failed to create session: %s\n", fbdo.errorReason().c_str());
  }
}

void loop() {
  // --- Simulate Sending Live Data ---
  // This will send a new log entry every 5 seconds.

  // Get current session ID to know where to write logs
  String currentSessionPath = "ports/" + String(portId) + "/currentSessionId";
  if (Firebase.RTDB.getString(&fbdo, currentSessionPath.c_str())) {
      String sessionId = fbdo.stringData();
      if(sessionId != "null" && sessionId.length() > 0) {
        
        // Generate some random data for voltage and current
        float voltage = 3.7 + (random(0, 50) / 100.0); // 3.70V - 4.20V
        float current = 1.0 + (random(0, 50) / 100.0); // 1.00A - 1.50A

        // Create a JSON object for the log entry
        FirebaseJson logEntry;
        String logTimestamp = String(millis());
        logEntry.set("voltage", String(voltage, 2));
        logEntry.set("current", String(current, 2));
        logEntry.set("cycle", "charging");

        // Construct the path to the logs for the current session
        String logPath = "ports/" + String(portId) + "/sessions/" + sessionId + "/logs/" + logTimestamp;

        // Send the log data
        Serial.printf("Sending log to %s -> V: %.2f, A: %.2f\n", sessionId.c_str(), voltage, current);
        if (!Firebase.RTDB.setJSON(&fbdo, logPath.c_str(), &logEntry)) {
            Serial.printf("Failed to send log: %s\n", fbdo.errorReason().c_str());
        }

        // Also update the current values in the session object for the live stats
        String voltagePath = "ports/" + String(portId) + "/sessions/" + sessionId + "/currentVoltage";
        Firebase.RTDB.setFloat(&fbdo, voltagePath.c_str(), voltage);

        String currentPath = "ports/" + String(portId) + "/sessions/" + sessionId + "/currentCurrent";
        Firebase.RTDB.setFloat(&fbdo, currentPath.c_str(), current);

      } else {
        Serial.println("No active session ID found.");
      }
  } else {
     Serial.printf("Failed to get current session ID: %s\n", fbdo.errorReason().c_str());
  }


  delay(5000); // Wait 5 seconds before sending the next update
}

```

## 5. How the Code Works

1.  **`setup()`**:
    -   Connects to your WiFi network.
    -   Initializes the connection to your Firebase project using the correct regional host and your database secret.
    -   Creates a *new session* object under `ports/port_3/sessions/`.
    -   It then sets the `currentSessionId` for `port_3` to the ID of the newly created session. This is how the web app knows which session is currently active for that port.

2.  **`loop()`**:
    -   Every 5 seconds, it fetches the `currentSessionId`.
    -   It generates random voltage and current data to simulate a real battery charger.
    -   It creates a new log entry within the current session at `.../logs/<timestamp>`. This is what populates the live chart.
    -   It also updates the `currentVoltage` and `currentCurrent` fields in the session object, which are used to display the live stats in the port card.

After uploading this code to your ESP32, open the Serial Monitor in the Arduino IDE. You should see it connect to WiFi and start sending data. Then, if you open your ChargeTrack web app, you will see "Port 3" become active and the chart and stats update in real-time!
