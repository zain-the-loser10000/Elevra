/**
 * @file LottieStage.jsx
 * @module screens/onboarding-screen/LottieStage
 * @description Plays one onboarding animation: its intro once, then the part marked "idle"
 * (stored in the animation file itself) on a loop for as long as the slide stays in view.
 */

import React, { useEffect, useRef, useState } from 'react';
import LottieView from 'lottie-react-native';

/**
 * `mode` says what the slide wants:
 *   'play'  - be playing (starts from the first frame if it was resting),
 *   'keep'  - carry on as is (the slide being swiped away),
 *   'blank' - rewind to the first frame, ready for next time.
 * With `reduceMotion` the finished picture is shown without playing.
 */
const LottieStage = ({ source, mode, reduceMotion, style }) => {
  const player = useRef(null);
  const phase = useRef('blank'); // blank -> intro -> idle
  const [run, setRun] = useState(0); // a new run mounts a fresh player, showing frame 0
  const [looping, setLooping] = useState(false);

  const idle = source.markers.find(marker => marker.cm === 'idle');
  const idleStart = idle.tm;
  const idleEnd = idle.tm + idle.dr;

  useEffect(() => {
    if (reduceMotion) return;

    if (mode === 'play' && phase.current === 'blank') {
      phase.current = 'intro';
      player.current?.play(0, idleStart);
    }

    if (mode === 'blank' && phase.current !== 'blank') {
      phase.current = 'blank';
      setLooping(false);
      setRun(count => count + 1);
    }
  }, [mode, reduceMotion, idleStart, run]);

  useEffect(() => {
    if (looping) player.current?.play(idleStart, idleEnd);
  }, [looping, idleStart, idleEnd]);

  const handleFinish = cancelled => {
    if (cancelled || phase.current !== 'intro') return;
    phase.current = 'idle';
    setLooping(true);
  };

  return (
    <LottieView
      key={run}
      ref={player}
      source={source}
      style={style}
      autoPlay={false}
      loop={looping}
      resizeMode="contain"
      progress={reduceMotion ? idleStart / source.op : undefined}
      onAnimationFinish={handleFinish}
    />
  );
};

export default LottieStage;
