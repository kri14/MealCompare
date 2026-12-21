export type AppTab = 'discover' | 'compare' | 'basket' | 'concierge' | 'case';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  basketCount: number;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'discover', label: 'Discover' },
  { id: 'compare', label: 'Compare' },
  { id: 'basket', label: 'Basket' },
  { id: 'concierge', label: 'AI Concierge' },
  { id: 'case', label: 'Case Notes' },
];

export function Header({ activeTab, onSelectTab, basketCount, onPrimaryAction }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E9E9EB] bg-white shadow-[0_8px_24px_-18px_rgba(2,6,12,0.18)]">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Swiggy MealCompare wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('discover')}
          className="font-display flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#02060C] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5200] rounded-md"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5200] text-white shadow-sm"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2.2C7.7 2.2 4.2 5.6 4.2 9.8c0 5.5 7.8 12 7.8 12s7.8-6.5 7.8-12c0-4.2-3.5-7.6-7.8-7.6zm0 10.4a2.9 2.9 0 110-5.8 2.9 2.9 0 010 5.8z"
                fill="currentColor"
              />
            </svg>
          </span>
          Swiggy MealCompare
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-[15px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5200] rounded ${
                  isActive ? 'text-[#FF5200]' : 'text-[#3D4152] hover:text-[#FF5200]'
                }`}
              >
                {item.label}
                {item.id === 'basket' && basketCount > 0 ? ` (${basketCount})` : ''}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[20px] h-[3px] rounded-t bg-[#FF5200]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary Swiggy orange action button */}
        <button
          type="button"
          onClick={onPrimaryAction}
          className="rounded-xl bg-[#FF5200] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E54900] whitespace-nowrap shrink-0 cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#02060C]"
        >
          {basketCount > 0 ? `Compare Basket (${basketCount})` : 'Compare Usual'}
        </button>
      </div>

      {/* Compact mobile nav row */}
      <nav
        className="flex md:hidden items-center gap-5 overflow-x-auto no-scrollbar border-t border-[#E9E9EB] bg-white px-4 py-2.5"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isActive ? 'text-[#FF5200]' : 'text-[#3D4152]'
              }`}
            >
              {item.label}
              {item.id === 'basket' && basketCount > 0 ? ` (${basketCount})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
