import { ChevronDown, MapPin, ShieldCheck } from 'lucide-react';
import type { CampusGate } from '../../shared/types';

interface CampusToolbarProps {
  gates: CampusGate[];
  selectedGateId: string;
  onChangeGate: (gateId: string) => void;
  saverPassActive: boolean;
  onToggleSaverPass: () => void;
  saverMode: number;
  onChangeSaverMode: (val: number) => void;
}

export function getSaverModeLabel(mode: number): string {
  if (mode <= 30) return 'Max Savings';
  if (mode >= 70) return 'Fastest ETA';
  return 'Balanced Value';
}

export function CampusToolbar({
  gates,
  selectedGateId,
  onChangeGate,
  saverPassActive,
  onToggleSaverPass,
  saverMode,
  onChangeSaverMode,
}: CampusToolbarProps) {
  return (
    <div className="border-b border-[#E9E9EB] bg-[#F8F9FA]">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-2.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {/* Swiggy-style underlined address selector */}
          <label className="relative flex items-center gap-1.5 text-sm text-[#02060C] cursor-pointer">
            <MapPin className="h-4 w-4 text-[#FF5200] shrink-0" />
            <span className="sr-only">Delivery gate</span>
            <select
              value={selectedGateId}
              onChange={(e) => onChangeGate(e.target.value)}
              className="appearance-none bg-transparent pr-5 font-bold text-[#02060C] border-b-2 border-[#02060C] pb-0.5 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[#FF5200] rounded-sm"
            >
              {gates.map((gate) => (
                <option key={gate.id} value={gate.id} className="bg-white text-[#02060C]">
                  {gate.name} · {gate.zone}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#FF5200]" />
          </label>

          {/* Swiggy One / Student Saver Pass toggle */}
          <button
            type="button"
            onClick={onToggleSaverPass}
            className={`flex items-center gap-1.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5200] rounded ${
              saverPassActive ? 'text-[#1BA672]' : 'text-[#686B78] hover:text-[#02060C]'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              {saverPassActive ? 'Student Saver Pass · Free delivery ₹129+' : 'Saver Pass Off'}
            </span>
          </button>
        </div>

        {/* Saver Mode priority slider */}
        <div className="flex items-center gap-3 min-w-[240px] max-w-sm">
          <span className="text-xs font-semibold text-[#686B78] whitespace-nowrap shrink-0">
            Sort bias: <span className="text-[#02060C]">{getSaverModeLabel(saverMode)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={saverMode}
            onChange={(e) => onChangeSaverMode(Number(e.target.value))}
            aria-label="Saver mode priority from max savings to fastest ETA"
            className="saver-slider w-full cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
