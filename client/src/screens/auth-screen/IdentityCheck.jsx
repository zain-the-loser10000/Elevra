/**
 * @file IdentityCheck.jsx
 * @module screens/auth-screen/IdentityCheck
 * @description The recovery appeal: a photo of a government ID, a short selfie video, then the
 * upload. Neither is kept on the phone: the photo stays in memory and the video's cache file is
 * deleted as soon as it is read. Both are kept in memory until the screen closes, so a slow or
 * lost connection does not mean recording them again.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  AppState,
  Easing,
  Image,
  Linking,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Camera,
  CommonResolutions,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
  useVideoOutput,
} from 'react-native-vision-camera';
import NativeCaptureFile from '../../native-modules/NativeCaptureFile';
import {
  appealRecovery,
  selectAuthLoading,
} from '../../redux/slices/Auth.slice';
import { theme } from '../../styles/Themes';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';

const { colors, typography } = theme;

const BACK = require('../../assets/icons/back.png');
const CAMERA = require('../../assets/icons/camera.png');
const CHECK = require('../../assets/icons/check.png');
const SEND = require('../../assets/icons/send.png');

const VIDEO_SECONDS = 5;
const VIDEO_MAX_BYTES = 2_000_000;
const PHOTO_MAX_SIDE = 1600;
const VIDEO_OPTIONS = {
  targetResolution: CommonResolutions?.VGA_16_9,
  targetBitRate: 1_200_000,
  enableAudio: false,
};

const STEPS = {
  id: {
    number: 1,
    title: 'Photo of your ID',
    hint: 'Fit your CNIC, passport or ID inside the frame. No glare, every word readable.',
    position: 'back',
  },
  review: {
    number: 1,
    title: 'Is it readable?',
    hint: 'Your name and face must be sharp. Retake it if anything is blurry.',
  },
  video: {
    number: 2,
    title: 'Selfie video',
    hint: 'Look at the camera, then slowly turn your head left and right.',
    position: 'front',
  },
  send: {
    number: 2,
    title: 'Ready to verify',
    hint: 'Your photo and video are used for this check only and are not saved.',
  },
};

const toBase64 = buffer => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return global.btoa(binary);
};

const useForeground = () => {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  return active;
};

/** The live camera of the two capture steps, with a breathing guide over it. */
const Viewfinder = ({ position, output, active, onError, width }) => {
  const device = useCameraDevice(position);
  const outputs = useMemo(() => [output], [output]);
  const pulse = useAnimatedValue(0);
  const face = position === 'front';

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence(
        [1, 0].map(toValue =>
          Animated.timing(pulse, {
            toValue,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  if (!device) {
    return (
      <Text style={styles.notice}>No camera was found on this phone.</Text>
    );
  }

  const guide = face
    ? { width: width * 0.62, height: width * 0.82, borderRadius: width * 0.41 }
    : { width: width * 0.8, height: width * 0.8 * 0.63, borderRadius: 18 };

  return (
    <>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={active}
        outputs={outputs}
        onError={onError}
        implementationMode="compatible"
      />
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.guide,
            guide,
            {
              opacity: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0.55, 1],
              }),
            },
          ]}
        />
      </View>
    </>
  );
};

const IdentityCheck = ({ navigation, route }) => {
  const { email, password } = route.params;
  const dispatch = useDispatch();
  const toast = useToast();
  const sending = useSelector(selectAuthLoading);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { hasPermission, canRequestPermission, requestPermission } =
    useCameraPermission();
  const photoOutput = usePhotoOutput();
  const videoOutput = useVideoOutput(VIDEO_OPTIONS);
  const focused = useIsFocused();
  const foreground = useForeground();

  const [photo, setPhoto] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [video, setVideo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState('');
  const recorder = useRef(null);
  const timer = useRef(null);
  const elapsed = useAnimatedValue(0);

  let step = 'send';
  if (!photo) step = 'id';
  else if (!accepted) step = 'review';
  else if (!video) step = 'video';
  const { number, title, hint, position } = STEPS[step];

  useEffect(() => {
    if (canRequestPermission) requestPermission();
  }, [canRequestPermission, requestPermission]);

  // Removes recordings a crash may have left, and stops one still running.
  useEffect(() => {
    NativeCaptureFile?.purge();
    return () => {
      clearTimeout(timer.current);
      recorder.current?.cancelRecording().catch(() => {});
    };
  }, []);

  const cameraFailed = useCallback(
    () => toast.error('The camera stopped. Please try again.'),
    [toast],
  );

  const takePhoto = useCallback(async () => {
    setBusy(true);
    try {
      const shot = await photoOutput.capturePhoto({}, {});
      const image = await shot.toImageAsync();
      const scale = Math.min(
        1,
        PHOTO_MAX_SIDE / Math.max(image.width, image.height),
      );
      const small = await image.resizeAsync(
        Math.round(image.width * scale),
        Math.round(image.height * scale),
      );
      const { buffer } = await small.toEncodedImageDataAsync('jpg', 80);
      setPhoto(toBase64(buffer));
      [shot, image, small].forEach(item => item.dispose());
    } catch {
      toast.error('Could not take the photo. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [photoOutput, toast]);

  const failRecording = useCallback(() => {
    clearTimeout(timer.current);
    recorder.current = null;
    setRecording(false);
    setBusy(false);
    toast.error('Could not record the video. Please try again.');
  }, [toast]);

  const saveRecording = useCallback(
    async path => {
      clearTimeout(timer.current);
      recorder.current = null;
      setRecording(false);
      try {
        const data = await NativeCaptureFile.take(path);
        if (data.length * 0.75 > VIDEO_MAX_BYTES) {
          toast.error('The video is too large. Please record it again.');
        } else {
          setVideo(data);
        }
      } catch {
        toast.error('Could not read the video. Please record it again.');
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const record = useCallback(async () => {
    if (!NativeCaptureFile) {
      toast.error('Verification is not available on this phone yet.');
      return;
    }
    setBusy(true);
    try {
      const next = await videoOutput.createRecorder({
        maxDuration: VIDEO_SECONDS + 1,
      });
      recorder.current = next;
      await next.startRecording(saveRecording, failRecording);
      setRecording(true);
      elapsed.setValue(0);
      Animated.timing(elapsed, {
        toValue: 1,
        duration: VIDEO_SECONDS * 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
      timer.current = setTimeout(
        () => next.stopRecording().catch(failRecording),
        VIDEO_SECONDS * 1000,
      );
    } catch {
      failRecording();
    }
  }, [videoOutput, saveRecording, failRecording, elapsed, toast]);

  const usePhoto = useCallback(() => setAccepted(true), []);
  const retakePhoto = useCallback(() => {
    setPhoto(null);
    setAccepted(false);
    setProblem('');
  }, []);
  const retakeVideo = useCallback(() => {
    setVideo(null);
    setProblem('');
  }, []);

  const send = useCallback(async () => {
    setProblem('');
    try {
      const { message } = await dispatch(
        appealRecovery({
          email,
          password,
          consent: true,
          idImage: photo,
          selfieVideo: video,
        }),
      ).unwrap();
      toast.success(message);
      navigation.goBack();
    } catch (error) {
      setProblem(error.message);
    }
  }, [dispatch, toast, navigation, email, password, photo, video]);

  const button = {
    id: { title: 'Take photo', icon: CAMERA, onPress: takePhoto },
    review: { title: 'Use this photo', icon: CHECK, onPress: usePhoto },
    video: {
      title: recording ? 'Recording…' : `Record ${VIDEO_SECONDS} seconds`,
      icon: CAMERA,
      onPress: record,
    },
    send: {
      title: problem ? 'Send again' : 'Send for verification',
      icon: SEND,
      onPress: send,
    },
  }[step];

  const allowed = hasPermission || !position;

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 },
      ]}
    >
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.back}
          onPress={navigation.goBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Image source={BACK} style={styles.backIcon} />
        </TouchableOpacity>
        <Text style={styles.count}>Step {number} of 2</Text>
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.hint}>{hint}</Text>

      <View style={styles.stage}>
        {!!position && hasPermission && (
          <Viewfinder
            position={position}
            output={step === 'id' ? photoOutput : videoOutput}
            active={focused && foreground}
            onError={cameraFailed}
            width={width - 32}
          />
        )}
        {!allowed && (
          <Text style={styles.notice}>
            Elevra needs the camera to check that it is you.
          </Text>
        )}
        {step === 'review' && (
          <Image
            source={{ uri: `data:image/jpeg;base64,${photo}` }}
            style={styles.preview}
          />
        )}
        {step === 'send' && (
          <View style={styles.summary}>
            <Image
              source={{ uri: `data:image/jpeg;base64,${photo}` }}
              style={styles.thumbnail}
            />
            <View style={styles.recorded}>
              <Image source={CHECK} style={styles.recordedIcon} />
              <Text style={styles.recordedText}>Selfie video recorded</Text>
            </View>
            {!!problem && <Text style={styles.problem}>{problem}</Text>}
            {sending && (
              <Text style={styles.notice}>
                Uploading and checking. On slow internet this can take a few
                minutes, so keep the app open.
              </Text>
            )}
          </View>
        )}
        {recording && (
          <Animated.View
            style={[styles.progress, { transform: [{ scaleX: elapsed }] }]}
          />
        )}
      </View>

      {!allowed ? (
        <GradientButton
          title="Allow camera"
          icon={CAMERA}
          height={52}
          onPress={
            canRequestPermission ? requestPermission : Linking.openSettings
          }
        />
      ) : (
        <GradientButton
          {...button}
          height={52}
          loading={step === 'send' ? sending : busy && !recording}
          disabled={recording}
        />
      )}
      <View style={styles.links}>
        {(step === 'review' || step === 'send') && !sending && (
          <TouchableOpacity onPress={retakePhoto} accessibilityRole="button">
            <Text style={styles.link}>Retake ID photo</Text>
          </TouchableOpacity>
        )}
        {step === 'send' && !sending && (
          <TouchableOpacity onPress={retakeVideo} accessibilityRole="button">
            <Text style={styles.link}>Record video again</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export default IdentityCheck;

const createStyles = () =>
  StyleSheet.create({
    screen: {
      flex: 1,
      paddingHorizontal: 16,
      backgroundColor: colors.ink,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    back: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.12)',
    },

    backIcon: {
      width: 20,
      height: 20,
      tintColor: colors.white,
    },

    count: {
      color: colors.gold,
      fontFamily: typography.semiBold,
      fontSize: 13,
      letterSpacing: 0.6,
    },

    title: {
      marginTop: 12,
      color: colors.white,
      fontFamily: typography.bold,
      fontSize: 26,
    },

    hint: {
      marginTop: 4,
      minHeight: 44,
      color: 'rgba(255, 255, 255, 0.72)',
      fontFamily: typography.regular,
      fontSize: 14,
      lineHeight: 22,
    },

    stage: {
      flex: 1,
      marginVertical: 14,
      borderRadius: 28,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.06)',
    },

    overlay: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'none',
    },

    guide: {
      borderWidth: 3,
      borderColor: colors.gold,
    },

    preview: {
      width: '100%',
      height: '100%',
      resizeMode: 'contain',
    },

    summary: {
      alignSelf: 'stretch',
      alignItems: 'center',
      gap: 14,
      padding: 20,
    },

    thumbnail: {
      width: '80%',
      aspectRatio: 1.586,
      borderRadius: 16,
    },

    recorded: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },

    recordedIcon: {
      width: 18,
      height: 18,
      tintColor: colors.gold,
    },

    recordedText: {
      color: colors.white,
      fontFamily: typography.semiBold,
      fontSize: 14,
    },

    problem: {
      color: colors.coralLight,
      fontFamily: typography.semiBold,
      fontSize: 14,
      lineHeight: 21,
      textAlign: 'center',
    },

    notice: {
      paddingHorizontal: 24,
      color: 'rgba(255, 255, 255, 0.82)',
      fontFamily: typography.regular,
      fontSize: 14,
      lineHeight: 22,
      textAlign: 'center',
    },

    progress: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 6,
      backgroundColor: colors.gold,
      transformOrigin: 'left',
    },

    links: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 24,
      minHeight: 32,
      paddingTop: 8,
    },

    link: {
      color: colors.gold,
      fontFamily: typography.semiBold,
      fontSize: 14,
    },
  });

const styles = createStyles();
