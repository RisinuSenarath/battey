'use client';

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

export function HistoryModal({ isOpen, onClose, sessions, portName }: HistoryModalProps) {
  const sessionList = Object.entries(sessions)
    .map(([id, session]) => ({ id, ...session }))
    .sort((a, b) => b.startTime - a.startTime);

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
              {sessionList.length > 0 ? (
                sessionList.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell>
                      {new Date(session.startTime).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {session.endTime
                        ? new Date(session.endTime).toLocaleString()
                        : 'In Progress'}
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
