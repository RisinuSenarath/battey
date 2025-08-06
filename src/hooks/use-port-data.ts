'use client';
import { useState, useEffect } from 'react';
import { ref, onValue } from 'firebase/database';
import { database } from '@/lib/firebase';
import type { Port, Session } from '@/types';

export function usePortData(portId: string) {
  const [portData, setPortData] = useState<Port | null>(null);
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [historicalSessions, setHistoricalSessions] = useState<Record<string, Session>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const portRef = ref(database, `ports/${portId}`);
    
    const unsubscribe = onValue(portRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val() as Port;
        setPortData(data);
        
        if (data.currentSessionId && data.sessions && data.sessions[data.currentSessionId]) {
          setCurrentSession(data.sessions[data.currentSessionId]);
        } else {
          setCurrentSession(null);
        }
        
        setHistoricalSessions(data.sessions || {});

      } else {
        setPortData(null);
        setCurrentSession(null);
        setHistoricalSessions({});
      }
      // Data has been loaded (or we've confirmed it doesn't exist), so stop loading.
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError('Failed to fetch port data. Ensure Firebase config is correct and you have permission.');
      setLoading(false);
    });

    return () => {
        unsubscribe();
    }
  }, [portId]);

  return { portData, currentSession, historicalSessions, loading, error };
}
