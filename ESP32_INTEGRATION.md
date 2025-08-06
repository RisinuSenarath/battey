# Integrating an ESP32 with the ChargeTrack Application

This guide will walk you through setting up an ESP32 to send charging data to your Firebase Realtime Database, which will then be displayed in the ChargeTrack web application.

We will cover two methods:

1.  **Method A: Using PC as a Bridge (Recommended for Development)**: The ESP32 sends data over USB to a Python script on your computer, and the script sends it to Firebase. This is great for testing without needing to configure WiFi on the ESP32.
2.  **Method B: Direct WiFi Connection**: The ESP32 connects directly to your WiFi network to send data to Firebase. This is for a standalone deployment.

---

## Method A: Using PC as a Bridge

In this setup, the ESP32 doesn't need WiFi credentials. It will generate data and print it over the USB serial connection. A Python script on your PC will read this data and upload it to Firebase.

### 1. Prerequisites

-   An ESP32 development board.
-   [Arduino IDE](https://www.arduino.cc/en/software) installed.
-   [ESP32 board support](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html) installed in the Arduino IDE.
-   Python 3 installed on your PC.
-   The `pyserial` and `firebase-admin` Python libraries installed:
    ```bash
    pip install pyserial firebase-admin python-dotenv
    ```
-   Your `serviceAccountKey.json` file in the project root.

### 2. ESP32 Code (Serial Output)

Upload the following code to your ESP32. It simply generates data and prints it as JSON to the serial port.

```cpp
#include <Arduino.h>
#include <ArduinoJson.h>

// Port ID on the ESP32
const char* portId = "port_3"; // Example: Corresponds to "Port 3" in the app

// We will use this to keep track of the session on the ESP32 side
String currentSessionId = "";

void setup() {
  Serial.begin(115200);
  
  // Create a new session ID based on the time
  unsigned long startTime = millis();
  currentSessionId = "session_" + String(startTime);

  // Send a startup message to the Python script to begin the session
  StaticJsonDocument<256> doc;
  doc["type"] = "start";
  doc["portId"] = portId;
  doc["sessionId"] = currentSessionId;
  doc["startTime"] = startTime;
  doc["batteryType"] = "LiPo";
  
  serializeJson(doc, Serial);
  Serial.println(); // Send a newline to indicate end of message
}

void loop() {
  // Generate some random data for voltage and current
  float voltage = 3.7 + (random(0, 50) / 100.0); // 3.70V - 4.20V
  float current = 1.0 + (random(0, 50) / 100.0); // 1.00A - 1.50A

  // Create a JSON object for the log entry
  StaticJsonDocument<256> doc;
  doc["type"] = "log";
  doc["portId"] = portId;
  doc["sessionId"] = currentSessionId;
  doc["timestamp"] = millis();
  doc["voltage"] = voltage;
  doc["current"] = current;

  // Send the JSON data over serial
  serializeJson(doc, Serial);
  Serial.println(); // Send a newline

  delay(5000); // Wait 5 seconds
}
```

### 3. Python Bridge Script

Save the following code as `serial_to_firebase.py` in your project root. Before running, find your ESP32's COM port (e.g., `COM3` on Windows, `/dev/ttyUSB0` on Linux/macOS) and update the `ESP32_SERIAL_PORT` variable.

```python
import os
import serial
import json
import time
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, db

# --- Configuration ---
ESP32_SERIAL_PORT = 'COM3'  # <--- IMPORTANT: SET YOUR ESP32's
SERIAL_BAUD_RATE = 115200
SERVICE_ACCOUNT_KEY_PATH = 'serviceAccountKey.json'

def main():
    """
    Listens for serial data from an ESP32 and sends it to Firebase.
    """
    print("Starting Serial to Firebase Bridge...")

    # --- Firebase Initialization ---
    load_dotenv()
    database_url = os.getenv('NEXT_PUBLIC_FIREBASE_DATABASE_URL')
    if not database_url:
        print("Error: NEXT_PUBLIC_FIREBASE_DATABASE_URL not found in .env file.")
        return

    try:
        cred = credentials.Certificate(SERVICE_ACCOUNT_KEY_PATH)
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred, {'databaseURL': database_url})
        print(f"Successfully initialized Firebase for database: {database_url}")
    except Exception as e:
        print(f"Error initializing Firebase Admin SDK: {e}")
        return

    # --- Serial Port Initialization ---
    try:
        ser = serial.Serial(ESP32_SERIAL_PORT, SERIAL_BAUD_RATE, timeout=1)
        print(f"Listening on serial port {ESP32_SERIAL_PORT}...")
    except serial.SerialException as e:
        print(f"Error: Could not open serial port {ESP32_SERIAL_PORT}. {e}")
        print("Please make sure your ESP32 is connected and you've selected the correct port.")
        return

    # --- Main Loop ---
    try:
        while True:
            if ser.in_waiting > 0:
                line = ser.readline().decode('utf-8').rstrip()
                try:
                    data = json.loads(line)
                    print(f"Received data: {data}")

                    port_id = data.get('portId')
                    session_id = data.get('sessionId')

                    if not port_id or not session_id:
                        continue

                    port_ref = db.reference(f'ports/{port_id}')
                    session_ref = port_ref.child(f'sessions/{session_id}')

                    if data.get('type') == 'start':
                        session_data = {
                            'startTime': data.get('startTime'),
                            'endTime': None,
                            'status': 'charging',
                            'batteryType': data.get('batteryType'),
                            'currentVoltage': 0.0,
                            'currentCurrent': 0.0,
                            'logs': {}
                        }
                        session_ref.set(session_data)
                        port_ref.update({'name': port_id.replace("_", " ").title(), 'currentSessionId': session_id})
                        print(f"Created new session: {session_id}")

                    elif data.get('type') == 'log':
                        voltage = data.get('voltage', 0.0)
                        current = data.get('current', 0.0)
                        log_timestamp = data.get('timestamp')

                        # Add a new log entry
                        log_entry = {'voltage': voltage, 'current': current, 'cycle': 'charging'}
                        session_ref.child(f'logs/{log_timestamp}').set(log_entry)
                        
                        # Update the 'live' stats in the session
                        session_ref.update({'currentVoltage': voltage, 'currentCurrent': current})
                        print(f"  > Logged V={voltage:.2f}V, A={current:.2f}A")

                except json.JSONDecodeError:
                    print(f"Received non-JSON line: {line}")
                except Exception as e:
                    print(f"An error occurred: {e}")
            
            time.sleep(0.1)

    except KeyboardInterrupt:
        print("\nStopping bridge script.")
    finally:
        ser.close()
        print("Serial port closed.")

if __name__ == '__main__':
    main()
```

### 4. How to Run

1.  Upload the Arduino sketch to your ESP32.
2.  Open the Arduino Serial Monitor to ensure the ESP32 is printing JSON data.
3.  Close the Arduino Serial Monitor (this is important, as only one program can use the serial port at a time).
4.  Run the Python script from your terminal: `python serial_to_firebase.py`
5.  Open your ChargeTrack web application. You should see "Port 3" become active and data streaming in.

---

## Method B: Direct WiFi Connection

This method is for when you want the ESP32 to work as a standalone device.

### 1. Arduino Library Installation

You'll need a library to communicate with Firebase from your ESP32. We'll use the `Firebase-ESP-Client` library.

1.  Open the Arduino IDE.
2.  Go to **Sketch** -> **Include Library** -> **Manage Libraries...**
3.  Search for "Firebase-ESP-Client" and install the library by **Mobizt**.

### 2. Firebase Authentication

For an embedded device, it's best to use a **Database Secret** to authenticate with Firebase.

1.  Go to your [Firebase Console](https://console.firebase.google.com/).
2.  Select your project (`chargetrack-mv5is`).
3.  Navigate to **Project Settings** (the gear icon) > **Service accounts**.
4.  Select the **Database secrets** tab.
5.  Hover over the hidden secret and click **Show** to reveal your database secret. Copy this value. **Treat this secret like a password and do not share it publicly.**

### 3. ESP32 Code

Here is a complete example sketch for your ESP32. You will need to fill in your WiFi credentials and the Database Secret.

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
