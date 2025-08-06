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
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Session } from '@/types';
import { Badge } from '@/components/ui/badge';
import { LiveChart } from './live-chart';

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
            Review past charging and discharging sessions. Click a session to see its graph.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-[500px] rounded-md border">
          <Accordion type="single" collapsible className="w-full p-4">
            {formattedSessions.length > 0 ? (
              formattedSessions.map((session) => (
                <AccordionItem value={session.id} key={session.id}>
                  <AccordionTrigger>
                    <div className="flex justify-between items-center w-full pr-4">
                      <div className="flex flex-col text-left">
                        <span className="font-semibold">{session.formattedStartTime}</span>
                        <span className="text-sm text-muted-foreground">{session.batteryType}</span>
                      </div>
                      <Badge variant={getStatusBadgeVariant(session.status)} className="capitalize">{session.status}</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <LiveChart data={session.logs} />
                  </AccordionContent>
                </AccordionItem>
              ))
            ) : (
              <div className="text-center text-muted-foreground p-8">
                No historical sessions found.
              </div>
            )}
          </Accordion>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
