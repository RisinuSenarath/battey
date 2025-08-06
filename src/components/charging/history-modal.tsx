'use client';
import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Session } from '@/types';
import { Badge } from '@/components/ui/badge';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: Record<string, Session>;
  portName: string;
}

interface FormattedSession extends Session {
  id: string;
  formattedStartTime: string;
  formattedEndTime: string;
}

export function HistoryModal({ isOpen, onClose, sessions, portName }: HistoryModalProps) {
  const [formattedSessions, setFormattedSessions] = useState<FormattedSession[]>([]);

  useEffect(() => {
    const sessionList = Object.entries(sessions)
      .map(([id, session]) => ({
        id,
        ...session,
        formattedStartTime: new Date(session.startTime).toLocaleString(),
        formattedEndTime: session.endTime ? new Date(session.endTime).toLocaleString() : 'In Progress',
      }))
      .sort((a, b) => b.startTime - a.startTime);
    setFormattedSessions(sessionList);
  }, [sessions]);

  const getStatusBadgeVariant = (status: string | undefined): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case 'charging':
        return 'default';
      case 'discharging':
        return 'secondary';
      case 'completed':
        return 'outline';
      case 'error':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle className="font-headline">{portName} - Session History</DialogTitle>
          <DialogDescription>
            Review past charging and discharging sessions.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-[400px] rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Start Time</TableHead>
                <TableHead>End Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Battery Type</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {formattedSessions.length > 0 ? (
                formattedSessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell>
                      {session.formattedStartTime}
                    </TableCell>
                    <TableCell>
                      {session.formattedEndTime}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(session.status)} className="capitalize">{session.status}</Badge>
                    </TableCell>
                    <TableCell>{session.batteryType}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    No historical sessions found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
