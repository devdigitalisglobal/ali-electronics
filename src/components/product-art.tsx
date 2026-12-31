// Original line illustrations per category, used until real product photos are added.
const art: Record<string, React.ReactNode> = {
  Refrigerator: <><rect x="34" y="8" width="52" height="84" rx="6" /><path d="M34 38h52M44 18v12M44 48v18M42 92v4M78 92v4" /></>,
  "Air Conditioner": <><rect x="12" y="24" width="96" height="32" rx="9" /><path d="M22 46h76M86 34h10M34 66q-5 9 0 17M60 66q-5 9 0 17M86 66q-5 9 0 17" /></>,
  "Washing Machine": <><rect x="28" y="10" width="64" height="80" rx="7" /><path d="M28 30h64M38 20h14" /><circle cx="78" cy="20" r="3" /><circle cx="60" cy="60" r="20" /><path d="M46 62q7-8 14 0t14 0" /></>,
  "LED TV": <><rect x="10" y="14" width="100" height="62" rx="5" /><path d="M46 76l-6 12M74 76l6 12M34 88h52M22 62l22-24 16 16 12-10 26 22" /></>,
  "Deep Freezer": <><rect x="14" y="32" width="92" height="52" rx="6" /><path d="M14 44h92M50 38h20M24 84v6M96 84v6M60 54v20M51 59l18 10M69 59l-18 10" /></>,
  "Microwave Oven": <><rect x="10" y="22" width="100" height="56" rx="6" /><rect x="20" y="32" width="58" height="36" rx="4" /><path d="M88 34h12M88 44h12" /><circle cx="94" cy="62" r="6" /></>,
  "Water Dispenser": <><rect x="40" y="38" width="40" height="54" rx="5" /><path d="M47 38V14q0-6 6-6h14q6 0 6 6v24M50 52h6M64 52h6M50 66h20" /></>,
  "Mobile Phone": <><rect x="38" y="6" width="44" height="88" rx="9" /><path d="M52 14h16M52 84h16" /></>,
  "Small Appliance": <><path d="M42 40h36l-6 34H48zM38 74h44v16H38zM46 40l-2-12h32l-2 12M52 28v-8h16v8" /><circle cx="60" cy="82" r="3" /></>,
};
const tints: Record<string, string> = {
  Haier: "from-sky-500/20", Dawlance: "from-rose-500/20", PEL: "from-emerald-500/20", Gree: "from-teal-500/20",
  Orient: "from-orange-500/20", Samsung: "from-blue-600/25", TCL: "from-red-500/20", Kenwood: "from-violet-500/20",
};

export function ProductArt({ category, brand, className = "" }: { category: string; brand: string; className?: string }) {
  return (
    <div className={`grid place-items-center bg-gradient-to-br ${tints[brand] ?? "from-gold/20"} to-transparent ${className}`}>
      <svg viewBox="0 0 120 100" className="h-[72%] w-[72%] text-gold drop-shadow" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {art[category] ?? art["Small Appliance"]}
      </svg>
    </div>
  );
}
