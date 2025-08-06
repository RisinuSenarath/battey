
import os
import time
import random
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, db

def main():
    """
    Sends sample charging data for port_1 to the Firebase Realtime Database.
    """
    # --- Configuration ---
    # Load environment variables from .env file
    load_dotenv()

    # Path to your Firebase service account key file
    # Ensure this file is in your project root and named serviceAccountKey.json
    SERVICE_ACCOUNT_KEY_PATH = 'serviceAccountKey.json'

    # Get the Database URL from environment variables
    DATABASE_URL = os.getenv('NEXT_PUBLIC_FIREBASE_DATABASE_URL')
    PROJECT_ID = os.getenv('NEXT_PUBLIC_FIREBASE_PROJECT_ID')


    if not DATABASE_URL:
        print("Error: NEXT_PUBLIC_FIREBASE_DATABASE_URL not found in .env file.")
        print("Please ensure it's set to your full database URL, e.g., https://<your-project-id>-default-rtdb.firebaseio.com")
        return

    if not PROJECT_ID:
        print("Error: NEXT_PUBLIC_FIREBASE_PROJECT_ID not found in .env file.")
        return

    if not os.path.exists(SERVICE_ACCOUNT_KEY_PATH):
        print(f"Error: Service account key file not found at '{SERVICE_ACCOUNT_KEY_PATH}'")
        print("Please download it from your Firebase project settings and place it in the project root.")
        return

    # --- Firebase Initialization ---
    try:
        cred = credentials.Certificate(SERVICE_ACCOUNT_KEY_PATH)
        # Check if the app is already initialized to prevent errors on re-runs
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred, {
                'databaseURL': DATABASE_URL
            })
        print("Successfully initialized Firebase Admin SDK.")
    except Exception as e:
        print(f"Error initializing Firebase Admin SDK: {e}")
        return

    # --- Data Simulation ---
    port_id = "port_1"
    port_ref = db.reference(f'ports/{port_id}')
    print(f"Targeting port: {port_id}")

    # 1. Create a new session
    start_timestamp = int(time.time() * 1000)
    session_id = f"session_py_{start_timestamp}"
    session_ref = port_ref.child('sessions').child(session_id)

    session_data = {
        'startTime': start_timestamp,
        'endTime': None,
        'status': 'charging',
        'batteryType': 'Li-Ion',
        'currentVoltage': 0.0,
        'currentCurrent': 0.0,
        'logs': {}
    }
    session_ref.set(session_data)
    print(f"Created new session: {session_id}")

    # 2. Set this new session as the current session for the port
    port_ref.update({
        'name': 'Port 1',
        'currentSessionId': session_id
    })
    print(f"Set '{session_id}' as the current session for {port_id}.")

    # 3. Send a few log entries to simulate charging
    print("Simulating live charging data for 30 seconds...")
    try:
        for i in range(6):
            voltage = 3.7 + (i * 0.08) + (random.uniform(-0.02, 0.02))
            current = 1.2 + (random.uniform(-0.1, 0.1))
            
            # Update the 'live' stats in the session
            session_ref.update({
                'currentVoltage': voltage,
                'currentCurrent': current
            })

            # Add a new log entry
            log_timestamp = int(time.time() * 1000)
            log_entry = {
                'voltage': voltage,
                'current': current,
                'cycle': 'charging'
            }
            session_ref.child('logs').child(str(log_timestamp)).set(log_entry)
            
            print(f"  > Sent log: V={voltage:.2f}V, A={current:.2f}A")
            time.sleep(5)
            
        # 4. Mark the session as completed
        session_ref.update({
            'status': 'completed',
            'endTime': int(time.time() * 1000)
        })
        # Clear the current session for the port
        port_ref.update({'currentSessionId': None})
        print("Charging simulation complete. Session marked as 'completed'.")

    except KeyboardInterrupt:
        print("\nSimulation stopped by user.")
        session_ref.update({
            'status': 'error',
            'endTime': int(time.time() * 1000)
        })
        port_ref.update({'currentSessionId': None})
        print("Session marked as 'error'.")


if __name__ == '__main__':
    main()

