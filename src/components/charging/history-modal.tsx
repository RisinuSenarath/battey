'use client';
import { useState, useEffect, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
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
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Session, LogEntry } from '@/types';
import { Badge } from '@/components/ui/badge';
import { LiveChart } from './live-chart';
import { Download, AlertTriangle } from 'lucide-react';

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

// Helper function to safely format a timestamp
const formatTimestamp = (timestamp: number | null | undefined, defaultString: string): string => {
  if (typeof timestamp === 'number' && !isNaN(timestamp) && timestamp > 0) {
    return new Date(timestamp).toLocaleString();
  }
  return defaultString;
};

// Helper to get a valid start timestamp, falling back to the session ID
const getSessionStartTime = (session: Session, sessionId: string): number | null => {
    if (session?.startTime && typeof session.startTime === 'number') {
      return session.startTime;
    }
    // Fallback to extracting timestamp from session ID, e.g., "session_py_1720498800000" or "session_1720498800000"
    const match = sessionId.match(/_(\d+)$/) || sessionId.match(/^session_(\d+)$/) || sessionId.match(/^(\d+)$/);
    if (match && match[1]) {
      return parseInt(match[1], 10);
    }
    return null;
  };


export function HistoryModal({ isOpen, onClose, sessions, portName }: HistoryModalProps) {
  const [formattedSessions, setFormattedSessions] = useState<FormattedSession[]>([]);
  const chartRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (isOpen && sessions) {
      const sessionList = Object.entries(sessions)
        .map(([id, session]) => {
            const startTime = getSessionStartTime(session, id);
            return {
                id,
                ...session,
                // We use the derived startTime for formatting, ensuring it's never invalid
                startTime: startTime, 
                formattedStartTime: formatTimestamp(startTime, 'N/A'),
                formattedEndTime: session.status === 'completed' 
                    ? formatTimestamp(session.endTime, 'Completed') 
                    : 'In Progress',
            }
        })
        .sort((a, b) => (b.startTime || 0) - (a.startTime || 0));
      setFormattedSessions(sessionList as FormattedSession[]);
    }
  }, [sessions, isOpen]);

  const getStatusBadgeVariant = (status: string | undefined): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case 'charging':
        return 'default';
      case 'discharging':
        return 'destructive';
      case 'completed':
        return 'outline';
      case 'error':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  const generatePdf = async (session: FormattedSession) => {
    const doc = new jsPDF();
    const chartElement = chartRefs.current[session.id];

    // Title
    doc.setFontSize(20);
    doc.text('Charging Session Report', 14, 22);

    // Session Info
    doc.setFontSize(12);
    doc.text(`Port: ${portName}`, 14, 32);
    doc.text(`Session ID: ${session.id}`, 14, 38);
    doc.text(`Battery Type: ${session.batteryType || 'N/A'}`, 14, 44);
    doc.text(`Start Time: ${session.formattedStartTime}`, 14, 50);
    doc.text(`End Time: ${session.formattedEndTime}`, 14, 56);
    doc.text(`Status: ${session.status || 'N/A'}`, 14, 62);
    if(session.notes) {
      doc.text(`Notes: ${session.notes}`, 14, 68);
    }


    let tableStartY = 75;
    if(session.notes) {
        tableStartY = 81;
    }


    // Add chart image if it exists
    if (chartElement) {
        try {
            const canvas = await html2canvas(chartElement, {
              backgroundColor: null, // Use a transparent background
            });
            const imgData = canvas.toDataURL('image/png');
            const imgProps = doc.getImageProperties(imgData);
            const pdfWidth = doc.internal.pageSize.getWidth();
            const imgWidth = pdfWidth - 28; // with some margin
            const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
            
            doc.addImage(imgData, 'PNG', 14, tableStartY, imgWidth, imgHeight);
            tableStartY += imgHeight + 10;
        } catch (error) {
            console.error("Error generating chart canvas:", error);
        }
    }


    // Logs Table
    const tableColumn = ["Timestamp", "Voltage (V)", "Current (A)", "Cycle"];
    const tableRows: (string | number)[][] = [];

    const logData = Object.entries(session.logs || {})
      .map(([timestamp, values]) => ({
          timestamp: parseInt(timestamp, 10),
          ...values
      }))
      .sort((a, b) => a.timestamp - b.timestamp);

    logData.forEach(log => {
      const logRow = [
        formatTimestamp(log.timestamp, 'N/A'),
        Number(log.voltage).toFixed(2),
        Number(log.current).toFixed(2),
        log.cycle || 'N/A',
      ];
      tableRows.push(logRow);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: tableStartY,
    });

    doc.save(`session-report-${session.id}.pdf`);
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle className="font-headline">{portName} - Session History</DialogTitle>
          <DialogDescription>
            Review past charging and discharging sessions. Click a session to see its graph or download a report.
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
                        <span className="text-sm text-muted-foreground">{session.batteryType || 'N/A'}</span>
                      </div>
                      <Badge variant={getStatusBadgeVariant(session.status)} className="capitalize">{session.status || 'Unknown'}</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    {session.notes && (
                        <div className="mb-4 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-800 text-sm">
                            <AlertTriangle className="h-5 w-5" />
                            <p>{session.notes}</p>
                        </div>
                    )}
                    <div ref={el => chartRefs.current[session.id] = el}>
                        <LiveChart data={session.logs} />
                    </div>
                    <div className="mt-4 flex justify-end">
                      <Button variant="outline" onClick={() => generatePdf(session)}>
                        <Download className="mr-2" />
                        Download PDF
                      </Button>
                    </div>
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
