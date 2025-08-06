import { BatteryCharging } from 'lucide-react';
import Image from 'next/image';

export default function Header() {
  return (
    <header className="sticky top-0 flex h-16 items-center justify-between border-b bg-card px-4 md:px-6 z-10">
      {/* Left section */}
      <nav className="flex items-center gap-5 text-lg font-medium">
        <a
          href="/"
          className="flex items-center gap-2 text-lg font-semibold md:text-base"
        >
          <BatteryCharging className="h-6 w-6 text-primary" />
          <span className="font-headline text-primary-foreground">ChargeTrack</span>
        </a>
      </nav>

      {/* Center section */}
      <div className="flex-1 flex justify-center">
        <Image
          src="https://res.cloudinary.com/dujzbjvig/image/upload/v1754471179/20250806_1432_Green_Modern_Logo_remix_01k1z9rxfbfh1tehqngjr9jmf2_rjuc6q.png"
          alt="App Logo"
          width={40}
          height={40}
          className="object-contain"
        />
      </div>

      {/* Right section (placeholder for spacing) */}
      <div className="w-auto" style={{ minWidth: '150px' }}></div>
    </header>
  );
}
