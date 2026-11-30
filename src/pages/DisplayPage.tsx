import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePharmacyStore } from '../store/usePharmacyStore';
import { formatQueueSpeechText } from '../utils/pharmacyLogic';

export const DisplayPage: React.FC = () => {
  const orders = usePharmacyStore((s) => s.orders);
  const lastTvAnnouncement = usePharmacyStore((s) => s.lastTvAnnouncement);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [highlightedQueue, setHighlightedQueue] = useState<string | null>(null);
  const lastSpokenRef = useRef<number>(0);

  const preparingOrders = useMemo(
    () => orders.filter((o) => o.channel === 'onsite' && o.status === 'menunggu_gudang'),
    [orders]
  );

  const readyOrders = useMemo(
    () => orders.filter((o) => o.channel === 'onsite' && o.status === 'siap_bayar'),
    [orders]
  );

  const speakQueueNumber = (queueNumber: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const phrase = formatQueueSpeechText(queueNumber);
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.lang = 'id-ID';
      utterance.rate = 0.92;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore browser TTS autoplay errors before user gesture
    }
  };

  // Trigger 2x crisp color inversion + Indonesian TTS whenever Gudang clicks "SIAP BAYAR"
  useEffect(() => {
    if (!lastTvAnnouncement) return;
    if (lastTvAnnouncement.triggeredAt === lastSpokenRef.current) return;
    lastSpokenRef.current = lastTvAnnouncement.triggeredAt;

    setHighlightedQueue(lastTvAnnouncement.queueNumber);
    if (soundEnabled) {
      speakQueueNumber(lastTvAnnouncement.queueNumber);
    }

    const timer = window.setTimeout(() => {
      setHighlightedQueue(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [lastTvAnnouncement, soundEnabled]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      const latestReady = readyOrders[0]?.queueNumber;
      if (latestReady) {
        speakQueueNumber(latestReady);
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance('Suara panggilan antrean aktif.');
        u.lang = 'id-ID';
        window.speechSynthesis.speak(u);
      }
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  return (
    <main
      aria-label="Layar TV Antrean Apotek"
      className="min-h-screen w-screen bg-paper text-ink p-4 lg:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 relative overflow-x-hidden"
    >
      {/* LEFT PANEL: SEDANG DISIAPKAN (KUNING) */}
      <section
        aria-label="Antrean sedang disiapkan"
        className="flex flex-col bg-sem-yellow border-[4px] border-ink rounded-[6px] shadow-[6px_6px_0_#0B1F2A] overflow-hidden min-h-[46vh] md:min-h-full"
      >
        <div className="bg-sem-yellow text-ink px-6 py-5 border-b-[4px] border-ink flex items-center justify-between gap-4">
          <h1 className="font-display text-[28px] lg:text-[32px] font-black uppercase tracking-tight text-ink">
            SEDANG DISIAPKAN
          </h1>
          <span className="font-mono text-[24px] font-bold bg-surface text-ink border-[3px] border-ink rounded-[6px] px-3 py-1 tabular-nums">
            {preparingOrders.length}
          </span>
        </div>

        <div className="flex-1 p-5 lg:p-7 flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {preparingOrders.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-16">
                <p className="font-display text-[24px] font-black uppercase text-ink text-center">
                  TIDAK ADA ANTREAN MENUNGGU
                </p>
              </div>
            ) : (
              preparingOrders.map((ord) => (
                <motion.div
                  key={ord.id}
                  layout
                  initial={{ scale: 0.96 }}
                  animate={{ scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className="bg-surface text-ink border-[4px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] py-6 px-5 text-center"
                >
                  <p className="font-mono text-[96px] sm:text-[116px] md:text-[104px] lg:text-[138px] xl:text-[164px] font-bold text-ink leading-none tabular-nums whitespace-nowrap">
                    {ord.queueNumber}
                  </p>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* RIGHT PANEL: SIAP BAYAR (HIJAU) */}
      <section
        aria-label="Antrean siap bayar"
        className="flex flex-col bg-sem-green border-[4px] border-ink rounded-[6px] shadow-[6px_6px_0_#0B1F2A] overflow-hidden min-h-[46vh] md:min-h-full"
      >
        <div className="bg-sem-green text-white px-6 py-5 border-b-[4px] border-ink flex items-center justify-between gap-4">
          <h2 className="font-display text-[28px] lg:text-[32px] font-black uppercase tracking-tight text-white">
            SIAP BAYAR
          </h2>
          <span className="font-mono text-[24px] font-bold bg-surface text-ink border-[3px] border-ink rounded-[6px] px-3 py-1 tabular-nums">
            {readyOrders.length}
          </span>
        </div>

        <div className="flex-1 p-5 lg:p-7 flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {readyOrders.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-16">
                <p className="font-display text-[24px] font-black uppercase text-white text-center">
                  BELUM ADA NOMOR SIAP BAYAR
                </p>
              </div>
            ) : (
              readyOrders.map((ord) => {
                const isHighlighted = highlightedQueue === ord.queueNumber;
                return (
                  <motion.div
                    key={ord.id}
                    layout
                    initial={{ scale: 0.96 }}
                    animate={{ scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.18 }}
                    className={`border-[4px] border-ink rounded-[6px] shadow-[4px_4px_0_#0B1F2A] py-6 px-5 text-center ${
                      isHighlighted
                        ? 'bg-sem-green text-white animate-tv-invert'
                        : 'bg-surface text-ink'
                    }`}
                  >
                    <p
                      className={`font-mono text-[96px] sm:text-[116px] md:text-[104px] lg:text-[138px] xl:text-[164px] font-bold leading-none tabular-nums whitespace-nowrap ${
                        isHighlighted ? 'text-white' : 'text-ink'
                      }`}
                    >
                      {ord.queueNumber}
                    </p>
                    <p
                      className={`font-display text-[20px] font-black uppercase mt-3 ${
                        isHighlighted ? 'text-white' : 'text-sem-green'
                      }`}
                    >
                      SILAKAN MENUJU KASIR
                    </p>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Small corner sound toggle button */}
      <button
        type="button"
        onClick={handleToggleSound}
        aria-label={
          soundEnabled ? 'Matikan suara panggilan antrean' : 'Aktifkan suara panggilan antrean'
        }
        className={`fixed bottom-4 right-4 z-20 min-h-[48px] px-4 rounded-[6px] border-[3px] border-ink tactile-press font-display text-[15px] font-black uppercase inline-flex items-center gap-2 cursor-pointer ${
          soundEnabled ? 'bg-sem-green text-white' : 'bg-surface text-ink'
        }`}
      >
        {soundEnabled ? (
          <>
            <SpeakerHigh size={22} weight="bold" aria-hidden="true" />
            <span>SUARA AKTIF</span>
          </>
        ) : (
          <>
            <SpeakerSlash size={22} weight="bold" aria-hidden="true" />
            <span>AKTIFKAN SUARA</span>
          </>
        )}
      </button>
    </main>
  );
};
