import { useEffect, useRef, useState } from "react";

export const useAudioController = () => {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setCurrent(a.currentTime);
    const onMeta = () => setDuration(a.duration);
    const onEnd = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("ended", onEnd);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
    };
  }, []);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play();
    else a.pause();
  };

  const seek = (t) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = t;
    setCurrent(t);
  };

  const skip = (delta) => {
    const a = audioRef.current;
    if (!a) return;
    let t = a.currentTime + delta;
    if (t < 0) t = 0;
    if (isFinite(a.duration) && a.duration > 0 && t > a.duration) t = a.duration;
    a.currentTime = t;
    setCurrent(t);
  };

  const changeSpeed = (v) => {
    setSpeed(v);
    if (audioRef.current) audioRef.current.playbackRate = v;
  };

  return { audioRef, playing, current, duration, speed, toggle, seek, skip, changeSpeed };
};
