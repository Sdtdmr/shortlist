import { AnimatePresence, motion } from "framer-motion";

export const Splash = ({ show }) => (
  <AnimatePresence>
    {show && (
      <motion.div
        data-testid="splash-screen"
        initial={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
        className="fixed inset-0 z-[60] bg-[#08090c] flex flex-col items-center justify-center overflow-hidden"
      >
        <div className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl" />

        <motion.div
          initial={{ scale: 0.7, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: "spring", damping: 14, stiffness: 180 }}
          className="relative flex flex-col items-center gap-6"
        >
          <div className="h-28 w-28 rounded-[26px] overflow-hidden ring-1 ring-amber-500/30 shadow-[0_0_60px_rgba(245,158,11,0.35)]">
            <img src="/logo512.png" alt="shortList" className="h-full w-full object-cover" />
          </div>
          <div className="text-center">
            <div className="text-3xl font-extrabold tracking-tight text-white font-heading">shortList</div>
            <div className="mt-2 text-sm text-amber-400/90 font-medium tracking-wide">Sesli video özeti</div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="absolute bottom-16 flex gap-1.5 items-end h-6"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.span
              key={i}
              className="w-1.5 rounded-full bg-amber-500"
              animate={{ height: ["30%", "100%", "30%"] }}
              transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12, ease: "easeInOut" }}
              style={{ height: "30%" }}
            />
          ))}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
